import { randomUUID } from "node:crypto";
import { ensureSchema, getPool } from "./db.mjs";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CALENDAR_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export const uploadTypes = {
  "image/jpeg": { ext: ".jpg", kind: "image" },
  "image/png": { ext: ".png", kind: "image" },
  "image/webp": { ext: ".webp", kind: "image" },
  "image/gif": { ext: ".gif", kind: "image" },
  "video/mp4": { ext: ".mp4", kind: "video" },
  "video/webm": { ext: ".webm", kind: "video" },
  "audio/mpeg": { ext: ".mp3", kind: "audio" },
  "audio/mp4": { ext: ".m4a", kind: "audio" },
  "audio/aac": { ext: ".aac", kind: "audio" },
  "audio/flac": { ext: ".flac", kind: "audio" },
  "audio/webm": { ext: ".weba", kind: "audio" },
  "audio/x-wav": { ext: ".wav", kind: "audio" },
  "audio/wave": { ext: ".wav", kind: "audio" },
  "audio/ogg": { ext: ".ogg", kind: "audio" },
  "audio/wav": { ext: ".wav", kind: "audio" },
};

function sendJson(response, statusCode, payload, extraHeaders = {}) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  response.end(JSON.stringify(payload));
}

function getRequestUrl(request) {
  return new URL(request.url || "/", "http://localhost");
}

function isAllowedMediaSrc(src) {
  if (typeof src !== "string") return false;
  return src.startsWith("/api/media?id=") || src.startsWith("/public/uploads/");
}

function normalizeSoundCloudUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    const supportedHosts = new Set(["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com", "on.soundcloud.com"]);
    if (!supportedHosts.has(url.hostname.toLowerCase()) || !url.pathname || url.pathname === "/") return null;
    url.protocol = "https:";
    return url.toString();
  } catch {
    return null;
  }
}

function sanitizeStartSec(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(36000, Math.round(num));
}

function sanitizeVolume(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 100;
  return Math.min(100, Math.max(0, Math.round(num)));
}

function sanitizeMusic(value) {
  const startSec = sanitizeStartSec(value?.startSec);
  const volume = sanitizeVolume(value?.volume);
  if (value?.kind === "audio" && isAllowedMediaSrc(value.src)) {
    return {
      kind: "audio",
      src: value.src.slice(0, 240),
      name: typeof value.name === "string" ? value.name.slice(0, 160) : "Christmas soundtrack",
      startSec,
      volume,
    };
  }
  const soundCloudUrl = value?.kind === "soundcloud" ? normalizeSoundCloudUrl(value.url || "") : null;
  return soundCloudUrl ? { kind: "soundcloud", url: soundCloudUrl, startSec, volume } : null;
}

function sanitizeCard(card) {
  const media = card?.media && isAllowedMediaSrc(card.media.src) && ["image", "video", "audio"].includes(card.media.kind)
    ? {
        src: card.media.src.slice(0, 240),
        kind: card.media.kind,
        name: typeof card.media.name === "string" ? card.media.name.slice(0, 120) : "Attached media",
      }
    : null;
  const gift = card?.gift && isAllowedMediaSrc(card.gift.src)
    ? {
        src: card.gift.src.slice(0, 240),
        name: typeof card.gift.name === "string" ? card.gift.name.slice(0, 120) : "Gift photo",
      }
    : null;
  return {
    title: typeof card?.title === "string" ? card.title.slice(0, 90) : "",
    message: typeof card?.message === "string" ? card.message.slice(0, 700) : "",
    photoCaption: typeof card?.photoCaption === "string" ? card.photoCaption.slice(0, 60) : "",
    media,
    gift,
    music: sanitizeMusic(card?.music),
  };
}

async function readJsonBody(request) {
  if (request.body && typeof request.body === "object" && !Buffer.isBuffer(request.body)) {
    return request.body;
  }
  if (typeof request.body === "string") {
    return JSON.parse(request.body);
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 512 * 1024) {
      const error = new Error("Calendar payload is too large.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : null;
}

async function readBinaryBody(request, maxBytes) {
  if (Buffer.isBuffer(request.body)) {
    if (request.body.length > maxBytes) {
      const error = new Error(`File is larger than ${Math.round(maxBytes / (1024 * 1024))} MB`);
      error.statusCode = 413;
      throw error;
    }
    return request.body;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
    size += buf.length;
    if (size > maxBytes) {
      const error = new Error(`File is larger than ${Math.round(maxBytes / (1024 * 1024))} MB`);
      error.statusCode = 413;
      throw error;
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export async function handleCalendarRequest(request, response) {
  try {
    const url = getRequestUrl(request);
    const idParam = url.searchParams.get("id") || "default";
    if (!CALENDAR_ID_RE.test(idParam)) {
      sendJson(response, 400, { error: "Invalid calendar ID" });
      return;
    }

    await ensureSchema();
    const pool = getPool();

    if (request.method === "GET" || request.method === "HEAD") {
      const result = await pool.query(
        `SELECT id, recipient, sender, cards, custom_cards, music_day, updated_at
         FROM advent_calendars
         WHERE id = $1`,
        [idParam]
      );
      if (result.rowCount === 0) {
        if (request.method === "HEAD") {
          response.writeHead(200, { "Cache-Control": "no-store" }).end();
          return;
        }
        sendJson(response, 200, { exists: false, id: idParam }, { "Cache-Control": "no-store" });
        return;
      }
      const row = result.rows[0];
      if (request.method === "HEAD") {
        response.writeHead(200, { "Cache-Control": "no-store" }).end();
        return;
      }
      sendJson(
        response,
        200,
        {
          exists: true,
          id: row.id,
          recipient: row.recipient,
          sender: row.sender,
          cards: row.cards,
          customCards: row.custom_cards,
          musicDay: row.music_day,
          updatedAt: row.updated_at,
        },
        { "Cache-Control": "no-store" }
      );
      return;
    }

    if (request.method === "PUT" || request.method === "POST") {
      const body = await readJsonBody(request);
      if (!body || !Array.isArray(body.cards) || body.cards.length !== 24) {
        sendJson(response, 400, { error: "Expected 24 calendar cards." });
        return;
      }
      const recipient = typeof body.recipient === "string" && body.recipient.trim()
        ? body.recipient.trim().slice(0, 24)
        : "Anushka (chiu mauu)";
      const sender = typeof body.sender === "string" && body.sender.trim()
        ? body.sender.trim().slice(0, 24)
        : "Parth";
      const cards = body.cards.map(sanitizeCard);
      const customCards = Array.isArray(body.customCards)
        ? [...new Set(body.customCards.filter((day) => Number.isInteger(day) && day >= 1 && day <= 24))]
        : [];
      const musicDay = Number.isInteger(body.musicDay) && body.musicDay >= 1 && body.musicDay <= 24
        ? body.musicDay
        : 14;
      const targetId = request.method === "POST" && typeof body.id === "string" && CALENDAR_ID_RE.test(body.id)
        ? body.id
        : idParam;

      const result = await pool.query(
        `INSERT INTO advent_calendars (id, recipient, sender, cards, custom_cards, music_day, updated_at)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, NOW())
         ON CONFLICT (id) DO UPDATE SET
           recipient = EXCLUDED.recipient,
           sender = EXCLUDED.sender,
           cards = EXCLUDED.cards,
           custom_cards = EXCLUDED.custom_cards,
           music_day = EXCLUDED.music_day,
           updated_at = NOW()
         RETURNING id, updated_at`,
        [targetId, recipient, sender, JSON.stringify(cards), JSON.stringify(customCards), musicDay]
      );

      sendJson(response, 200, {
        ok: true,
        id: result.rows[0].id,
        updatedAt: result.rows[0].updated_at,
      });
      return;
    }

    response.writeHead(405, { Allow: "GET, HEAD, PUT, POST" }).end("Method not allowed");
  } catch (error) {
    const status = error?.statusCode || 500;
    console.error("Calendar API error:", error);
    sendJson(response, status, { error: error?.message || "Database error" });
  }
}

export async function handleMediaRequest(request, response) {
  try {
    const url = getRequestUrl(request);

    if (request.method === "POST") {
      const contentType = request.headers["content-type"]?.split(";")[0].trim().toLowerCase();
      const type = uploadTypes[contentType];
      if (!type) {
        sendJson(response, 415, { error: "Unsupported media type" });
        return;
      }

      const buffer = await readBinaryBody(request, MAX_UPLOAD_BYTES);
      if (!buffer.length) {
        sendJson(response, 400, { error: "Empty upload" });
        return;
      }

      const rawName = request.headers["x-file-name"];
      let filename = "";
      if (typeof rawName === "string") {
        try {
          filename = decodeURIComponent(rawName).slice(0, 160);
        } catch {
          filename = rawName.slice(0, 160);
        }
      }

      await ensureSchema();
      const pool = getPool();
      const id = randomUUID();
      await pool.query(
        `INSERT INTO advent_media (id, kind, mime_type, filename, size_bytes, data)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, type.kind, contentType, filename, buffer.length, buffer]
      );

      sendJson(response, 201, {
        id,
        src: `/api/media?id=${id}`,
        kind: type.kind,
      });
      return;
    }

    if (request.method === "GET" || request.method === "HEAD") {
      const id = url.searchParams.get("id") || "";
      if (!UUID_RE.test(id)) {
        sendJson(response, 400, { error: "Invalid media ID" });
        return;
      }

      await ensureSchema();
      const pool = getPool();
      const result = await pool.query(
        `SELECT mime_type, size_bytes, data
         FROM advent_media
         WHERE id = $1`,
        [id]
      );
      if (result.rowCount === 0) {
        response.writeHead(404).end("Not found");
        return;
      }

      const row = result.rows[0];
      const buffer = row.data;
      const total = buffer.length;
      const rangeHeader = request.headers.range;
      const baseHeaders = {
        "Content-Type": row.mime_type,
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      };

      if (typeof rangeHeader === "string" && rangeHeader.startsWith("bytes=")) {
        const [startStr, endStr] = rangeHeader.replace(/^bytes=/, "").split("-");
        let start = startStr ? Number(startStr) : 0;
        let end = endStr ? Number(endStr) : total - 1;
        if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end >= total || start > end) {
          response.writeHead(416, { "Content-Range": `bytes */${total}` }).end();
          return;
        }
        const slice = buffer.subarray(start, end + 1);
        response.writeHead(206, {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Content-Length": String(slice.length),
        });
        response.end(request.method === "HEAD" ? undefined : slice);
        return;
      }

      response.writeHead(200, {
        ...baseHeaders,
        "Content-Length": String(total),
      });
      response.end(request.method === "HEAD" ? undefined : buffer);
      return;
    }

    response.writeHead(405, { Allow: "GET, HEAD, POST" }).end("Method not allowed");
  } catch (error) {
    const status = error?.statusCode || 500;
    console.error("Media API error:", error);
    sendJson(response, status, { error: error?.message || "Media storage error" });
  }
}


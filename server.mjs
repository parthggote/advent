import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleCalendarRequest, handleMediaRequest } from "./lib/handlers.mjs";
import fallbackIndexHtml from "./lib/index-html.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = existsSync(join(__dirname, "public")) ? __dirname : process.cwd();

try {
  process.loadEnvFile?.(join(root, ".env"));
} catch {
  // Optional local .env file.
}

const mimeTypes = {
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".png": "image/png",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".flac": "audio/flac",
  ".wav": "audio/wav",
  ".weba": "audio/webm",
  ".webm": "video/webm",
  ".webp": "image/webp",
};

async function findPublicFile(pathname) {
  const relative = pathname.startsWith("/public/")
    ? pathname.slice("/public/".length)
    : pathname.replace(/^\/+/, "");
  if (!relative) return null;

  for (const base of [__dirname, process.cwd()]) {
    const publicDir = resolve(base, "public");
    const resolved = resolve(publicDir, relative);
    if (!resolved.startsWith(`${publicDir}${sep}`)) continue;
    try {
      if ((await stat(resolved)).isFile()) return resolved;
    } catch {
      // Try next base path.
    }
  }
  return null;
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(request, response) {
  try {
    const rawUrl = request.url && !request.url.startsWith("/server.mjs")
      ? request.url
      : request.headers["x-forwarded-uri"] || request.headers["x-matched-path"] || request.url || "/";
    const url = new URL(rawUrl, "http://localhost");
    if (url.pathname === "/api/calendar") {
      await handleCalendarRequest(request, response);
      return;
    }
    if (url.pathname === "/api/media") {
      await handleMediaRequest(request, response);
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD, POST, PUT" }).end("Method not allowed");
      return;
    }

    const pathname = decodeURIComponent(url.pathname);
    const route = pathname.replace(/\/+$/, "") || "/";
    if (route === "/") {
      response.writeHead(302, { Location: `/preview${url.search}` });
      response.end();
      return;
    }

    if (route === "/edit" || route === "/preview") {
      let html = fallbackIndexHtml;
      for (const candidate of [join(__dirname, "index.html"), join(process.cwd(), "index.html")]) {
        try {
          if ((await stat(candidate)).isFile()) {
            html = await readFile(candidate, "utf8");
            break;
          }
        } catch {
          // Use bundled HTML fallback on serverless environments.
        }
      }
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      });
      response.end(request.method === "HEAD" ? undefined : html);
      return;
    }

    const filePath = await findPublicFile(pathname);
    if (!filePath) {
      response.writeHead(404).end("Not found");
      return;
    }

    const contents = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath).toLowerCase()] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : contents);
  } catch (error) {
    console.error("Server handler error:", error);
    response.writeHead(500).end("Internal server error");
  }
}

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 3000;
  createServer(handler).listen(port, "127.0.0.1", () => {
    console.log(`Advent Calendar is running at http://localhost:${port}`);
  });
}

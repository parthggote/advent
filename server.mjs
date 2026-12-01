import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleCalendarRequest, handleMediaRequest } from "./lib/handlers.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = existsSync(join(__dirname, "index.html")) ? __dirname : process.cwd();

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

// Literal path joins allow @vercel/nft to trace these root static files into the serverless bundle.
const rootCandidates = {
  "/index.html": [
    join(__dirname, "index.html"),
    join(process.cwd(), "index.html"),
  ],
  "/styles.css": [
    join(__dirname, "styles.css"),
    join(process.cwd(), "styles.css"),
  ],
  "/WhatsApp Image 2026-12-01 at 2.30.15 AM.jpeg": [
    join(__dirname, "WhatsApp Image 2026-12-01 at 2.30.15 AM.jpeg"),
    join(process.cwd(), "WhatsApp Image 2026-12-01 at 2.30.15 AM.jpeg"),
  ],
  "/public/app.js": [
    join(__dirname, "public", "app.js"),
    join(process.cwd(), "public", "app.js"),
  ],
};

async function findExistingFile(candidates) {
  for (const candidate of candidates) {
    try {
      if ((await stat(candidate)).isFile()) return candidate;
    } catch {
      // Try next candidate path.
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
    const url = new URL(request.url || "/", "http://localhost");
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

    const requestedPath = route === "/edit" || route === "/preview"
      ? "/index.html"
      : pathname;

    let filePath = null;
    if (requestedPath in rootCandidates) {
      filePath = await findExistingFile(rootCandidates[requestedPath]);
    } else if (requestedPath.startsWith("/public/")) {
      const relativePublicPath = requestedPath.slice("/public/".length);
      const candidates = [__dirname, process.cwd()].map((base) => {
        const publicDir = resolve(base, "public");
        const resolved = resolve(publicDir, relativePublicPath);
        return resolved.startsWith(`${publicDir}${sep}`) ? resolved : null;
      }).filter(Boolean);
      if (!candidates.length) {
        response.writeHead(403).end("Forbidden");
        return;
      }
      filePath = await findExistingFile(candidates);
    }

    if (!filePath) {
      console.error("Static file not found:", requestedPath, { __dirname, cwd: process.cwd() });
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

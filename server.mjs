import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleCalendarRequest, handleMediaRequest } from "./lib/handlers.mjs";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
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

const staticRootFiles = new Set([
  "/index.html",
  "/styles.css",
  "/WhatsApp Image 2026-12-01 at 2.30.15 AM.jpeg",
]);

function isAllowedStaticPath(requestedPath) {
  return staticRootFiles.has(requestedPath) || requestedPath.startsWith("/public/");
}

const server = createServer(async (request, response) => {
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

    if (!isAllowedStaticPath(requestedPath)) {
      response.writeHead(404).end("Not found");
      return;
    }

    const filePath = resolve(root, `.${requestedPath}`);
    if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
      response.writeHead(403).end("Forbidden");
      return;
    }

    if (!(await stat(filePath)).isFile()) {
      response.writeHead(404).end("Not found");
      return;
    }

    const contents = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extname(filePath).toLowerCase()] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : contents);
  } catch {
    response.writeHead(404).end("Not found");
  }
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => {
  console.log(`Advent Calendar is running at http://localhost:${port}`);
});

export default server;

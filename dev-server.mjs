import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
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
const uploadTypes = {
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

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    if (request.method === "POST" && url.pathname === "/api/media") {
      const type = uploadTypes[request.headers["content-type"]?.split(";")[0].toLowerCase()];
      if (!type) {
        response.writeHead(415, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Unsupported media type" }));
        return;
      }

      const chunks = [];
      let size = 0;
      const maxSize = type.kind === "audio" ? 32 * 1024 * 1024 : 8 * 1024 * 1024;
      for await (const chunk of request) {
        size += chunk.length;
        if (size > maxSize) {
          response.writeHead(413, { "Content-Type": "application/json" }).end(JSON.stringify({ error: `File is larger than ${type.kind === "audio" ? 32 : 8} MB` }));
          return;
        }
        chunks.push(chunk);
      }
      if (!size) {
        response.writeHead(400).end("Empty upload");
        return;
      }

      const uploadDirectory = join(root, "public", "uploads");
      await mkdir(uploadDirectory, { recursive: true });
      const filename = `${randomUUID()}${type.ext}`;
      await writeFile(join(uploadDirectory, filename), Buffer.concat(chunks));
      response.writeHead(201, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ src: `/public/uploads/${filename}`, kind: type.kind }));
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD, POST" }).end("Method not allowed");
      return;
    }

    const pathname = decodeURIComponent(url.pathname);
    const route = pathname.replace(/\/+$/, "") || "/";
    const requestedPath = route === "/edit" || route === "/preview"
      ? "/index.html"
      : pathname.endsWith("/") ? `${pathname}index.html` : pathname;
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
server.listen(port, "127.0.0.1", () => {
  console.log(`Advent Calendar is running at http://localhost:${port}`);
});

import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = join(root, "dist");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const file of [
  "index.html",
  "styles.css",
  "WhatsApp Image 2026-12-01 at 2.30.15 AM.jpeg",
]) {
  cpSync(join(root, file), join(dist, file));
}

cpSync(join(root, "public"), join(dist, "public"), {
  recursive: true,
  filter: (src) => !src.includes(`${join("public", "uploads")}`),
});

console.log("Built static frontend in dist/");

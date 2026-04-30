import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist");

const filesToCopy = ["index.html", "style.css", "game.js", "assets"];

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const item of filesToCopy) {
  await cp(path.join(root, item), path.join(dist, item), { recursive: true });
}

console.log("Web build prepared in /dist");

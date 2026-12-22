import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const pages = [
  ...(await readdir(root)).filter(f => f.endsWith(".html")),
  ...(await readdir(join(root, "admin"))).filter(f => f.endsWith(".html")).map(f => "admin/" + f),
  ...(await readdir(join(root, "embassy"))).filter(f => f.endsWith(".html")).map(f => "embassy/" + f)
];
const hashes = new Map();

async function hashOf(path) {
  if (!hashes.has(path)) {
    hashes.set(path, readFile(join(root, path)).then(b => createHash("sha1").update(b).digest("hex").slice(0, 8)).catch(() => null));
  }
  return hashes.get(path);
}

let changed = 0;
for (const page of pages) {
  const html = await readFile(join(root, page), "utf8");
  let out = html;
  for (const m of html.matchAll(/(["'])(\/(?:css|js|admin)\/[^"'?]+\.(?:css|js))\?v=[0-9a-f]+\1/g)) {
    const h = await hashOf(m[2].slice(1));
    if (h) out = out.replace(m[0], `${m[1]}${m[2]}?v=${h}${m[1]}`);
  }
  if (out !== html) {
    await writeFile(join(root, page), out);
    changed++;
  }
}
console.log(`Stamped ${changed} page${changed === 1 ? "" : "s"}`);

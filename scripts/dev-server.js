import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const port = Number(process.env.PORT) || 3000;

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2"
};

const routes = new Map();
const vercel = JSON.parse(await readFile(join(root, "vercel.json"), "utf8"));
const csp = vercel.headers.flatMap(h => h.headers).find(h => h.key === "Content-Security-Policy").value.replace(" upgrade-insecure-requests", "");
const pyTarget = process.env.PY_API || "http://127.0.0.1:8000";

async function proxyPy(req, res, url) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = {};
  for (const k of ["content-type", "authorization", "accept"]) if (req.headers[k]) headers[k] = req.headers[k];
  try {
    const r = await fetch(pyTarget + "/api" + url.pathname.slice(3) + url.search, {
      method: req.method,
      headers,
      body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks)
    });
    const out = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { "Content-Type": r.headers.get("content-type") ?? "application/json" });
    res.end(out);
  } catch {
    res.writeHead(502, { "Content-Type": "application/json" });
    res.end('{"detail":{"code":"offline"}}');
  }
}

async function apiHandler(name) {
  if (!routes.has(name)) {
    routes.set(name, import(new URL(`../api/${name}.js`, import.meta.url).href).then(m => m.default).catch(() => null));
  }
  return routes.get(name);
}

async function fileFor(pathname) {
  const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[\/\\])+/, "");
  if (/(^|[\/\\])(\.|node_modules|server|scripts|db|test)/.test(clean)) return null;
  const tries = clean.endsWith("/") ? [clean + "index.html"] : [clean, clean + ".html", clean + "/index.html"];
  for (const t of tries) {
    const p = join(root, t);
    try {
      if ((await stat(p)).isFile()) return p;
    } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname.startsWith("/py/")) return proxyPy(req, res, url);
  if (url.pathname.startsWith("/api/")) {
    const handler = await apiHandler(url.pathname.slice(5).replace(/\/$/, ""));
    if (!handler) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end('{"error":"not_found"}');
    }
    req.query = Object.fromEntries(url.searchParams);
    return handler(req, res);
  }
  const file = await fileFor(url.pathname);
  if (!file) {
    res.writeHead(404, { "Content-Type": types[".html"] });
    return res.end(await readFile(join(root, "404.html")));
  }
  res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream", "Content-Security-Policy": csp });
  res.end(await readFile(file));
}).listen(port, () => {
  console.log(`Probashi Shield running at http://localhost:${port}`);
  console.log(process.env.DATABASE_URL ? "Using DATABASE_URL" : "No DATABASE_URL set, using a local PGlite database with the sample agency rows");
});

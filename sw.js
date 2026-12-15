const PAGES = "ps-pages-v5";
const ASSETS = "ps-assets-v5";
const CORE = ["/", "/learn", "/tracker", "/cost-check", "/scan-offer", "/check-agent", "/vault", "/report", "/about", "/embassies"];
const DATA = ["/fonts/hind-siliguri-400.woff2", "/fonts/hind-siliguri-600.woff2", "/fonts/source-sans-3.woff2", "/data/risk-rules.json", "/data/risk-model.json", "/data/embassies.json", "/manifest.webmanifest", "/favicon.svg", "/logo.svg", "/icon-192.png"];

async function precache() {
  const pages = await caches.open(PAGES);
  const assets = await caches.open(ASSETS);
  const found = new Set(DATA);
  await Promise.all(CORE.map(async path => {
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) return;
    const html = await res.clone().text();
    for (const m of html.matchAll(/(?:src|href)="(\/(?:css|js)\/[^"]+)"/g)) found.add(m[1]);
    await pages.put(path, res);
  }));
  await Promise.all([...found].map(url => assets.add(url).catch(() => {})));
}

self.addEventListener("install", event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== PAGES && k !== ASSETS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function page(path) {
  return path.replace(/\.html$/, "").replace(/\/$/, "") || "/";
}

async function fromNetworkFirst(request) {
  const cache = await caches.open(PAGES);
  const key = page(new URL(request.url).pathname);
  try {
    const res = await fetch(request);
    if (res.ok && res.type === "basic") cache.put(key, res.clone());
    return res;
  } catch {
    return (await cache.match(key)) || (await cache.match("/learn")) || Response.error();
  }
}

async function fromCacheFirst(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.status === 200) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  const fresh = fetch(request).then(res => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  }).catch(() => hit);
  return hit || fresh;
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/py/") || url.pathname.startsWith("/admin")) return;
  if (request.headers.has("range")) return;
  if (request.mode === "navigate") {
    event.respondWith(fromNetworkFirst(request));
    return;
  }
  if (/^\/(css|js|vendor|audio|fonts)\//.test(url.pathname)) {
    event.respondWith(fromCacheFirst(request));
    return;
  }
  if (/^\/data\/|\.(svg|png|webp|avif|webmanifest)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

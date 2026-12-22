import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://probashi-shield-bd.vercel.app";
const read = f => readFile(root + f, "utf8");
const country = (await readdir(root + "embassy")).filter(f => f.endsWith(".html")).map(f => "embassy/" + f);
const open = ["index.html", "safe-check.html", "check-agent.html", "cost-check.html", "scan-offer.html", "tracker.html", "vault.html", "report.html", "learn.html", "agents.html", "embassies.html", "about.html", "pricing.html", "impact.html", ...country];

function blocks(html) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
}

test("every sitemap address has a page behind it", async () => {
  const xml = await read("sitemap.xml");
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(urls.length >= 70);
  for (const u of urls) {
    const path = u.slice(SITE.length).replace(/^\//, "") || "index";
    await assert.doesNotReject(readFile(root + path + ".html"), u);
  }
  for (const c of country) assert.ok(urls.includes(`${SITE}/${c.slice(0, -5)}`), c);
});

test("each open page has one h1, a description, a matching canonical and valid structured data", async () => {
  for (const f of open) {
    const html = await read(f);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, f);
    assert.match(html, /<meta name="description" content="[^"]{60,}"/, f);
    const want = f === "index.html" ? SITE + "/" : `${SITE}/${f.slice(0, -5)}`;
    assert.ok(html.includes(`<link rel="canonical" href="${want}">`), f);
    assert.doesNotThrow(() => blocks(html), f);
  }
});

test("pages with questions show them and give the same ones to search engines", async () => {
  const faq = JSON.parse(await read("data/faq.json")).pages;
  for (const [f, qs] of Object.entries(faq)) {
    const html = await read(f);
    const ld = blocks(html).find(b => b["@type"] === "FAQPage");
    assert.ok(ld, f);
    assert.equal(ld.mainEntity.length, qs.length, f);
    for (const q of qs) assert.ok(html.includes(`<summary data-en=`) && html.includes(q[0]), `${f}: ${q[0]}`);
  }
});

test("the learn page shows its guides before any script runs", async () => {
  const html = await read("learn.html");
  assert.ok((html.match(/class="card tutorial"/g) || []).length >= 6);
  assert.ok((html.match(/<details class="acc">/g) || []).length >= 9);
});

test("country pages use natural Bangla and real phone links", async () => {
  const sa = await read("embassy/saudi-arabia.html");
  assert.ok(sa.includes("<h1") && sa.includes("সৌদি আরবে বাংলাদেশ দূতাবাস"));
  assert.ok(sa.includes('href="tel:'));
  const my = await read("embassy/malaysia.html");
  assert.ok(my.includes("মালয়েশিয়ায় বাংলাদেশ"));
  const ind = await read("embassy/india.html");
  assert.ok(ind.includes("ভারতে বাংলাদেশ") && ind.includes("বাংলাদেশে ভারতের দূতাবাস"));
  for (const f of country) assert.ok(!/-এর এর|ঃ -|>-<|undefined|null/.test(await read(f)), f);
});

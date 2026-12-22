import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://probashi-shield-bd.vercel.app";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = s => String(s).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const faq = JSON.parse(await readFile(root + "data/faq.json", "utf8")).pages;

function between(html, a, b, inner, before) {
  const i = html.indexOf(a), j = html.indexOf(b);
  if (i >= 0 && j > i) return html.slice(0, i + a.length) + inner + html.slice(j);
  const k = html.lastIndexOf(before);
  if (k < 0) throw new Error("no place for " + a);
  return html.slice(0, k) + a + inner + b + "\n" + html.slice(k);
}

const ld = qs => `<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "bn",
  mainEntity: qs.map(q => ({ "@type": "Question", name: plain(q[0]), acceptedAnswer: { "@type": "Answer", text: plain(q[2]) } }))
})}</script>`;

async function learnData() {
  const src = await readFile(root + "js/p/learn.js", "utf8");
  const body = src.slice(src.indexOf("var G ="), src.indexOf("var wrapG"));
  const box = {};
  vm.runInNewContext(body + ";out.G=G;out.GL=GL;out.FQ=FQ;", { out: box });
  return box;
}

let n = 0;
for (const [page, qs] of Object.entries(faq)) {
  let html = await readFile(root + page, "utf8");
  const sec = `\n<section class="block faqb"><div class="wrap"><section class="faq" aria-labelledby="faq-${page.replace(/\W/g, "")}"><h2 id="faq-${page.replace(/\W/g, "")}" data-en="Common questions">সাধারণ প্রশ্ন</h2>\n${qs.map(([q, qe, a, ae]) => `<details><summary data-en="${esc(qe)}">${esc(q)}</summary><p data-en="${esc(ae)}">${esc(a)}</p></details>`).join("\n")}\n</section></div></section>\n`;
  html = between(html, "<!--faq-->", "<!--/faq-->", sec, "</main>");
  html = between(html, "<!--faq-ld-->", "<!--/faq-ld-->", ld(qs), "</head>");
  await writeFile(root + page, html);
  n++;
}

const emb = JSON.parse(await readFile(root + "data/embassies.json", "utf8"));
const names = JSON.parse(await readFile(root + "data/countries.json", "utf8")).countries;
const TOP = ["SA", "MY", "AE", "QA", "OM", "KW", "SG", "BH", "JO", "LB", "IT", "GB", "JP", "KR", "IN"].filter(i => emb.pages?.[i]);
const chips = `\n<section class="block topc"><div class="wrap"><h2 data-en="Bangladesh embassy numbers by country">দেশভিত্তিক বাংলাদেশ দূতাবাসের নম্বর</h2><p class="muted" data-en="Phone, emergency number and address of the Bangladesh mission in the countries most people go to for work.">যেসব দেশে সবচেয়ে বেশি মানুষ কাজে যান, সেখানকার বাংলাদেশ মিশনের ফোন, জরুরি নম্বর ও ঠিকানা।</p><div class="chips">${TOP.map(i => `<a class="chip" href="/embassy/${emb.pages[i]}" data-en="${esc(names[i].en)}">${esc(names[i].bn)}</a>`).join("")}<a class="chip" href="/embassies" data-en="All countries">সব দেশ</a></div></div></section>\n`;
let home = await readFile(root + "index.html", "utf8");
home = between(home, "<!--topc-->", "<!--/topc-->", chips, "<!--faq-->");
await writeFile(root + "index.html", home);

const L = await learnData();
let learn = await readFile(root + "learn.html", "utf8");
const guides = L.G.map(g => `<article class="card tutorial"><div><h3 data-en="${esc(g.t[1])}">${esc(g.t[0])}</h3><ol class="steps" style="gap:8px">${g.s.map(x => `<li style="min-height:0;padding-top:10px;padding-bottom:10px" data-en="${esc(x[1])}">${esc(x[0])}</li>`).join("")}</ol><div class="story ex"><b data-en="A real example">বাস্তব উদাহরণ</b><p data-en="${esc(x2(g.ex[1]))}">${esc(x2(g.ex[0]))}</p></div></div></article>`).join("");
function x2(s) { return plain(s); }
const acc = rows => rows.map(x => `<details class="acc"><summary data-en="${esc(plain(x[1]))}">${esc(plain(x[0]))}</summary><div class="body" data-en="${esc(plain(x[3]))}">${esc(plain(x[2]))}</div></details>`).join("");
learn = learn.replace(/<div id="guides"([^>]*)>[\s\S]*?<\/div>\n\n  <h2 id="glossary"/, `<div id="guides"$1>${guides}</div>\n\n  <h2 id="glossary"`);
learn = learn.replace(/<div id="gloss">[\s\S]*?<\/div>\n\n  <h2 id="faq-h"/, `<div id="gloss">${acc(L.GL)}</div>\n\n  <h2 id="faq-h"`);
learn = learn.replace(/<div id="faq">[\s\S]*?<\/div>\n<\/div>\n<\/section>/, `<div id="faq">${acc(L.FQ)}</div>\n</div>\n</section>`);
learn = between(learn, "<!--faq-ld-->", "<!--/faq-ld-->", ld(L.FQ.map(x => [x[0], x[1], x[2], x[3]])), "</head>");
await writeFile(root + "learn.html", learn);

const today = new Date().toISOString().slice(0, 10);
const old = await readFile(root + "sitemap.xml", "utf8");
const base = [...old.matchAll(/<url><loc>([^<]+)<\/loc>.*?<changefreq>(\w+)<\/changefreq><priority>([\d.]+)<\/priority><\/url>/g)]
  .filter(m => !m[1].includes("/embassy/")).map(m => [m[1], m[2], m[3]]);
const countries = (await readdir(root + "embassy")).filter(f => f.endsWith(".html")).sort()
  .map(f => [`${SITE}/embassy/${f.slice(0, -5)}`, "monthly", "0.6"]);
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...base, ...countries].map(([u, f, p]) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod><changefreq>${f}</changefreq><priority>${p}</priority></url>`).join("\n")}\n</urlset>\n`;
await writeFile(root + "sitemap.xml", xml);
console.log(`FAQ on ${n} pages, learn page prerendered, sitemap has ${base.length + countries.length} pages`);

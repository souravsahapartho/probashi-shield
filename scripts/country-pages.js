import { readFile, writeFile, readdir, unlink, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SITE = "https://probashi-shield-bd.vercel.app";
const dataPath = root + "data/embassies.json";
const d = JSON.parse(await readFile(dataPath, "utf8"));
const names = JSON.parse(await readFile(root + "data/countries.json", "utf8")).countries;
const costs = JSON.parse(await readFile(root + "data/cost-references.json", "utf8"));
const shell = await readFile(root + "embassies.html", "utf8");

const VOWEL = /[\u0985-\u0994\u09be-\u09cc]$/;
const of = n => n + (VOWEL.test(n) ? "র" : "ের");
const at = n => n.endsWith("া") ? n + "য়" : n + (VOWEL.test(n) ? "তে" : "ে");
const digits = s => String(s).replace(/\d/g, x => "০১২৩৪৫৬৭৮৯"[x]);
const money = n => digits(n.toLocaleString("en-IN"));
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tel = p => p.replace(/[^\d+]/g, "");
const slugOf = en => en.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const TYPE = { emb: ["দূতাবাস", "Embassy"], hc: ["হাইকমিশন", "High Commission"], dhc: ["ডেপুটি হাইকমিশন", "Deputy High Commission"], ahc: ["সহকারী হাইকমিশন", "Assistant High Commission"], cg: ["কনস্যুলেট জেনারেল", "Consulate General"], con: ["কনস্যুলেট", "Consulate"], pm: ["স্থায়ী মিশন", "Permanent Mission"], visa: ["ভিসা আবেদন কেন্দ্র", "Visa application centre"] };
const lab = (bn, en) => `<span data-en="${esc(en)}">${bn}</span>`;
const phones = a => a.map(p => `<a href="tel:${tel(p)}" dir="ltr">${esc(p)}</a>`).join(", ");
const mails = a => a.map(m => `<a href="mailto:${esc(m)}">${esc(m)}</a>`).join(", ");

const missions = {}, home = {};
for (const m of d.missions) (missions[m.iso] ||= []).push(m);
for (const m of d.inbd || []) (home[m.iso] ||= []).push(m);
const isos = Object.keys(missions).filter(i => names[i]).sort((a, b) => names[a].bn.localeCompare(names[b].bn, "bn"));
const pages = {};
for (const iso of isos) pages[iso] = slugOf(names[iso].en);

function card(m) {
  const r = [];
  if (m.address) r.push(`<li>${lab("ঠিকানা", "Address")}: ${esc(m.address)}</li>`);
  if (m.phones?.length) r.push(`<li>${lab("ফোন", "Phone")}: ${phones(m.phones)}</li>`);
  if (m.emergency) r.push(`<li>${lab("জরুরি নম্বর", "Emergency")}: ${phones([m.emergency])}</li>`);
  if (m.emails?.length) r.push(`<li>${lab("ইমেইল", "Email")}: ${mails(m.emails)}</li>`);
  if (m.hoursBn) r.push(`<li>${lab("অফিসের সময়", "Office hours")}: <span data-en="${esc(m.hours || m.hoursBn)}">${esc(m.hoursBn)}</span></li>`);
  if (m.web) r.push(`<li>${lab("ওয়েবসাইট", "Website")}: <a href="${esc(m.web)}" target="_blank" rel="noopener noreferrer">${esc(m.web.replace(/^https?:\/\//, ""))}</a></li>`);
  if (m.labour?.phones?.length) r.push(`<li>${lab("শ্রম উইং ফোন", "Labour wing phone")}: ${phones(m.labour.phones)}</li>`);
  if (m.labour?.emails?.length) r.push(`<li>${lab("শ্রম উইং ইমেইল", "Labour wing email")}: ${mails(m.labour.emails)}</li>`);
  if (!r.length) r.push(`<li>${lab("ঠিকানা ও ফোন এখনো যাচাই করা যায়নি। প্রবাসবন্ধু কল সেন্টারে জেনে নিন।", "Address and phone not confirmed yet. Ask the Probashi Bondhu call centre.")}</li>`);
  const [tb, te] = TYPE[m.type] || [m.type, m.type];
  return `<article class="card emb"><div class="etop"><span class="etype" data-en="${te}">${tb}</span><span class="ecity" data-en="${esc(m.city)}">${esc(m.cityBn)}</span></div><h3 data-en="${esc(m.name)}">${esc(m.nameBn)}</h3><ul class="elines">${r.join("")}</ul></article>`;
}

function office(m) {
  const a = { "@type": "GovernmentOffice", name: m.name, alternateName: m.nameBn };
  if (m.address) a.address = m.address;
  if (m.phones?.length) a.telephone = m.phones[0];
  if (m.emails?.length) a.email = m.emails[0];
  if (m.web) a.url = m.web;
  return a;
}

const head = shell.slice(0, shell.indexOf("<head>") + 6);
const headEnd = shell.indexOf("</head>");
const headInner = shell.slice(shell.indexOf("<head>") + 6, headEnd);
const keep = headInner.split("\n").filter(l => /charset|viewport|robots|theme-color|rel="icon"|apple-touch|manifest|preload|theme\.js|style\.css|og:type|og:site_name|og:image|og:locale|twitter:card|twitter:image/.test(l)).join("\n");
const header = shell.slice(shell.indexOf("<noscript>"), shell.indexOf("<main id=\"main\">"));
const tail = shell.slice(shell.indexOf("</main>") + 7).replace(/<script src="\/js\/p\/embassies\.js[^"]*"><\/script>/, '<script src="/js/p/country.js?v=0"></script>');
const hot = shell.split("\n").find(l => l.includes('class="ehot"')).trim();

let made = 0;
for (const iso of isos) {
  const c = names[iso], bn = c.bn, en = c.en, slug = pages[iso], url = `${SITE}/embassy/${slug}`;
  const ms = missions[iso], hs = home[iso] || [];
  const main = ms[0];
  const cost = costs.find(x => x.country_key === iso.toLowerCase());
  const title = `${at(bn)} বাংলাদেশ দূতাবাস: ঠিকানা, ফোন ও জরুরি নম্বর | প্রবাসী শিল্ড`;
  const titleEn = `Bangladesh embassy in ${en}: address, phone and emergency number | Probashi Shield`;
  const cities = [...new Set(ms.map(m => m.cityBn))].join(", ");
  const desc = `${at(bn)} বাংলাদেশের ${digits(ms.length)}টি মিশন (${cities}) এর ঠিকানা, ফোন, জরুরি নম্বর, ইমেইল ও অফিসের সময়${hs.length ? `, সাথে বাংলাদেশে ${of(bn)} দূতাবাস ও ভিসা অফিস` : ""}। বিপদে পড়লে কাকে ফোন করবেন, এক পাতায়।`;

  const faq = [];
  const firstPhone = ms.find(m => m.emergency || m.phones?.length);
  if (firstPhone) {
    const num = firstPhone.emergency || firstPhone.phones[0];
    faq.push([`${at(bn)} বিপদে পড়লে কোন নম্বরে ফোন করব?`, `Who do I call if I am in trouble in ${en}?`,
      `${firstPhone.nameBn}-এর ${firstPhone.emergency ? "জরুরি নম্বর" : "ফোন"} ${num}। বিদেশ থেকে প্রবাসবন্ধু কল সেন্টারের নম্বর ${d.hotline.abroad}, দেশ থেকে ${d.hotline.local}। দূতাবাসের সাহায্যের জন্য কোনো টাকা লাগে না।`,
      `Call ${firstPhone.name} on ${num}. From abroad the Probashi Bondhu call centre is ${d.hotline.abroad}, and from Bangladesh it is ${d.hotline.local}. Embassy help is free.`]);
  }
  faq.push([`${at(bn)} বাংলাদেশের কয়টি দূতাবাস বা মিশন আছে?`, `How many Bangladesh missions are in ${en}?`,
    `${digits(ms.length)}টি: ${ms.map(m => m.nameBn).join(", ")}।`,
    `${ms.length}: ${ms.map(m => m.name).join(", ")}.`]);
  const hours = ms.find(m => m.hoursBn);
  if (hours) faq.push([`${hours.nameBn} কখন খোলা থাকে?`, `When is ${hours.name} open?`, `${hours.hoursBn}। যাওয়ার আগে ফোন করে নিশ্চিত হয়ে নিন।`, `${hours.hours || hours.hoursBn}. Please call before you go.`]);
  if (hs.length) faq.push([`বাংলাদেশে ${of(bn)} দূতাবাস বা ভিসা অফিস কোথায়?`, `Where is the ${en} embassy or visa office in Bangladesh?`,
    hs.slice(0, 4).map(m => `${m.nameBn}${m.address ? ": " + m.address : ""}`).join("। ") + "।",
    hs.slice(0, 4).map(m => `${m.name}${m.address ? ": " + m.address : ""}`).join(". ") + "."]);
  if (cost) faq.push([`${bn} যেতে সরকার-নির্ধারিত সর্বোচ্চ খরচ কত?`, `What is the official maximum cost to go to ${en}?`,
    `${cost.source}${cost.source_year ? ` (${digits(cost.source_year)})` : ""} অনুযায়ী সর্বোচ্চ ${money(cost.max_cost_bdt)} টাকা। এজেন্ট বেশি চাইলে খরচ যাচাই টুলে মিলিয়ে দেখুন।`,
    `${cost.source}${cost.source_year ? ` (${cost.source_year})` : ""} sets the maximum at ${cost.max_cost_bdt.toLocaleString("en-IN")} BDT. If an agent asks for more, compare it on the cost check tool.`]);

  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Probashi Shield", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "বিদেশে বাংলাদেশ দূতাবাস", item: SITE + "/embassies" },
      { "@type": "ListItem", position: 3, name: `${at(bn)} বাংলাদেশ দূতাবাস`, item: url }] },
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "bn", mainEntity: faq.map(([q, , a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "ItemList", name: `Bangladesh missions in ${en}`, itemListElement: ms.map((m, i) => ({ "@type": "ListItem", position: i + 1, item: office(m) })) }
  ].map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n");

  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`
  ].join("\n");

  const near = isos.filter(i => i !== iso && d.regions[i] && d.regions[i] === d.regions[iso]).slice(0, 8);
  const body = `<main id="main">
<section class="block">
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/" data-en="Home">হোম</a><span aria-hidden="true">/</span><a href="/embassies" data-en="Embassies">দূতাবাস</a><span aria-hidden="true">/</span><span aria-current="page" data-en="${esc(en)}">${esc(bn)}</span></nav>
<h1 data-en="Bangladesh embassy in ${esc(en)}: address, phone and emergency number">${esc(at(bn))} বাংলাদেশ দূতাবাস: ঠিকানা, ফোন ও জরুরি নম্বর</h1>
<p class="muted elead" data-en="${esc(`Every Bangladesh mission in ${en}, with phone, emergency number, email and hours. Calling the embassy is free, and it never asks for money to help you.`)}">${esc(`${at(bn)} বাংলাদেশের প্রতিটি মিশনের ফোন, জরুরি নম্বর, ইমেইল ও অফিসের সময় এক পাতায়। দূতাবাসে ফোন করতে বা সাহায্য পেতে কোনো টাকা লাগে না।`)}</p>
${hot}
<div class="cacts"><button type="button" class="btn sm" id="cSave" data-en="Save numbers to phone">নম্বরগুলো ফোনে সেভ করুন</button><button type="button" class="btn sm alt" id="cShare" data-en="Share this page">শেয়ার করুন</button><button type="button" class="btn sm alt" id="cPrint" data-en="Print emergency card">জরুরি কার্ড প্রিন্ট</button></div>
<script type="application/json" id="cdata">${JSON.stringify({ bn, en, slug, hotline: d.hotline, missions: ms.map(m => ({ name: m.name, nameBn: m.nameBn, city: m.city, phones: m.phones || [], emergency: m.emergency || "", emails: m.emails || [], address: m.address || "", web: m.web || "" })) }).replace(/</g, "\\u003c")}</script>
<h2 class="esec" data-en="Bangladesh missions in ${esc(en)}">${esc(at(bn))} বাংলাদেশ মিশন</h2>
<div class="egrid">${ms.map(card).join("")}</div>
${hs.length ? `<h2 class="esec" data-en="${esc(en)} embassy and offices in Bangladesh">বাংলাদেশে ${esc(of(bn))} দূতাবাস ও অফিস</h2>\n<div class="egrid">${hs.map(card).join("")}</div>` : ""}
${cost ? `<div class="panel ecost"><div class="pb"><h2 data-en="Official maximum cost to go to ${esc(en)}">${esc(bn)} যাওয়ার সর্বোচ্চ খরচ</h2><p><b>${money(cost.max_cost_bdt)} <span data-en="BDT">টাকা</span></b> <span class="small muted">(${esc(cost.source)}${cost.source_year ? ", " + digits(cost.source_year) : ""})</span></p><a class="btn sm" href="/cost-check" data-en="Check what your agent asks">এজেন্টের চাওয়া টাকা মিলিয়ে দেখুন</a></div></div>` : ""}
<section class="faq" aria-labelledby="faqh"><h2 id="faqh" data-en="Common questions">সাধারণ প্রশ্ন</h2>
${faq.map(([q, qe, a, ae]) => `<details><summary data-en="${esc(qe)}">${esc(q)}</summary><p data-en="${esc(ae)}">${esc(a)}</p></details>`).join("\n")}
</section>
${near.length ? `<nav class="enear" aria-label="Nearby countries"><h2 data-en="Nearby countries">কাছের দেশ</h2><div class="chips">${near.map(i => `<a class="chip" href="/embassy/${pages[i]}" data-en="${esc(names[i].en)}">${esc(names[i].bn)}</a>`).join("")}</div></nav>` : ""}
<p class="small muted" data-en="Details checked on ${d.checked}. Phone numbers can change, so please call before you go. Full list on the embassies page.">তথ্য যাচাই: ${digits(d.checked)}। নম্বর বদলাতে পারে, যাওয়ার আগে ফোন করে নিন। <a href="/embassies#c-${iso}">সব দেশের তালিকা</a></p>
</div>
</section>
</main>`;

  const html = `${head}\n${keep.replace(/<link rel="preload"/, meta + "\n<link rel=\"preload\"")}\n${ld}\n</head>\n<body data-page="country" data-title-bn="${esc(title)}" data-title-en="${esc(titleEn)}">\n${header}${body}${tail}`;
  await writeFile(`${root}embassy/${slug}.html`, html);
  made++;
}

await mkdir(root + "embassy", { recursive: true });
const want = new Set(Object.values(pages).map(s => s + ".html"));
for (const f of await readdir(root + "embassy")) if (!want.has(f)) await unlink(root + "embassy/" + f);
d.pages = pages;
await writeFile(dataPath, JSON.stringify(d, null, 1) + "\n");
console.log(`Made ${made} country pages`);

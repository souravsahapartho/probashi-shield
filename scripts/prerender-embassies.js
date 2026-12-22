import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const d = JSON.parse(await readFile(root + "data/embassies.json", "utf8"));
const page = root + "embassies.html";
const html = await readFile(page, "utf8");
const FIX = { BH: "বাহরাইন", GR: "গ্রিস", JO: "জর্ডান", MM: "মিয়ানমার" };
const ibn = new Intl.DisplayNames(["bn"], { type: "region" });
const ien = new Intl.DisplayNames(["en"], { type: "region" });
const bn = { of: iso => FIX[iso] || ibn.of(iso) };
const en = { of: iso => (iso === "MM" ? "Myanmar" : ien.of(iso)) };
const of = n => n + (/[\u0985-\u0994\u09be-\u09cc]$/.test(n) ? "র" : "ের");
const TYPE = { emb: "দূতাবাস", hc: "হাইকমিশন", dhc: "ডেপুটি হাইকমিশন", ahc: "সহকারী হাইকমিশন", cg: "কনস্যুলেট জেনারেল", con: "কনস্যুলেট", pm: "স্থায়ী মিশন", visa: "ভিসা আবেদন কেন্দ্র" };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tel = p => p.replace(/[^\d+]/g, "");
const phones = a => a.map(p => `<a href="tel:${tel(p)}" dir="ltr">${esc(p)}</a>`).join(", ");
const mails = a => a.map(m => `<a href="mailto:${esc(m)}">${esc(m)}</a>`).join(", ");

const groups = {}, bd = {};
for (const m of d.missions) (groups[m.iso] ||= []).push(m);
for (const m of d.inbd || []) (bd[m.iso] ||= []).push(m);
const isos = Object.keys(groups).sort((a, b) => bn.of(a).localeCompare(bn.of(b), "bn"));

const body = isos.map(iso => {
  const card = m => {
    const rows = [];
    if (m.address) rows.push(`<li>ঠিকানা: ${esc(m.address)}</li>`);
    if (m.phones) rows.push(`<li>ফোন: ${phones(m.phones)}</li>`);
    if (m.emergency) rows.push(`<li>জরুরি নম্বর: ${phones([m.emergency])}</li>`);
    if (m.emails) rows.push(`<li>ইমেইল: ${mails(m.emails)}</li>`);
    if (m.hoursBn) rows.push(`<li>অফিসের সময়: ${esc(m.hoursBn)}</li>`);
    if (m.web) rows.push(`<li>ওয়েবসাইট: <a href="${esc(m.web)}" target="_blank" rel="noopener noreferrer">${esc(m.web.replace(/^https?:\/\//, ""))}</a></li>`);
    if (m.labour) {
      if (m.labour.phones.length) rows.push(`<li>শ্রম উইং ফোন: ${phones(m.labour.phones)}</li>`);
      if (m.labour.emails.length) rows.push(`<li>শ্রম উইং ইমেইল: ${mails(m.labour.emails)}</li>`);
    }
    if (!rows.length) rows.push("<li>ঠিকানা ও ফোন এখনো যাচাই করা যায়নি।</li>");
    return `<article class="card emb"><div class="etop"><span class="etype">${TYPE[m.type]}</span><span class="ecity">${esc(m.cityBn)}</span></div><h3>${esc(m.nameBn)}</h3><p class="een" lang="en">${esc(m.name)}</p><ul class="elines">${rows.join("")}</ul></article>`;
  };
  const cards = groups[iso].map(card).join("");
  const home = bd[iso] ? `<div class="ebd"><h3 class="ebdh">বাংলাদেশে ${esc(of(bn.of(iso)))} দূতাবাস ও অফিস</h3><div class="egrid">${bd[iso].map(card).join("")}</div></div>` : "";
  return `<section class="ec" id="c-${iso}"><h2><span>${esc(bn.of(iso))}</span><small lang="en">${esc(en.of(iso))}</small>${d.pages?.[iso] ? `<a class="emore" href="/embassy/${d.pages[iso]}">পুরো পাতা</a>` : ""}</h2><div class="egrid">${cards}</div>${home}</section>`;
}).join("\n");

const start = '<div id="elist">', end = "</div><!--/elist-->";
const a = html.indexOf(start), b = html.indexOf(end);
if (a < 0 || b < 0) throw new Error("elist markers not found");
await writeFile(page, html.slice(0, a + start.length) + "\n" + body + "\n" + html.slice(b));
console.log(`Prerendered ${isos.length} countries, ${d.missions.length} missions, ${(d.inbd || []).length} offices in Bangladesh`);

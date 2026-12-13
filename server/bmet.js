import { normalizeName, normalizeStatus, parseOepDate, parseRl } from "./text.js";

export const OEP_SOURCE = "BMET Overseas Employment Platform";
export const OEP_URL = "https://www.oep.gov.bd/agencies";

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => entities[n.toLowerCase()] ?? m);
}

function cellText(html) {
  return decode(html.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function rowsOf(html) {
  const rows = [];
  for (const tr of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<t([dh])\b[^>]*>([\s\S]*?)<\/t\1>/gi)].map(c => cellText(c[2]));
    if (cells.length) rows.push(cells);
  }
  return rows;
}

const headerKeys = {
  license_no: /licen[cs]e\s*no/i,
  agent_name: /agent\s*name|agency\s*name/i,
  address: /address/i,
  office_phone: /phone/i,
  license_status: /status/i,
  license_validity_date: /validity|valid/i
};

function mapHeader(cells) {
  const map = {};
  cells.forEach((c, i) => {
    for (const [key, re] of Object.entries(headerKeys)) {
      if (map[key] === undefined && re.test(c)) {
        map[key] = i;
        break;
      }
    }
  });
  return map.license_no !== undefined && map.agent_name !== undefined ? map : null;
}

export function parseOepHtml(html) {
  const tables = [...html.matchAll(/<table\b[\s\S]*?<\/table>/gi)].map(m => m[0]);
  for (const table of tables) {
    const rows = rowsOf(table);
    const headerIndex = rows.findIndex(r => mapHeader(r));
    if (headerIndex < 0) continue;
    const map = mapHeader(rows[headerIndex]);
    return rows.slice(headerIndex + 1).map(r => {
      const rec = {};
      for (const [key, i] of Object.entries(map)) rec[key] = r[i] ?? "";
      return rec;
    });
  }
  return [];
}

export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(v => v !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(v => v !== "")) rows.push(row);
  if (!rows.length) return [];
  const [head, ...body] = rows;
  const keys = head.map(h => h.trim().replace(/^﻿/, ""));
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

export function toAgency(rec) {
  const rl = parseRl(rec.license_no);
  const name = String(rec.agent_name ?? "").trim();
  if (!rl || !name) return null;
  return {
    rl_no: rl.code,
    rl_number: rl.number,
    name,
    name_search: normalizeName(name),
    address: String(rec.address ?? "").trim() || null,
    phone: String(rec.office_phone ?? "").trim() || null,
    licence_status: normalizeStatus(rec.license_status),
    valid_until: parseOepDate(rec.license_validity_date)
  };
}

const columns = ["rl_no", "rl_number", "name", "name_search", "address", "phone", "licence_status", "valid_until", "source", "source_url", "imported_at"];

export async function importAgencies(db, records, { source = OEP_SOURCE, sourceUrl = OEP_URL, partial = false, note = null, importedAt = new Date() } = {}) {
  const [run] = await db.query(
    "insert into import_runs (source, source_url, rows_read, partial, note) values ($1, $2, $3, $4, $5) returning id",
    [source, sourceUrl, records.length, partial, note]
  );
  const seen = new Map();
  let skipped = 0;
  for (const rec of records) {
    const a = toAgency(rec);
    if (!a) { skipped++; continue; }
    seen.set(a.rl_no, a);
  }
  const agencies = [...seen.values()];
  const stamp = importedAt.toISOString();
  for (let i = 0; i < agencies.length; i += 200) {
    const batch = agencies.slice(i, i + 200);
    const params = [];
    const values = batch.map(a => {
      const row = [a.rl_no, a.rl_number, a.name, a.name_search, a.address, a.phone, a.licence_status, a.valid_until, source, sourceUrl, stamp];
      const start = params.length;
      params.push(...row);
      return "(" + row.map((_, j) => "$" + (start + j + 1)).join(", ") + ")";
    });
    await db.query(
      `insert into agencies (${columns.join(", ")}) values ${values.join(", ")}
       on conflict (rl_no) do update set
         rl_number = excluded.rl_number, name = excluded.name, name_search = excluded.name_search,
         address = excluded.address, phone = excluded.phone, licence_status = excluded.licence_status,
         valid_until = excluded.valid_until, source = excluded.source, source_url = excluded.source_url,
         imported_at = excluded.imported_at, updated_at = now()`,
      params
    );
  }
  await db.query(
    "update import_runs set rows_upserted = $2, rows_skipped = $3, finished_at = now() where id = $1",
    [run.id, agencies.length, skipped]
  );
  return { runId: run.id, read: records.length, upserted: agencies.length, skipped };
}

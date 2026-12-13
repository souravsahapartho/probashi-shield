import { normalizeName, parseRl } from "./text.js";

const fields = `a.rl_no, a.name, a.address, a.phone, a.licence_status, a.valid_until::text as valid_until, a.source, a.source_url, a.imported_at,
  (select count(*)::int from reports r where r.agency_rl = a.rl_no and r.status = 'confirmed') as confirmed_reports`;

function dhakaDate(d) {
  return new Date(d.getTime() + 6 * 3600 * 1000).toISOString().slice(0, 10);
}

function shape(row, today) {
  const valid = row.valid_until || null;
  const lapsed = valid ? valid < dhakaDate(today) : false;
  return {
    rlNo: row.rl_no,
    name: row.name,
    address: row.address,
    phone: row.phone,
    licenceStatus: row.licence_status,
    validUntil: valid,
    validityLapsed: lapsed,
    confirmedReports: row.confirmed_reports,
    canUse: row.licence_status === "active" && !lapsed,
    source: { name: row.source, url: row.source_url, importedAt: new Date(row.imported_at).toISOString() }
  };
}

export async function searchAgencies(db, q, { limit = 10, today = new Date() } = {}) {
  const raw = String(q ?? "").trim();
  if (!raw) return { query: raw, by: null, results: [] };
  const rl = parseRl(raw);
  if (rl) {
    const rows = await db.query(`select ${fields} from agencies a where a.rl_number = $1`, [rl.number]);
    return { query: raw, by: "licence", results: rows.map(r => shape(r, today)) };
  }
  const name = normalizeName(raw);
  if (name.length < 2) return { query: raw, by: "name", results: [] };
  const rows = await db.query(
    `select ${fields} from agencies a
     where a.name_search like $1
     order by (a.name_search = $2) desc, (a.name_search like $3) desc, a.name
     limit $4`,
    ["%" + name + "%", name, name + "%", Math.min(Math.max(limit, 1), 25)]
  );
  return { query: raw, by: "name", results: rows.map(r => shape(r, today)) };
}

export async function datasetInfo(db) {
  const [counts] = await db.query(
    `select count(*)::int as total,
       count(*) filter (where licence_status = 'active')::int as active
     from agencies`
  );
  const [last] = await db.query(
    "select source, source_url, rows_upserted, partial, finished_at from import_runs where finished_at is not null order by finished_at desc limit 1"
  );
  return {
    agencies: counts.total,
    active: counts.active,
    lastImport: last
      ? { source: last.source, url: last.source_url, rows: last.rows_upserted, partial: last.partial, at: new Date(last.finished_at).toISOString() }
      : null
  };
}

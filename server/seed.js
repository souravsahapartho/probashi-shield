import { readFile } from "node:fs/promises";
import { importAgencies, parseCsv } from "./bmet.js";

const sampleUrl = new URL("../data/bmet/oep-agencies-sample-2026-12-11.csv", import.meta.url);
const costsUrl = new URL("../data/cost-references.json", import.meta.url);

export async function seedCosts(db) {
  const costs = JSON.parse(await readFile(costsUrl, "utf8"));
  for (const c of costs) {
    await db.query(
      `insert into cost_references (country_key, country_bn, country_en, max_cost_bdt, source, source_year)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (country_key) do update set country_bn = excluded.country_bn, country_en = excluded.country_en,
         max_cost_bdt = excluded.max_cost_bdt, source = excluded.source, source_year = excluded.source_year, updated_at = now()`,
      [c.country_key, c.country_bn, c.country_en, c.max_cost_bdt, c.source, c.source_year]
    );
  }
  return costs.length;
}

export async function seedIfEmpty(db) {
  const [{ n }] = await db.query("select count(*)::int as n from agencies");
  if (n === 0) {
    const records = parseCsv(await readFile(sampleUrl, "utf8"));
    await importAgencies(db, records, {
      partial: true,
      note: "Sample of rows copied from the OEP agency list on 11 Dec 2026",
      importedAt: new Date("2026-12-11T06:33:00Z")
    });
  }
  const [{ c }] = await db.query("select count(*)::int as c from cost_references");
  if (c === 0) await seedCosts(db);
}

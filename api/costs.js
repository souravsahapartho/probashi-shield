import { getDb } from "../server/db.js";
import { fail, onlyMethods, send } from "../server/http.js";

export default async function handler(req, res) {
  if (!onlyMethods(req, res, ["GET"])) return;
  try {
    const db = await getDb();
    const rows = await db.query(
      "select country_key, country_bn, country_en, max_cost_bdt, source, source_year, updated_at from cost_references order by country_en"
    );
    send(res, 200, {
      results: rows.map(r => ({
        key: r.country_key,
        bn: r.country_bn,
        en: r.country_en,
        maxCostBdt: r.max_cost_bdt,
        source: r.source,
        sourceYear: r.source_year
      }))
    }, { "Cache-Control": "public, s-maxage=3600" });
  } catch (err) {
    fail(res, err);
  }
}

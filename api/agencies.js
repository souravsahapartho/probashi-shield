import { getDb } from "../server/db.js";
import { searchAgencies } from "../server/agencies.js";
import { fail, onlyMethods, queryOf, send } from "../server/http.js";

export default async function handler(req, res) {
  if (!onlyMethods(req, res, ["GET"])) return;
  const { q = "", limit } = queryOf(req);
  if (String(q).length > 120) return send(res, 400, { error: "query_too_long" });
  try {
    const db = await getDb();
    const out = await searchAgencies(db, q, { limit: Number(limit) || 10 });
    send(res, 200, out, { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" });
  } catch (err) {
    fail(res, err);
  }
}

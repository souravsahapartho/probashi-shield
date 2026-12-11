import { getDb } from "../server/db.js";
import { datasetInfo } from "../server/agencies.js";
import { fail, onlyMethods, send } from "../server/http.js";

export default async function handler(req, res) {
  if (!onlyMethods(req, res, ["GET"])) return;
  try {
    const db = await getDb();
    const info = await datasetInfo(db);
    send(res, 200, { ok: true, database: db.kind, ...info }, { "Cache-Control": "no-store" });
  } catch (err) {
    fail(res, err);
  }
}

import { readFile } from "node:fs/promises";
import { connect } from "../server/db.js";
import { OEP_URL, importAgencies, parseCsv, parseOepHtml } from "../server/bmet.js";

function argsOf(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=");
      out[k] = v ?? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true);
    }
  }
  return out;
}

async function load(args) {
  if (args.file) {
    const text = await readFile(args.file, "utf8");
    return { records: /\.csv$/i.test(args.file) ? parseCsv(text) : parseOepHtml(text), from: args.file };
  }
  const url = typeof args.url === "string" ? args.url : OEP_URL;
  const res = await fetch(url, { headers: { "User-Agent": "probashi-shield-importer/0.2", Accept: "text/html" } });
  if (!res.ok) throw new Error(`OEP returned ${res.status}`);
  return { records: parseOepHtml(await res.text()), from: url };
}

const args = argsOf(process.argv.slice(2));
const { records, from } = await load(args);

if (!records.length) {
  console.error(`No agency rows found in ${from}.`);
  console.error("If the page builds its table in the browser, open it, wait for the table, save it with Ctrl+S as a complete web page, then run:");
  console.error("  npm run import:bmet -- --file path/to/agencies.html");
  process.exit(1);
}

const expected = Number(args.expect) || 0;
const partial = Boolean(args.partial) || (expected > 0 && records.length < expected);
if (args["dry-run"]) {
  console.log(JSON.stringify({ from, rows: records.length, first: records[0], last: records.at(-1) }, null, 2));
  process.exit(0);
}

const db = await connect();
const result = await importAgencies(db, records, {
  sourceUrl: OEP_URL,
  partial,
  note: typeof args.note === "string" ? args.note : `Imported from ${from}`
});
const [{ total }] = await db.query("select count(*)::int as total from agencies");
await db.close();
console.log(`Read ${result.read} rows, saved ${result.upserted}, skipped ${result.skipped}. Agencies in database: ${total}.`);
if (partial) console.log("Marked as a partial import.");

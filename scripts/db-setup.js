import { connect } from "../server/db.js";
import { seedCosts, seedIfEmpty } from "../server/seed.js";

const db = await connect();
if (process.argv.includes("--with-sample")) await seedIfEmpty(db);
else await seedCosts(db);
const [{ n }] = await db.query("select count(*)::int as n from agencies");
const [{ c }] = await db.query("select count(*)::int as c from cost_references");
await db.close();
console.log(`Schema ready on ${db.kind}. Agencies: ${n}. Cost references: ${c}.`);

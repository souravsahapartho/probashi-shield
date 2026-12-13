import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { connect } from "../server/db.js";
import { seedIfEmpty } from "../server/seed.js";
import { datasetInfo, searchAgencies } from "../server/agencies.js";
import { importAgencies } from "../server/bmet.js";

let db;
const today = new Date("2026-12-11T00:00:00Z");

before(async () => {
  db = await connect({ url: "", dir: undefined });
  await seedIfEmpty(db);
});

after(async () => {
  await db.close();
});

test("finds an agency by licence number with its source", async () => {
  const out = await searchAgencies(db, "rl 1857", { today });
  assert.equal(out.by, "licence");
  assert.equal(out.results.length, 1);
  const a = out.results[0];
  assert.equal(a.name, "1 Plus Overseas Limited");
  assert.equal(a.licenceStatus, "active");
  assert.equal(a.canUse, true);
  assert.match(a.source.name, /Overseas Employment Platform/);
});

test("flags a cancelled licence even when its date is in the future", async () => {
  const [a] = (await searchAgencies(db, "RL0345", { today })).results;
  assert.equal(a.licenceStatus, "cancelled");
  assert.equal(a.validityLapsed, false);
  assert.equal(a.canUse, false);
});

test("flags an active licence whose validity date has passed", async () => {
  const [a] = (await searchAgencies(db, "RL1463", { today: new Date("2027-01-05T00:00:00Z") })).results;
  assert.equal(a.licenceStatus, "active");
  assert.equal(a.validityLapsed, true);
  assert.equal(a.canUse, false);
});

test("finds agencies by part of the name", async () => {
  const out = await searchAgencies(db, "abid", { today });
  assert.deepEqual(out.results.map(r => r.rlNo).sort(), ["RL1416", "RL1768"]);
});

test("returns nothing for an unknown licence", async () => {
  const out = await searchAgencies(db, "RL9999", { today });
  assert.equal(out.results.length, 0);
});

test("a later import updates an agency instead of adding a copy", async () => {
  await importAgencies(db, [{ license_no: "RL1857", agent_name: "1 Plus Overseas Limited", license_status: "Suspended", license_validity_date: "01/Mar/2027" }]);
  const [a] = (await searchAgencies(db, "1857", { today })).results;
  assert.equal(a.licenceStatus, "suspended");
  const info = await datasetInfo(db);
  assert.equal(info.agencies, 40);
  assert.ok(info.lastImport);
});

test("counts only confirmed reports against an agency", async () => {
  await db.query("insert into reports (agency_rl, details, status) values ('RL2296', 'x', 'confirmed'), ('RL2296', 'y', 'new')");
  const [a] = (await searchAgencies(db, "RL2296", { today })).results;
  assert.equal(a.confirmedReports, 1);
});

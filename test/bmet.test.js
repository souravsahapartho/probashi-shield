import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, parseOepHtml, toAgency } from "../server/bmet.js";
import { normalizeName, parseOepDate, parseRl } from "../server/text.js";

const page = `<html><body><p>Loading data, please wait...</p>
<table class="table"><thead><tr><th>#SL</th><th>License No</th><th>Agent Name</th><th>Address</th><th>Office Phone</th><th>License Status</th><th>License Validity Date</th></tr></thead>
<tbody>
<tr><td>1</td><td>RL2058</td><td>Job Wheels</td><td>205/1, (3rd Floor), Gulshan Link Road</td><td>+8801719856955</td><td><span class="badge">Expired</span></td><td>19/May/2025</td></tr>
<tr><td>2</td><td>RL1857</td><td>1 Plus Overseas Limited</td><td>79, Sikder Plaza, Banani</td><td>+880248810030</td><td>Active</td><td>01/Mar/2027</td></tr>
<tr><td>3</td><td>RL1686</td><td>AB Tours &amp; Travels Int Ltd</td><td>55/b Noakhali Tower</td><td>88029562375</td><td>Expired</td><td>16/Apr/2025</td></tr>
</tbody></table></body></html>`;

test("reads the agency table from an OEP page", () => {
  const rows = parseOepHtml(page);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].license_no, "RL2058");
  assert.equal(rows[0].license_status, "Expired");
  assert.equal(rows[2].agent_name, "AB Tours & Travels Int Ltd");
});

test("turns a row into an agency record", () => {
  const a = toAgency(parseOepHtml(page)[1]);
  assert.deepEqual(
    { rl: a.rl_no, n: a.rl_number, status: a.licence_status, until: a.valid_until, search: a.name_search },
    { rl: "RL1857", n: 1857, status: "active", until: "2027-03-01", search: "1 plus overseas" }
  );
});

test("reads quoted CSV fields", () => {
  const rows = parseCsv('license_no,agent_name,address\nRL0345,"4 Site International Limited","55/1, Purana Paltan, ""6th"" floor"\n');
  assert.equal(rows[0].address, '55/1, Purana Paltan, "6th" floor');
});

test("understands licence numbers typed in different ways", () => {
  for (const s of ["RL1857", "rl 1857", "RL-1857", "1857", "০১৮৫৭", "R/L 1857", "License No 1857"]) {
    assert.equal(parseRl(s)?.code, "RL1857", s);
  }
  assert.equal(parseRl("RL0345").code, "RL0345");
  assert.equal(parseRl("Meghna"), null);
  assert.equal(parseRl("RL0"), null);
});

test("reads OEP dates", () => {
  assert.equal(parseOepDate("19/May/2025"), "2025-05-19");
  assert.equal(parseOepDate("01/Mar/2027"), "2027-03-01");
  assert.equal(parseOepDate("N/A"), null);
});

test("name search ignores company suffixes and punctuation", () => {
  assert.equal(normalizeName("A.R. Trading Corporation"), "a r trading corporation");
  assert.equal(normalizeName("5M International ltd"), "5m international");
});

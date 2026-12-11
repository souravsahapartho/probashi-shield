const bnDigits = "০১২৩৪৫৬৭৮৯";

export function toAsciiDigits(s) {
  return String(s ?? "").replace(/[০-৯]/g, d => String(bnDigits.indexOf(d)));
}

export function normalizeName(s) {
  return toAsciiDigits(s)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(limited|ltd|co|company|int|intl)\b\.?/g, " ")
    .replace(/[^a-z0-9ঀ-৿]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function parseRl(input) {
  const s = toAsciiDigits(input).toUpperCase().replace(/[\s\-_.#:]/g, "");
  const m = s.match(/^(?:RL|R\/L|LICEN[CS]E|LIC)?(?:NO)?0*(\d{1,5})$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!n) return null;
  return { number: n, code: "RL" + String(n).padStart(4, "0") };
}

const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

export function parseOepDate(s) {
  const m = String(s ?? "").trim().match(/^(\d{1,2})[\/\- ]([A-Za-z]{3})[A-Za-z]*[\/\- ](\d{4})$/);
  if (!m) return null;
  const mon = months[m[2].toLowerCase()];
  if (!mon) return null;
  const d = Number(m[1]);
  if (d < 1 || d > 31) return null;
  return `${m[3]}-${String(mon).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function normalizeStatus(s) {
  const v = String(s ?? "").trim().toLowerCase().replace(/\s+/g, "_");
  if (v === "canceled") return "cancelled";
  return v || "unknown";
}

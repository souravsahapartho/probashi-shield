import { test, expect } from "@playwright/test";
import { noSideScroll, watchErrors } from "./helpers.js";

const pages = ["/", "/check-agent", "/cost-check", "/scan-offer", "/tracker", "/vault", "/report", "/learn", "/pricing", "/ngo", "/impact", "/login"];

async function themeToggle(page) {
  const head = page.locator(".tools .js-theme");
  if (await head.isVisible()) return head;
  await page.locator(".menubtn").click();
  return page.locator(".drawer-tools .js-theme");
}

async function lowContrast(page) {
  return page.evaluate(() => {
    const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = ([r, g, b]) => {
      const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = el => {
      for (let e = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.backgroundImage !== "none") return null;
        const c = rgb(cs.backgroundColor);
        if (c.length === 3 || (c.length === 4 && c[3] > 0.9)) return c.slice(0, 3);
      }
      return [255, 255, 255];
    };
    const bad = [];
    for (const el of document.querySelectorAll("main h1, main h2, main h3, main p, main li, main label, main a, main td, main .btn")) {
      if (!el.offsetParent || !el.textContent.trim()) continue;
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      const cs = getComputedStyle(el);
      if (parseFloat(cs.opacity) < 1) continue;
      const bg = bgOf(el);
      if (!bg) continue;
      const fg = rgb(cs.color).slice(0, 3);
      const a = lum(fg), b = lum(bg);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.5 && parseInt(cs.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) bad.push(`${el.tagName}.${el.className} ${ratio.toFixed(2)} "${el.textContent.trim().slice(0, 30)}"`);
    }
    return bad.slice(0, 10);
  });
}

test("dark mode follows the phone setting and the toggle is remembered", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/learn");
  await expect(page.locator("html")).toHaveClass(/dark/);
  const toggle = await themeToggle(page);
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await (await themeToggle(page)).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

for (const path of pages) {
  test(`${path} reads well in dark mode`, async ({ page }, info) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await noSideScroll(page);
    expect(await lowContrast(page), "text below AA contrast").toEqual([]);
    const name = path === "/" ? "home" : path.slice(1);
    await page.screenshot({ path: `test-results/shots/${info.project.name}-dark-${name}.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}

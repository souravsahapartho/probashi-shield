import { test, expect } from "@playwright/test";
import { noSideScroll, watchErrors } from "./helpers.js";

const pages = ["/", "/safe-check", "/check-agent", "/cost-check", "/scan-offer", "/tracker", "/vault", "/embassies", "/embassy/saudi-arabia", "/learn", "/login"];

async function skipTour(page) {
  const skip = page.locator("#tour [data-skip], #tour button").first();
  if (await page.locator("#tour").isVisible().catch(() => false)) await skip.click().catch(() => {});
}

for (const path of pages) {
  test(`${path} keeps text inside its boxes`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const spill = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll("main h1, main h2, main h3, main .btn, main .chip, main .card, main .panel, main .kpi, main .badge, header .tbtn")) {
        if (!el.offsetParent) continue;
        const cs = getComputedStyle(el);
        if (["auto", "scroll", "hidden", "clip"].includes(cs.overflowX)) continue;
        let inScroller = false;
        for (let p = el.parentElement; p; p = p.parentElement) {
          if (["auto", "scroll"].includes(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth) { inScroller = true; break; }
        }
        if (inScroller) continue;
        const r = el.getBoundingClientRect();
        if (el.scrollWidth - el.clientWidth > 2 || r.right - window.innerWidth > 1 || r.left < -1) out.push(`${el.outerHTML.slice(0, 70)} sw=${el.scrollWidth} cw=${el.clientWidth} l=${Math.round(r.left)} r=${Math.round(r.right)} vw=${window.innerWidth}`);
      }
      return out;
    });
    expect(spill, "boxes with text spilling out or past the screen").toEqual([]);
  });
}

for (const path of pages) {
  test(`${path} is no wider than the phone's own screen`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const want = page.viewportSize().width;
    const wide = await page.evaluate(w => {
      const out = [];
      for (const el of document.querySelectorAll("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width && r.right > w + 1 && getComputedStyle(el).position !== "fixed") out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} r=${Math.round(r.right)}`);
      }
      return { inner: innerWidth, wide: out.slice(0, 8) };
    }, want);
    expect(wide.inner, JSON.stringify(wide)).toBeLessThanOrEqual(want);
  });
}

test("the helper chat opens inside the screen and closes again", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/cost-check");
  await page.waitForLoadState("networkidle");
  await skipTour(page);
  const hit = await page.evaluate(() => {
    const b = document.getElementById("chatFab").getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { fab: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, scale: visualViewport ? visualViewport.scale : 1, onTop: !!top && document.getElementById("chatFab").contains(top), top: top ? top.outerHTML.slice(0, 80) : null };
  });
  expect(hit.onTop, JSON.stringify(hit)).toBe(true);
  await page.locator("#chatFab").click({ timeout: 10000 });
  const box = page.locator("#chatBox");
  await expect(box).toBeVisible();
  await page.waitForTimeout(500);
  const r = await box.boundingBox();
  const vp = page.viewportSize();
  expect(r.x).toBeGreaterThanOrEqual(-1);
  expect(r.y).toBeGreaterThanOrEqual(-1);
  expect(r.x + r.width).toBeLessThanOrEqual(vp.width + 1);
  expect(r.y + r.height).toBeLessThanOrEqual(vp.height + 1);
  await expect(page.locator("#chatText")).toBeVisible();
  await box.locator("[data-a=close]").click({ timeout: 10000 });
  await expect(box).toBeHidden();
  await noSideScroll(page);
  expect(errors).toEqual([]);
});

test("the phone menu or the top menu can reach every tool", async ({ page }) => {
  await page.goto("/learn");
  await page.waitForLoadState("networkidle");
  const more = page.locator(".tabbar .js-more");
  if (await more.isVisible()) {
    await more.click();
    await expect(page.locator("body.menu-open")).toHaveCount(1);
  }
  const link = page.locator("a[href='/vault']").filter({ visible: true }).first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/vault/);
  await noSideScroll(page);
});

test("the last thing on the page is not hidden under the bottom bar", async ({ page }) => {
  await page.goto("/tracker");
  await page.waitForLoadState("networkidle");
  const bar = page.locator(".tabbar");
  if (!(await bar.isVisible())) return;
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  const gap = await page.evaluate(() => {
    const bar = document.querySelector(".tabbar").getBoundingClientRect();
    const legal = document.querySelector(".site-footer .legal").getBoundingClientRect();
    return bar.top - legal.bottom;
  });
  expect(gap, "footer ends above the bottom bar").toBeGreaterThanOrEqual(0);
});

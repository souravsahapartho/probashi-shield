import { test, expect } from "@playwright/test";
import { noSideScroll, watchErrors } from "./helpers.js";

const pages = ["/", "/safe-check", "/check-agent", "/cost-check", "/scan-offer", "/tracker", "/vault", "/report", "/learn", "/agents", "/embassies", "/about", "/login", "/admin", "/agency", "/pricing", "/ngo", "/impact", "/embassy/saudi-arabia", "/embassy/india", "/embassy/malaysia"];

for (const path of pages) {
  test(`${path} fits the screen with no errors`, async ({ page }, info) => {
    const errors = watchErrors(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await noSideScroll(page);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main a.btn, main button.btn, main .tbtn, main input[type=checkbox], header .tbtn")]
        .filter(el => el.offsetParent && el.getBoundingClientRect().height < 24)
        .map(el => el.outerHTML.slice(0, 80))
    );
    expect(small, "tiny tap targets").toEqual([]);
    const name = path === "/" ? "home" : path.slice(1);
    const tall = await page.evaluate(() => document.documentElement.scrollHeight * window.devicePixelRatio);
    await page.screenshot({ path: `test-results/shots/${info.project.name}-${name}.png`, fullPage: tall < 32000 });
    expect(errors).toEqual([]);
  });
}

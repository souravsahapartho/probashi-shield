import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "allow" });

test("guides, the tracker and the cost check open with no network after one visit", async ({ page, context }) => {
  const crashes = [];
  page.on("pageerror", e => crashes.push(e.message));
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(r => !!r.active));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await expect(page.locator(".toast", { hasText: "আপনি অফলাইনে আছেন" })).toBeVisible();
  for (const path of ["/learn", "/tracker", "/cost-check", "/scan-offer"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("link[rel=stylesheet][href^='/css/']")).toHaveCount(1);
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Noto Sans Bengali");
  }

  await page.goto("/pricing");
  await expect(page.locator("h1").first()).toBeVisible();

  await context.setOffline(false);
  await expect(page.locator(".toast", { hasText: "আবার অনলাইনে ফিরেছেন" })).toBeVisible();
  expect(crashes).toEqual([]);
});

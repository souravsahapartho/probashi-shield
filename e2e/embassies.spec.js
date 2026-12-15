import { test, expect } from "@playwright/test";
import { noSideScroll, watchErrors } from "./helpers.js";

test("lists missions and filters by country", async ({ page }) => {
  await page.goto("/embassies");
  await expect(page.locator(".card.emb").first()).toBeVisible();
  expect(await page.locator(".card.emb").count()).toBe(80);
  await page.fill("#eq", "Malaysia");
  await expect(page.locator(".ec")).toHaveCount(1);
  await expect(page.locator("#c-MY .card.emb")).toHaveCount(1);
  await expect(page.locator("#c-MY")).toContainText("8 Lorong Yap Kwan Seng");
});

test("finds a city and shows phone links", async ({ page }) => {
  await page.goto("/embassies?q=Dubai");
  await expect(page.locator("#c-AE .card.emb")).toHaveCount(1);
  const tel = page.locator('#c-AE a[href^="tel:"]').first();
  await expect(tel).toHaveAttribute("href", /^tel:\+9714/);
});

test("shows a clear message for no match and for a country with no mission", async ({ page }) => {
  await page.goto("/embassies");
  await page.fill("#eq", "zzqx");
  await expect(page.locator(".eempty")).toBeVisible();
  await page.click("#eclear");
  await expect(page.locator(".card.emb").first()).toBeVisible();
  await page.fill("#eq", "Fiji");
  await expect(page.locator("#c-FJ .enomission")).toBeVisible();
});

test("region chips and the all-countries switch", async ({ page }) => {
  await page.goto("/embassies");
  await page.click('#eregion .chip[data-r="me"]');
  await expect(page.locator("#c-SA")).toBeVisible();
  await expect(page.locator("#c-JP")).toHaveCount(0);
  await page.click("#eall");
  await expect(page.locator("#c-YE")).toBeVisible();
});

test("switches to English and back", async ({ page }) => {
  await page.goto("/embassies");
  await page.locator(".js-lang:visible").first().click();
  await expect(page.locator("h1")).toHaveText("Bangladesh embassies and missions abroad");
  await expect(page.locator("#c-SA h2")).toContainText("Saudi Arabia");
  await page.locator(".js-lang:visible").first().click();
  await expect(page.locator("h1")).toHaveText("বিদেশে বাংলাদেশ দূতাবাস ও মিশন");
});

for (const scheme of ["light", "dark"]) {
  test(`fits the screen in ${scheme} mode`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/embassies");
    await expect(page.locator(".card.emb").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(scheme === "dark");
    await noSideScroll(page);
    const card = await page.locator(".card.emb").first().evaluate(el => getComputedStyle(el).backgroundColor);
    const head = await page.locator(".card.emb h3").first().evaluate(el => getComputedStyle(el).color);
    expect(card).not.toBe(head);
    const size = await page.locator("#eq").evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
    expect(errors).toEqual([]);
  });
}

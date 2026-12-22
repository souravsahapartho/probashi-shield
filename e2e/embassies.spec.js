import { test, expect } from "@playwright/test";
import { noSideScroll, watchErrors } from "./helpers.js";

test("lists missions and filters by country", async ({ page }) => {
  await page.goto("/embassies");
  await expect(page.locator(".card.emb").first()).toBeVisible();
  expect(await page.locator(".ec > .egrid > .card.emb").count()).toBe(80);
  expect(await page.locator(".ebd .card.emb").count()).toBe(52);
  await page.fill("#eq", "Malaysia");
  await expect(page.locator(".ec")).toHaveCount(1);
  await expect(page.locator("#c-MY > .egrid > .card.emb")).toHaveCount(1);
  await expect(page.locator("#c-MY")).toContainText("8 Lorong Yap Kwan Seng");
});

test("finds a city and shows phone links", async ({ page }) => {
  await page.goto("/embassies?q=Dubai");
  await expect(page.locator("#c-AE > .egrid > .card.emb")).toHaveCount(1);
  const tel = page.locator('#c-AE > .egrid a[href^="tel:"]').first();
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

test("shows each country's offices in Bangladesh", async ({ page }) => {
  await page.goto("/embassies?q=India");
  const home = page.locator("#c-IN .ebd");
  await expect(home).toContainText("বাংলাদেশে");
  await expect(home.locator(".card.emb")).toHaveCount(10);
  await expect(home).toContainText("Jamuna Future Park");
  await expect(home.locator('a[href="https://www.ivacbd.com"]').first()).toBeVisible();
  await page.fill("#eq", "Saudi");
  await expect(page.locator("#c-SA .ebd a[href^=\"tel:+880\"]").first()).toBeVisible();
  await page.fill("#eq", "Poland");
  await expect(page.locator("#c-PL .ebd .enomission")).toContainText("নয়াদিল্লি");
  await page.fill("#eq", "IVAC");
  await expect(page.locator(".ec")).toHaveCount(1);
  const copy = page.locator("#c-IN .ebd .js-copy").first();
  await copy.click();
  await expect(copy).not.toHaveText("কপি করুন");
});

test("a country opens its own page with contacts and questions", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/embassies?q=saudi");
  await page.locator("#c-SA .emore").click();
  await expect(page).toHaveURL(/\/embassy\/saudi-arabia$/);
  await expect(page.locator("h1")).toContainText("সৌদি আরবে বাংলাদেশ দূতাবাস");
  await expect(page.locator(".card.emb").first()).toBeVisible();
  await expect(page.locator('a[href^="tel:"]').first()).toBeVisible();
  const q = page.locator(".faq details").first();
  await q.locator("summary").click();
  await expect(q.locator("p")).toBeVisible();
  await page.locator(".js-lang").first().click();
  await expect(page.locator("h1")).toContainText("Bangladesh embassy in Saudi Arabia");
  expect(errors).toEqual([]);
});

test("a country page saves its numbers as a phone contact file", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/embassy/malaysia");
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#cSave").click()]);
  expect(file.suggestedFilename()).toBe("bangladesh-embassy-malaysia.vcf");
  const text = await (await import("node:fs/promises")).readFile(await file.path(), "utf8");
  expect(text).toContain("BEGIN:VCARD");
  expect(text).toContain("TEL;");
  expect(text).toContain("16135");
  expect(errors).toEqual([]);
});

import { test, expect } from "@playwright/test";
import { watchErrors } from "./helpers.js";

test("the one-minute check says stop for a risky offer", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/safe-check");
  await page.locator("#sSample").click();
  await expect(page.locator(".sverdict h2")).toHaveText("এখন টাকা দেবেন না");
  expect(await page.locator(".schecks li.bad").count()).toBeGreaterThanOrEqual(5);
  await expect(page.locator(".stips li").first()).toBeVisible();
  await expect(page.locator('.sacts a[href^="/report"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test("the one-minute check finds no warning signs for a clean case", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/safe-check?rl=RL1857");
  await expect(page.locator("#sAgent")).toHaveValue("RL1857");
  await page.locator("#sCountry").selectOption("sa");
  await page.locator("#sAsked").fill("150000");
  await page.locator("input[name=pay][value=bank]").evaluate(el => el.click());
  await page.locator("input[name=passport][value=no]").evaluate(el => el.click());
  await page.locator("input[name=receipt][value=yes]").evaluate(el => el.click());
  await page.locator("input[name=visa][value=work]").evaluate(el => el.click());
  await expect(page.locator("input[name=visa][value=work]")).toBeChecked();
  await page.locator("#sf button[type=submit]").click();
  await expect(page.locator(".sverdict h2")).toHaveText("এখন পর্যন্ত বিপদের চিহ্ন নেই");
  await expect(page.locator(".schecks li.bad")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a shared message opens the scan page and is checked at once", async ({ page }) => {
  await page.goto("/scan-offer?text=" + encodeURIComponent("URGENT! Send 50,000 taka by bKash today, visa guaranteed, leave your passport with us."));
  await expect(page.locator("#out .gauge")).toBeVisible();
  await expect(page.locator("#out .gauge.bad")).toBeVisible();
});

test("a licence link opens the agent check with the result", async ({ page }) => {
  await page.goto("/check-agent?q=RL1857");
  await expect(page.locator("#out .panel").first()).toContainText("1 Plus Overseas");
});

test("an active licence gives a QR card that links back to its live check", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/check-agent?q=RL1857");
  await page.locator(".qrbtn").first().click();
  await expect(page.locator("#qrDlg .qrimg svg")).toBeVisible();
  await expect(page.locator("#qrDlg .qrurl")).toContainText("/check-agent?q=RL1857");
  await page.locator("#qrClose").click();
  await expect(page.locator("#qrDlg")).toBeHidden();
  expect(errors).toEqual([]);
});

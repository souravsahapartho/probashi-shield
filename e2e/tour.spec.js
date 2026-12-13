import { test, expect } from "@playwright/test";

test.use({ javaScriptEnabled: true });

test("the first-visit walkthrough steps through and can be skipped for good", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  await page.goto("/");
  const tour = page.locator("#tour");
  await expect(tour).toBeVisible();
  await expect(tour).toContainText("এজেন্ট যাচাই করুন");
  await tour.locator("[data-next]").click();
  await expect(tour).toContainText("ন্যায্য");
  await tour.locator("[data-skip]").click();
  await expect(tour).toBeHidden();
  await page.reload();
  await expect(page.locator("#tour")).toHaveCount(0);
});

test("a guide plays one step at a time and closes with Escape", async ({ page }) => {
  await page.goto("/learn");
  await page.locator("[data-play]").first().click();
  const player = page.locator("#guidePlayer");
  await expect(player.locator(".pcount")).toHaveText("৩টির মধ্যে ১ নম্বর ধাপ");
  await player.locator("[data-next]").click();
  await expect(player.locator(".pcount")).toHaveText("৩টির মধ্যে ২ নম্বর ধাপ");
  await player.locator("[data-back]").click();
  await expect(player.locator(".pcount")).toHaveText("৩টির মধ্যে ১ নম্বর ধাপ");
  await page.keyboard.press("Escape");
  await expect(player).toBeHidden();
});

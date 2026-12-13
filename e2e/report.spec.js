import { test, expect } from "@playwright/test";
import { pngPixel, watchErrors } from "./helpers.js";

test("a report with a photo goes to the server and gets a reference", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/report");
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#err")).toHaveText("এজেন্টের লাইসেন্স নম্বর বা নাম লিখুন।");
  await page.locator("#agent").fill("RL 1857");
  await page.locator("#amt").fill("450000");
  await page.locator("#how").fill("সৌদির ভিসার কথা বলে টাকা নিয়েছে, রসিদ দেয়নি।");
  await page.locator("#capg").setInputFiles({ name: "proof.png", mimeType: "image/png", buffer: pngPixel });
  await expect(page.locator("#cap img")).toBeVisible();
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#err")).toHaveText("সম্মতির ঘরে টিক দিন।");
  await page.locator("#ok").check();
  const sent = page.waitForRequest(r => r.method() === "POST" && r.url().endsWith("/reports"));
  await page.locator("#f button[type=submit]").click();
  const body = (await sent).postDataJSON();
  expect(body.photos).toHaveLength(1);
  expect(body.photos[0]).toMatch(/^data:image\//);
  await expect(page.locator("#done")).toContainText(/R-\d{6}/);
  await expect(page.locator("#mode")).toBeHidden();
  expect(errors).toEqual([]);
});

test("with the server down, a report is kept on the phone and labelled demo", async ({ page }) => {
  await page.route("**/py/**", r => r.abort());
  await page.goto("/report");
  await expect(page.locator("#mode")).toContainText("ডেমো মোড");
  await page.locator("#sample").click();
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#done")).toContainText("এই ফোনে");
});

test("a huge description is refused with a clear message", async ({ page }) => {
  await page.goto("/report");
  await page.locator("#agent").fill("RL 1857");
  await page.locator("#how").evaluate(el => { el.removeAttribute("maxlength"); el.value = "ক".repeat(2500); });
  await page.locator("#ok").check();
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#err")).not.toBeEmpty();
});

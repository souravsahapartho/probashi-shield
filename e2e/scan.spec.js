import { test, expect } from "@playwright/test";
import { watchErrors } from "./helpers.js";

test("a typed scam offer gets a high score with Bangla reasons", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/scan-offer");
  await page.locator("#txt").fill("জরুরি! আজই ৫০ হাজার টাকা আমার ব্যক্তিগত নম্বরে বিকাশে পাঠান, ভিসা গ্যারান্টি।");
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#out .gauge.bad")).toBeVisible();
  await expect(page.locator("#out h3").first()).toHaveText("উচ্চ ঝুঁকি");
  await expect(page.locator("#out .flags li").first()).toBeVisible();
  await expect(page.locator("#out .gauge .num")).not.toHaveText("০", { timeout: 3000 });
  expect(errors).toEqual([]);
});

test("a fair offer scores low and shows its good signs", async ({ page }) => {
  await page.goto("/scan-offer");
  await page.locator("#txt").fill("মালয়েশিয়ার কারখানায় শ্রমিক নিয়োগ। মোট খরচ সরকার নির্ধারিত হারে, ব্যাংকের মাধ্যমে পরিশোধ।");
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#out .gauge.ok")).toBeVisible();
  await expect(page.locator("#out .flags li.good")).toHaveCount(2);
});

test("empty input shows nothing and huge input still works", async ({ page }) => {
  await page.goto("/scan-offer");
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#out")).toBeEmpty();
  await page.locator("#txt").fill("বিকাশে টাকা দিন ".repeat(3000));
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#out .gauge")).toBeVisible();
});

test("feedback is sent once, even on a double tap", async ({ page }) => {
  await page.goto("/scan-offer");
  await page.locator(".chip[data-s]").first().click();
  await expect(page.locator("#out .gauge")).toBeVisible();
  const sent = [];
  page.on("request", r => { if (r.method() === "POST" && r.url().endsWith("/feedback")) sent.push(r.postDataJSON()); });
  await page.locator("[data-fb=scam]").dblclick();
  await expect(page.locator("#fb .notice")).toBeVisible();
  await expect(page.locator("[data-fb=safe]")).toBeDisabled();
  await page.waitForTimeout(500);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ label: "scam", level: "high", model_version: 1 });
});

test("with the server down, feedback waits on the phone", async ({ page }) => {
  await page.route("**/py/**", r => r.abort());
  await page.goto("/scan-offer");
  await page.locator(".chip[data-s]").nth(1).click();
  await page.locator("[data-fb=safe]").click();
  await expect(page.locator("#fb .notice")).toBeVisible();
  const q = await page.evaluate(() => JSON.parse(localStorage.getItem("ps_fb_queue") || "[]"));
  expect(q).toHaveLength(1);
  expect(q[0].label).toBe("safe");
});

test("an AI explanation is shown with a clear label when the server gives one", async ({ page }) => {
  const errors = watchErrors(page);
  const asks = [];
  await page.route("**/explain", async route => {
    asks.push(route.request().postDataJSON());
    await route.fulfill({ json: { text: "<b>সাবধান</b> থাকুন, কাজের আগে টাকা চাওয়া হচ্ছে।", source: "gemini" } });
  });
  await page.goto("/scan-offer");
  await page.locator("#txt").fill("জরুরি! আজই ৫০ হাজার টাকা আমার ব্যক্তিগত নম্বরে বিকাশে পাঠান, ভিসা গ্যারান্টি।");
  await page.locator("#f button[type=submit]").click();
  const box = page.locator("#ai");
  await expect(box).toBeVisible();
  await expect(box.locator(".ai-label")).toContainText("এআই");
  await expect(box.locator(".ai-text")).toHaveText("<b>সাবধান</b> থাকুন, কাজের আগে টাকা চাওয়া হচ্ছে।");
  expect(asks[0].text).toBeUndefined();
  expect(asks[0].level).toBe("high");
  expect(errors).toEqual([]);
});

test("a short writing line shows while the AI explanation is on its way", async ({ page }) => {
  let answer;
  const ready = new Promise(r => { answer = r; });
  await page.route("**/explain", async route => {
    await ready;
    await route.fulfill({ json: { text: "কাজের আগে টাকা চাওয়া হচ্ছে, তাই সাবধান থাকুন।", source: "gemini" } });
  });
  await page.goto("/scan-offer");
  await page.locator("#txt").fill("জরুরি! আজই ৫০ হাজার টাকা আমার ব্যক্তিগত নম্বরে বিকাশে পাঠান, ভিসা গ্যারান্টি।");
  await page.locator("#f button[type=submit]").click();
  const box = page.locator("#ai");
  await expect(box).toBeVisible();
  await expect(box.locator(".ai-label")).toContainText("লিখছে");
  answer();
  await expect(box.locator(".ai-text")).toHaveText("কাজের আগে টাকা চাওয়া হচ্ছে, তাই সাবধান থাকুন।");
  await expect(box).not.toHaveClass(/wait/);
});

test("without an AI answer only the written template shows", async ({ page }) => {
  await page.route("**/explain", route => route.fulfill({ status: 503, json: {} }));
  await page.goto("/scan-offer");
  await page.locator("#txt").fill("জরুরি! আজই ৫০ হাজার টাকা আমার ব্যক্তিগত নম্বরে বিকাশে পাঠান, ভিসা গ্যারান্টি।");
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#out .notice.bad")).toBeVisible();
  await expect(page.locator("#ai")).toBeHidden();
});

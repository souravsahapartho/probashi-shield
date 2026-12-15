import { test, expect } from "@playwright/test";
import { noSideScroll, watchErrors } from "./helpers.js";

test("the helper answers a question and closes cleanly", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/cost-check");
  const fab = page.locator("#chatFab");
  await expect(fab).toBeVisible();
  await fab.click();
  const box = page.locator("#chatBox");
  await expect(box).toBeVisible();
  await noSideScroll(page);
  await box.locator(".chat-chips .chip").first().click();
  await expect(box.locator(".msg.me")).toHaveCount(1);
  await expect(box.locator(".msg.bot .chat-say")).toHaveCount(1, { timeout: 30000 });
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await expect(fab).toBeFocused();
  await fab.click();
  await expect(box.locator(".msg.me")).toHaveCount(1);
  await box.locator('[data-a="fresh"]').click();
  await expect(box.locator(".msg.me")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the helper replies in English when asked in English", async ({ page }) => {
  await page.goto("/");
  await page.locator("#chatFab").click();
  const box = page.locator("#chatBox");
  await box.locator("textarea").fill("How do I check if an agency licence is valid?");
  await box.locator(".chat-send").click();
  await expect(box.locator('.msg.bot .bub[lang="en"]')).toHaveCount(1, { timeout: 30000 });
});

test("the answer types out and the listen button asks our server for the voice", async ({ page }) => {
  let asked = null;
  await page.addInitScript(() => { if (window.speechSynthesis) window.speechSynthesis.getVoices = () => []; });
  await page.route("**/py/chat/speak", async (route) => {
    asked = route.request().postDataJSON();
    await route.fulfill({ status: 503, body: "{}" });
  });
  await page.goto("/");
  await page.locator("#chatFab").click();
  const box = page.locator("#chatBox");
  await box.locator("textarea").fill("saudi jete koto taka lage");
  await box.locator(".chat-send").click();
  const say = box.locator(".msg.bot .chat-say");
  await expect(say).toBeVisible({ timeout: 30000 });
  await expect(box.locator(".msg.bot .bub[lang='bn']")).toHaveCount(1);
  await expect(box.locator(".caret")).toHaveCount(0);
  await say.click();
  await expect.poll(() => asked && asked.lang).toBe("bn");
  expect(asked.text.length).toBeGreaterThan(5);
  await expect(page.locator(".toast")).toBeVisible();
});

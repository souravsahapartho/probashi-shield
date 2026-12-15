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
  await box.locator(".chat-sug .chip").first().click();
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

test("the listen button plays the voice the server sends", async ({ page }) => {
  const errors = watchErrors(page);
  const rate = 8000, pcm = Buffer.alloc(rate * 2 * 3);
  const head = Buffer.alloc(44);
  head.write("RIFF", 0); head.writeUInt32LE(36 + pcm.length, 4); head.write("WAVE", 8); head.write("fmt ", 12);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write("data", 36); head.writeUInt32LE(pcm.length, 40);
  await page.route("**/py/chat/speak", route => route.fulfill({ status: 200, contentType: "audio/wav", body: Buffer.concat([head, pcm]) }));
  await page.goto("/");
  await page.locator("#chatFab").click();
  const box = page.locator("#chatBox");
  await box.locator("textarea").fill("dalal ke taka dibo?");
  await box.locator(".chat-send").click();
  const say = box.locator(".msg.bot .chat-say");
  await expect(say).toBeVisible({ timeout: 30000 });
  await say.click();
  await expect(say).toHaveClass(/\bon\b/);
  await page.waitForTimeout(800);
  await expect(say).toHaveClass(/\bon\b/);
  await expect(page.locator(".toast")).toHaveCount(0);
  expect(errors.filter(e => /Content Security Policy|media/i.test(e))).toEqual([]);
});

test("suggestions above the input follow the page and what is typed", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/cost-check");
  await page.locator("#chatFab").click();
  const box = page.locator("#chatBox");
  const chips = box.locator(".chat-sug .chip");
  await expect(chips).toHaveCount(4);
  const start = (await chips.first().textContent()).trim();
  await box.locator("textarea").fill("dalal");
  await expect(chips.first()).toContainText(/এজেন্ট|দালাল|আরএল/);
  await box.locator("textarea").fill("malaysia khoroch");
  await expect(box.locator(".chat-sug")).toContainText("মালয়েশিয়া");
  await box.locator("textarea").fill("");
  await expect(chips.first()).toHaveText(start);
  const first = start;
  await chips.first().click();
  await expect(box.locator(".msg.me")).toHaveText(first);
  await expect(box.locator(".msg.bot .chat-say")).toHaveCount(1, { timeout: 30000 });
  await expect(chips).not.toHaveCount(0);
  for (const t of await chips.allTextContents()) expect(t.trim()).not.toBe(first);
  expect(errors).toEqual([]);
});

import { test, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { watchErrors } from "./helpers.js";

const fixture = name => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

test.beforeEach(({ page }, info) => {
  test.skip(!["phone", "desktop"].includes(info.project.name), "OCR runs on one small and one large screen");
  test.setTimeout(120000);
  const log = [];
  page.on("console", m => log.push(`console ${m.type()}: ${m.text()}`));
  page.on("pageerror", e => log.push(`pageerror: ${e.message}`));
  page.on("worker", w => log.push(`worker: ${w.url()}`));
  page.on("requestfailed", r => log.push(`failed: ${r.url()} ${r.failure()?.errorText}`));
  page.on("response", r => { if (r.url().includes("/vendor/")) log.push(`${r.status()} ${r.url()} ${r.headers()["content-type"] || ""} ${r.headers()["content-encoding"] || ""}`); });
  info.ocrLog = log;
});

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  const step = await page.locator("#ocrStep").textContent().catch(() => "");
  console.log(`--- ${info.title} [${info.project.name}] step: ${step}\n${info.ocrLog.join("\n")}`);
});

test("reads an English offer photo into the text box", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/scan-offer");
  await expect(page.locator("#ocr")).toBeHidden();
  await page.locator("#capg").setInputFiles(fixture("offer-eng.jpg"));
  await expect(page.locator("#ocr")).toBeVisible();
  await page.locator(".chip[data-l='eng']").click();
  await expect(page.locator(".chip[data-l='eng']")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#ocrGo").click();
  await expect(page.locator("#ocrMsg .notice")).toBeVisible({ timeout: 90000 });
  const text = await page.locator("#txt").inputValue();
  expect(text).toContain("Saudi Arabia");
  expect(text).toContain("50,000");
  await expect(page.locator("#ocrProg")).toBeHidden();
  expect(errors).toEqual([]);
});

test("reads a Bangla offer photo", async ({ page }) => {
  await page.goto("/scan-offer");
  await page.locator("#capg").setInputFiles(fixture("offer-ben.jpg"));
  await expect(page.locator(".chip[data-l='ben+eng']")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#ocrGo").click();
  await expect(page.locator("#ocrMsg .notice")).toBeVisible({ timeout: 90000 });
  const text = await page.locator("#txt").inputValue();
  expect(text).toContain("সৌদি");
  expect(text).toContain("অগ্রিম");
});

test("a wrong file type is refused and removing the photo hides the reader", async ({ page }) => {
  await page.goto("/scan-offer");
  await page.locator("#capg").setInputFiles({ name: "offer.txt", mimeType: "text/plain", buffer: Buffer.from("not an image") });
  await expect(page.locator(".toast")).toContainText("শুধু ছবি");
  await expect(page.locator("#ocr")).toBeHidden();
  await page.locator("#capg").setInputFiles(fixture("offer-eng.jpg"));
  await expect(page.locator("#ocr")).toBeVisible();
  await page.locator("#cap [data-rm]").click();
  await expect(page.locator("#ocr")).toBeHidden();
});

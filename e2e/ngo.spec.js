import { test, expect } from "@playwright/test";
import { logIn, noSideScroll, signUp, useSession, watchErrors } from "./helpers.js";

async function clearKeys(request, token) {
  const auth = { Authorization: "Bearer " + token };
  const { results } = await (await request.get("/py/ngo/keys", { headers: auth })).json();
  for (const k of results.filter(k => !k.revoked)) await request.delete("/py/ngo/keys/" + k.id, { headers: auth });
}

test("the NGO dashboard shows hidden totals, exports CSV and manages partner keys", async ({ page, request }) => {
  const errors = watchErrors(page);
  const session = await logIn(request, "01999999999", "e2e-admin-pass");
  await clearKeys(request, session.token);
  await useSession(page, session);
  await page.goto("/ngo");
  await expect(page.locator(".kpi6 .kpi")).toHaveCount(6);
  await expect(page.locator(".dashgrid .panel")).toHaveCount(4);
  await expect(page.locator(".notice.info")).toContainText("লুকানো");
  await noSideScroll(page);

  await page.locator("[data-m='12']").click();
  await expect(page.locator("[data-m='12']")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".sbars li")).toHaveCount(12);

  const download = page.waitForEvent("download");
  await page.locator("#csv").click();
  expect((await download).suggestedFilename()).toBe("probashi-shield-12m.csv");

  await page.locator("#kf button[type=submit]").click();
  await expect(page.locator(".toast", { hasText: "কীর একটি নাম দিন" })).toBeVisible();
  await page.locator("#kn").fill("হেল্পলাইন অ্যাপ");
  await page.locator("#kf button[type=submit]").click();
  await expect(page.locator(".keyshow")).toContainText(/^ps_[0-9a-f]{8}_/);
  await expect(page.locator("#keys tbody tr")).not.toHaveCount(0);
  await noSideScroll(page);

  await page.locator("[data-revoke]").first().click();
  await page.locator("#mYes").click();
  await expect(page.locator(".toast", { hasText: "কী বাতিল হয়েছে" })).toBeVisible();
  await expect(page.locator(".keyshow")).toHaveCount(0);
  await expect(page.locator("[data-revoke]")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("workers and agencies can't open the NGO dashboard", async ({ page, request }) => {
  await useSession(page, await signUp(request, "worker"));
  await page.goto("/ngo");
  await expect(page.locator(".empty b")).toHaveText("এই পাতা এনজিও অ্যাকাউন্টের জন্য");
});

test("a visitor who isn't logged in is asked to log in", async ({ page }) => {
  await page.goto("/ngo");
  await expect(page.locator(".empty b")).toHaveText("এনজিও অ্যাকাউন্টে লগইন করুন");
});

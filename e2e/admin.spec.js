import { test, expect } from "@playwright/test";
import { logIn, useSession } from "./helpers.js";

test("an admin confirms a new report from the queue", async ({ page, request }) => {
  const made = await request.post("/py/reports", {
    data: { agency: "RL 1857", amount_bdt: 300000, description: "অ্যাডমিন পরীক্ষার জন্য একটি অভিযোগ।", consent: true }
  });
  const ref = (await made.json()).ref;
  await useSession(page, await logIn(request, "01999999999", "e2e-admin-pass"));
  await page.goto("/admin#reports");
  const card = page.locator(".qitem", { hasText: ref });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "নিশ্চিত" }).click();
  await page.locator("#mYes").click();
  await expect(page.locator(".qitem", { hasText: ref })).toHaveCount(0);
  await page.locator("[data-f=confirmed]").click();
  await expect(page.locator(".qitem", { hasText: ref })).toBeVisible();
});

test("a worker account cannot open the review queue", async ({ page, request }) => {
  const res = await request.post("/py/auth/signup", { data: { name: "কর্মী", password: "worker-pass-1", phone: "0155" + String(Date.now()).slice(-7) } });
  await useSession(page, await res.json());
  await page.goto("/admin");
  await expect(page.locator("#liveLogin")).toBeVisible();
  await expect(page.locator("#appView")).toBeHidden();
});

test("opening the admin page without logging in goes to the login page first", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  await expect(page.locator("footer a[href='/admin']")).toHaveCount(0);
});

test("an admin sees the QA (test) rows with a count and removes only those", async ({ page, request }) => {
  const mark = "QA (test) e2e " + Date.now();
  await request.post("/py/reports", { data: { agency: "RL 1857", amount_bdt: 1000, description: mark, consent: true } });
  const keep = "আসল অভিযোগ " + Date.now();
  const kept = await request.post("/py/reports", { data: { agency: "RL 1857", amount_bdt: 1000, description: keep, consent: true } });
  const keepRef = (await kept.json()).ref;
  await useSession(page, await logIn(request, "01999999999", "e2e-admin-pass"));
  await page.goto("/admin#qa");
  await expect(page.locator("#view")).toContainText(mark.slice(0, 20));
  await page.locator("#qaDel").click();
  await page.locator("#mYes").click();
  await expect(page.locator("#view .empty")).toBeVisible();
  await page.goto("/admin#reports");
  await page.locator("[data-f=all]").click();
  await expect(page.locator(".qitem", { hasText: keepRef })).toBeVisible();
});

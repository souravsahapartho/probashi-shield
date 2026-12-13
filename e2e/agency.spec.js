import { test, expect } from "@playwright/test";
import { logIn, signUp, useSession, watchErrors } from "./helpers.js";

const POOL = ["RL2889", "RL2397", "RL1736", "RL2837", "RL0618", "RL3021", "RL1408", "RL2296"];
const SIZES = ["phone", "tablet", "laptop", "desktop"];
const pdf = { name: "licence.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% test licence\n%%EOF\n") };

function licence(info) {
  return POOL[(SIZES.indexOf(info.project.name) * 2 + info.retry) % POOL.length];
}

test("an agency sends its papers, an admin verifies them and workers see it", async ({ page, request, browser }, info) => {
  const rl = licence(info);
  const errors = watchErrors(page);
  await useSession(page, await signUp(request, "agency"));
  await page.goto("/agency");
  await expect(page.locator(".progpanel b")).toHaveText("৪টির মধ্যে ০টি ধাপ শেষ");
  await page.locator("#rl").fill(rl.replace("RL", "rl "));
  await page.locator("#cn").fill("করিম হোসেন");
  await page.locator("#f1 button[type=submit]").click();
  await expect(page.locator(".progpanel b")).toHaveText("৪টির মধ্যে ১টি ধাপ শেষ");
  await expect(page.locator("#send")).toBeDisabled();

  await page.locator("#up-licence").setInputFiles(pdf);
  await expect(page.locator(".doc.got")).toHaveCount(1);
  await expect(page.locator(".progpanel b")).toHaveText("৪টির মধ্যে ২টি ধাপ শেষ");
  await page.locator("#send").click();
  await page.locator("#mYes").click();
  await expect(page.locator(".pstep .notice.warn")).toContainText("পর্যালোচনা চলছে");
  await expect(page.locator("#up-licence")).toHaveCount(0);

  await page.locator("#buy").click();
  await page.locator("#mYes").click();
  await expect(page.locator(".toast", { hasText: "SBX-" })).toBeVisible();
  await expect(page.locator(".plancard.on")).toBeVisible();
  await page.locator("#oh").fill("শনি থেকে বৃহস্পতি, সকাল ১০টা থেকে ৬টা");
  await page.locator("#sv").fill("সৌদি আরব ও কাতারে নির্মাণ কাজ");
  await page.locator("#pf button[type=submit]").click();
  await expect(page.locator(".toast", { hasText: "প্রোফাইল সংরক্ষণ হয়েছে" })).toBeVisible();

  const check = await page.context().newPage();
  await check.goto("/check-agent");
  await check.locator("#q").fill(rl);
  await check.locator("#f button[type=submit]").click();
  await expect(check.locator(".result-head h3")).toBeVisible();
  await expect(check.locator(".docbadge")).toHaveCount(0);
  await check.close();

  const staff = await browser.newContext();
  const admin = await staff.newPage();
  await useSession(admin, await logIn(request, "01999999999", "e2e-admin-pass"));
  await admin.goto("/admin#claims");
  const card = admin.locator(".qitem", { hasText: rl });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "যাচাই করুন" }).click();
  await admin.locator("#mYes").click();
  await expect(admin.locator(".qitem", { hasText: rl })).toHaveCount(0);
  await staff.close();

  await page.reload();
  await expect(page.locator(".pstep .notice.ok")).toContainText("অভিনন্দন");
  await expect(page.locator(".progpanel b")).toHaveText("৪টির মধ্যে ৪টি ধাপ শেষ");

  const after = await page.context().newPage();
  await after.goto("/check-agent");
  await after.locator("#q").fill(rl);
  await after.locator("#f button[type=submit]").click();
  await expect(after.locator(".docbadge")).toContainText("কাগজ যাচাই হয়েছে");
  await expect(after.locator(".kv")).toContainText("সৌদি আরব ও কাতারে নির্মাণ কাজ");
  await after.close();
  expect(errors).toEqual([]);
});

test("an admin sends papers back with a note the agency can read", async ({ page, request }) => {
  const agency = await signUp(request, "agency");
  const who = "রুমা আক্তার (" + agency.user.id + ")";
  const auth = { Authorization: `Bearer ${agency.token}` };
  expect((await request.put("/py/agency/claim", { headers: auth, data: { rl: "RL1581", contact_name: who } })).ok()).toBeTruthy();
  const file = "data:application/pdf;base64," + pdf.buffer.toString("base64");
  expect((await request.post("/py/agency/documents", { headers: auth, data: { kind: "licence", file } })).ok()).toBeTruthy();
  expect((await request.post("/py/agency/claim/submit", { headers: auth })).ok()).toBeTruthy();

  await useSession(page, await logIn(request, "01999999999", "e2e-admin-pass"));
  await page.goto("/admin#claims");
  const card = page.locator(".qitem", { hasText: who });
  await card.getByRole("button", { name: "ফেরত পাঠান" }).click();
  await page.locator("#rejN").fill("লাইসেন্স সনদের ছবি ঝাপসা। পরিষ্কার ছবি দিন।");
  await page.locator("#rejForm button[type=submit]").click();
  await expect(page.locator(".qitem", { hasText: who })).toHaveCount(0);

  const mine = await request.get("/py/agency/me", { headers: auth });
  const body = await mine.json();
  expect(body.claim.status).toBe("rejected");
  expect(body.claim.reviewNote).toContain("ঝাপসা");
});

test("the portal refuses a wrong file type and is closed to worker accounts", async ({ page, request }) => {
  await page.goto("/agency");
  await expect(page.locator(".empty b")).toHaveText("এজেন্সি অ্যাকাউন্টে লগইন করুন");

  const agency = await signUp(request, "agency");
  await request.put("/py/agency/claim", { headers: { Authorization: `Bearer ${agency.token}` }, data: { rl: "RL1857", contact_name: "পরীক্ষা" } });
  await useSession(page, agency);
  await page.goto("/agency");
  await page.locator("#up-trade").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.locator(".toast", { hasText: "শুধু PDF, JPG, PNG বা WebP" })).toBeVisible();
  await expect(page.locator(".doc.got")).toHaveCount(0);

  const other = await page.context().browser().newContext();
  const worker = await other.newPage();
  await useSession(worker, await signUp(request, "worker"));
  await worker.goto("/agency");
  await expect(worker.locator(".empty b")).toHaveText("এই পাতা এজেন্সি অ্যাকাউন্টের জন্য");
  await other.close();
});

test("the pricing page keeps workers free and never sells the check", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.locator(".plan")).toHaveCount(4);
  await expect(page.locator(".plan.best .price b")).toHaveText("১,৫০০ টাকা");
  await page.getByText("টাকা দিলে কি কোনো এজেন্সি যাচাইকৃত দেখাবে?").click();
  await expect(page.locator(".faq details").first()).toContainText("প্ল্যান শুধু প্রোফাইলের টুল দেয়");
  await page.locator(".js-lang").first().click();
  await expect(page.locator("h1")).toHaveText("Free for workers. Always.");
});

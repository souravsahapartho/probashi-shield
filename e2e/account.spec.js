import { test, expect } from "@playwright/test";
import { phone, signUp, useSession, watchErrors } from "./helpers.js";

test("a worker signs up, logs out and logs back in", async ({ page }) => {
  const errors = watchErrors(page);
  const number = phone();
  await page.goto("/login");
  await page.getByRole("tab", { name: "নতুন অ্যাকাউন্ট" }).click();
  await page.locator("#jName").fill("রহিম উদ্দিন");
  await page.locator("#jPhone").fill(number);
  await page.locator("#jPw").fill("rahim-pass-9");
  await page.locator("#fJoin button[type=submit]").click();
  await expect(page.locator("#who")).toHaveText("রহিম উদ্দিন");
  await expect(page.locator(".js-acct").first()).toHaveText("আমার অ্যাকাউন্ট");
  await expect(page.locator("#mine .empty")).toBeVisible();

  await page.locator("#logout").click();
  await expect(page.locator("#fLogin")).toBeVisible();
  await page.locator("#lId").fill(number);
  await page.locator("#lPw").fill("wrong-pass");
  await page.locator("#fLogin button[type=submit]").click();
  await expect(page.locator("#lErr")).toHaveText("নম্বর, ইমেইল বা পাসওয়ার্ড মেলেনি।");
  await page.locator("#lPw").fill("rahim-pass-9");
  await page.locator("#fLogin button[type=submit]").click();
  await expect(page.locator("#who")).toHaveText("রহিম উদ্দিন");
  expect(errors).toEqual([]);
});

test("sign-up checks the form before sending and refuses a used number", async ({ page }) => {
  const number = phone();
  await page.goto("/login");
  await page.getByRole("tab", { name: "নতুন অ্যাকাউন্ট" }).click();
  await page.locator("#fJoin button[type=submit]").click();
  await expect(page.locator("#jErr")).toHaveText("আপনার নাম লিখুন।");
  await page.locator("#jName").fill("করিম");
  await page.locator("#jPw").fill("short");
  await page.locator("#fJoin button[type=submit]").click();
  await expect(page.locator("#jErr")).toHaveText("মোবাইল নম্বর বা ইমেইল দিন।");
  await page.locator("#jPhone").fill("12345");
  await page.locator("#jPw").fill("long-enough-1");
  await page.locator("#fJoin button[type=submit]").click();
  await expect(page.locator("#jErr")).toContainText("বাংলাদেশি মোবাইল নম্বর");
  await page.locator("#jPhone").fill(number);
  await page.locator("#fJoin button[type=submit]").dblclick();
  await expect(page.locator("#who")).toHaveText("করিম");
  await page.locator("#logout").click();
  await page.getByRole("tab", { name: "নতুন অ্যাকাউন্ট" }).click();
  await page.locator("#jName").fill("করিম");
  await page.locator("#jPhone").fill(number);
  await page.locator("#jPw").fill("long-enough-1");
  await page.locator("#fJoin button[type=submit]").click();
  await expect(page.locator("#jErr")).toContainText("আগেই অ্যাকাউন্ট আছে");
});

test("an expired or unknown session drops back to logged out", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ps_token", "not-a-real-token");
    localStorage.setItem("ps_user", JSON.stringify({ id: 999, name: "পুরনো", role: "worker" }));
  });
  await page.goto("/login");
  await expect(page.locator("#fLogin")).toBeVisible();
  await expect(page.locator(".js-acct").first()).toHaveText("লগইন");
});

test("the logout button in the header or menu ends the session", async ({ page, request }, info) => {
  const errors = watchErrors(page);
  await useSession(page, await signUp(request));
  await page.goto("/agents");
  if (info.project.name === "phone" || info.project.name === "tablet") {
    await page.locator("#menuBtn").click();
    await page.locator(".drawer-tools .js-out").click();
  } else {
    await page.locator(".tools .js-out").click();
  }
  await expect(page.locator(".toast", { hasText: "লগ আউট হয়েছে" })).toBeVisible();
  await expect(page.locator(".tools .js-acct")).toHaveText("লগইন");
  await expect(page.locator(".js-out").first()).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("ps_token"))).toBeNull();
  expect(errors).toEqual([]);
});

test("an hour after login the session ends and says why", async ({ page, request }) => {
  const s = await signUp(request);
  await page.addInitScript(x => {
    if (!sessionStorage.getItem("ps_seeded")) {
      localStorage.setItem("ps_token", x.token);
      localStorage.setItem("ps_user", JSON.stringify(x.user));
      localStorage.setItem("ps_since", String(Date.now() - 61 * 60 * 1000));
      sessionStorage.setItem("ps_seeded", "1");
    }
  }, s);
  await page.goto("/vault");
  await expect(page.locator("#mTitle")).toHaveText("নিরাপত্তার জন্য লগ আউট করা হয়েছে");
  await expect(page.locator("#mBody")).toContainText("১ ঘণ্টা");
  await page.locator("#mYes").click();
  await expect(page).toHaveURL(/\/login\?next=%2Fvault/);
  await expect(page.locator("#fLogin")).toBeVisible();
  const me = await request.get("/py/auth/me", { headers: { Authorization: "Bearer " + s.token } });
  expect(me.status()).toBe(401);
});

test("the profile shows how long the session has left", async ({ page, request }) => {
  await useSession(page, await signUp(request));
  await page.goto("/login");
  await expect(page.locator("#sessLeft")).toContainText("১ ঘণ্টা পর নিজে থেকে লগ আউট");
});

test("data on the phone can be backed up and restored", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/vault");
  await page.locator("#sample").click();
  await page.goto("/tracker");
  await page.locator("#st0").check();
  await page.goto("/login");
  await page.locator("#showLocal").click();
  await expect(page.locator("#counts div").first()).toContainText("৪");
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#exp").click()]);
  expect(file.suggestedFilename()).toMatch(/^probashi-shield-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await file.path();

  await page.evaluate(() => localStorage.removeItem("ps_state_v1"));
  await page.reload();
  await expect(page.locator("#counts div").first()).toContainText("০");
  await page.locator("#imp").setInputFiles(path);
  await expect(page.locator("#mBody")).toContainText("৪টি পেমেন্ট");
  await page.locator("#mYes").click();
  await expect(page.locator(".toast", { hasText: "ফেরত আনা হয়েছে" })).toBeVisible();
  await expect(page.locator("#counts div").first()).toContainText("৪");
  await expect(page.locator("#counts div").nth(1)).toContainText("১");

  await page.locator("#imp").setInputFiles(path);
  await expect(page.locator(".toast", { hasText: "আগে থেকেই" })).toBeVisible();

  await page.locator("#imp").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"hello":1}') });
  await expect(page.locator("#impErr")).toContainText("ব্যাকআপ ফাইল নয়");
  await page.goto("/vault");
  await expect(page.locator("#tbl")).toContainText("পদ্মা ওভারসিজ এজেন্সি");
  expect(errors).toEqual([]);
});

test("the login and sign-up forms fit on one screen", async ({ page }) => {
  const errors = watchErrors(page);
  const size = () => page.evaluate(() => ({ page: document.documentElement.scrollHeight, screen: window.innerHeight, header: document.querySelector(".site-header").offsetHeight, card: document.querySelector(".auth-card").offsetHeight }));
  const fits = async () => { const s = await size(); return s.page <= s.screen + 2 || JSON.stringify(s); };
  await page.goto("/login");
  await expect(page.locator("#fLogin")).toBeVisible();
  expect(await fits(), "login fits").toBe(true);
  await page.getByRole("tab", { name: "নতুন অ্যাকাউন্ট" }).click();
  await expect(page.locator("#fJoin")).toBeVisible();
  expect(await fits(), "sign-up fits").toBe(true);
  await page.locator("#showLocal").click();
  await expect(page.locator("#local")).toBeVisible();
  expect(errors).toEqual([]);
});

test("agency and admin links open the login page in their own mode", async ({ page }) => {
  await page.goto("/login?as=agency&next=/agency");
  await expect(page.locator("#authH")).toHaveText("এজেন্সি লগইন বা নতুন অ্যাকাউন্ট");
  await expect(page.locator("#fJoin")).toBeVisible();
  await expect(page.locator("input[name=role][value=agency]")).toBeChecked();
  await page.goto("/login?as=admin&next=/admin");
  await expect(page.locator("#authH")).toHaveText("অ্যাডমিন লগইন");
  await expect(page.locator("#tJoin")).toBeHidden();
  await expect(page.locator("#fLogin")).toBeVisible();
});

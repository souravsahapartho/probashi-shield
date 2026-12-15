import { test, expect } from "@playwright/test";
import { phone, watchErrors } from "./helpers.js";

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

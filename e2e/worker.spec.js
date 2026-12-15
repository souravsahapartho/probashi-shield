import { test, expect } from "@playwright/test";
import { signUp, useSession, watchErrors } from "./helpers.js";

test("tracker progress is saved to the account and survives a cleared phone", async ({ page, request }) => {
  const errors = watchErrors(page);
  await useSession(page, await signUp(request));
  await page.goto("/tracker");
  await expect(page.locator("#mode")).toBeHidden();
  for (const i of [0, 1, 2]) await page.locator("#st" + i).check();
  await expect(page.locator("#pct")).toContainText("৯টির মধ্যে ৩টি");
  await expect(page.locator("#cheer")).toContainText("বাকি");
  await page.waitForTimeout(700);
  await page.evaluate(() => localStorage.removeItem("ps_state_v1"));
  await page.reload();
  await expect(page.locator("#pct")).toContainText("৯টির মধ্যে ৩টি");
  expect(errors).toEqual([]);
});

test("receipts are saved to the account, listed and deleted", async ({ page, request }) => {
  await useSession(page, await signUp(request));
  await page.goto("/vault");
  await expect(page.locator("#sample")).toBeHidden();
  await page.locator("#to").fill("পদ্মা ওভারসিজ");
  await page.locator("#amt").fill("150000");
  await page.locator("#f button[type=submit]").click();
  await expect(page.locator("#tbl")).toContainText("পদ্মা ওভারসিজ");
  await page.reload();
  await expect(page.locator("#tbl")).toContainText("পদ্মা ওভারসিজ");
  await page.locator("[data-del]").first().click();
  await page.locator("#mYes").click();
  await expect(page.locator("#tbl")).not.toContainText("পদ্মা ওভারসিজ");
});

test("a sample offer check shows up in the account's history", async ({ page, request }) => {
  await useSession(page, await signUp(request));
  await page.goto("/scan-offer");
  await page.locator(".chip[data-s]").first().click();
  await expect(page.locator("#out .gauge")).toBeVisible();
  await expect(page.locator(".toast", { hasText: "অ্যাকাউন্টে" })).toBeVisible();
  await page.goto("/login");
  await expect(page.locator("#scans .ritem")).toHaveCount(1);
});

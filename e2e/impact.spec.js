import { test, expect } from "@playwright/test";
import { noSideScroll, watchErrors } from "./helpers.js";

test("the impact page counts up live totals and hides small numbers", async ({ page, request }) => {
  const errors = watchErrors(page);
  const live = await (await request.get("/py/impact")).json();
  await page.goto("/impact");
  await expect(page.locator(".counter")).toHaveCount(8);
  await expect(page.locator(".counter b").nth(6)).toHaveText(new Intl.NumberFormat("bn-BD").format(live.agenciesListed));
  await expect(page.locator("#asof")).toContainText("প্রতি মিনিটে");
  await noSideScroll(page);
  expect(errors).toEqual([]);
});

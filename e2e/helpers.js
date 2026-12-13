import { expect } from "@playwright/test";

let seq = 0;
export function phone() {
  seq += 1;
  return "017" + String(Date.now() % 1e6).padStart(6, "0") + String(seq % 100).padStart(2, "0");
}

export async function signUp(request, role = "worker") {
  const res = await request.post("/py/auth/signup", {
    data: { name: "পরীক্ষা কর্মী", password: "test-pass-1", phone: phone(), role }
  });
  expect(res.status()).toBe(201);
  return res.json();
}

export async function logIn(request, login, password) {
  const res = await request.post("/py/auth/login", { data: { login, password } });
  expect(res.ok()).toBeTruthy();
  return res.json();
}

export async function useSession(page, session) {
  await page.addInitScript(s => {
    if (!sessionStorage.getItem("ps_seeded")) {
      localStorage.setItem("ps_token", s.token);
      localStorage.setItem("ps_user", JSON.stringify(s.user));
      sessionStorage.setItem("ps_seeded", "1");
    }
  }, session);
}

export function watchErrors(page) {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => {
    if (m.type() === "error" && !/fonts\.(googleapis|gstatic)\.com|Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

export async function noSideScroll(page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over, "page scrolls sideways").toBeLessThanOrEqual(0);
}

export const pngPixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAF0lEQVR4nGP8z4APMOGVZRhVMKpg6CgAAP4BHwH0LyqWAAAAAElFTkSuQmCC",
  "base64"
);

import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config.js";

const pick = [
  "iPhone SE (3rd gen)",
  "iPhone 13 Mini",
  "iPhone 15",
  "iPhone 15 landscape",
  "iPhone 16 Pro Max",
  "iPhone 17 Pro",
  "iPhone Air",
  "Galaxy S24",
  "Galaxy A55",
  "Galaxy Z Flip 7",
  "Galaxy Z Fold 7",
  "Pixel 7a",
  "Pixel 10 Pro XL",
  "Moto G4",
  "Nokia Lumia 520",
  "iPad Mini",
  "iPad (gen 11)",
  "iPad Pro 11",
  "iPad Pro 11 landscape",
  "Galaxy Tab S9"
];

const screens = {
  "MacBook Air 13": { width: 1470, height: 956, deviceScaleFactor: 2 },
  "MacBook Pro 16": { width: 1728, height: 1117, deviceScaleFactor: 2 },
  "Laptop 1366": { width: 1366, height: 768, deviceScaleFactor: 1 },
  "Laptop 1536": { width: 1536, height: 864, deviceScaleFactor: 1.25 },
  "Monitor 2560": { width: 2560, height: 1440, deviceScaleFactor: 1 }
};

const phones = pick.map(name => ({ name, use: { ...devices[name] } }));
const desks = Object.entries(screens).map(([name, s]) => ({
  name,
  use: { ...devices["Desktop Chrome"], viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.deviceScaleFactor, defaultBrowserType: name.startsWith("MacBook") ? "webkit" : "chromium", browserName: name.startsWith("MacBook") ? "webkit" : "chromium" }
}));

export default defineConfig({
  ...base,
  testMatch: ["layout.spec.js", "devices.spec.js"],
  timeout: 45_000,
  workers: process.env.CI ? 2 : 1,
  projects: [...phones, ...desks]
});

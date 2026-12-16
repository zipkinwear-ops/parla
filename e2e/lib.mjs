import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

// Playwright is provided by the environment (or `npm i -D playwright`); resolve it via require so NODE_PATH works.
const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");

export const BASE = process.env.BASE_URL ?? "http://localhost:3100";
export const OUT = path.join(import.meta.dirname, "artifacts");
fs.mkdirSync(OUT, { recursive: true });
export const log = (...a) => console.log("•", ...a);

export async function openBrowser() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ locale: "tr-TR", viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return { browser, page, errors };
}

export function relevantErrors(errors) {
  return errors.filter((e) => !/favicon|speechSynthesis|AudioContext/i.test(e));
}

/** Register a fresh account and finish onboarding (English, beginner). */
export async function registerAndOnboard(page, { email, password, name = "Deniz" }) {
  await page.goto(`${BASE}/register`);
  await page.getByLabel("Sana nasıl hitap edelim?").fill(name);
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(password);
  await page.locator('input[name="terms"]').check();
  await page.locator('input[name="age"]').check();
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await page.waitForURL("**/onboarding");
  await page.getByRole("button", { name: /İngilizce/ }).click();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: /Amerikan/ }).click();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: "Seyahat" }).click();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: /Tamamen yeni/ }).click();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: /Düzenli/ }).click();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: "Öğrenmeye başla" }).click();
  await page.waitForURL("**/home");
}

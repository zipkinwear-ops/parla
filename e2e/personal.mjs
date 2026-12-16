/**
 * Browser E2E of the default personal installation, on a phone-sized screen
 * (no OWNER_EMAILS, no PUBLIC_SIGNUP, no paid service configured):
 *   the address opens straight on sign-up → the first account becomes the
 *   owner → onboarding has no AI step → navigation, home, academies, speaking
 *   and settings show no paid feature, and their pages redirect home → nothing
 *   is locked behind a plan → after signing out, sign-up is closed and the
 *   address opens on sign-in.
 *
 * Usage: BASE_URL=http://localhost:3100 node e2e/personal.mjs
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const password = "a perfectly fine passphrase";
const log = (...a) => console.log("•", ...a);

const browser = await chromium.launch();
const context = await browser.newContext({ locale: "tr-TR", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

const links = (href) => page.locator(`a[href="${href}"]`).count();

try {
  log("personal: the address opens on sign-up, and the first account becomes the owner");
  await page.goto(BASE);
  await page.waitForURL("**/register");
  await page.getByTestId("register-personal").waitFor();
  await page.getByLabel("Sana nasıl hitap edelim?").fill("Sahip");
  await page.getByLabel("E-posta").fill("Me@Example.com");
  await page.getByLabel("Şifre").fill(password);
  await page.locator('input[name="terms"]').check();
  await page.locator('input[name="age"]').check();
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await page.waitForURL("**/onboarding");

  log("personal: onboarding has no AI step");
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
  assert.equal(await page.getByText("Dil ikizine bir isim ver").isVisible(), false, "no AI twin name");
  await page.getByRole("button", { name: "Öğrenmeye başla" }).click();
  await page.waitForURL("**/home");

  log("personal: no paid feature in navigation or on home, and their pages lead home");
  await page.locator('a[href="/library"]').first().waitFor({ state: "attached" });
  for (const href of ["/tutor", "/write", "/plans"]) assert.equal(await links(href), 0, `no link to ${href}`);
  assert.ok((await links("/library")) > 0, "library is in the navigation");
  for (const path of ["/tutor", "/write", "/plans"]) {
    await page.goto(BASE + path);
    await page.waitForURL("**/home");
  }

  log("personal: every level open; academies, speaking and settings show only free features");
  await page.goto(`${BASE}/library`);
  await page.getByTestId("library-readings").waitFor();
  assert.equal(await page.getByText("Plus planında").count(), 0, "nothing locked behind a plan");
  await page.goto(`${BASE}/academies`);
  await page.getByTestId("academies").locator("a").first().click();
  await page.waitForURL("**/academies/**");
  await page.getByRole("heading", { level: 1 }).waitFor();
  assert.equal(await page.getByTestId("academy-scenarios").count(), 0, "no AI role-plays");
  assert.equal(await page.getByTestId("academy-writing").count(), 0, "no AI writing feedback");
  await page.goto(`${BASE}/speak`);
  await page.getByRole("heading", { level: 1 }).waitFor();
  assert.equal(await page.getByTestId("phoneme-status").count(), 0, "no cloud scoring label");
  await page.goto(`${BASE}/settings`);
  await page.getByRole("heading", { level: 1 }).waitFor();
  assert.equal(await page.getByLabel("İkizinin adı").isVisible(), false, "no AI tutor settings");

  log("personal: after signing out, sign-up is closed and the address opens on sign-in");
  // On a phone, sign-out is in Settings (the header has no room for it).
  await page.getByTestId("settings-sign-out").click();
  await page.waitForURL("**/login");
  await page.goto(`${BASE}/register`);
  await page.waitForURL("**/login");
  await page.getByLabel("E-posta").fill("me@example.com");
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/home");

  assert.deepEqual(errors, [], "no browser errors");
  log("E2E personal installation passed ✔");
} catch (e) {
  console.error(e);
  await page.screenshot({ path: new URL("./artifacts/personal-failure.png", import.meta.url).pathname }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}

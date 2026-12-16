/**
 * Browser E2E of the core vertical slice, against a running server:
 *   register → onboarding → home → first lesson (all exercise types) →
 *   server-graded summary → progress visible on home → learn path →
 *   review page → tutor (not connected) → progress → plans & tutor waitlist → library →
 *   sign out → sign in → settings → data export → account deletion.
 *
 * Usage: BASE_URL=http://localhost:3100 node e2e/journey.mjs
 */
import { createRequire } from "node:module";

// Playwright is provided by the environment (or `npm i -D playwright`); resolve it via require so NODE_PATH works.
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const OUT = path.join(import.meta.dirname, "artifacts");
fs.mkdirSync(OUT, { recursive: true });

const email = `e2e-${Date.now()}@example.com`;
const password = "a perfectly fine passphrase";
const log = (...a) => console.log("•", ...a);

async function answerLesson(page) {
  let shot = false;
  for (let step = 0; step < 120; step++) {
    if (await page.getByTestId("session-summary").isVisible().catch(() => false)) return step;
    const ex = page.getByTestId("exercise");
    try {
      await ex.waitFor({ timeout: 15_000 });
    } catch {
      if (await page.getByTestId("session-summary").isVisible().catch(() => false)) return step;
      throw new Error("No exercise and no summary visible");
    }
    const type = await ex.getAttribute("data-type");
    const check = page.getByTestId("lesson-check");
    switch (type) {
      case "intro":
      case "grammar_intro":
        await check.click();
        continue;
      case "choice":
        await ex.getByRole("radio").first().click();
        if (!shot) {
          shot = true;
          await page.screenshot({ path: path.join(OUT, "04a-choice.png") });
        }
        break;
      case "build": {
        const bank = ex.locator("div[dir]").nth(1);
        for (let i = 0; i < 3; i++) await bank.locator("button:not([disabled])").first().click();
        break;
      }
      case "type":
        await ex.locator("textarea").fill("test answer");
        break;
      case "match": {
        const left = ex.getByTestId("match-left").locator("button");
        const right = ex.getByTestId("match-right").locator("button");
        const count = await left.count();
        for (let i = 0; i < count; i++) {
          for (let j = 0; j < count; j++) {
            if (await left.nth(i).isDisabled()) break;
            if (await right.nth(j).isDisabled()) continue;
            await left.nth(i).click();
            await right.nth(j).click();
            await page.waitForTimeout(80);
          }
        }
        await page.getByTestId("lesson-continue").click();
        continue;
      }
      case "speak":
        await page.getByTestId("lesson-skip").click();
        continue;
      default:
        throw new Error(`Unknown exercise type ${type}`);
    }
    await check.click();
    await page.getByTestId("lesson-continue").click();
  }
  throw new Error("Lesson did not finish");
}

const browser = await chromium.launch();
const context = await browser.newContext({ locale: "tr-TR", viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

try {
  log("landing (+ security headers and web app manifest)");
  const landing = await page.goto(BASE);
  const csp = landing.headers()["content-security-policy"] ?? "";
  for (const d of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'"]) assert.ok(csp.includes(d), `CSP has ${d}`);
  assert.ok(!csp.includes("unsafe-eval"), "no eval in production");
  const manifest = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  assert.equal(manifest.short_name, "Parla");
  for (const icon of manifest.icons) assert.equal((await fetch(`${BASE}${icon.src}`)).status, 200, icon.src);
  await page.getByRole("heading", { level: 1 }).waitFor();
  assert.match(await page.locator("h1").innerText(), /Yedi dilde/);
  await page.screenshot({ path: path.join(OUT, "01-landing.png") });

  log("register (validation first)");
  await page.goto(`${BASE}/register`);
  await page.getByLabel("Sana nasıl hitap edelim?").fill("Deniz");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill("short");
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await page.getByText("En az 10 karakter kullan.").waitFor();
  await page.getByLabel("Şifre").fill(password);
  await page.locator('input[name="terms"]').check();
  await page.locator('input[name="age"]').check();
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await page.waitForURL("**/onboarding");

  log("onboarding");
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
  await page.screenshot({ path: path.join(OUT, "02-onboarding-privacy.png") });
  await page.getByRole("button", { name: "Öğrenmeye başla" }).click();
  await page.waitForURL("**/home");

  log("home (fresh account shows honest zeros)");
  await page.getByText("İlk dersin hazır.").waitFor();
  await page.screenshot({ path: path.join(OUT, "03-home-new.png"), fullPage: true });
  await page.getByRole("link", { name: /Başla/ }).first().click();
  await page.waitForURL("**/lesson/**");

  log("lesson");
  const steps = await answerLesson(page);
  log(`lesson finished after ${steps} steps`);
  await page.screenshot({ path: path.join(OUT, "04-summary.png"), fullPage: true });
  const summary = await page.getByTestId("session-summary").innerText();
  assert.match(summary, /\+\d+/, "summary shows earned XP");
  assert.match(summary, /İlk Adım/, "first-steps achievement unlocked");

  log("home reflects saved progress");
  await page.getByRole("link", { name: "Ana sayfaya dön" }).click();
  await page.waitForURL("**/learn");
  await page.goto(`${BASE}/home`);
  await page.getByText("Sıradaki ders").waitFor();
  const header = await page.locator("header").first().innerText();
  assert.doesNotMatch(header.replace(/\s+/g, " "), /XP: 0\b/);
  await page.screenshot({ path: path.join(OUT, "05-home-after.png"), fullPage: true });

  log("notifications: created by the real badge unlock");
  const bell = page.getByTestId("notification-bell");
  assert.match((await bell.getAttribute("aria-label")) ?? "", /okunmamış/, "bell announces unread notifications");
  await bell.click();
  await page.waitForURL("**/notifications");
  const inbox = page.getByTestId("notifications");
  await inbox.getByText("Yeni rozet: 🌱 İlk Adım").waitFor();
  await page.screenshot({ path: path.join(OUT, "05a-notifications.png"), fullPage: true });
  await inbox.getByRole("button", { name: /İlk Adım/ }).click();
  await page.waitForURL("**/progress#achievements");
  await page.goto(`${BASE}/notifications`);
  if (await page.getByRole("button", { name: "Tümünü okundu say" }).count()) {
    await page.getByRole("button", { name: "Tümünü okundu say" }).click();
    await page.waitForURL("**/notifications");
  }
  await page.getByTestId("unread-count").waitFor({ state: "detached" });
  assert.equal(await page.getByTestId("notification-bell").getAttribute("aria-label"), "Bildirimler");
  assert.equal(await page.locator('[data-testid="notifications"] [data-read="0"]').count(), 0);

  log("learn path");
  await page.goto(`${BASE}/learn`);
  await page.getByText("Önerilen").first().waitFor();
  await page.screenshot({ path: path.join(OUT, "06-learn.png") });

  log("review page");
  await page.goto(`${BASE}/review`);
  await page.getByRole("heading", { name: "Tekrar", exact: true }).waitFor();

  log("AI tutor without a provider key: honest 'not connected' state");
  await page.goto(`${BASE}/tutor`);
  await page.getByTestId("tutor-not-configured").waitFor();
  assert.ok(await page.getByTestId("start-free-chat").isDisabled(), "chat cannot start without a provider");

  log("progress: real activity only");
  await page.goto(`${BASE}/progress`);
  await page.getByRole("heading", { name: "İlerleme", exact: true }).waitFor();
  const achievements = await page.getByTestId("achievements").innerText();
  assert.match(achievements, /İlk Adım/, "the unlocked achievement is listed");
  await page.screenshot({ path: path.join(OUT, "07a-progress.png"), fullPage: true });

  log("plans without payment keys: honest, no fake checkout");
  await page.goto(`${BASE}/plans`);
  await page.getByTestId("billing-off").waitFor();
  assert.match(await page.getByTestId("current-plan").innerText(), /Ücretsiz/);
  for (const id of ["plus", "ultimate"]) {
    const btn = page.getByTestId(`plan-${id}`).getByRole("button");
    assert.ok(await btn.isDisabled(), `${id} upgrade is disabled without Stripe`);
  }
  await page.getByRole("link", { name: "Yıllık" }).click();
  await page.waitForURL("**/plans?interval=year");
  await page.getByText(/aylık ödemeye göre yaklaşık/).first().waitFor();
  const hook = await page.request.post(`${BASE}/api/billing/webhook`, { data: "{}", headers: { "content-type": "application/json" } });
  assert.equal(hook.status(), 503, "webhook refuses to process anything when billing is not configured");
  await page.getByLabel("Dil").selectOption("de");
  await page.getByLabel(/Neye çalışmak istersin/).fill("İş toplantıları");
  await page.getByRole("button", { name: "Bekleme listesine katıl" }).click();
  await page.getByTestId("waitlist-joined").waitFor();
  assert.match(await page.getByTestId("waitlist-joined").innerText(), /Almanca/);
  await page.screenshot({ path: path.join(OUT, "07b-plans.png"), fullPage: true });
  await page.getByRole("button", { name: "Listeden çık" }).click();
  await page.getByRole("button", { name: "Bekleme listesine katıl" }).waitFor();

  log("speech providers without keys: honest labels, routes refuse");
  const ultimateCard = (await page.getByTestId("plan-ultimate").textContent()) ?? "";
  assert.equal((ultimateCard.match(/henüz bağlı değil/g) ?? []).length, 2, "premium voice and phoneme scoring marked as not connected");
  const ttsOff = await page.request.post(`${BASE}/api/speech/tts`, { data: { text: "Hello", lang: "en" } });
  assert.equal(ttsOff.status(), 404);
  assert.equal((await ttsOff.json()).error, "not_configured");
  const assessOff = await page.request.post(`${BASE}/api/speech/assess?set=en.pr.th&target=think`, { data: Buffer.from("RIFF"), headers: { "content-type": "audio/wav" } });
  assert.equal(assessOff.status(), 404);
  const anon = await fetch(`${BASE}/api/speech/tts`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Hello", lang: "en" }) });
  assert.equal(anon.status, 401, "speech routes need a session");
  await page.goto(`${BASE}/speak`);
  assert.match(await page.getByTestId("phoneme-status").innerText(), /bağlı değil/);

  log("library: reading with server-graded questions");
  await page.goto(`${BASE}/library`);
  await page.getByTestId("library-readings").waitFor();
  await page.getByTestId("library-item").first().click();
  await page.waitForURL("**/library/**");
  await page.getByTestId("reading-text").waitFor();
  const quiz = page.getByTestId("comprehension");
  assert.ok(await page.getByTestId("comprehension-submit").isDisabled(), "cannot submit before answering");
  for (const group of await quiz.locator("fieldset").all()) await group.locator("label").first().click();
  await page.getByTestId("comprehension-submit").click();
  const quizResult = await page.getByTestId("comprehension-result").innerText();
  assert.match(quizResult, /\d+ sorudan \d+ doğru/);
  assert.match(quizResult, /\+\d+ XP/, "a first completion earns XP");
  await page.screenshot({ path: path.join(OUT, "07c-library-reading.png"), fullPage: true });
  await page.goto(`${BASE}/library`);
  await page.getByText(/Son puan \d+\/\d+/).first().waitFor();

  log("academies: real progress, honest simulation state");
  await page.goto(`${BASE}/academies`);
  await page.getByTestId("academies").waitFor();
  assert.equal(await page.getByTestId("academies").locator("li").count(), 5);
  assert.match(await page.getByTestId("academy-conversation").innerText(), /[1-9]\d*\/\d+ tamamlandı/, "the completed lesson counts");
  assert.match(await page.getByTestId("academy-business").innerText(), /0\/\d+ tamamlandı/);
  await page.getByTestId("academy-conversation").click();
  await page.waitForURL("**/academies/conversation");
  await page.getByTestId("academy-units").waitFor();
  assert.ok((await page.getByTestId("academy-units").locator('[data-done="0"] a').first().getAttribute("href")).startsWith("/lesson/"));
  await page.getByTestId("academy-scenarios").getByRole("link", { name: "Simülasyonlara git" }).waitFor();
  assert.equal(await page.getByTestId("academy-scenarios").getByRole("button", { name: "Başla" }).count(), 0, "no start buttons without the AI connection");
  await page.screenshot({ path: path.join(OUT, "07e-academy.png"), fullPage: true });

  log("community: join, post, rules enforced, reply with a correction, delete");
  await page.goto(`${BASE}/community`);
  await page.getByTestId("community-join").waitFor();
  assert.equal(await page.getByTestId("composer").count(), 0, "no composer before agreeing to the rules");
  await page.getByRole("button", { name: "Kabul ediyorum, katıl" }).click();
  await page.getByTestId("composer").waitFor();
  const composer = page.getByTestId("composer");
  await composer.getByRole("textbox").fill("Free lessons at https://spam.example");
  await composer.getByRole("button", { name: "Yayınla" }).click();
  await page.getByText("Toplulukta bağlantı paylaşılamaz.").waitFor();
  await composer.getByRole("textbox").fill("Is it 'in the bus' or 'on the bus'?");
  await composer.getByText("Soru", { exact: true }).click();
  await composer.getByRole("button", { name: "Yayınla" }).click();
  await composer.getByText("Yayınlandı.").waitFor();
  const myPost = page.getByTestId("post").filter({ hasText: "on the bus" });
  await myPost.waitFor();
  assert.match(await myPost.innerText(), /Soru/);
  await page.screenshot({ path: path.join(OUT, "07d-community.png"), fullPage: true });
  await myPost.getByRole("link", { name: /yanıt/ }).click();
  await page.waitForURL(/\/community\/\d+$/);
  await page.getByLabel("Yanıtla").fill("Answering myself: 'on the bus' is right.");
  await page.getByLabel("Önerilen düzeltme (isteğe bağlı)").fill("I'm on the bus.");
  await page.getByRole("button", { name: "Yanıtı gönder" }).click();
  await page.getByText("Yanıt gönderildi.").waitFor();
  await page.getByTestId("reply").filter({ hasText: "I'm on the bus." }).waitFor();
  await page.getByTestId("thread-post").getByLabel("Diğer işlemler").click();
  await page.getByTestId("thread-post").getByRole("button", { name: "Sil" }).click();
  await page.waitForURL("**/community?deleted=1");
  assert.equal(await page.getByTestId("post").filter({ hasText: "on the bus" }).count(), 0);

  log("dark mode + mobile");
  await page.evaluate(() => localStorage.setItem("parla-theme", "dark"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/home`);
  await page.getByText("Günlük hedef").first().waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.classList.contains("dark")));
  await page.screenshot({ path: path.join(OUT, "07-home-mobile-dark.png"), fullPage: true });

  log("password reset without an email provider: honest state");
  await page.goto(`${BASE}/forgot-password`);
  await page.getByTestId("email-not-configured").waitFor();
  assert.equal(await page.getByRole("button", { name: "Sıfırlama bağlantısı gönder" }).count(), 0, "no form that cannot work");
  await page.goto(`${BASE}/home`);

  log("sign out (from Settings on a phone) → sign in");
  await page.goto(`${BASE}/settings`);
  await page.getByTestId("settings-sign-out").click();
  await page.waitForURL(BASE + "/");
  await page.goto(`${BASE}/login`);
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill("wrong password!!");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.getByText("E-posta ya da şifre hatalı.").waitFor();
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/home");

  log("settings: save preferences");
  await page.goto(`${BASE}/settings`);
  await page.getByTestId("settings-form").waitFor();
  await page.locator('label:has(input[name="dailyGoalXp"][value="50"])').click();
  await page.getByRole("button", { name: /Sınav koçu/ }).click();
  await page.getByTestId("settings-save").click();
  await page.getByText("Ayarlar kaydedildi.").waitFor();
  assert.ok(await page.locator('input[name="dailyGoalXp"][value="50"]').isChecked(), "form keeps saved values after submit");
  await page.reload();
  assert.ok(await page.locator('input[name="dailyGoalXp"][value="50"]').isChecked(), "daily goal persisted");
  assert.equal(await page.getByRole("button", { name: /Sınav koçu/ }).getAttribute("aria-pressed"), "true", "persona persisted");
  await page.screenshot({ path: path.join(OUT, "08-settings.png"), fullPage: true });

  log("settings: data export");
  const res = await page.request.get(`${BASE}/api/account/export`);
  assert.equal(res.status(), 200);
  assert.match(res.headers()["content-disposition"] ?? "", /attachment/);
  const data = await res.json();
  assert.equal(data.format, "parla-export");
  assert.equal(data.user.email, email);
  assert.equal(data.settings.dailyGoalXp, 50);
  assert.ok(data.lessonProgress.length >= 1, "export contains lesson progress");
  assert.ok(!JSON.stringify(data).includes("passwordHash"), "no password hash in export");

  log("settings: delete account");
  await page.getByText("Hesabımı kalıcı olarak sil").first().click();
  const del = page.getByTestId("delete-form");
  await del.locator('input[name="confirm"]').fill("SİL");
  await del.locator('input[name="password"]').fill("wrong password!!");
  await del.getByRole("button").click();
  await page.getByText("Şifre hatalı.").waitFor();
  await del.locator('input[name="password"]').fill(password);
  await del.getByRole("button").click();
  await page.waitForURL(/\/\?deleted=1$/);
  await page.getByText("kalıcı olarak silindi").waitFor();
  assert.equal((await page.request.get(`${BASE}/api/account/export`)).status(), 401, "session gone after deletion");
  await page.goto(`${BASE}/login`);
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre").fill(password);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.getByText("E-posta ya da şifre hatalı.").waitFor();

  const relevant = errors.filter((e) => !/favicon|speechSynthesis|AudioContext/i.test(e));
  assert.deepEqual(relevant, [], `browser errors: ${relevant.join("\n")}`);
  log("E2E journey passed ✔");
} catch (err) {
  await page.screenshot({ path: path.join(OUT, "failure.png"), fullPage: true }).catch(() => {});
  console.error("Browser errors:", errors);
  throw err;
} finally {
  await browser.close();
}

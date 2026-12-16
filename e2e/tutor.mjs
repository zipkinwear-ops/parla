/**
 * Browser E2E of the AI tutor against a server whose Anthropic base URL points
 * at the local test double (e2e/mock-anthropic.mjs). Exercises the real SDK
 * call path: consent → free chat → corrections → evaluation → simulation.
 *
 * Usage: BASE_URL=… MOCK_URL=… node e2e/tutor.mjs
 */
import assert from "node:assert/strict";
import path from "node:path";
import { BASE, OUT, log, openBrowser, registerAndOnboard, relevantErrors } from "./lib.mjs";

const MOCK = process.env.MOCK_URL ?? "http://127.0.0.1:3124";
const MAILS = process.env.MAILS_URL ?? "http://127.0.0.1:3126/__mails";

async function mailTo(address, subject) {
  for (let i = 0; i < 40; i++) {
    const all = await (await fetch(MAILS)).json();
    const m = all.filter((x) => x.to === address && subject.test(x.subject)).at(-1);
    if (m) return m;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no email "${subject}" for ${address}`);
}
const linkIn = (text) => text.match(/https?:\/\/\S+token=[\w-]+/)[0];
const email = `e2e-tutor-${Date.now()}@example.com`;
const password = "a perfectly fine passphrase";
const { browser, page, errors } = await openBrowser();

async function send(text) {
  const before = await page.getByTestId("assistant-message").count();
  await page.getByTestId("tutor-input").fill(text);
  await page.getByTestId("tutor-send").click();
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid="assistant-message"]').length > n, before);
}

try {
  log("register + onboarding (AI consent not given yet)");
  await registerAndOnboard(page, { email, password, name: "Deniz" });

  log("community requires a verified email when email is configured");
  await page.goto(`${BASE}/community`);
  await page.getByRole("button", { name: "Kabul ediyorum, katıl" }).click();
  await page.getByTestId("verify-first").waitFor();
  assert.equal(await page.getByTestId("composer").count(), 0, "unverified accounts cannot post");

  log("email verification over SMTP (local test double)");
  const verifyMail = await mailTo(email, /doğrula/i);
  await page.goto(`${BASE}/settings`);
  assert.match(await page.getByTestId("email-status").innerText(), /Henüz doğrulanmadı/);
  await page.goto(linkIn(verifyMail.text));
  await page.waitForURL("**/settings?verified=1");
  assert.match(await page.getByTestId("email-status").innerText(), /Doğrulandı/);
  await page.goto(`${BASE}/community`);
  await page.getByTestId("composer").waitFor();

  log("tutor: consent gate");
  await page.goto(`${BASE}/tutor`);
  await page.getByText("Yapay zekâ özelliklerine izin ver").first().waitFor();
  assert.ok(await page.getByTestId("start-free-chat").isDisabled(), "no chat before consent");
  await page.getByRole("button", { name: "İzin ver ve devam et" }).click();
  await page.getByRole("button", { name: "İzin ver ve devam et" }).waitFor({ state: "detached" });
  await page.waitForFunction(() => !document.querySelector('[data-testid="start-free-chat"]')?.hasAttribute("disabled"));
  await page.screenshot({ path: path.join(OUT, "20-tutor.png"), fullPage: true });

  log("free conversation with corrections");
  await page.getByTestId("start-free-chat").click();
  await page.waitForURL(/\/tutor\/[0-9a-f-]{36}$/);
  await send("Hello! I am work in a bank.");
  const corrections = page.getByTestId("corrections").first();
  await corrections.waitFor();
  assert.match(await corrections.innerText(), /I work/);
  assert.match(await corrections.innerText(), /'be' fiili/, "tag label shown");
  await page.getByRole("button", { name: "Çeviri" }).first().click();
  await page.getByText("İşinde en çok neyi seviyorsun?").waitFor();
  await send("I like my colleagues.");
  await page.getByText("Hata yok").first().waitFor();
  await send("We help people with money.");
  await page.screenshot({ path: path.join(OUT, "21-tutor-chat.png"), fullPage: true });
  await page.getByTestId("end-conversation").click();
  await page.getByTestId("confirm-end").click();
  await page.getByTestId("evaluation").waitFor();
  assert.match(await page.getByTestId("evaluation").innerText(), /Değerlendirme/);

  log("corrections feed weak spots on home");
  await page.goto(`${BASE}/home`);
  await page.getByText("'be' fiili").first().waitFor();

  log("simulation: opener, objectives, evaluation, daily limit");
  await page.goto(`${BASE}/tutor`);
  await page.getByRole("button", { name: "Başla: Kafede sipariş" }).click();
  await page.waitForURL(/\/tutor\/[0-9a-f-]{36}$/);
  await page.getByText("Welcome to the café").waitFor();
  await send("Hello, a coffee please.");
  await send("Large, please.");
  await send("How much is it?");
  await page.getByText("Hedefler · 3/3").waitFor();
  await page.getByTestId("end-conversation").click();
  await page.getByTestId("confirm-end").click();
  await page.getByTestId("evaluation").waitFor();
  const evalText = await page.getByTestId("evaluation").innerText();
  assert.match(evalText, /a2/i);
  assert.match(evalText, /Could I have a large latte/);
  await page.screenshot({ path: path.join(OUT, "22-simulation-evaluation.png"), fullPage: true });
  await page.goto(`${BASE}/tutor`);
  await page.getByText("Bugünkü simülasyon hakkını kullandın.").waitFor();
  assert.ok(await page.getByRole("button", { name: "Başla: Otelde giriş" }).isDisabled(), "free plan: one simulation per day");

  log("writing academy: AI feedback");
  await page.goto(`${BASE}/write`);
  await page.getByTestId("writing-prompt").first().click();
  await page.waitForURL(/\/write\/en\.w\./);
  assert.ok(await page.getByTestId("writing-submit").isDisabled(), "too short to submit");
  await page
    .getByTestId("writing-input")
    .fill("My name is Ada. I am thirty years old and I live in Izmir. I has a cat and a small garden. I work in a bank but I like music and swimming a lot.");
  await page.getByTestId("writing-submit").click();
  const fb = page.getByTestId("writing-feedback");
  await fb.waitFor();
  assert.match(await fb.innerText(), /I have a cat and a small garden/);
  await page.screenshot({ path: path.join(OUT, "23-writing.png"), fullPage: true });

  log("speech providers configured: free plan is refused before any provider call");
  await page.goto(`${BASE}/plans`);
  assert.doesNotMatch((await page.getByTestId("plan-ultimate").textContent()) ?? "", /henüz bağlı değil/, "configured features are not marked as missing");
  const ttsPlan = await page.request.post(`${BASE}/api/speech/tts`, { data: { text: "Hello", lang: "en" } });
  assert.equal(ttsPlan.status(), 403);
  assert.equal((await ttsPlan.json()).error, "plan");
  const assessPlan = await page.request.post(`${BASE}/api/speech/assess?set=en.pr.th&target=think`, { data: Buffer.from("RIFF"), headers: { "content-type": "audio/wav" } });
  assert.equal(assessPlan.status(), 403);
  assert.equal((await assessPlan.json()).error, "plan");

  log("speaking lab: consent and targets");
  await page.goto(`${BASE}/speak`);
  assert.match(await page.getByTestId("phoneme-status").innerText(), /Ultimate AI/);
  await page.getByTestId("pron-set").first().click();
  await page.waitForURL(/\/speak\/en\.pr\./);
  await page.getByRole("button", { name: "İzin ver" }).click();
  await page.getByRole("button", { name: "İzin ver" }).waitFor({ state: "detached" });
  assert.ok((await page.getByTestId("speak-target").count()) >= 8, "pairs and sentences rendered");
  await page.getByRole("link", { name: "Planları gör" }).waitFor();
  assert.equal(await page.getByTestId("assess-on").count(), 0, "no phoneme scoring claimed on the free plan");
  await page.screenshot({ path: path.join(OUT, "24-speak.png"), fullPage: true });

  log("streaming voice mode (browser speech replaced by a scripted double)");
  // Headless Chromium has no working microphone or voices, so the Web Speech
  // API is swapped for a deterministic double. Recognition returns the phrases
  // in window.__heard one by one, then silence. Speech ends after 150 ms, or is
  // held until cancelled while window.__hold is set.
  await page.context().addInitScript(() => {
    window.__heard = ["I like coffee in the morning.", "My colleagues are kind."];
    window.__spoken = [];
    window.__hold = false;
    class FakeRecognition {
      start() {
        const text = window.__heard.shift();
        setTimeout(() => {
          if (text) this.onresult?.({ results: [Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: true })] });
          this.onend?.();
        }, 250);
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    }
    window.SpeechRecognition = FakeRecognition;
    window.webkitSpeechRecognition = FakeRecognition;
    const voice = { name: "Test Voice", lang: "en-US", default: true, localService: true, voiceURI: "test" };
    let speaking = null;
    const synth = {
      getVoices: () => [voice],
      speak: (u) => {
        window.__spoken.push(u.text);
        speaking = u;
        if (!window.__hold)
          setTimeout(() => {
            if (speaking === u) speaking = null;
            u.onend?.();
          }, 150);
      },
      cancel: () => {
        const u = speaking;
        speaking = null;
        u?.onend?.();
      },
      addEventListener: () => {},
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = class {
      constructor(text) {
        this.text = text;
      }
    };
  });
  await page.goto(`${BASE}/tutor`);
  await page.getByTestId("start-free-chat").click();
  await page.waitForURL(/\/tutor\/[0-9a-f-]{36}$/);
  const conversationId = page.url().split("/").at(-1);
  await page.getByTestId("voice-start").click();
  await page.getByTestId("user-message").filter({ hasText: "I like coffee in the morning." }).waitFor();
  await page.getByTestId("user-message").filter({ hasText: "My colleagues are kind." }).waitFor();
  await page.locator('[data-testid="voice-mode"][data-phase="paused"]').waitFor();
  let spoken = await page.evaluate(() => window.__spoken);
  // Each reply is spoken sentence by sentence, as it streams.
  assert.deepEqual(spoken, ["Nice!", "What do you like most about your job?", "Nice!", "What do you like most about your job?"]);
  assert.equal(await page.getByTestId("assistant-message").count(), 2);
  assert.equal(await page.locator('[data-testid="assistant-message"][data-streaming]').count(), 0, "streamed replies were replaced by the stored ones");

  // Interrupt: the tutor is cut off mid-reply; the rest is not spoken, the turn is still stored.
  await page.evaluate(() => {
    window.__hold = true;
    window.__heard.push("Sorry, one more thing.");
  });
  await page.getByRole("button", { name: "Devam et" }).click();
  await page.getByTestId("voice-interrupt").click();
  await page.locator('[data-testid="voice-mode"][data-phase="paused"]').waitFor();
  await page.locator('[data-testid="assistant-message"]:not([data-streaming])').nth(2).waitFor();
  spoken = await page.evaluate(() => window.__spoken);
  assert.deepEqual(spoken.slice(4), ["Nice!"], "speech stopped at the interruption");
  await page.getByTestId("voice-stop").click();
  await page.getByTestId("voice-mode").waitFor({ state: "detached" });
  await page.getByTestId("voice-start").waitFor();

  log("the reply streams: text arrives before the turn is complete");
  const timing = await page.evaluate(async (id) => {
    const t0 = performance.now();
    const res = await fetch("/api/tutor/stream", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId: id, text: "I am work in a bank." }) });
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let first = null;
    let deltas = 0;
    let done = null;
    for (;;) {
      const { value, done: end } = await reader.read();
      if (value) buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines.filter(Boolean)) {
        const ev = JSON.parse(line);
        if (ev.t === "delta") {
          deltas++;
          first ??= performance.now() - t0;
        }
        if (ev.t === "done") done = { at: performance.now() - t0, corrections: ev.turn.user.corrections.length };
      }
      if (end) break;
    }
    return { status: res.status, type: res.headers.get("content-type"), first, deltas, done };
  }, conversationId);
  assert.equal(timing.status, 200);
  assert.match(timing.type, /application\/x-ndjson/);
  assert.ok(timing.deltas > 2, `reply arrived in pieces (${timing.deltas})`);
  assert.ok(timing.done && timing.done.at - timing.first > 300, `first text ${Math.round(timing.first)} ms, done ${Math.round(timing.done?.at)} ms: not buffered`);
  assert.equal(timing.done.corrections, 1, "corrections arrive with the stored turn");
  // Outside the page (same session cookie), so the expected 4xx answers are not logged as browser errors.
  const missing = await page.request.post(`${BASE}/api/tutor/stream`, { data: { conversationId: "00000000-0000-4000-8000-000000000000", text: "hi" } });
  assert.equal(missing.status(), 400, "someone else's or a missing conversation is refused before streaming");
  const crossSite = await page.request.post(`${BASE}/api/tutor/stream`, { data: { conversationId, text: "hi" }, headers: { origin: "https://evil.example" } });
  assert.equal(crossSite.status(), 403, "cross-site requests are refused");

  log("request shape sent to the Anthropic API");
  const reqs = await (await fetch(`${MOCK}/__requests`)).json();
  assert.ok(reqs.length >= 8, `expected ≥8 model calls, got ${reqs.length}`);
  for (const r of reqs) {
    assert.equal(r.body.model, "claude-opus-5-5");
    assert.equal(r.body.output_config.format.type, "json_schema");
    assert.equal(r.body.fallbacks, "default");
    assert.match(r.beta ?? "", /server-side-fallback-2026-07-01/);
    assert.deepEqual(r.body.cache_control, { type: "ephemeral" });
    assert.match(r.body.metadata?.user_id ?? "", /^[0-9a-f]{32}$/, "opaque user id only");
    const raw = JSON.stringify(r.body);
    assert.ok(!raw.includes(email) && !raw.includes("Deniz"), "no email or name sent to the AI provider");
    assert.ok(!("thinking" in r.body) || r.body.thinking.type === "adaptive");
  }
  const streamed = reqs.filter((r) => r.body.stream === true);
  assert.equal(streamed.length, 4, "every spoken turn was streamed");
  for (const r of streamed) {
    assert.match(String(r.body.messages.at(-1).content), /^<learner_message mode="spoken">/);
    assert.equal(Object.keys(r.body.output_config.format.schema.properties)[0], "reply", "reply generated first");
  }
  assert.ok(reqs.filter((r) => !r.body.stream).every((r) => !String(r.body.messages.at(-1).content).includes('mode="spoken"')), "typed turns are not marked spoken");
  const efforts = new Set(reqs.map((r) => r.body.output_config.effort));
  assert.deepEqual([...efforts].sort(), ["low", "medium"]);
  assert.ok(reqs.some((r) => String(r.body.system).includes("writing tutor")), "writing feedback called the model");

  log("password reset by email");
  await page.goto(`${BASE}/home`);
  await page.getByRole("button", { name: "Çıkış yap" }).first().click();
  await page.waitForURL(BASE + "/");
  await page.goto(`${BASE}/login`);
  await page.getByRole("link", { name: "Şifreni mi unuttun?" }).click();
  await page.waitForURL("**/forgot-password");
  await page.getByRole("heading", { name: "Şifreni sıfırla" }).waitFor();
  await page.getByLabel("E-posta").fill(email);
  await page.getByRole("button", { name: "Sıfırlama bağlantısı gönder" }).click();
  await page.getByTestId("reset-sent").waitFor();
  const resetMail = await mailTo(email, /sıfırla/i);
  await page.goto(linkIn(resetMail.text));
  const newPassword = "a brand new passphrase here";
  await page.getByLabel("Yeni şifre", { exact: true }).fill(newPassword);
  await page.getByLabel("Yeni şifre (tekrar)").fill("something different entirely");
  await page.getByRole("button", { name: "Yeni şifreyi kaydet" }).click();
  await page.getByText("İki şifre aynı değil.").waitFor();
  await page.getByLabel("Yeni şifre", { exact: true }).fill(newPassword);
  await page.getByLabel("Yeni şifre (tekrar)").fill(newPassword);
  await page.getByRole("button", { name: "Yeni şifreyi kaydet" }).click();
  await page.waitForURL("**/login?reset=1");
  await page.getByText("Şifren değiştirildi.", { exact: false }).waitFor();
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Şifre", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/home");
  await page.goto(linkIn(resetMail.text));
  await page.getByText("Bu sıfırlama bağlantısı geçersiz", { exact: false }).waitFor();

  assert.deepEqual(relevantErrors(errors), [], `browser errors: ${errors.join("\n")}`);
  log("E2E tutor journey passed ✔");
} catch (err) {
  await page.screenshot({ path: path.join(OUT, "tutor-failure.png"), fullPage: true }).catch(() => {});
  console.error("Browser errors:", errors);
  throw err;
} finally {
  await browser.close();
}

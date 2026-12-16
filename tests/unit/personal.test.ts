import { afterEach, describe, expect, it, vi } from "vitest";
import { features, isOwner, ownerEmails, publicOrigin, show, signupMode } from "@/lib/env";
import { accountLimit } from "@/lib/rate-limit";

afterEach(() => vi.unstubAllEnvs());

describe("installation modes", () => {
  it("defaults to a single-owner personal installation, where the one account is the owner", () => {
    vi.stubEnv("OWNER_EMAILS", "");
    vi.stubEnv("PUBLIC_SIGNUP", "");
    expect(signupMode()).toBe("single");
    expect(features.personal()).toBe(true);
    expect(isOwner("anyone@example.com")).toBe(true);
  });

  it("OWNER_EMAILS names the owners: comma, semicolon or space separated, any letter case", () => {
    vi.stubEnv("OWNER_EMAILS", " Me@Example.com,  you@example.org ; not-an-email  third@x.io ");
    expect(signupMode()).toBe("owners");
    expect([...ownerEmails()]).toEqual(["me@example.com", "you@example.org", "third@x.io"]);
    expect(isOwner("ME@example.COM ")).toBe(true);
    expect(isOwner("stranger@example.com")).toBe(false);
  });

  it("PUBLIC_SIGNUP=true is a public installation with no owners", () => {
    vi.stubEnv("OWNER_EMAILS", "");
    vi.stubEnv("PUBLIC_SIGNUP", "true");
    expect(signupMode()).toBe("public");
    expect(features.personal()).toBe(false);
    expect(isOwner("me@example.com")).toBe(false);
  });
});

describe("what a personal installation shows", () => {
  it("hides paid services until their key is configured; a public one always lists them", () => {
    vi.stubEnv("OWNER_EMAILS", "");
    vi.stubEnv("PUBLIC_SIGNUP", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("AZURE_SPEECH_KEY", "");
    expect([show.ai(), show.plans(), show.pronunciationCloud()]).toEqual([false, false, false]);
    vi.stubEnv("ANTHROPIC_API_KEY", "configured");
    expect(show.ai()).toBe(true);
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("PUBLIC_SIGNUP", "true");
    expect([show.ai(), show.plans(), show.pronunciationCloud()]).toEqual([true, true, true]);
  });
});

describe("usage limits", () => {
  it("never limit the owner, and still limit everyone else", async () => {
    vi.stubEnv("OWNER_EMAILS", "me@example.com");
    for (let i = 0; i < 50; i++) expect((await accountLimit({ email: "me@example.com" }, "unit-owner", 1, 60_000)).ok).toBe(true);
    expect((await accountLimit({ email: "other@example.com" }, "unit-other", 1, 60_000)).ok).toBe(true);
    expect((await accountLimit({ email: "other@example.com" }, "unit-other", 1, 60_000)).ok).toBe(false);
  });
});

describe("public origin", () => {
  it("prefers APP_URL, then Vercel's production domain, then localhost", () => {
    vi.stubEnv("APP_URL", "https://parla.example/");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "parla-me.vercel.app");
    expect(publicOrigin()).toBe("https://parla.example");
    vi.stubEnv("APP_URL", "");
    expect(publicOrigin()).toBe("https://parla-me.vercel.app");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(publicOrigin()).toBe("http://localhost:3000");
  });
});

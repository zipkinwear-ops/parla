import "server-only";

/**
 * Feature availability is derived from server-side configuration only. Keys are
 * read on the server and never serialized to the client; the client only ever
 * receives booleans.
 */
export const features = {
  ai: () => !!process.env.ANTHROPIC_API_KEY,
  // Premium neural voice (ElevenLabs) and phoneme-level pronunciation
  // assessment (Azure AI Speech). On only when the operator configured them.
  premiumTts: () => !!(process.env.ELEVENLABS_API_KEY && process.env.ELEVENLABS_VOICE_ID),
  pronunciationAssessment: () => !!(process.env.AZURE_SPEECH_KEY && (process.env.AZURE_SPEECH_REGION || process.env.AZURE_SPEECH_ENDPOINT)),
  billing: () => !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_PLUS_MONTHLY),
  // Personal-use deployment (the default): only the owner can sign up, and the owner gets everything, unmetered.
  personal: () => signupMode() !== "public",
};

/**
 * What the app shows. A personal installation keeps paid services (AI, cloud
 * pronunciation scoring, plans and payments) out of sight until their key is
 * configured; a public installation always lists them, with an honest
 * "not connected" state when they are off.
 */
export const show = {
  ai: () => features.ai() || !features.personal(),
  plans: () => !features.personal(),
  pronunciationCloud: () => features.pronunciationAssessment() || !features.personal(),
};

/**
 * Who may sign up, and who owns this installation:
 *   "owners" — OWNER_EMAILS lists the owners; nobody else can sign up.
 *   "single" — the default: the first account becomes the owner, then sign-up closes.
 *   "public" — PUBLIC_SIGNUP=true: anyone can sign up and plans follow billing (selling).
 * Owners have every feature with no plan, no daily quota and no per-minute limit.
 */
export function signupMode(): "owners" | "single" | "public" {
  if (ownerEmails().size > 0) return "owners";
  return process.env.PUBLIC_SIGNUP === "true" ? "public" : "single";
}

export function ownerEmails(): Set<string> {
  return new Set(
    (process.env.OWNER_EMAILS ?? "")
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@")),
  );
}

/** In single-owner mode the one account that can exist is the owner's. */
export function isOwner(email: string): boolean {
  const mode = signupMode();
  if (mode === "single") return true;
  return mode === "owners" && ownerEmails().has(email.trim().toLowerCase());
}

/** Public origin: APP_URL, else the production domain Vercel provides, else localhost. */
export function publicOrigin(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.APP_URL || (vercel ? `https://${vercel}` : "") || "http://localhost:3000").replace(/\/$/, "");
}

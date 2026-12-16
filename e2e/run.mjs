/**
 * Starts `next start` on a fresh embedded database and runs the browser
 * journeys, then stops everything. Requires `npm run build` first.
 *   1. journey.mjs — core learning slice, with NO AI provider configured.
 *   2. tutor.mjs   — AI tutor, with the Anthropic base URL pointed at a local
 *                    test double, and email through a local SMTP test double
 *                    (no real credentials or network). Speech providers are
 *                    configured with dummy keys to check plan gating.
 *   3. personal.mjs — the default personal installation (first account owns
 *                    it), no integrations, phone-sized screen.
 * Phases 1 and 2 run as a public installation (PUBLIC_SIGNUP=true).
 *
 * E2E_DATABASE_URL (optional): a PostgreSQL server URL with rights to create
 * databases. Each phase then runs on its own fresh, migrated database there
 * (dropped afterwards) instead of embedded PGlite, as a deployment would.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { startMockAnthropic } from "./mock-anthropic.mjs";
import { startMockSmtp } from "./mock-smtp.mjs";
import pg from "pg";

const port = Number(process.env.E2E_PORT ?? 3123);
const mockPort = port + 1;

/** A fresh database on the E2E_DATABASE_URL server, migrated with the deploy script. */
async function freshPostgres() {
  const admin = process.env.E2E_DATABASE_URL;
  if (!admin) return null;
  const name = `parla_e2e_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  const run = async (sql) => {
    const c = new pg.Client({ connectionString: admin });
    await c.connect();
    try {
      await c.query(sql);
    } finally {
      await c.end();
    }
  };
  await run(`create database ${name}`);
  const url = new URL(admin);
  url.pathname = `/${name}`;
  const env = { ...process.env, DATABASE_URL: url.toString() };
  delete env.DATABASE_URL_UNPOOLED;
  const migrate = spawn(process.execPath, [path.join(process.cwd(), "node_modules/tsx/dist/cli.mjs"), "scripts/migrate.ts"], { env, stdio: "inherit" });
  if ((await new Promise((r) => migrate.on("exit", r))) !== 0) throw new Error("migrations failed");
  return { url: url.toString(), drop: () => run(`drop database if exists ${name} with (force)`) };
}

async function withServer(extraEnv, script, scriptEnv = {}) {
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), "parla-e2e-"));
  const postgres = await freshPostgres();
  const env = { ...process.env, PGLITE_DIR: dbDir, ...extraEnv };
  if (postgres) env.DATABASE_URL = postgres.url;
  else delete env.DATABASE_URL;
  // The first journey must run with no AI provider, whatever the caller's shell has.
  for (const [k, v] of Object.entries(extraEnv)) if (v === undefined) delete env[k];
  const server = spawn(process.execPath, [path.join(process.cwd(), "node_modules/next/dist/bin/next"), "start", "-p", String(port)], { env, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  server.stdout.on("data", (d) => (output += d));
  server.stderr.on("data", (d) => (output += d));
  const base = `http://localhost:${port}`;
  let code = 0;
  try {
    for (let i = 0; ; i++) {
      try {
        if ((await fetch(base + "/privacy")).ok) break;
      } catch {}
      if (i > 60) throw new Error("server did not start:\n" + output);
      await new Promise((r) => setTimeout(r, 500));
    }
    const child = spawn(process.execPath, [path.join(import.meta.dirname, script)], { env: { ...process.env, BASE_URL: base, ...scriptEnv }, stdio: "inherit" });
    code = await new Promise((r) => child.on("exit", r));
  } catch (e) {
    console.error(e);
    code = 1;
  } finally {
    server.kill("SIGTERM");
    await new Promise((r) => server.once("exit", r));
    fs.rmSync(dbDir, { recursive: true, force: true });
    await postgres?.drop();
  }
  // Rendering errors Next.js reports on the server (e.g. request-time values read during prerender)
  // never reach the browser, so they fail the run here.
  const renderErrors = output.split("\n").filter((l) => /^Error: Route "/.test(l));
  if (code === 0 && renderErrors.length) {
    console.error(`server rendering errors during ${script}:\n` + [...new Set(renderErrors)].join("\n"));
    code = 1;
  }
  if (code !== 0) console.error(`server output (tail) for ${script}:\n` + output.split("\n").slice(-40).join("\n"));
  return code;
}

const NO_INTEGRATIONS = {
  ANTHROPIC_API_KEY: undefined,
  ANTHROPIC_BASE_URL: undefined,
  SMTP_URL: undefined,
  EMAIL_FROM: undefined,
  EMAIL_TRANSPORT: undefined,
  ELEVENLABS_API_KEY: undefined,
  ELEVENLABS_VOICE_ID: undefined,
  AZURE_SPEECH_KEY: undefined,
  AZURE_SPEECH_REGION: undefined,
  AZURE_SPEECH_ENDPOINT: undefined,
  OWNER_EMAILS: undefined,
};
let code = await withServer({ ...NO_INTEGRATIONS, PUBLIC_SIGNUP: "true" }, "journey.mjs");
if (code === 0) {
  const mock = await startMockAnthropic(mockPort);
  const mockUrl = `http://127.0.0.1:${mockPort}`;
  const smtp = await startMockSmtp(port + 2, port + 3);
  try {
    code = await withServer(
      {
        ANTHROPIC_API_KEY: "test-key-for-local-mock",
        ANTHROPIC_BASE_URL: mockUrl,
        AI_MODEL: "claude-opus-5-5",
        PUBLIC_SIGNUP: "true",
        OWNER_EMAILS: undefined,
        SMTP_URL: `smtp://127.0.0.1:${port + 2}`,
        EMAIL_FROM: "Parla <no-reply@parla.test>",
        APP_URL: `http://localhost:${port}`,
        // Exercise the shared (database) rate-limit store end to end.
        RATE_LIMIT_STORE: "db",
        // Speech providers "configured" but pointed at a closed local port: the
        // free-plan learner must be refused before any provider call is made.
        ELEVENLABS_API_KEY: "test-key-never-sent",
        ELEVENLABS_VOICE_ID: "test-voice",
        ELEVENLABS_BASE_URL: "http://127.0.0.1:9",
        AZURE_SPEECH_KEY: "test-key-never-sent",
        AZURE_SPEECH_ENDPOINT: "http://127.0.0.1:9",
      },
      "tutor.mjs",
      { MOCK_URL: mockUrl, MAILS_URL: `http://127.0.0.1:${port + 3}/__mails` },
    );
  } finally {
    mock.close();
    smtp.close();
  }
}
if (code === 0) {
  code = await withServer({ ...NO_INTEGRATIONS, PUBLIC_SIGNUP: undefined }, "personal.mjs");
}
process.exit(code);

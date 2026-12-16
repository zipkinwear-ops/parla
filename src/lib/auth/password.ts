import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number, opts: object) => Promise<Buffer>;

// OWASP-recommended scrypt parameters (N=2^17, r=8, p=1) need ~128 MiB; we use
// N=2^15 to keep login latency low on small instances while staying well above
// the minimum. Parameters are stored in the hash so they can be raised later.
const N = 2 ** 15;
const R = 8;
const P = 1;
const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, keyB64] = parts;
  const expected = Buffer.from(keyB64, "base64");
  const key = await scrypt(password.normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

/** Basic strength policy: length matters most (NIST 800-63B). */
export type PasswordProblem = "too_short" | "too_long" | "too_weak";

export function passwordProblems(password: string): PasswordProblem | null {
  if (password.length < 10) return "too_short";
  if (password.length > 200) return "too_long";
  if (/^(.)\1+$/.test(password)) return "too_weak";
  const common = ["1234567890", "password12", "qwertyuiop", "parolaparola", "abcdefghij"];
  if (common.some((c) => password.toLowerCase().includes(c))) return "too_weak";
  return null;
}

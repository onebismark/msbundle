import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { env } from "./env.js";
import { getSetting, setSetting } from "./db.js";

const SESSION_HOURS = 12;

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString("base64url");
}

function sign(payload: string): string {
  return createHmac("sha256", env.adminSecret()).update(payload).digest("base64url");
}

export function issueToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_HOURS * 3600_000;
  const payload = b64url(JSON.stringify({ sub: "admin", exp: expiresAt }));
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}

export function verifyToken(token: string | null | undefined): boolean {
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = sign(payload);
  if (expected.length !== sig.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

export function bearer(request: Request): string | null {
  const h = request.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7) : null;
}

/* ------------------------------ password ------------------------------ */

type StoredHash = { salt: string; hash: string };

function hashPassword(password: string, salt = randomBytes(16).toString("hex")): StoredHash {
  return { salt, hash: scryptSync(password, salt, 64).toString("hex") };
}

export async function checkPassword(password: string): Promise<boolean> {
  const stored = await getSetting<StoredHash>("admin_password");
  if (stored) {
    const { hash } = hashPassword(password, stored.salt);
    return timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(stored.hash, "hex"));
  }
  const initial = env.adminPassword();
  if (!initial) return false; // refuse to run with no password configured
  const a = Buffer.from(password);
  const b = Buffer.from(initial);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function usingInitialPassword(): Promise<boolean> {
  return !(await getSetting("admin_password"));
}

export async function setPassword(password: string): Promise<void> {
  await setSetting("admin_password", hashPassword(password));
}

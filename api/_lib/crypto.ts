import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Provider API keys saved from the dashboard are encrypted (AES-256-GCM)
 * before they reach the database. The key comes from SECRETS_KEY
 * (falls back to ADMIN_SESSION_SECRET). Changing it makes saved keys unreadable,
 * so set SECRETS_KEY once and leave it.
 */
function key(): Buffer {
  const src = process.env.SECRETS_KEY || process.env.ADMIN_SESSION_SECRET;
  if (!src) throw new Error("Missing environment variable SECRETS_KEY");
  return createHash("sha256").update(src).digest();
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return `v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${enc.toString("base64")}`;
}

export function decrypt(blob: string): string {
  const [v, iv, tag, data] = blob.split(":");
  if (v !== "v1") return "";
  try {
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function mask(plain: string): string {
  if (!plain) return "";
  return plain.length <= 6 ? "••••" : `••••${plain.slice(-4)}`;
}

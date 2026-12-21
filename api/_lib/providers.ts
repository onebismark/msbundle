import { getSetting, setSetting } from "./db.js";
import { decrypt, encrypt, mask } from "./crypto.js";
import { makeDatahub } from "./suppliers/datahub.js";
import { makeMoolre, type MoolreCreds } from "./suppliers/moolre.js";
import { makeCustom, type CustomConfig } from "./suppliers/custom.js";
import type { Supplier } from "./suppliers/types.js";

/**
 * Delivery providers, managed from /admin/providers.
 * Keys typed in the dashboard are stored encrypted and win over Vercel env vars,
 * so a dead provider can be swapped or a key rotated without a redeploy.
 */

export type ProviderType = "datahub" | "moolre" | "custom";

/** Which secret fields each type has (custom: all four are optional). */
export const SECRET_FIELDS: Record<ProviderType, string[]> = {
  datahub: ["apiKey"],
  moolre: ["apiUser", "apiKey", "accountNumber"],
  custom: ["apiKey", "secret", "username", "accountId"],
};

const ENV_FALLBACK: Record<string, Record<string, string | undefined>> = {
  datahub: { apiKey: process.env.DATAHUB_API_KEY },
  moolre: {
    apiUser: process.env.MOOLRE_API_USER,
    apiKey: process.env.MOOLRE_API_KEY,
    accountNumber: process.env.MOOLRE_ACCOUNT_NUMBER,
  },
};

export type StoredProvider = {
  id: string;
  type: ProviderType;
  label: string;
  enabled: boolean;
  /** encrypted values */
  secrets: Record<string, string>;
  /** datahub only: alternative base URL */
  baseUrl?: string;
  /** custom only */
  custom?: Omit<CustomConfig, "secrets">;
  updatedAt?: string;
};

const DEFAULTS: StoredProvider[] = [
  { id: "datahub", type: "datahub", label: "DataHub GH", enabled: true, secrets: {} },
  { id: "moolre", type: "moolre", label: "Moolre", enabled: true, secrets: {} },
];

export async function loadStored(): Promise<StoredProvider[]> {
  const saved = (await getSetting<StoredProvider[]>("providers")) ?? [];
  const out = [...saved];
  for (const d of DEFAULTS) if (!out.some((p) => p.id === d.id)) out.push({ ...d });
  return out;
}

export async function saveStored(list: StoredProvider[]): Promise<void> {
  await setSetting("providers", list);
}

/** Decrypted secrets, with Vercel env vars as fallback for the two built-ins. */
function secretsOf(p: StoredProvider): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of SECRET_FIELDS[p.type]) {
    const saved = p.secrets?.[f] ? decrypt(p.secrets[f]) : "";
    out[f] = saved || ENV_FALLBACK[p.id]?.[f] || "";
  }
  return out;
}

export function build(p: StoredProvider): Supplier {
  const s = secretsOf(p);
  if (p.type === "datahub") return { ...makeDatahub({ apiKey: s.apiKey, baseUrl: p.baseUrl }, p.label), name: p.id };
  if (p.type === "moolre") return { ...makeMoolre(s as MoolreCreds, p.label), name: p.id };
  return makeCustom(p.id, p.label, { ...(p.custom as Omit<CustomConfig, "secrets">), secrets: s });
}

export type ProviderEntry = { stored: StoredProvider; supplier: Supplier };

export async function loadProviders(): Promise<ProviderEntry[]> {
  return (await loadStored()).map((stored) => ({ stored, supplier: build(stored) }));
}

export async function getSupplier(id: string | null | undefined): Promise<Supplier | null> {
  if (!id) return null;
  const p = (await loadStored()).find((x) => x.id === id);
  return p ? build(p) : null;
}

export function moolreCreds(p: StoredProvider): MoolreCreds {
  return secretsOf(p) as MoolreCreds;
}

/** Safe for the admin UI: secrets are masked, with where each one comes from. */
export function publicProvider(p: StoredProvider) {
  const secrets: Record<string, { set: boolean; masked: string; source: "dashboard" | "env" | "none" }> = {};
  for (const f of SECRET_FIELDS[p.type]) {
    const saved = p.secrets?.[f] ? decrypt(p.secrets[f]) : "";
    const env = ENV_FALLBACK[p.id]?.[f] || "";
    secrets[f] = saved
      ? { set: true, masked: mask(saved), source: "dashboard" }
      : env
        ? { set: true, masked: mask(env), source: "env" }
        : { set: false, masked: "", source: "none" };
  }
  return {
    id: p.id,
    type: p.type,
    label: p.label,
    enabled: p.enabled,
    baseUrl: p.baseUrl ?? "",
    custom: p.custom ?? null,
    secrets,
    configured: build(p).configured(),
    builtIn: p.type !== "custom",
    updatedAt: p.updatedAt ?? null,
  };
}

/** Merge an edit from the dashboard. Blank secret = keep; "__clear__" = remove. */
export function applyEdit(p: StoredProvider, edit: Record<string, unknown>): StoredProvider {
  const next: StoredProvider = { ...p, secrets: { ...(p.secrets ?? {}) }, updatedAt: new Date().toISOString() };
  if (typeof edit.label === "string" && edit.label.trim()) next.label = edit.label.trim().slice(0, 40);
  if (typeof edit.enabled === "boolean") next.enabled = edit.enabled;
  if (typeof edit.baseUrl === "string") next.baseUrl = edit.baseUrl.trim() || undefined;
  const secrets = (edit.secrets ?? {}) as Record<string, unknown>;
  for (const f of SECRET_FIELDS[p.type]) {
    const v = secrets[f];
    if (v === "__clear__") delete next.secrets[f];
    else if (typeof v === "string" && v.trim()) next.secrets[f] = encrypt(v.trim());
  }
  if (p.type === "custom" && edit.custom && typeof edit.custom === "object") {
    next.custom = sanitizeCustom(edit.custom as Record<string, unknown>);
  }
  return next;
}

const S = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
const M = (v: unknown) => (["GET", "POST", "PUT"].includes(String(v)) ? (String(v) as "GET" | "POST" | "PUT") : "POST");
const B = (v: unknown) => (["json", "form", "none"].includes(String(v)) ? (String(v) as "json" | "form" | "none") : "json");

export function sanitizeCustom(c: Record<string, unknown>): Omit<CustomConfig, "secrets"> {
  const ep = (x: unknown) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return { method: M(o.method), path: S(o.path, 500), bodyType: B(o.bodyType), body: S(o.body, 4000) };
  };
  const pur = (c.purchase ?? {}) as Record<string, unknown>;
  const st = (c.status ?? {}) as Record<string, unknown>;
  const bal = (c.balance ?? {}) as Record<string, unknown>;
  const nc = (c.networkCodes ?? {}) as Record<string, unknown>;
  const baseUrl = S(c.baseUrl, 300).trim();
  if (baseUrl && !/^https:\/\//i.test(baseUrl)) throw new Error("Base URL must start with https://");
  return {
    baseUrl,
    headers: S(c.headers, 2000) || "{}",
    networkCodes: { MTN: S(nc.MTN, 50), TELECEL: S(nc.TELECEL, 50), AT: S(nc.AT, 50) },
    purchase: {
      ...ep(pur),
      successPath: S(pur.successPath, 100),
      successValues: S(pur.successValues, 200),
      refPath: S(pur.refPath, 100),
      statusPath: S(pur.statusPath, 100),
      messagePath: S(pur.messagePath, 100),
      balancePath: S(pur.balancePath, 100),
    },
    status: { ...ep(st), statusPath: S(st.statusPath, 100), messagePath: S(st.messagePath, 100) },
    balance: { ...ep(bal), balancePath: S(bal.balancePath, 100) },
    completedValues: S(c.completedValues, 300),
    failedValues: S(c.failedValues, 300),
  };
}

/**
 * Admin auth + data sync. The password is checked on the server; the browser
 * only keeps a signed session token that expires after 12 hours.
 */
import { adminCall, ApiError, getToken, notifyDataChanged, setToken } from "./api";
import { setBundlesCache, type StoredBundle } from "./bundles";
import { setFeeRate } from "./pricing";
import { setSite, type SiteConfig } from "./site";
import { setAdminOrders, type Order } from "./orders";

export type SupplierName = string;

export type CustomEndpoint = { method: "GET" | "POST" | "PUT"; path: string; bodyType: "json" | "form" | "none"; body: string };
export type CustomConfig = {
  baseUrl: string;
  headers: string;
  networkCodes: { MTN: string; TELECEL: string; AT: string };
  purchase: CustomEndpoint & { successPath: string; successValues: string; refPath: string; statusPath: string; messagePath: string; balancePath: string };
  status: CustomEndpoint & { statusPath: string; messagePath: string };
  balance: CustomEndpoint & { balancePath: string };
  completedValues: string;
  failedValues: string;
};

export type ProviderInfo = {
  id: string;
  type: "datahub" | "moolre" | "custom";
  label: string;
  enabled: boolean;
  baseUrl: string;
  custom: CustomConfig | null;
  secrets: Record<string, { set: boolean; masked: string; source: "dashboard" | "env" | "none" }>;
  configured: boolean;
  builtIn: boolean;
  updatedAt: string | null;
};

export type SupplierHealth = {
  name: SupplierName;
  label: string;
  configured: boolean;
  enabled: boolean;
  sent7d: number;
  completed7d: number;
  failed7d: number;
  processingNow: number;
  successRate: number | null;
  avgDeliverySec: number | null;
  lastError: string | null;
  lastErrorAt: string | null;
  lastSuccessAt: string | null;
  consecutiveFailures: number;
  tripped: boolean;
  balance: { amount: number; at: string } | null;
};

export type StoreSettings = { open: boolean; closedMessage: string; announcement: string };
export type RoutingSettings = {
  mode: "auto" | SupplierName | "manual";
  prefer: "speed" | "cost";
  enabled: Record<SupplierName, boolean>;
  lowBalanceAlert: number;
};

type SettingsBlock = {
  store: StoreSettings;
  pricing: { feeRate: number };
  routing: RoutingSettings;
  health: SupplierHealth[];
  providers: ProviderInfo[];
  site: SiteConfig;
};

export type AdminInfo = SettingsBlock & {
  initialPassword: boolean;
  paystack: "live" | "test" | "unset";
  siteUrl: string;
};

let info: AdminInfo | null = null;
let syncedOnce = false;
let lastReconcile = 0;

export function getAdminInfo(): AdminInfo | null {
  return info;
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

export function isDefaultPassword(): boolean {
  return !!info?.initialPassword;
}

export function hasSynced(): boolean {
  return syncedOnce;
}

export async function login(password: string): Promise<boolean> {
  try {
    const res = await adminCall<{ token: string; expiresAt: number; initialPassword: boolean }>("login", { password });
    setToken(res.token, res.expiresAt);
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return false;
    throw e;
  }
}

export function logout(): void {
  setToken(null);
  info = null;
  syncedOnce = false;
  setAdminOrders([]);
}

export async function loadAdminInfo(): Promise<AdminInfo> {
  info = await adminCall<AdminInfo>("me");
  setFeeRate(info.pricing.feeRate);
  if (info.site) setSite(info.site);
  notifyDataChanged();
  return info;
}

/** Pull orders + bundles. Every ~60s it also heals stuck payments/deliveries. */
export async function syncAdminData(): Promise<void> {
  const doReconcile = Date.now() - lastReconcile > 60_000;
  if (doReconcile) lastReconcile = Date.now();
  const res = await adminCall<SettingsBlock & { orders: Order[]; bundles: StoredBundle[] }>("sync", {
    reconcile: doReconcile,
  });
  setAdminOrders(res.orders);
  setBundlesCache(res.bundles);
  applySettings(res);
  syncedOnce = true;
  notifyDataChanged();
}

export async function runReconcile(): Promise<{ verified: number; sent: number; refreshed: number }> {
  const res = await adminCall<{ verified: number; sent: number; refreshed: number }>("reconcile");
  await syncAdminData();
  return res;
}

export type PasswordChangeResult = { ok: true } | { ok: false; message: string };

export async function changePassword(oldPassword: string, newPassword: string): Promise<PasswordChangeResult> {
  try {
    await adminCall("password.change", { oldPassword, newPassword });
    if (info) info = { ...info, initialPassword: false };
    return { ok: true };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Couldn't change password" };
  }
}

export const PASSWORD_RULES = { minLength: 8 };

function applySettings(b: SettingsBlock) {
  if (info) info = { ...info, store: b.store, pricing: b.pricing, routing: b.routing, health: b.health, providers: b.providers, site: b.site };
  if (b.site) setSite(b.site);
  setFeeRate(b.pricing.feeRate);
}

export async function saveSettings(patch: {
  store?: Partial<StoreSettings>;
  pricing?: { feeRate: number };
  routing?: Partial<RoutingSettings>;
}): Promise<void> {
  const res = await adminCall<SettingsBlock>("settings.save", patch);
  applySettings(res);
  notifyDataChanged();
}

/** Suppliers whose wallet is below the alert level. */
export function lowBalanceSuppliers(): SupplierHealth[] {
  if (!info) return [];
  const limit = info.routing.lowBalanceAlert;
  return info.health.filter((h) => h.configured && h.enabled && h.balance && h.balance.amount < limit);
}

export type ProviderEdit = {
  id?: string;
  type?: "custom";
  label?: string;
  enabled?: boolean;
  baseUrl?: string;
  /** blank = keep current, "__clear__" = remove */
  secrets?: Record<string, string>;
  custom?: CustomConfig;
};

export async function saveProvider(edit: ProviderEdit): Promise<ProviderInfo> {
  const res = await adminCall<SettingsBlock & { provider: ProviderInfo }>("providers.save", edit as Record<string, unknown>);
  applySettings(res);
  notifyDataChanged();
  return res.provider;
}

export async function deleteProvider(id: string): Promise<void> {
  const res = await adminCall<SettingsBlock>("providers.delete", { id });
  applySettings(res);
  notifyDataChanged();
}

export async function testProvider(id: string): Promise<{ ok: boolean; message: string }> {
  const res = await adminCall<{ result: { ok: boolean; message: string } }>("providers.test", { id });
  return res.result;
}

export async function connectPaystackWebhook(): Promise<{ ok: boolean; message: string; endpoints?: { name: string; url: string }[] }> {
  const res = await adminCall<{ result: { ok: boolean; message: string; endpoints?: { name: string; url: string }[] } }>("paystack.webhook");
  return res.result;
}

export async function saveSite(site: SiteConfig): Promise<SiteConfig> {
  const res = await adminCall<SettingsBlock>("site.save", { site });
  applySettings(res);
  notifyDataChanged();
  return res.site;
}

export async function resetSite(): Promise<SiteConfig> {
  const res = await adminCall<SettingsBlock>("site.reset");
  applySettings(res);
  notifyDataChanged();
  return res.site;
}

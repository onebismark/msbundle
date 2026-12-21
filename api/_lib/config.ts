import { getSetting } from "./db.js";

export type StoreSettings = { open: boolean; closedMessage: string; announcement: string };
export type PricingSettings = { feeRate: number };
export type RoutingSettings = {
  /** auto = pick the best supplier per order; or force one; manual = admin delivers by hand */
  mode: "auto" | "manual" | string; // or a provider id to force it
  /** what "best" means in auto mode */
  prefer: "speed" | "cost";
  /** legacy per-provider switch; the provider's own "enabled" flag is the main one */
  enabled: Record<string, boolean>;
  /** warn in the dashboard when a wallet drops below this (GHS) */
  lowBalanceAlert: number;
};

export const DEFAULT_STORE: StoreSettings = { open: true, closedMessage: "We are restocking. Please check back shortly.", announcement: "" };
export const DEFAULT_PRICING: PricingSettings = { feeRate: 0.03 };
export const DEFAULT_ROUTING: RoutingSettings = {
  mode: "auto",
  prefer: "speed",
  enabled: { datahub: true, moolre: true },
  lowBalanceAlert: 100,
};

export async function storeSettings(): Promise<StoreSettings> {
  return { ...DEFAULT_STORE, ...((await getSetting<StoreSettings>("store")) ?? {}) };
}

export async function pricingSettings(): Promise<PricingSettings> {
  const p = { ...DEFAULT_PRICING, ...((await getSetting<PricingSettings>("pricing")) ?? {}) };
  const rate = Number(p.feeRate);
  return { feeRate: Number.isFinite(rate) && rate >= 0 && rate <= 0.2 ? rate : 0.03 };
}

export async function routingSettings(): Promise<RoutingSettings> {
  const r = (await getSetting<Partial<RoutingSettings>>("routing")) ?? {};
  return { ...DEFAULT_ROUTING, ...r, enabled: { ...DEFAULT_ROUTING.enabled, ...(r.enabled ?? {}) } };
}

import { DEFAULT_SITE, sanitizeSite, type SiteConfig } from "../../shared/site.js";

export async function siteSettings(): Promise<SiteConfig> {
  const saved = await getSetting<unknown>("site");
  return saved ? sanitizeSite(saved) : DEFAULT_SITE;
}

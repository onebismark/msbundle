import { db, getSetting, setSetting } from "./db.js";
import { routingSettings } from "./config.js";
import { loadProviders } from "./providers.js";
import type { FulfilInput, Supplier } from "./suppliers/index.js";

/**
 * Chooses which supplier gets an order.
 * Auto mode ranks suppliers by recent success rate and delivery speed (or by cost),
 * skipping any that are switched off, unconfigured, low on balance, or failing right now.
 */

export type Health = {
  name: string;
  label: string;
  configured: boolean;
  enabled: boolean;
  sent7d: number;
  completed7d: number;
  failed7d: number;
  processingNow: number;
  successRate: number | null; // 0..1
  avgDeliverySec: number | null;
  lastError: string | null;
  lastErrorAt: string | null;
  lastSuccessAt: string | null;
  consecutiveFailures: number;
  tripped: boolean; // temporarily skipped after repeated failures
  balance: { amount: number; at: string } | null;
};

type Live = { lastError?: string; lastErrorAt?: string; lastSuccessAt?: string; consecutiveFailures?: number };

const TRIP_AFTER = 3;
const TRIP_MINUTES = 15;

export async function recordOutcome(name: string, ok: boolean, message?: string) {
  const key = `health_${name}`;
  const cur = (await getSetting<Live>(key)) ?? {};
  const now = new Date().toISOString();
  await setSetting(
    key,
    ok
      ? { ...cur, lastSuccessAt: now, consecutiveFailures: 0 }
      : { ...cur, lastError: message ?? "Failed", lastErrorAt: now, consecutiveFailures: (cur.consecutiveFailures ?? 0) + 1 },
  );
}

export async function recordBalance(name: string, amount: number) {
  if (Number.isFinite(amount)) await setSetting(`balance_${name}`, { amount, at: new Date().toISOString() });
}

export async function allHealth(): Promise<Health[]> {
  const routing = await routingSettings();
  const since = new Date(Date.now() - 7 * 86400_000).toISOString();
  const { data } = await db()
    .from("msb_orders")
    .select("supplier, status, sent_at, delivered_at")
    .gte("sent_at", since)
    .not("supplier", "is", null)
    .limit(2000);
  const rows = (data ?? []) as { supplier: string; status: string; sent_at: string; delivered_at: string | null }[];

  const providers = await loadProviders();
  return Promise.all(
    providers.map(async ({ stored, supplier: s }) => {
      const mine = rows.filter((r) => r.supplier === s.name);
      const completed = mine.filter((r) => r.status === "completed");
      const failed = mine.filter((r) => r.status === "failed" || r.status === "refunded").length;
      const times = completed
        .filter((r) => r.delivered_at)
        .map((r) => (Date.parse(r.delivered_at!) - Date.parse(r.sent_at)) / 1000)
        .filter((t) => t >= 0)
        .slice(0, 50);
      const live = (await getSetting<Live>(`health_${s.name}`)) ?? {};
      const tripped =
        (live.consecutiveFailures ?? 0) >= TRIP_AFTER &&
        !!live.lastErrorAt &&
        Date.now() - Date.parse(live.lastErrorAt) < TRIP_MINUTES * 60_000;
      const settled = completed.length + failed;
      return {
        name: s.name,
        label: s.label,
        configured: s.configured(),
        enabled: stored.enabled && routing.enabled[s.name] !== false,
        sent7d: mine.length,
        completed7d: completed.length,
        failed7d: failed,
        processingNow: mine.filter((r) => r.status === "processing").length,
        successRate: settled ? completed.length / settled : null,
        avgDeliverySec: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
        lastError: live.lastError ?? null,
        lastErrorAt: live.lastErrorAt ?? null,
        lastSuccessAt: live.lastSuccessAt ?? null,
        consecutiveFailures: live.consecutiveFailures ?? 0,
        tripped,
        balance: await getSetting<{ amount: number; at: string }>(`balance_${s.name}`),
      } satisfies Health;
    }),
  );
}

/** Suppliers to try for this order, best first. Empty = deliver manually. */
export async function rankSuppliers(input: FulfilInput, only?: string): Promise<Supplier[]> {
  const routing = await routingSettings();
  if (!only && routing.mode === "manual") return [];

  const health = await allHealth();
  const all = (await loadProviders()).map((p) => p.supplier);
  const usable = all.filter((s) => {
    if (only) return s.name === only && s.configured() && s.supports(input);
    if (routing.mode !== "auto" && s.name !== routing.mode) return false;
    const h = health.find((x) => x.name === s.name)!;
    if (!h.configured || !h.enabled || !s.supports(input)) return false;
    const cost = s.cost(input);
    if (h.balance && cost != null && h.balance.amount < cost) return false; // wallet too low
    return true;
  });

  const score = (s: Supplier) => {
    const h = health.find((x) => x.name === s.name)!;
    const success = h.successRate ?? 0.9; // new supplier: assume decent
    const minutes = (h.avgDeliverySec ?? 120) / 60;
    let sc = success * 100 - Math.min(minutes, 60) * 2 - Math.min(h.processingNow, 20);
    if (h.tripped) sc -= 1000; // still usable as a last resort
    if (routing.prefer === "cost") sc -= (s.cost(input) ?? 999) * 10;
    return sc;
  };
  return usable.sort((a, b) => score(b) - score(a));
}

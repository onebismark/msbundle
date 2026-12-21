import type { NetworkCode, Plan } from "./networks";
import { adminCall, apiGet, notifyDataChanged } from "./api";
import { setFeeRate } from "./pricing";
import { setSite, type SiteConfig } from "./site";

export type StoreInfo = { open: boolean; closedMessage: string; announcement: string };
let store: StoreInfo = { open: true, closedMessage: "", announcement: "" };
export function getStoreInfo(): StoreInfo {
  return store;
}

/**
 * Bundle data layer, backed by the database through /api.
 * Reads are synchronous from an in-memory cache so pages stay simple;
 * call loadPublicBundles() (customer site) or the admin sync to fill it.
 */

export type StoredBundle = Plan & {
  active: boolean;
  isDefault: boolean;
  /** DataHub network key: YELLO, TELECEL, AT_PREMIUM, AT_BIGTIME, mtn_xpress */
  datahubNetwork?: string;
  /** DataHub capacity in GB ("-" = DataHub can't sell this one) */
  datahubPlan?: string;
  datahubCost?: number;
  datahubEnabled?: boolean;
  /** Moolre bundle id from their catalogue */
  moolrePlan?: string;
  moolreCost?: number;
  moolreEnabled?: boolean;
  /** codes for dashboard-added providers, keyed by provider id */
  providerCodes?: Record<string, ProviderCode>;
};

export type ProviderCode = { plan?: string; cost?: number | null; enabled?: boolean };

const CACHE_KEY = "msbundle.bundles.cache";
let cache: StoredBundle[] = [];
let status: "idle" | "loading" | "ready" | "error" = "idle";

// Show last-known prices instantly while fresh ones load (checkout always uses server prices).
try {
  const raw = localStorage.getItem(CACHE_KEY);
  if (raw) {
    const saved = JSON.parse(raw) as { bundles: StoredBundle[]; store: StoreInfo; feeRate: number };
    if (Array.isArray(saved.bundles)) {
      cache = saved.bundles;
      store = saved.store ?? store;
      setFeeRate(saved.feeRate);
      status = "ready";
    }
  }
} catch {
  /* ignore */
}
let lastError = "";

export function bundlesStatus() {
  return { status, error: lastError };
}

export function setBundlesCache(list: StoredBundle[]): void {
  cache = list;
  status = "ready";
}

export async function loadPublicBundles(): Promise<void> {
  if (status !== "ready") status = "loading";
  try {
    const res = await apiGet<{
      bundles: Omit<StoredBundle, "active" | "isDefault" | "supplierPrice">[];
      store: StoreInfo;
      site?: SiteConfig;
      feeRate: number;
    }>("/api/bundles");
    store = res.store;
    if (res.site) setSite(res.site);
    setFeeRate(res.feeRate);
    cache = res.bundles.map((b) => ({ ...b, supplierPrice: 0, active: true, isDefault: false }));
    status = "ready";
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ bundles: cache, store, feeRate: res.feeRate }));
    } catch {
      /* ignore */
    }
  } catch (e) {
    if (cache.length === 0) status = "error";
    lastError = e instanceof Error ? e.message : "Couldn't load bundles";
  }
  notifyDataChanged();
}

/* --------------------------------- reads --------------------------------- */

export function getAllBundles(): StoredBundle[] {
  return cache;
}

export function getActiveBundles(): StoredBundle[] {
  return cache.filter((b) => b.active);
}

export function findBundle(id: string): StoredBundle | undefined {
  return cache.find((b) => b.id === id);
}

export function getPlansForFilter(filter: "ALL" | NetworkCode): StoredBundle[] {
  const active = getActiveBundles();
  return filter === "ALL" ? active : active.filter((b) => b.network === filter);
}

export function getAllPlansForAdmin(): StoredBundle[] {
  return cache;
}

/* ------------------------------ writes (admin) ------------------------------ */

export type BundleInput = {
  network: NetworkCode;
  size: string;
  validity: string;
  supplierPrice: number;
  price: number;
  datahubNetwork?: string;
  datahubPlan?: string;
  datahubCost?: number | null;
  datahubEnabled?: boolean;
  moolrePlan?: string;
  moolreCost?: number | null;
  moolreEnabled?: boolean;
  providerCodes?: Record<string, ProviderCode>;
};

export type BundleUpdate = Partial<BundleInput> & { active?: boolean };

async function save(data: Record<string, unknown>): Promise<StoredBundle[]> {
  const res = await adminCall<{ bundles: StoredBundle[] }>("bundle.save", data);
  setBundlesCache(res.bundles);
  notifyDataChanged();
  return res.bundles;
}

export async function addBundle(input: BundleInput): Promise<void> {
  await save({ ...input });
}

export async function updateBundle(id: string, updates: BundleUpdate): Promise<void> {
  const current = findBundle(id);
  if (!current) throw new Error("Bundle not found");
  await save({
    id,
    network: updates.network ?? current.network,
    size: updates.size ?? current.size,
    validity: updates.validity ?? current.validity,
    supplierPrice: updates.supplierPrice ?? current.supplierPrice,
    price: updates.price ?? current.price,
    datahubNetwork: updates.datahubNetwork ?? current.datahubNetwork ?? "",
    datahubPlan: updates.datahubPlan ?? current.datahubPlan ?? "",
    datahubCost: updates.datahubCost !== undefined ? updates.datahubCost : current.datahubCost ?? null,
    datahubEnabled: updates.datahubEnabled ?? current.datahubEnabled ?? true,
    moolrePlan: updates.moolrePlan ?? current.moolrePlan ?? "",
    moolreCost: updates.moolreCost !== undefined ? updates.moolreCost : current.moolreCost ?? null,
    moolreEnabled: updates.moolreEnabled ?? current.moolreEnabled ?? true,
    providerCodes: updates.providerCodes ?? current.providerCodes ?? {},
    ...(updates.active != null ? { active: updates.active } : {}),
  });
}

export async function setBundleActive(id: string, active: boolean): Promise<void> {
  const res = await adminCall<{ bundles: StoredBundle[] }>("bundle.toggle", { id, active });
  setBundlesCache(res.bundles);
  notifyDataChanged();
}

export async function deleteBundle(id: string): Promise<void> {
  const res = await adminCall<{ bundles: StoredBundle[] }>("bundle.delete", { id });
  setBundlesCache(res.bundles);
  notifyDataChanged();
}

export function parseSizeGB(size: string): number {
  const m = size.match(/^([\d.]+)/);
  return m ? parseFloat(m[1]) : 0;
}

export type RepriceInput = {
  network: "ALL" | NetworkCode;
  markup: number;
  markupType: "percent" | "fixed";
  basis: "base" | "cheapest";
  roundTo: 0 | 0.1 | 0.5 | 1;
};

/** Set selling prices to cost + markup for a network (or all). */
export async function repriceBundles(input: RepriceInput): Promise<number> {
  const res = await adminCall<{ bundles: StoredBundle[]; changed: number }>("bundles.reprice", input);
  setBundlesCache(res.bundles);
  notifyDataChanged();
  return res.changed;
}

export type MoolreBundle = { network: NetworkCode; bundle: string; price: number; data: string; validity: string; category: string };

export async function fetchMoolreCatalogue(): Promise<MoolreBundle[]> {
  const res = await adminCall<{ bundles: MoolreBundle[] }>("moolre.bundles");
  return res.bundles;
}

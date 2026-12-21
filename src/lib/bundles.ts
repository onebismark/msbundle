import { PLANS as DEFAULT_PLANS, type NetworkCode, type Plan } from "./networks";

/**
 * Bundle data layer.
 *
 * - On first read, seeds localStorage from the static DEFAULT_PLANS array.
 * - Admin CRUD operates on the localStorage copy from then on.
 * - `resetToDefaults()` wipes the storage so the next read re-seeds.
 */

const KEY = "msbundle.bundles.v2";

export type StoredBundle = Plan & {
  /** Customers only see bundles where active === true */
  active: boolean;
  /** True if this bundle came from DEFAULT_PLANS at seed time */
  isDefault: boolean;
};

/* -------------------------------------------------------------------------- */
/* Storage primitives                                                         */
/* -------------------------------------------------------------------------- */

function normalize(b: Partial<StoredBundle>): StoredBundle {
  // Fill in supplierPrice defensively if missing (early bundles didn't have it).
  const price = b.price ?? 0;
  const fallbackSupplier = Math.round(price * 0.75 * 100) / 100;
  return {
    id: b.id ?? "",
    network: b.network ?? "MTN",
    size: b.size ?? "",
    sizeGB: b.sizeGB ?? 0,
    validity: b.validity ?? "",
    supplierPrice: b.supplierPrice ?? fallbackSupplier,
    price,
    active: b.active ?? true,
    isDefault: b.isDefault ?? false,
  };
}

function load(): StoredBundle[] | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.map(normalize);
  } catch {
    return null;
  }
}

function persist(bundles: StoredBundle[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(bundles));
  } catch {
    /* ignore */
  }
}

function seed(): StoredBundle[] {
  const seeded: StoredBundle[] = DEFAULT_PLANS.map((p) => ({
    ...p,
    active: true,
    isDefault: true,
  }));
  persist(seeded);
  return seeded;
}

/* -------------------------------------------------------------------------- */
/* Reads                                                                      */
/* -------------------------------------------------------------------------- */

export function getAllBundles(): StoredBundle[] {
  return load() ?? seed();
}

export function getActiveBundles(): StoredBundle[] {
  return getAllBundles().filter((b) => b.active);
}

export function findBundle(id: string): StoredBundle | undefined {
  return getAllBundles().find((b) => b.id === id);
}

/** Active bundles, filtered by network or "ALL" — used by the customer site. */
export function getPlansForFilter(filter: "ALL" | NetworkCode): Plan[] {
  const active = getActiveBundles();
  return filter === "ALL" ? active : active.filter((b) => b.network === filter);
}

/** Every bundle (active + inactive, default + custom) — for admin views. */
export function getAllPlansForAdmin(): StoredBundle[] {
  return getAllBundles();
}

/* -------------------------------------------------------------------------- */
/* Writes (admin)                                                             */
/* -------------------------------------------------------------------------- */

export type BundleInput = {
  network: NetworkCode;
  size: string;
  validity: string;
  supplierPrice: number;
  price: number;
};

export function addBundle(input: BundleInput): StoredBundle {
  const bundles = getAllBundles();
  const created: StoredBundle = {
    id: generateBundleId(input.network),
    network: input.network,
    size: input.size,
    sizeGB: parseSizeGB(input.size),
    validity: input.validity,
    supplierPrice: input.supplierPrice,
    price: input.price,
    active: true,
    isDefault: false,
  };
  bundles.push(created);
  persist(bundles);
  return created;
}

export type BundleUpdate = Partial<BundleInput> & { active?: boolean };

export function updateBundle(
  id: string,
  updates: BundleUpdate,
): StoredBundle | null {
  const bundles = getAllBundles();
  const idx = bundles.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  const current = bundles[idx];
  const next: StoredBundle = {
    ...current,
    network: updates.network ?? current.network,
    size: updates.size ?? current.size,
    sizeGB: updates.size ? parseSizeGB(updates.size) : current.sizeGB,
    validity: updates.validity ?? current.validity,
    supplierPrice: updates.supplierPrice ?? current.supplierPrice,
    price: updates.price ?? current.price,
    active: updates.active ?? current.active,
  };
  bundles[idx] = next;
  persist(bundles);
  return next;
}

export function setBundleActive(id: string, active: boolean): StoredBundle | null {
  return updateBundle(id, { active });
}

export function deleteBundle(id: string): boolean {
  const bundles = getAllBundles();
  const filtered = bundles.filter((b) => b.id !== id);
  if (filtered.length === bundles.length) return false;
  persist(filtered);
  return true;
}

/** Wipe everything so the next read re-seeds from DEFAULT_PLANS. */
export function resetToDefaults(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function parseSizeGB(size: string): number {
  const m = size.match(/^([\d.]+)/);
  return m ? parseFloat(m[1]) : 0;
}

function generateBundleId(network: NetworkCode): string {
  const prefix = network.toLowerCase().slice(0, 3);
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-c-${random}`;
}

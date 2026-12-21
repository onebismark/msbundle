import type { NetworkCode } from "./networks";
import { calculateProfit } from "./pricing";

export type OrderStatus = "pending" | "processing" | "completed" | "failed";

export type StatusChange = {
  from: OrderStatus;
  to: OrderStatus;
  at: string;
  note?: string;
};

export type Order = {
  id: string;
  network: NetworkCode;
  planSize: string;
  validity: string;
  /** Selling price snapshot (what customer paid before fee) */
  basePrice: number;
  /** Supplier cost snapshot (what we paid for this bundle). May be missing on legacy orders. */
  supplierPrice?: number;
  /** 3% transaction fee */
  fee: number;
  /** What the customer paid */
  total: number;
  phone: string;
  status: OrderStatus;
  createdAt: string;
  // -- Payment fields --
  /** Paystack transaction reference. Present on orders paid via Paystack. */
  paystackRef?: string;
  /** Timestamp of successful payment confirmation */
  paidAt?: string;
  // -- Admin-managed fields --
  updatedAt?: string;
  adminNote?: string;
  statusHistory?: StatusChange[];
};

const KEY = "msbundle.orders.v2";

/* -------------------------------------------------------------------------- */
/* Read                                                                       */
/* -------------------------------------------------------------------------- */

export function getOrders(): Order[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Order[];
  } catch {
    return [];
  }
}

export function findOrder(id: string): Order | undefined {
  const needle = id.trim().toUpperCase();
  return getOrders().find((o) => o.id.toUpperCase() === needle);
}

/* -------------------------------------------------------------------------- */
/* Write (customer)                                                           */
/* -------------------------------------------------------------------------- */

export function saveOrder(order: Order): void {
  const orders = getOrders();
  orders.unshift(order);
  localStorage.setItem(KEY, JSON.stringify(orders));
}

/* -------------------------------------------------------------------------- */
/* Admin operations                                                           */
/* -------------------------------------------------------------------------- */

function persist(orders: Order[]): void {
  localStorage.setItem(KEY, JSON.stringify(orders));
}

export function updateOrderStatus(
  id: string,
  newStatus: OrderStatus,
  note?: string,
): Order | null {
  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;

  const old = orders[idx];
  if (old.status === newStatus) return old;

  const change: StatusChange = {
    from: old.status,
    to: newStatus,
    at: new Date().toISOString(),
    note: note?.trim() || undefined,
  };

  const updated: Order = {
    ...old,
    status: newStatus,
    updatedAt: new Date().toISOString(),
    statusHistory: [...(old.statusHistory ?? []), change],
  };

  orders[idx] = updated;
  persist(orders);
  return updated;
}

export function updateOrderNote(id: string, note: string): Order | null {
  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;

  orders[idx] = {
    ...orders[idx],
    adminNote: note.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
  persist(orders);
  return orders[idx];
}

/** Update the recipient phone — used by admin to correct typos. */
export function updateOrderPhone(id: string, newPhone: string): Order | null {
  const cleaned = formatPhone(newPhone);
  if (!isValidGhanaPhone(cleaned)) return null;

  const orders = getOrders();
  const idx = orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;

  orders[idx] = {
    ...orders[idx],
    phone: cleaned,
    updatedAt: new Date().toISOString(),
  };
  persist(orders);
  return orders[idx];
}

/**
 * Admin manually creates an order (e.g. for a WhatsApp order received
 * outside the checkout flow). The status defaults to "pending".
 */
export function createOrderManually(input: {
  network: NetworkCode;
  planSize: string;
  validity: string;
  basePrice: number;
  supplierPrice: number;
  fee: number;
  total: number;
  phone: string;
  status?: OrderStatus;
  adminNote?: string;
}): Order {
  const order: Order = {
    id: generateOrderId(),
    network: input.network,
    planSize: input.planSize,
    validity: input.validity,
    basePrice: input.basePrice,
    supplierPrice: input.supplierPrice,
    fee: input.fee,
    total: input.total,
    phone: formatPhone(input.phone),
    status: input.status ?? "pending",
    createdAt: new Date().toISOString(),
    adminNote: input.adminNote?.trim() || undefined,
  };
  saveOrder(order);
  return order;
}

export function deleteOrder(id: string): boolean {
  const orders = getOrders();
  const filtered = orders.filter((o) => o.id !== id);
  if (filtered.length === orders.length) return false;
  persist(filtered);
  return true;
}

export function clearAllOrders(): void {
  localStorage.removeItem(KEY);
}

/* -------------------------------------------------------------------------- */
/* Profit helpers                                                             */
/* -------------------------------------------------------------------------- */

/** Profit per order. Returns 0 if supplierPrice is missing (legacy orders). */
export function orderProfit(o: Order): number {
  if (o.supplierPrice == null) return 0;
  return calculateProfit(o.supplierPrice, o.basePrice);
}

/* -------------------------------------------------------------------------- */
/* Stats / filters                                                            */
/* -------------------------------------------------------------------------- */

export type OrderStats = {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  revenueToday: number;
  revenueAll: number;
  ordersToday: number;
  ordersTotal: number;
  avgOrderValue: number;
  earningsToday: number;
  earningsAll: number;
};

export function getOrderStats(): OrderStats {
  const orders = getOrders();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayISO = todayStart.toISOString();

  const todayOrders = orders.filter((o) => o.createdAt >= todayISO);
  const completed = orders.filter((o) => o.status === "completed");
  const completedToday = todayOrders.filter((o) => o.status === "completed");

  return {
    pending: orders.filter((o) => o.status === "pending").length,
    processing: orders.filter((o) => o.status === "processing").length,
    completed: completed.length,
    failed: orders.filter((o) => o.status === "failed").length,
    revenueToday: completedToday.reduce((s, o) => s + o.total, 0),
    revenueAll: completed.reduce((s, o) => s + o.total, 0),
    ordersToday: todayOrders.length,
    ordersTotal: orders.length,
    avgOrderValue:
      completed.length === 0
        ? 0
        : completed.reduce((s, o) => s + o.total, 0) / completed.length,
    earningsToday: completedToday.reduce((s, o) => s + orderProfit(o), 0),
    earningsAll: completed.reduce((s, o) => s + orderProfit(o), 0),
  };
}

export type OrderFilter = {
  status?: OrderStatus | "all";
  network?: NetworkCode | "all";
  search?: string;
  since?: "today" | "week" | "month" | "all";
};

export function filterOrders(filters: OrderFilter): Order[] {
  let orders = getOrders();

  if (filters.status && filters.status !== "all") {
    orders = orders.filter((o) => o.status === filters.status);
  }
  if (filters.network && filters.network !== "all") {
    orders = orders.filter((o) => o.network === filters.network);
  }
  if (filters.search) {
    const q = filters.search.toLowerCase().trim();
    if (q) {
      const digits = q.replace(/\D/g, "");
      orders = orders.filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          (digits && o.phone.includes(digits)),
      );
    }
  }
  if (filters.since && filters.since !== "all") {
    const now = new Date();
    const ms = {
      today: 1000 * 60 * 60 * 24,
      week: 1000 * 60 * 60 * 24 * 7,
      month: 1000 * 60 * 60 * 24 * 30,
    }[filters.since];
    const cutoff = new Date(now.getTime() - ms).toISOString();
    orders = orders.filter((o) => o.createdAt >= cutoff);
  }

  return orders;
}

/* -------------------------------------------------------------------------- */
/* Earnings analytics                                                         */
/* -------------------------------------------------------------------------- */

export type EarningsPeriod = "today" | "week" | "month" | "all";

export type EarningsSummary = {
  orders: number;
  revenue: number;   // sum of total (gross — what customers paid)
  netRevenue: number; // sum of basePrice (= revenue minus the 3% fee)
  cost: number;      // sum of supplierPrice
  profit: number;    // sum of (basePrice − supplierPrice) for orders with supplier data
  fees: number;      // sum of fee (paid to Paystack)
  avgMarginPct: number; // average margin across completed orders, weighted by basePrice
};

/** Cutoff ISO timestamp for an earnings period. Returns null for "all". */
function periodCutoff(period: EarningsPeriod): string | null {
  if (period === "all") return null;
  const ms = {
    today: 1000 * 60 * 60 * 24,
    week: 1000 * 60 * 60 * 24 * 7,
    month: 1000 * 60 * 60 * 24 * 30,
  }[period];
  return new Date(Date.now() - ms).toISOString();
}

/** Completed orders in the given period. */
export function completedInPeriod(period: EarningsPeriod): Order[] {
  const cutoff = periodCutoff(period);
  const orders = getOrders().filter((o) => o.status === "completed");
  return cutoff ? orders.filter((o) => o.createdAt >= cutoff) : orders;
}

export function getEarningsSummary(period: EarningsPeriod): EarningsSummary {
  const orders = completedInPeriod(period);
  let revenue = 0;
  let netRevenue = 0;
  let cost = 0;
  let profit = 0;
  let fees = 0;
  for (const o of orders) {
    revenue += o.total;
    netRevenue += o.basePrice;
    fees += o.fee;
    if (o.supplierPrice != null) {
      cost += o.supplierPrice;
      profit += o.basePrice - o.supplierPrice;
    }
  }
  const avgMarginPct =
    netRevenue === 0 ? 0 : Math.round((profit / netRevenue) * 100);
  return {
    orders: orders.length,
    revenue,
    netRevenue,
    cost,
    profit,
    fees,
    avgMarginPct,
  };
}

export type NetworkEarnings = {
  network: NetworkCode;
  summary: EarningsSummary;
};

export function getEarningsByNetwork(period: EarningsPeriod): NetworkEarnings[] {
  const orders = completedInPeriod(period);
  const networks: NetworkCode[] = ["MTN", "TELECEL", "AT"];
  return networks.map((net) => {
    const filtered = orders.filter((o) => o.network === net);
    let revenue = 0;
    let netRevenue = 0;
    let cost = 0;
    let profit = 0;
    let fees = 0;
    for (const o of filtered) {
      revenue += o.total;
      netRevenue += o.basePrice;
      fees += o.fee;
      if (o.supplierPrice != null) {
        cost += o.supplierPrice;
        profit += o.basePrice - o.supplierPrice;
      }
    }
    const avgMarginPct =
      netRevenue === 0 ? 0 : Math.round((profit / netRevenue) * 100);
    return {
      network: net,
      summary: {
        orders: filtered.length,
        revenue,
        netRevenue,
        cost,
        profit,
        fees,
        avgMarginPct,
      },
    };
  });
}

export type BundleEarnings = {
  network: NetworkCode;
  planSize: string;
  validity: string;
  orders: number;
  revenue: number;
  cost: number;
  profit: number;
  avgMarginPct: number;
};

/** Top earning bundles in the period (grouped by network+size+validity). */
export function getTopEarningBundles(
  period: EarningsPeriod,
  limit = 10,
): BundleEarnings[] {
  const orders = completedInPeriod(period);
  const map = new Map<string, BundleEarnings>();

  for (const o of orders) {
    const key = `${o.network}|${o.planSize}|${o.validity}`;
    const current =
      map.get(key) ??
      {
        network: o.network,
        planSize: o.planSize,
        validity: o.validity,
        orders: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        avgMarginPct: 0,
      };
    current.orders += 1;
    current.revenue += o.basePrice;
    if (o.supplierPrice != null) {
      current.cost += o.supplierPrice;
      current.profit += o.basePrice - o.supplierPrice;
    }
    map.set(key, current);
  }

  return Array.from(map.values())
    .map((b) => ({
      ...b,
      avgMarginPct: b.revenue === 0 ? 0 : Math.round((b.profit / b.revenue) * 100),
    }))
    .sort((a, b) => b.profit - a.profit)
    .slice(0, limit);
}

/* -------------------------------------------------------------------------- */
/* Export                                                                     */
/* -------------------------------------------------------------------------- */

export function exportOrdersAsJSON(): string {
  return JSON.stringify(getOrders(), null, 2);
}

export function exportOrdersAsCSV(): string {
  const orders = getOrders();
  const headers = [
    "id",
    "createdAt",
    "updatedAt",
    "status",
    "network",
    "planSize",
    "validity",
    "phone",
    "supplierPrice",
    "basePrice",
    "fee",
    "total",
    "profit",
    "adminNote",
  ];
  const escape = (v: unknown): string => {
    if (v == null) return "";
    const s = String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const rows = orders.map((o) =>
    headers
      .map((h) => {
        if (h === "profit") return escape(orderProfit(o).toFixed(2));
        return escape((o as Record<string, unknown>)[h]);
      })
      .join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}

export function downloadFile(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function generateOrderId(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `MSB-${suffix}`;
}

export function formatPhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function isValidGhanaPhone(raw: string): boolean {
  const digits = formatPhone(raw);
  return /^0[2-9]\d{8}$/.test(digits) || /^233[2-9]\d{8}$/.test(digits);
}

export function formatPhoneDisplay(phone: string): string {
  const d = formatPhone(phone);
  if (d.length === 10) {
    return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  }
  if (d.length === 12 && d.startsWith("233")) {
    return `+233 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
  }
  return phone;
}

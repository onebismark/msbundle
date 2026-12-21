import type { NetworkCode } from "./networks";
import { calculateProfit } from "./pricing";
import { adminCall, apiGet, ApiError, notifyDataChanged } from "./api";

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
  // -- Server fields --
  bundleId?: string;
  /** false while waiting for the customer to finish paying */
  paid?: boolean;
  refunded?: boolean;
  source?: "web" | "admin";
  paidAmount?: number;
  payChannel?: string;
  supplier?: string;
  supplierRef?: string;
  supplierStatus?: string;
  supplierMessage?: string;
  attempts?: number;
  attemptLog?: { supplier: string; at: string; result: string; message?: string }[];
  sentAt?: string;
  deliveredAt?: string;
};

/* -------------------------------------------------------------------------- */
/* Cache (filled from /api)                                                   */
/* -------------------------------------------------------------------------- */

let adminOrders: Order[] = [];
const publicOrders = new Map<string, Order>();

export function setAdminOrders(list: Order[]): void {
  adminOrders = list;
}

function upsert(order: Order): Order {
  const i = adminOrders.findIndex((o) => o.id === order.id);
  if (i === -1) adminOrders = [order, ...adminOrders];
  else adminOrders = adminOrders.map((o) => (o.id === order.id ? order : o));
  notifyDataChanged();
  return order;
}

/* -------------------------------------------------------------------------- */
/* Read                                                                       */
/* -------------------------------------------------------------------------- */

/** Admin: every paid order. Customer pages: empty (they use fetchPublicOrder). */
export function getOrders(): Order[] {
  return adminOrders;
}

export function findOrder(id: string): Order | undefined {
  const needle = id.trim().toUpperCase();
  return adminOrders.find((o) => o.id.toUpperCase() === needle) ?? publicOrders.get(needle);
}

/** Customer: fetch an order's live status from the server. */
export async function fetchPublicOrder(id: string): Promise<Order | null> {
  const needle = id.trim().toUpperCase();
  try {
    const res = await apiGet<{ order: Order }>(`/api/order?id=${encodeURIComponent(needle)}`);
    publicOrders.set(needle, res.order);
    rememberOrderId(needle);
    return res.order;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
    throw e;
  }
}

/* Orders this browser placed, so the tracker can list them. */
const MY_ORDERS_KEY = "msbundle.my-orders";

export function rememberOrderId(id: string): void {
  try {
    const list = getMyOrderIds().filter((x) => x !== id);
    list.unshift(id);
    localStorage.setItem(MY_ORDERS_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    /* ignore */
  }
}

export function getMyOrderIds(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MY_ORDERS_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/* -------------------------------------------------------------------------- */
/* Admin operations (server-side)                                             */
/* -------------------------------------------------------------------------- */

async function orderAction(action: string, data: Record<string, unknown>): Promise<Order> {
  const res = await adminCall<{ order: Order }>(action, data);
  return upsert(res.order);
}

export function updateOrderStatus(id: string, newStatus: OrderStatus, note?: string): Promise<Order> {
  return orderAction("order.status", { id, status: newStatus, note });
}

export function updateOrderNote(id: string, note: string): Promise<Order> {
  return orderAction("order.note", { id, note });
}

export async function updateOrderPhone(id: string, newPhone: string): Promise<Order | null> {
  if (!isValidGhanaPhone(newPhone)) return null;
  return orderAction("order.phone", { id, phone: newPhone });
}

/** Resend a pending/failed order to the supplier API. */
export function retryOrder(id: string, supplier?: "datahub" | "moolre"): Promise<Order> {
  return orderAction("order.retry", { id, supplier });
}

/** Refund the customer through Paystack. */
export function refundOrder(id: string): Promise<Order> {
  return orderAction("order.refund", { id });
}

export async function refreshOrder(id: string): Promise<Order> {
  return orderAction("order.get", { id });
}

/** Admin records an order paid outside the site (e.g. MoMo to your number). */
export function createOrderManually(input: {
  bundleId: string;
  phone: string;
  status?: OrderStatus;
  adminNote?: string;
  autoSend?: boolean;
}): Promise<Order> {
  return orderAction("order.create", {
    bundleId: input.bundleId,
    phone: input.phone,
    status: input.status ?? "pending",
    note: input.adminNote,
    autoSend: input.autoSend,
  });
}

export async function deleteOrder(id: string): Promise<boolean> {
  await adminCall("order.delete", { id });
  adminOrders = adminOrders.filter((o) => o.id !== id);
  notifyDataChanged();
  return true;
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
  return /^0[235]\d{8}$/.test(digits) || /^233[235]\d{8}$/.test(digits);
}

const PREFIXES: Record<string, NetworkCode> = {
  "024": "MTN", "054": "MTN", "055": "MTN", "059": "MTN", "025": "MTN", "053": "MTN",
  "020": "TELECEL", "050": "TELECEL",
  "026": "AT", "056": "AT", "027": "AT", "057": "AT",
};

/** Best guess of a number's network from its prefix (ported numbers can differ). */
export function guessNetwork(raw: string): NetworkCode | null {
  let d = formatPhone(raw);
  if (d.startsWith("233")) d = "0" + d.slice(3);
  return PREFIXES[d.slice(0, 3)] ?? null;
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

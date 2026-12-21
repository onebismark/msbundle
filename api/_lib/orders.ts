import { randomInt } from "node:crypto";
import { db } from "./db.js";
import { maskPhone } from "./http.js";
import type { BundleCodes, FulfilInput, SupplierResult } from "./suppliers/index.js";
import { getSupplier } from "./providers.js";
import { rankSuppliers, recordBalance, recordOutcome } from "./router.js";
import type { PaystackTx } from "./paystack.js";

export type DbStatus = "awaiting_payment" | "pending" | "processing" | "completed" | "failed" | "refunded";

export type OrderRow = {
  id: string;
  bundle_id: string | null;
  network: "MTN" | "TELECEL" | "AT";
  plan_size: string;
  validity: string;
  base_price: number;
  supplier_price: number | null;
  fee: number;
  total: number;
  phone: string;
  email: string | null;
  status: DbStatus;
  source: string;
  paystack_ref: string | null;
  paid_at: string | null;
  paid_amount: number | null;
  pay_channel: string | null;
  supplier: string | null;
  supplier_ref: string | null;
  supplier_status: string | null;
  supplier_message: string | null;
  supplier_checked_at: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  attempts: number;
  attempt_log: { supplier: string; at: string; result: string; message?: string }[];
  admin_note: string | null;
  status_history: { from: string; to: string; at: string; note?: string }[];
  created_at: string;
  updated_at: string;
};

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newOrderId(): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `MSB-${s}`;
}

/* ------------------------------ views ------------------------------ */

/** The client keeps four statuses; extra server states ride along as flags. */
function clientStatus(s: DbStatus): "pending" | "processing" | "completed" | "failed" {
  if (s === "awaiting_payment") return "pending";
  if (s === "refunded") return "failed";
  return s;
}

const num = (v: unknown) => (v == null ? undefined : Number(v));

export function adminView(o: OrderRow) {
  return {
    id: o.id,
    bundleId: o.bundle_id ?? undefined,
    network: o.network,
    planSize: o.plan_size,
    validity: o.validity,
    basePrice: Number(o.base_price),
    supplierPrice: num(o.supplier_price),
    fee: Number(o.fee),
    total: Number(o.total),
    phone: o.phone,
    email: o.email ?? undefined,
    status: clientStatus(o.status),
    serverStatus: o.status,
    paid: o.status !== "awaiting_payment",
    refunded: o.status === "refunded",
    source: o.source,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    paystackRef: o.paystack_ref ?? undefined,
    paidAt: o.paid_at ?? undefined,
    paidAmount: num(o.paid_amount),
    payChannel: o.pay_channel ?? undefined,
    supplier: o.supplier ?? undefined,
    supplierRef: o.supplier_ref ?? undefined,
    supplierStatus: o.supplier_status ?? undefined,
    supplierMessage: o.supplier_message ?? undefined,
    attempts: o.attempts,
    attemptLog: o.attempt_log ?? [],
    sentAt: o.sent_at ?? undefined,
    deliveredAt: o.delivered_at ?? undefined,
    adminNote: o.admin_note ?? undefined,
    statusHistory: (o.status_history ?? [])
      .map((h) => ({ from: clientStatus(h.from as DbStatus), to: clientStatus(h.to as DbStatus), at: h.at, note: h.note }))
      .filter((h) => h.from !== h.to),
  };
}

/** What anyone holding the order ID may see. */
export function publicView(o: OrderRow) {
  return {
    id: o.id,
    network: o.network,
    planSize: o.plan_size,
    validity: o.validity,
    basePrice: Number(o.base_price),
    fee: Number(o.fee),
    total: Number(o.total),
    phone: maskPhone(o.phone),
    status: clientStatus(o.status),
    paid: o.status !== "awaiting_payment",
    refunded: o.status === "refunded",
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    paidAt: o.paid_at ?? undefined,
    statusHistory: (o.status_history ?? [])
      .map((h) => ({ from: clientStatus(h.from as DbStatus), to: clientStatus(h.to as DbStatus), at: h.at }))
      .filter((h) => h.from !== h.to),
  };
}

/* ------------------------------ data ------------------------------ */

export async function getOrder(id: string): Promise<OrderRow | null> {
  const { data } = await db().from("msb_orders").select("*").eq("id", id.trim().toUpperCase()).maybeSingle();
  return (data as OrderRow) ?? null;
}

/**
 * Move an order to `to` only if it is currently in one of `from`.
 * Returns the updated row, or null if another request got there first.
 */
export async function transition(
  order: OrderRow,
  from: DbStatus[],
  to: DbStatus,
  patch: Partial<OrderRow> = {},
  note?: string,
): Promise<OrderRow | null> {
  if (!from.includes(order.status)) return null;
  const now = new Date().toISOString();
  const history =
    order.status === to ? order.status_history : [...(order.status_history ?? []), { from: order.status, to, at: now, ...(note ? { note } : {}) }];
  const { data } = await db()
    .from("msb_orders")
    .update({ ...patch, status: to, status_history: history, updated_at: now })
    .eq("id", order.id)
    .eq("status", order.status)
    .select("*")
    .maybeSingle();
  return (data as OrderRow) ?? null;
}

async function patchOrder(id: string, patch: Partial<OrderRow>): Promise<OrderRow | null> {
  const { data } = await db()
    .from("msb_orders")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  return (data as OrderRow) ?? null;
}

/* ---------------------------- payment ---------------------------- */

/** Called from the webhook and from status polls once Paystack has been asked directly. */
export async function confirmPayment(order: OrderRow, tx: PaystackTx): Promise<OrderRow> {
  if (order.status !== "awaiting_payment") return order;
  if (tx.status !== "success") {
    if (tx.status === "failed" || tx.status === "abandoned") {
      await patchOrder(order.id, { admin_note: order.admin_note ?? `Payment ${tx.status}` });
    }
    return order;
  }
  const expected = Math.round(Number(order.total) * 100);
  if (tx.currency !== "GHS" || tx.amount < expected) {
    const failed = await transition(order, ["awaiting_payment"], "failed", {
      paid_amount: tx.amount / 100,
      admin_note: `Amount mismatch: paid ${tx.currency} ${tx.amount / 100}, expected GHS ${order.total}. Not delivered.`,
    });
    return failed ?? order;
  }
  const paid = await transition(
    order,
    ["awaiting_payment"],
    "pending",
    { paid_at: tx.paid_at ?? new Date().toISOString(), paid_amount: tx.amount / 100, pay_channel: tx.channel },
    "Payment confirmed",
  );
  if (!paid) return (await getOrder(order.id)) ?? order; // someone else confirmed it
  return fulfil(paid);
}

/* --------------------------- fulfilment --------------------------- */

const BUNDLE_COLS =
  "size_gb, supplier_price, datahub_network, datahub_plan, datahub_cost, datahub_enabled, moolre_plan, moolre_cost, moolre_enabled, provider_codes";

async function inputFor(order: OrderRow): Promise<FulfilInput> {
  let bundle: BundleCodes | null = null;
  if (order.bundle_id) {
    const { data } = await db().from("msb_bundles").select(BUNDLE_COLS).eq("id", order.bundle_id).maybeSingle();
    bundle = (data as BundleCodes) ?? null;
  }
  return {
    orderId: order.id,
    clientRef: (order.attempts ?? 0) > 1 ? `${order.id}-R${order.attempts}` : order.id,
    phone: order.phone,
    network: order.network,
    sizeGB: Number(bundle?.size_gb ?? parseFloat(order.plan_size)),
    bundle,
    supplierRef: order.supplier_ref,
  };
}

async function apply(order: OrderRow, supplier: string, r: SupplierResult): Promise<OrderRow> {
  if (r.balance != null) await recordBalance(supplier, r.balance);
  const now = new Date().toISOString();
  const patch: Partial<OrderRow> = {
    supplier_ref: r.ref ?? order.supplier_ref,
    supplier_status: r.rawStatus ?? order.supplier_status,
    supplier_message: r.message ?? order.supplier_message,
    supplier_checked_at: now,
  };
  if (r.state === "completed") {
    await recordOutcome(supplier, true);
    return (await transition(order, ["processing", "pending"], "completed", { ...patch, delivered_at: now }, `Delivered by ${supplier}`)) ?? order;
  }
  if (r.state === "failed") {
    await recordOutcome(supplier, false, r.message);
    return (await transition(order, ["processing", "pending"], "failed", patch, r.message)) ?? order;
  }
  return (await patchOrder(order.id, patch)) ?? order;
}

/**
 * Send a paid ("pending") order. Picks the best supplier and falls over to the
 * next one only when a supplier refuses outright (so nothing is ever sent twice).
 * `only` forces one supplier (admin "Send via …" button).
 */
export async function fulfil(order: OrderRow, opts: { force?: boolean; only?: string } = {}): Promise<OrderRow> {
  const allowed: DbStatus[] = opts.force ? ["pending", "failed"] : ["pending"];
  if (!allowed.includes(order.status)) return order;

  const ranked = await rankSuppliers(await inputFor(order), opts.only);
  if (ranked.length === 0) {
    const msg = opts.only ? `${opts.only} can't deliver this bundle (not configured or no plan code).` : "Manual delivery — no supplier selected.";
    if (order.supplier_message === msg) return order;
    return (await patchOrder(order.id, { supplier_message: msg })) ?? order;
  }

  let current = order;
  const log = [...(order.attempt_log ?? [])];
  for (const supplier of ranked) {
    const claimed = await transition(
      current,
      current.status === "processing" ? ["processing"] : allowed,
      "processing",
      {
        supplier: supplier.name,
        supplier_ref: null,
        supplier_status: null,
        attempts: (current.attempts ?? 0) + 1,
        sent_at: new Date().toISOString(),
        supplier_price: supplier.cost(await inputFor(current)) ?? current.supplier_price,
      },
      `Sent to ${supplier.label}`,
    );
    if (!claimed) return (await getOrder(order.id)) ?? order; // another request is handling it
    current = claimed;

    let r: SupplierResult;
    try {
      r = await supplier.send(await inputFor(current));
    } catch (e) {
      // Network trouble: we can't know if it went through, so don't try anyone else.
      log.push({ supplier: supplier.name, at: new Date().toISOString(), result: "unknown", message: (e as Error).message });
      return (await patchOrder(current.id, { attempt_log: log, supplier_message: `Send error: ${(e as Error).message}` })) ?? current;
    }
    log.push({ supplier: supplier.name, at: new Date().toISOString(), result: r.rejected ? "rejected" : r.state, message: r.message });
    current = (await patchOrder(current.id, { attempt_log: log })) ?? current;

    if (r.rejected && supplier !== ranked[ranked.length - 1]) {
      if (r.balance != null) await recordBalance(supplier.name, r.balance);
      await recordOutcome(supplier.name, false, r.message);
      continue; // nothing was sent — try the next supplier
    }
    return apply(current, supplier.name, r);
  }
  return current;
}

/** Ask the supplier for news on a processing order (throttled). */
export async function refreshFromSupplier(order: OrderRow, minAgeMs = 20_000): Promise<OrderRow> {
  if (order.status !== "processing") return order;
  const last = order.supplier_checked_at ? Date.parse(order.supplier_checked_at) : 0;
  if (Date.now() - last < minAgeMs) return order;
  const supplier = await getSupplier(order.supplier);
  if (!supplier) return order;
  try {
    return await apply(order, supplier.name, await supplier.status(await inputFor(order)));
  } catch {
    return order;
  }
}

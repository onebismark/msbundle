import type { Supplier, SupplierResult } from "./types.js";

/**
 * Moolre — https://docs.moolre.com/api/sales/data
 * Official telco bundles sold from a Moolre business wallet.
 * provider_plan must hold the Moolre bundle id (from /open/sales/bundles).
 */
const BASE = "https://api.moolre.com/open/sales";

export type MoolreCreds = { apiUser: string; apiKey: string; accountNumber: string };

// Codes where the outcome is unknown — treat as still processing.
const UNCERTAIN = new Set(["ASL11", "ASL06", "PY01", "PY02", "TR01", "TR02", "TP11", "TP18", "APY10", "APY16", "IS30", "SYS500"]);

type MoolreResponse = {
  status?: number | string;
  code?: string;
  message?: string;
  data?: { txstatus?: number | string; transactionid?: string };
};

async function post(c: MoolreCreds, path: string, body: Record<string, unknown>) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-user": c.apiUser,
      "x-api-key": c.apiKey,
    },
    body: JSON.stringify({ ...body, accountnumber: c.accountNumber }),
  });
  return (await res.json().catch(() => ({}))) as MoolreResponse;
}

function fromTx(txstatus: unknown, code?: string, message?: string, ref?: string): SupplierResult {
  const t = Number(txstatus);
  if (t === 1) return { state: "completed", rawStatus: "sent", message, ref };
  if (t === 2) return { state: "failed", rawStatus: "failed_refunded", message: message ?? "Failed at network (refunded to wallet)", ref };
  return { state: "processing", rawStatus: code, message, ref };
}

export function makeMoolre(c: MoolreCreds, label = "Moolre"): Supplier {
  const self: Supplier = {
  name: "moolre",
  label,

  configured: () => !!(c.apiUser && c.apiKey && c.accountNumber),

  supports: (input) => !!input.bundle?.moolre_plan && input.bundle?.moolre_enabled !== false,

  cost: (input) => {
    const c = input.bundle?.moolre_cost ?? input.bundle?.supplier_price;
    return c == null ? null : Number(c);
  },

  async send(input) {
    if (!input.bundle?.moolre_plan) {
      return { state: "failed", rejected: true, message: "Bundle has no Moolre bundle id set." };
    }
    const body = await post(c, "/data", {
      type: 1,
      channel: input.network,
      receiver: input.phone,
      bundle: input.bundle.moolre_plan,
      currency: "GHS",
      externalref: input.clientRef,
      reference: `MSBUNDLE ${input.orderId}`,
    });
    const code = body.code ?? "";
    const ref = body.data?.transactionid && body.data.transactionid !== "Pending" ? body.data.transactionid : input.clientRef;
    if (code === "ASL08") return self.status(input); // reference already used → it was sent before; look it up
    if (UNCERTAIN.has(code) || Number(body.data?.txstatus) === 1) {
      return fromTx(body.data?.txstatus, code, body.message, ref);
    }
    return { state: "failed", rejected: true, rawStatus: code, message: body.message ?? "Moolre rejected the sale" };
  },

  async status(input) {
    const body = await post(c, "/status", { type: 1, idtype: 1, id: input.clientRef });
    if (Number(body.data?.txstatus) === 3) {
      return { state: "processing", rawStatus: "not_found", message: "Not found at supplier yet" };
    }
    return fromTx(body.data?.txstatus, body.code, body.message, body.data?.transactionid ?? input.supplierRef ?? undefined);
  },
};
  return self;
}

export type MoolreBundle = { network: "MTN" | "TELECEL" | "AT"; bundle: string; price: number; data: string; validity: string; category: string };

/** Moolre's current bundle catalogue for your wallet (used to fill in plan codes and costs). */
export async function listMoolreBundles(c: MoolreCreds): Promise<MoolreBundle[]> {
  const body = (await post(c, "/bundles", {})) as MoolreResponse & {
    data?: Record<string, { bundle: string; price: string; data?: string; validity?: string; category?: string }[]>;
  };
  const out: MoolreBundle[] = [];
  const map: Record<string, MoolreBundle["network"]> = { mtn: "MTN", telecel: "TELECEL", at: "AT" };
  for (const [k, list] of Object.entries(body.data ?? {})) {
    const network = map[k.toLowerCase()];
    if (!network || !Array.isArray(list)) continue;
    for (const b of list) {
      out.push({ network, bundle: b.bundle, price: Number(b.price), data: b.data ?? "", validity: b.validity ?? "", category: b.category ?? "" });
    }
  }
  if (!out.length && body.message) throw new Error(`Moolre: ${body.message}`);
  return out;
}

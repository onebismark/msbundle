import { env } from "../env.js";
import type { FulfilInput, Supplier, SupplierResult } from "./types.js";

/**
 * DataHub Ghana — https://app.datahubgh.com/docs/api
 * Wholesale MTN / Telecel / AirtelTigo bundles from a pre-funded wallet.
 */
const BASE = "https://app.datahubgh.com/api/external";

const DEFAULT_KEYS: Record<FulfilInput["network"], string> = {
  MTN: "YELLO",
  TELECEL: "TELECEL",
  AT: "AT_PREMIUM",
};

type DhResponse = {
  success?: boolean;
  error?: string;
  message?: string;
  data?: { reference?: string; status?: string; orderNumber?: string };
  balance?: { current?: number | string };
};

function mapStatus(s: string | undefined): SupplierResult["state"] {
  switch ((s ?? "").toUpperCase()) {
    case "SUCCESSFUL":
      return "completed";
    case "FAILED":
    case "CANCELLED":
    case "REFUNDED":
      return "failed";
    default:
      return "processing"; // INITIATED, PENDING, PROCESSING, WAITING
  }
}

async function request(path: string, init: RequestInit = {}) {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { "x-api-key": env.datahubKey(), "content-type": "application/json", ...(init.headers ?? {}) },
  });
  const body = (await res.json().catch(() => ({}))) as DhResponse;
  return { res, body };
}

export const datahub: Supplier = {
  name: "datahub",
  label: "DataHub GH",

  configured: () => !!process.env.DATAHUB_API_KEY,

  supports: (input) => input.bundle?.datahub_enabled !== false && input.bundle?.datahub_plan !== "-",

  cost: (input) => {
    const c = input.bundle?.datahub_cost ?? input.bundle?.supplier_price;
    return c == null ? null : Number(c);
  },

  async send(input) {
    const capacity = input.bundle?.datahub_plan || String(input.sizeGB);
    const { res, body } = await request("/data-purchase", {
      method: "POST",
      body: JSON.stringify({
        networkKey: input.bundle?.datahub_network || DEFAULT_KEYS[input.network],
        recipient: input.phone,
        capacity,
        clientReference: input.clientRef, // de-duplicates: a repeat returns 409 + the existing order
      }),
    });

    const balance = body.balance?.current != null ? Number(body.balance.current) : undefined;
    if ((res.ok || res.status === 409) && body.data?.reference) {
      return {
        state: mapStatus(body.data.status),
        ref: body.data.reference,
        rawStatus: body.data.status,
        message: body.message,
        balance,
      };
    }
    // 5xx / network trouble: the order may or may not exist. Keep it "processing";
    // the next status check (by clientReference retry) settles it.
    if (res.status >= 500) {
      return { state: "processing", message: body.error ?? body.message ?? `Supplier error ${res.status}` };
    }
    return {
      state: "failed",
      rejected: true, // 4xx: DataHub refused it, nothing was sent
      rawStatus: String(res.status),
      message: body.error ?? body.message ?? `Supplier rejected the order (${res.status})`,
      balance,
    };
  },

  async status(input) {
    if (!input.supplierRef) return datahub.send(input); // never got a ref: resend safely (clientReference dedupes)
    const { res, body } = await request(`/order-status?reference=${encodeURIComponent(input.supplierRef)}`);
    if (!res.ok) return { state: "processing", message: body.error ?? body.message };
    return { state: mapStatus(body.data?.status), ref: input.supplierRef, rawStatus: body.data?.status, message: body.message };
  },
};

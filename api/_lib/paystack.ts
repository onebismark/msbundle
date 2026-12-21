import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env.js";

const BASE = "https://api.paystack.co";

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      authorization: `Bearer ${env.paystackSecret()}`,
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: unknown };
  if (!res.ok || !body.status) {
    throw new Error(`Paystack: ${body.message ?? res.statusText}`);
  }
  return body.data as T;
}

export type PaystackTx = {
  id: number;
  status: string; // success | failed | abandoned | ongoing | pending ...
  reference: string;
  amount: number; // pesewas
  currency: string;
  channel: string;
  paid_at: string | null;
  metadata?: Record<string, unknown> | null;
};

export function initializeTransaction(input: {
  email: string;
  amountPesewas: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}) {
  return call<{ authorization_url: string; access_code: string; reference: string }>(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: input.email,
        amount: input.amountPesewas,
        currency: "GHS",
        reference: input.reference,
        callback_url: input.callbackUrl,
        channels: ["mobile_money", "card", "bank", "ussd", "qr", "bank_transfer"],
        metadata: input.metadata,
      }),
    },
  );
}

export function verifyTransaction(reference: string) {
  return call<PaystackTx>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

export function refundTransaction(reference: string, amountPesewas?: number) {
  return call<{ status: string }>("/refund", {
    method: "POST",
    body: JSON.stringify({ transaction: reference, ...(amountPesewas ? { amount: amountPesewas } : {}) }),
  });
}

/** Paystack signs the raw body with HMAC-SHA512 using your secret key. */
export function isValidSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", env.paystackSecret()).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function paystackMode(): "live" | "test" | "unset" {
  const k = process.env.PAYSTACK_SECRET_KEY ?? "";
  return k.startsWith("sk_live_") ? "live" : k.startsWith("sk_test_") ? "test" : "unset";
}

type WebhookEndpoint = { id?: number | string; name?: string; url: string; events?: string[] };

/**
 * Paystack's Webhook Endpoints API lets one account send events to several URLs
 * (e.g. Markmix Digital and MSBUNDLE), without touching the dashboard webhook.
 */
export async function ensureWebhookEndpoint(url: string): Promise<{ created: boolean; endpoints: WebhookEndpoint[] }> {
  const list = await call<WebhookEndpoint[] | { data?: WebhookEndpoint[] }>("/integration/webhooks/endpoints");
  const endpoints = Array.isArray(list) ? list : list?.data ?? [];
  if (endpoints.some((e) => e.url?.toLowerCase() === url.toLowerCase())) return { created: false, endpoints };
  const made = await call<WebhookEndpoint>("/integration/webhooks/endpoints", {
    method: "POST",
    body: JSON.stringify({ name: "MSBUNDLE", url, events: ["charge.success", "refund.processed"] }),
  });
  return { created: true, endpoints: [...endpoints, made] };
}

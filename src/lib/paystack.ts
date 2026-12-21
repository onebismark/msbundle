/**
 * Thin wrapper around the Paystack Inline JS v2 script loaded in index.html.
 *
 * Public key comes from `VITE_PAYSTACK_PUBLIC_KEY` in `.env`. If the key is
 * missing, `isPaystackConfigured()` returns false and the BuyModal falls back
 * to a "test mode" that saves the order without charging.
 */

import type { NetworkCode } from "./networks";

export const PAYSTACK_PUBLIC_KEY = (import.meta.env.VITE_PAYSTACK_PUBLIC_KEY ?? "").trim();

export function isPaystackConfigured(): boolean {
  return PAYSTACK_PUBLIC_KEY.startsWith("pk_");
}

export function isPaystackLiveMode(): boolean {
  return PAYSTACK_PUBLIC_KEY.startsWith("pk_live_");
}

export function isPaystackTestMode(): boolean {
  return PAYSTACK_PUBLIC_KEY.startsWith("pk_test_");
}

/** Masks the key for display — pk_test_•••••XXXX */
export function maskPaystackKey(): string {
  if (!PAYSTACK_PUBLIC_KEY) return "Not set";
  const k = PAYSTACK_PUBLIC_KEY;
  const tail = k.slice(-4);
  const prefix = k.startsWith("pk_live_") ? "pk_live_" : "pk_test_";
  return `${prefix}•••••${tail}`;
}

/* -------------------------------------------------------------------------- */
/* Paystack global typing                                                     */
/* -------------------------------------------------------------------------- */

export type PaystackChannel =
  | "card"
  | "bank"
  | "ussd"
  | "qr"
  | "mobile_money"
  | "bank_transfer";

export type PaystackSuccessResponse = {
  reference: string;
  status: string;
  message?: string;
  transaction?: string;
  trxref?: string;
};

type PaystackTransactionConfig = {
  key: string;
  email: string;
  amount: number; // in pesewas
  reference: string;
  currency?: string;
  channels?: PaystackChannel[];
  metadata?: Record<string, unknown>;
  onSuccess?: (transaction: PaystackSuccessResponse) => void;
  onCancel?: () => void;
  onError?: (error: unknown) => void;
};

type PaystackPopCtor = new () => {
  newTransaction(config: PaystackTransactionConfig): void;
};

declare global {
  interface Window {
    PaystackPop?: PaystackPopCtor;
  }
}

/* -------------------------------------------------------------------------- */
/* Payment trigger                                                            */
/* -------------------------------------------------------------------------- */

export type PayInput = {
  /** GHS amount (will be converted to pesewas internally) */
  amount: number;
  /** Order ID — also used as the Paystack reference */
  reference: string;
  /** Customer email or pseudo-email */
  email: string;
  metadata?: {
    orderId: string;
    network: NetworkCode;
    bundle: string;
    phone: string;
  };
  onSuccess: (transaction: PaystackSuccessResponse) => void;
  onCancel?: () => void;
  onError?: (error: unknown) => void;
};

/** Open the Paystack payment popup. Returns false if Paystack isn't loaded. */
export function startPaystackPayment(input: PayInput): boolean {
  if (!isPaystackConfigured()) return false;
  if (typeof window === "undefined" || !window.PaystackPop) return false;

  const popup = new window.PaystackPop();
  popup.newTransaction({
    key: PAYSTACK_PUBLIC_KEY,
    email: input.email,
    amount: Math.round(input.amount * 100), // GHS → pesewas
    reference: input.reference,
    currency: "GHS",
    channels: ["mobile_money", "card", "bank", "ussd", "qr"],
    metadata: input.metadata
      ? {
          order_id: input.metadata.orderId,
          network: input.metadata.network,
          bundle: input.metadata.bundle,
          phone: input.metadata.phone,
          // Paystack also surfaces these in their dashboard
          custom_fields: [
            {
              display_name: "Order ID",
              variable_name: "order_id",
              value: input.metadata.orderId,
            },
            {
              display_name: "Recipient",
              variable_name: "phone",
              value: input.metadata.phone,
            },
            {
              display_name: "Bundle",
              variable_name: "bundle",
              value: input.metadata.bundle,
            },
          ],
        }
      : undefined,
    onSuccess: input.onSuccess,
    onCancel: input.onCancel,
    onError: input.onError,
  });

  return true;
}

/**
 * Make a pseudo-email from a phone number, so we don't have to ask the
 * customer for their email at checkout. Paystack requires the field.
 */
export function pseudoEmailFromPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `${digits || "customer"}@msbundle.gh`;
}

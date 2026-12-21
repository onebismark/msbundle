/**
 * Checkout: the server creates the order, fixes the price and opens a Paystack
 * transaction with the SECRET key. The browser only gets a checkout URL.
 */
import { apiPost } from "./api";
import { rememberOrderId } from "./orders";

export type CheckoutResult = {
  orderId: string;
  total: number;
  authorizationUrl: string;
  accessCode: string;
};

export async function startCheckout(input: { bundleId: string; phone: string; email?: string }): Promise<CheckoutResult> {
  const res = await apiPost<CheckoutResult>("/api/checkout", input);
  rememberOrderId(res.orderId);
  return res;
}

/** Sends the customer to Paystack's secure page (MoMo, card, bank). They come back to /order/:id. */
export function goToPaystack(res: CheckoutResult): void {
  window.location.assign(res.authorizationUrl);
}

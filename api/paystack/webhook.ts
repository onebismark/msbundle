import { logWebhook } from "../_lib/db.js";
import { handle, json } from "../_lib/http.js";
import { confirmPayment, getOrder } from "../_lib/orders.js";
import { isValidSignature, verifyTransaction } from "../_lib/paystack.js";

/**
 * Paystack → Settings → API Keys & Webhooks → Webhook URL:
 *   https://YOUR-DOMAIN/api/paystack/webhook
 */
export const POST = handle(async (request) => {
  const raw = await request.text();
  if (!isValidSignature(raw, request.headers.get("x-paystack-signature"))) {
    return json({ ok: false }, 401);
  }
  const evt = JSON.parse(raw) as { event?: string; data?: { reference?: string } };
  const reference = evt.data?.reference ?? null;
  await logWebhook("paystack", evt.event ?? null, reference, evt);

  if (evt.event === "charge.success" && reference) {
    const order = await getOrder(reference);
    if (order) {
      // Never trust the payload alone — confirm amount/status with Paystack.
      const tx = await verifyTransaction(reference);
      await confirmPayment(order, tx);
    }
  }
  return json({ ok: true });
});

import { fail, handle, json } from "./_lib/http.js";
import { confirmPayment, getOrder, publicView, refreshFromSupplier } from "./_lib/orders.js";
import { verifyTransaction } from "./_lib/paystack.js";

/** GET /api/order?id=MSB-XXXXXX — public order status (phone masked). */
export const GET = handle(async (request) => {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^MSB-[A-Z0-9]{4,10}$/i.test(id.trim())) return fail("Invalid order ID.");
  let order = await getOrder(id);
  if (!order) return fail("Order not found.", 404);

  // Webhook not in yet? Ask Paystack directly (only for fresh orders).
  if (order.status === "awaiting_payment" && Date.now() - Date.parse(order.created_at) < 24 * 3600_000) {
    try {
      order = await confirmPayment(order, await verifyTransaction(order.id));
    } catch {
      /* reference not found yet = customer hasn't paid */
    }
  }
  if (order.status === "processing") order = await refreshFromSupplier(order);

  return json({ ok: true, order: publicView(order) });
});

import { db, logWebhook } from "../_lib/db.js";
import { env } from "../_lib/env.js";
import { handle, json } from "../_lib/http.js";
import { getOrder, refreshFromSupplier, type OrderRow } from "../_lib/orders.js";

/**
 * Status callbacks from any provider:
 *   https://YOUR-DOMAIN/api/supplier/webhook?token=SUPPLIER_WEBHOOK_TOKEN
 * We find our order (by the MSB- reference anywhere in the payload, or the
 * provider's own reference), then re-ask the provider's API before changing
 * anything — the payload alone is never trusted.
 */
export const POST = handle(async (request) => {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!env.supplierWebhookToken() || token !== env.supplierWebhookToken()) return json({ ok: false }, 401);

  const raw = await request.text();
  let body: unknown = raw;
  try {
    body = JSON.parse(raw);
  } catch {
    /* form or text payloads are fine too */
  }
  const ourRef = raw.match(/MSB-[A-Z0-9]{6}/)?.[0] ?? null;
  await logWebhook("supplier", (body as { event?: string })?.event ?? null, ourRef, body);

  let order: OrderRow | null = ourRef ? await getOrder(ourRef) : null;
  if (!order) {
    const d = ((body as { data?: Record<string, unknown> })?.data ?? body) as Record<string, unknown>;
    const theirRef = typeof d?.reference === "string" ? d.reference : typeof d?.transactionid === "string" ? d.transactionid : null;
    if (theirRef) {
      const { data } = await db().from("msb_orders").select("*").eq("supplier_ref", theirRef).maybeSingle();
      order = (data as OrderRow) ?? null;
    }
  }
  if (order) await refreshFromSupplier(order, 0);
  return json({ ok: true });
});

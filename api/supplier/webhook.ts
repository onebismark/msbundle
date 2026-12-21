import { db, logWebhook } from "../_lib/db.js";
import { env } from "../_lib/env.js";
import { handle, json } from "../_lib/http.js";
import { getOrder, refreshFromSupplier, type OrderRow } from "../_lib/orders.js";

/**
 * Supplier status callbacks, e.g. DataHub's "order.status_updated".
 *   https://YOUR-DOMAIN/api/supplier/webhook?token=SUPPLIER_WEBHOOK_TOKEN
 * The payload is only a hint: we re-ask the supplier's API before changing anything.
 */
export const POST = handle(async (request) => {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!env.supplierWebhookToken() || token !== env.supplierWebhookToken()) return json({ ok: false }, 401);

  const body = (await request.json().catch(() => ({}))) as {
    event?: string;
    data?: { clientReference?: string; reference?: string; externalref?: string };
  };
  const d = body.data ?? {};
  await logWebhook("supplier", body.event ?? null, d.clientReference ?? d.reference ?? null, body);

  let order: OrderRow | null = null;
  const client = (d.clientReference ?? d.externalref ?? "").replace(/-R\d+$/, "");
  if (client) order = await getOrder(client);
  if (!order && d.reference) {
    const { data } = await db().from("msb_orders").select("*").eq("supplier_ref", d.reference).maybeSingle();
    order = (data as OrderRow) ?? null;
  }
  if (order) await refreshFromSupplier(order, 0);
  return json({ ok: true });
});

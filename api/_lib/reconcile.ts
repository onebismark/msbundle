import { db } from "./db.js";
import { confirmPayment, fulfil, refreshFromSupplier, type OrderRow } from "./orders.js";
import { verifyTransaction } from "./paystack.js";

/**
 * Heals anything a missed webhook or a timeout left behind:
 *  - unpaid orders from the last 2 hours are checked with Paystack
 *  - paid orders never sent are sent
 *  - orders at the supplier are re-checked
 */
export async function reconcile(limit = 25) {
  const since = new Date(Date.now() - 2 * 3600_000).toISOString();
  const { data: unpaid } = await db()
    .from("msb_orders").select("*").eq("status", "awaiting_payment").gte("created_at", since)
    .lte("created_at", new Date(Date.now() - 60_000).toISOString()).limit(limit);
  const { data: pending } = await db().from("msb_orders").select("*").eq("status", "pending").limit(limit);
  const { data: processing } = await db().from("msb_orders").select("*").eq("status", "processing").limit(limit);

  const result = { verified: 0, sent: 0, refreshed: 0 };
  for (const o of (unpaid ?? []) as OrderRow[]) {
    try {
      const tx = await verifyTransaction(o.id);
      const after = await confirmPayment(o, tx);
      if (after.status !== o.status) result.verified++;
    } catch { /* not paid / unknown reference */ }
  }
  for (const o of (pending ?? []) as OrderRow[]) {
    const after = await fulfil(o);
    if (after.status !== o.status) result.sent++;
  }
  for (const o of (processing ?? []) as OrderRow[]) {
    const after = await refreshFromSupplier(o, 15_000);
    if (after.status !== o.status) result.refreshed++;
  }
  return result;
}

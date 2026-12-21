import { db } from "./_lib/db.js";
import { setSetting } from "./_lib/db.js";
import { bearer, checkPassword, issueToken, setPassword, usingInitialPassword, verifyToken } from "./_lib/auth.js";
import { env } from "./_lib/env.js";
import { pricingSettings, routingSettings, storeSettings, type RoutingSettings, type StoreSettings } from "./_lib/config.js";
import { fail, handle, json, normalizePhone, readJson, round2 } from "./_lib/http.js";
import { adminView, fulfil, getOrder, newOrderId, refreshFromSupplier, transition, type DbStatus, type OrderRow } from "./_lib/orders.js";
import { paystackMode, refundTransaction } from "./_lib/paystack.js";
import { reconcile } from "./_lib/reconcile.js";
import { allHealth } from "./_lib/router.js";
import { listMoolreBundles } from "./_lib/suppliers/moolre.js";

type Body = Record<string, unknown> & { action?: string };

const s = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const n = (v: unknown) => (v === "" || v == null ? NaN : Number(v));
const optMoney = (v: unknown) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : round2(Number(v)));

type BundleRow = Record<string, unknown>;

function bundleView(b: BundleRow) {
  const num = (v: unknown) => (v == null ? undefined : Number(v));
  return {
    id: b.id,
    network: b.network,
    size: b.size,
    sizeGB: Number(b.size_gb),
    validity: b.validity,
    supplierPrice: Number(b.supplier_price),
    price: Number(b.price),
    active: b.active,
    isDefault: b.is_default,
    datahubNetwork: b.datahub_network ?? "",
    datahubPlan: b.datahub_plan ?? "",
    datahubCost: num(b.datahub_cost),
    datahubEnabled: b.datahub_enabled !== false,
    moolrePlan: b.moolre_plan ?? "",
    moolreCost: num(b.moolre_cost),
    moolreEnabled: b.moolre_enabled !== false,
  };
}

async function allBundles() {
  const { data } = await db().from("msb_bundles").select("*").order("network").order("sort").order("size_gb");
  return (data ?? []).map(bundleView);
}

async function adminSettings() {
  const [store, pricing, routing, health] = await Promise.all([storeSettings(), pricingSettings(), routingSettings(), allHealth()]);
  return { store, pricing, routing, health };
}

let lastFailedLogin = 0;

export const POST = handle(async (request) => {
  const body = await readJson<Body>(request);
  const action = s(body.action);

  /* ------------------------------ login ------------------------------ */
  if (action === "login") {
    if (Date.now() - lastFailedLogin < 1500) await new Promise((r) => setTimeout(r, 1500));
    if (!(await checkPassword(s(body.password)))) {
      lastFailedLogin = Date.now();
      return fail("Wrong password.", 401);
    }
    return json({ ok: true, ...issueToken(), initialPassword: await usingInitialPassword() });
  }

  if (!verifyToken(bearer(request))) return fail("Session expired — log in again.", 401);

  switch (action) {
    case "me":
      return json({
        ok: true,
        initialPassword: await usingInitialPassword(),
        paystack: paystackMode(),
        siteUrl: env.siteUrl(),
        ...(await adminSettings()),
      });

    case "sync": {
      if (body.reconcile) await reconcile(15).catch(() => null);
      const { data: orders } = await db()
        .from("msb_orders").select("*").neq("status", "awaiting_payment")
        .order("created_at", { ascending: false }).limit(3000);
      return json({
        ok: true,
        orders: ((orders ?? []) as OrderRow[]).map(adminView),
        bundles: await allBundles(),
        ...(await adminSettings()),
      });
    }

    /* ----------------------------- settings ----------------------------- */
    case "settings.save": {
      if (body.store && typeof body.store === "object") {
        const cur = await storeSettings();
        const st = body.store as Partial<StoreSettings>;
        await setSetting("store", {
          open: typeof st.open === "boolean" ? st.open : cur.open,
          closedMessage: st.closedMessage != null ? s(st.closedMessage).slice(0, 300) : cur.closedMessage,
          announcement: st.announcement != null ? s(st.announcement).slice(0, 300) : cur.announcement,
        });
      }
      if (body.pricing && typeof body.pricing === "object") {
        const rate = n((body.pricing as { feeRate?: unknown }).feeRate);
        if (!(rate >= 0 && rate <= 0.2)) return fail("Service fee must be between 0% and 20%.");
        await setSetting("pricing", { feeRate: Math.round(rate * 10000) / 10000 });
      }
      if (body.routing && typeof body.routing === "object") {
        const cur = await routingSettings();
        const r = body.routing as Partial<RoutingSettings>;
        const mode = ["auto", "datahub", "moolre", "manual"].includes(s(r.mode)) ? (s(r.mode) as RoutingSettings["mode"]) : cur.mode;
        const prefer = ["speed", "cost"].includes(s(r.prefer)) ? (s(r.prefer) as RoutingSettings["prefer"]) : cur.prefer;
        await setSetting("routing", {
          mode,
          prefer,
          enabled: { ...cur.enabled, ...(r.enabled ?? {}) },
          lowBalanceAlert: Number.isFinite(n(r.lowBalanceAlert)) ? n(r.lowBalanceAlert) : cur.lowBalanceAlert,
        });
      }
      return json({ ok: true, ...(await adminSettings()) });
    }

    case "health":
      return json({ ok: true, health: await allHealth() });

    /* ------------------------------ orders ------------------------------ */
    case "order.get": {
      let o = await getOrder(s(body.id));
      if (!o) return fail("Order not found.", 404);
      if (o.status === "processing") o = await refreshFromSupplier(o, 5_000);
      return json({ ok: true, order: adminView(o) });
    }

    case "order.status": {
      const o = await getOrder(s(body.id));
      if (!o) return fail("Order not found.", 404);
      const to = s(body.status) as DbStatus;
      if (!["pending", "processing", "completed", "failed"].includes(to)) return fail("Bad status.");
      if (o.status === "awaiting_payment") return fail("This order was never paid.");
      const updated = await transition(
        o, ["pending", "processing", "completed", "failed"], to,
        to === "completed" && !o.delivered_at ? { delivered_at: new Date().toISOString() } : {},
        s(body.note) || "Updated by admin",
      );
      return json({ ok: true, order: adminView(updated ?? o) });
    }

    case "order.note": {
      const { data } = await db().from("msb_orders")
        .update({ admin_note: s(body.note) || null, updated_at: new Date().toISOString() })
        .eq("id", s(body.id)).select("*").maybeSingle();
      return data ? json({ ok: true, order: adminView(data as OrderRow) }) : fail("Order not found.", 404);
    }

    case "order.phone": {
      const phone = normalizePhone(s(body.phone));
      if (!phone) return fail("Invalid Ghana number.");
      const { data } = await db().from("msb_orders")
        .update({ phone, updated_at: new Date().toISOString() })
        .eq("id", s(body.id)).in("status", ["pending", "failed"]).select("*").maybeSingle();
      return data ? json({ ok: true, order: adminView(data as OrderRow) }) : fail("Only pending or failed orders can change number.");
    }

    case "order.retry": {
      const o = await getOrder(s(body.id));
      if (!o) return fail("Order not found.", 404);
      if (!["pending", "failed"].includes(o.status)) return fail("Only pending or failed orders can be sent.");
      if (!o.paid_at && o.source !== "admin") return fail("This order has no confirmed payment.");
      const only = ["datahub", "moolre"].includes(s(body.supplier)) ? (s(body.supplier) as "datahub" | "moolre") : undefined;
      return json({ ok: true, order: adminView(await fulfil(o, { force: true, only })) });
    }

    case "order.refund": {
      const o = await getOrder(s(body.id));
      if (!o) return fail("Order not found.", 404);
      if (o.status !== "failed" && o.status !== "pending") return fail("Only failed or undelivered orders can be refunded.");
      if (!o.paid_at || !o.paystack_ref) return fail("No Paystack payment on this order.");
      await refundTransaction(o.paystack_ref);
      const updated = await transition(o, ["failed", "pending"], "refunded", {}, "Refunded via Paystack");
      return json({ ok: true, order: adminView(updated ?? o) });
    }

    case "order.create": {
      const phone = normalizePhone(s(body.phone));
      if (!phone) return fail("Invalid Ghana number.");
      const { data: b } = await db().from("msb_bundles").select("*").eq("id", s(body.bundleId)).maybeSingle();
      if (!b) return fail("Bundle not found.", 404);
      const price = Number(b.price);
      const id = newOrderId();
      const status = (["pending", "processing", "completed", "failed"].includes(s(body.status)) ? s(body.status) : "pending") as DbStatus;
      const now = new Date().toISOString();
      const { data, error } = await db().from("msb_orders").insert({
        id, bundle_id: b.id, network: b.network, plan_size: b.size, validity: b.validity,
        base_price: price, supplier_price: b.supplier_price, fee: 0, total: price, phone,
        status, source: "admin", admin_note: s(body.note) || null,
        ...(status === "completed" ? { delivered_at: now } : {}),
        status_history: [{ from: status, to: status, at: now, note: "Created by admin" }],
      }).select("*").single();
      if (error) throw error;
      let order = data as OrderRow;
      if (body.autoSend && status === "pending") order = await fulfil(order);
      return json({ ok: true, order: adminView(order) });
    }

    case "order.delete": {
      const { error } = await db().from("msb_orders").delete().eq("id", s(body.id))
        .in("status", ["failed", "refunded", "completed"]).eq("source", "admin");
      if (error) throw error;
      return json({ ok: true });
    }

    /* ------------------------------ bundles ------------------------------ */
    case "bundle.save": {
      const network = s(body.network);
      if (!["MTN", "TELECEL", "AT"].includes(network)) return fail("Pick a network.");
      const price = n(body.price);
      const supplierPrice = n(body.supplierPrice);
      if (!(price > 0)) return fail("Selling price must be above 0.");
      if (!(supplierPrice >= 0)) return fail("Base cost is required.");
      const size = s(body.size);
      if (!size) return fail("Size is required.");
      const sizeGB = parseFloat(size) || 0;
      const row: Record<string, unknown> = {
        network, size, size_gb: sizeGB, validity: s(body.validity),
        price: round2(price), supplier_price: round2(supplierPrice),
        datahub_network: s(body.datahubNetwork) || null,
        datahub_plan: s(body.datahubPlan) || (sizeGB ? String(sizeGB) : null),
        datahub_cost: optMoney(body.datahubCost),
        moolre_plan: s(body.moolrePlan) || null,
        moolre_cost: optMoney(body.moolreCost),
        updated_at: new Date().toISOString(),
      };
      if (typeof body.active === "boolean") row.active = body.active;
      if (typeof body.datahubEnabled === "boolean") row.datahub_enabled = body.datahubEnabled;
      if (typeof body.moolreEnabled === "boolean") row.moolre_enabled = body.moolreEnabled;
      const id = s(body.id);
      if (id) {
        const { error } = await db().from("msb_bundles").update(row).eq("id", id);
        if (error) throw error;
      } else {
        const newId = `${network.toLowerCase().slice(0, 3)}-${Math.random().toString(36).slice(2, 8)}`;
        const { error } = await db().from("msb_bundles").insert({ ...row, id: newId, sort: Math.round(sizeGB * 10) });
        if (error) throw error;
      }
      return json({ ok: true, bundles: await allBundles() });
    }

    case "bundle.toggle": {
      await db().from("msb_bundles").update({ active: !!body.active, updated_at: new Date().toISOString() }).eq("id", s(body.id));
      return json({ ok: true, bundles: await allBundles() });
    }

    case "bundle.delete": {
      const { count } = await db().from("msb_orders").select("id", { count: "exact", head: true }).eq("bundle_id", s(body.id));
      if (count) await db().from("msb_bundles").update({ active: false }).eq("id", s(body.id));
      else await db().from("msb_bundles").delete().eq("id", s(body.id));
      return json({ ok: true, bundles: await allBundles() });
    }

    /**
     * Bulk pricing: selling price = cost + markup.
     *   basis: "base" | "cheapest" (lowest of base/DataHub/Moolre cost)
     *   markupType: "percent" | "fixed";  roundTo: 0 | 0.1 | 0.5 | 1
     */
    case "bundles.reprice": {
      const network = s(body.network);
      const markup = n(body.markup);
      if (!(markup >= 0)) return fail("Markup must be 0 or more.");
      const type = s(body.markupType) === "fixed" ? "fixed" : "percent";
      const basis = s(body.basis) === "cheapest" ? "cheapest" : "base";
      const roundTo = [0, 0.1, 0.5, 1].includes(n(body.roundTo)) ? n(body.roundTo) : 0.5;
      let q = db().from("msb_bundles").select("*");
      if (["MTN", "TELECEL", "AT"].includes(network)) q = q.eq("network", network);
      const { data } = await q;
      let changed = 0;
      for (const b of (data ?? []) as BundleRow[]) {
        const costs = [Number(b.supplier_price)];
        if (basis === "cheapest") {
          if (b.datahub_cost != null) costs.push(Number(b.datahub_cost));
          if (b.moolre_cost != null) costs.push(Number(b.moolre_cost));
        }
        const cost = Math.min(...costs.filter((c) => c > 0));
        if (!Number.isFinite(cost)) continue;
        let price = type === "percent" ? cost * (1 + markup / 100) : cost + markup;
        if (roundTo > 0) price = Math.ceil(price / roundTo - 1e-9) * roundTo;
        price = round2(price);
        if (price > 0 && price !== Number(b.price)) {
          await db().from("msb_bundles").update({ price, updated_at: new Date().toISOString() }).eq("id", String(b.id));
          changed++;
        }
      }
      return json({ ok: true, changed, bundles: await allBundles() });
    }

    case "moolre.bundles":
      return json({ ok: true, bundles: await listMoolreBundles() });

    case "password.change": {
      if (!(await checkPassword(s(body.oldPassword)))) return fail("Current password is wrong.", 400);
      const next = s(body.newPassword);
      if (next.length < 8) return fail("Use at least 8 characters.");
      await setPassword(next);
      return json({ ok: true });
    }

    case "reconcile":
      return json({ ok: true, ...(await reconcile(50)) });

    default:
      return fail("Unknown action.", 404);
  }
});

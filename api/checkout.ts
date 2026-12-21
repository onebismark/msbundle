import { db } from "./_lib/db.js";
import { env } from "./_lib/env.js";
import { pricingSettings, storeSettings } from "./_lib/config.js";
import { fail, handle, json, normalizePhone, readJson, round2 } from "./_lib/http.js";
import { newOrderId } from "./_lib/orders.js";
import { initializeTransaction } from "./_lib/paystack.js";

type Body = { bundleId?: string; phone?: string; email?: string };

export const POST = handle(async (request) => {
  const store = await storeSettings();
  if (!store.open) return fail(store.closedMessage || "The shop is closed right now.", 503);
  const body = await readJson<Body>(request);
  const phone = normalizePhone(body.phone ?? "");
  if (!phone) return fail("Enter a valid Ghana number, e.g. 0241234567.");
  const email = (body.email ?? "").trim().toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("That email doesn't look right.");

  const { data: bundle } = await db().from("msb_bundles").select("*").eq("id", body.bundleId ?? "").eq("active", true).maybeSingle();
  if (!bundle) return fail("That bundle is no longer available. Refresh and pick again.", 404);

  // Prices are always taken from the database, never from the browser.
  const basePrice = Number(bundle.price);
  const fee = round2(basePrice * (await pricingSettings()).feeRate);
  const total = round2(basePrice + fee);

  let orderId = "";
  for (let i = 0; i < 4 && !orderId; i++) {
    const id = newOrderId();
    const { error } = await db().from("msb_orders").insert({
      id,
      bundle_id: bundle.id,
      network: bundle.network,
      plan_size: bundle.size,
      validity: bundle.validity,
      base_price: basePrice,
      supplier_price: bundle.supplier_price,
      fee,
      total,
      phone,
      email: email || null,
      status: "awaiting_payment",
      paystack_ref: id,
    });
    if (!error) orderId = id;
    else if (error.code !== "23505") throw error;
  }
  if (!orderId) return fail("Couldn't create the order, please try again.", 500);

  const tx = await initializeTransaction({
    email: email || `${phone}@customers.msbundle.app`,
    amountPesewas: Math.round(total * 100),
    reference: orderId,
    callbackUrl: `${env.siteUrl()}/order/${orderId}`,
    metadata: {
      order_id: orderId,
      phone,
      bundle: `${bundle.network} ${bundle.size}`,
      custom_fields: [
        { display_name: "Order ID", variable_name: "order_id", value: orderId },
        { display_name: "Recipient", variable_name: "phone", value: phone },
        { display_name: "Bundle", variable_name: "bundle", value: `${bundle.network} ${bundle.size}` },
      ],
    },
  });

  return json({ ok: true, orderId, total, authorizationUrl: tx.authorization_url, accessCode: tx.access_code });
});

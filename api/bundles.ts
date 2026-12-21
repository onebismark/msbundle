import { db } from "./_lib/db.js";
import { handle, json } from "./_lib/http.js";
import { pricingSettings, siteSettings, storeSettings } from "./_lib/config.js";

export const GET = handle(async () => {
  const { data, error } = await db()
    .from("msb_bundles")
    .select("id, network, size, size_gb, validity, price")
    .eq("active", true)
    .order("network")
    .order("sort")
    .order("size_gb");
  if (error) throw error;
  const [store, pricing, site] = await Promise.all([storeSettings(), pricingSettings(), siteSettings()]);
  return json(
    {
      ok: true,
      store,
      site,
      feeRate: pricing.feeRate,
      bundles: (data ?? []).map((b) => ({
        id: b.id,
        network: b.network,
        size: b.size,
        sizeGB: Number(b.size_gb),
        validity: b.validity,
        price: Number(b.price),
      })),
    },
    200,
    { "cache-control": "public, s-maxage=30, stale-while-revalidate=300" },
  );
});

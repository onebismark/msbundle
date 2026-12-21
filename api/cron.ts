import { env } from "./_lib/env.js";
import { handle, json } from "./_lib/http.js";
import { reconcile } from "./_lib/reconcile.js";

/** Vercel Cron calls this with "Authorization: Bearer CRON_SECRET". */
export const GET = handle(async (request) => {
  const secret = env.cronSecret();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return json({ ok: false }, 401);
  return json({ ok: true, ...(await reconcile(50)) });
});

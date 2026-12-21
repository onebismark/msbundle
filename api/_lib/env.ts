/** Server-only environment. Never import this from src/. */
function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const env = {
  supabaseUrl: () => req("SUPABASE_URL"),
  supabaseServiceKey: () => req("SUPABASE_SERVICE_ROLE_KEY"),
  paystackSecret: () => req("PAYSTACK_SECRET_KEY"),
  /** Used to sign admin sessions. Any long random string. */
  adminSecret: () => req("ADMIN_SESSION_SECRET"),
  /** First-login password; after a change in /admin/settings the hash in the DB wins. */
  adminPassword: () => process.env.ADMIN_PASSWORD ?? "",
  siteUrl: () => (process.env.SITE_URL ?? "https://msbundle.vercel.app").replace(/\/$/, ""),
  datahubKey: () => req("DATAHUB_API_KEY"),
  moolreUser: () => req("MOOLRE_API_USER"),
  moolreKey: () => req("MOOLRE_API_KEY"),
  moolreAccount: () => req("MOOLRE_ACCOUNT_NUMBER"),
  /** Shared secret appended to the supplier webhook URL (?token=...) */
  supplierWebhookToken: () => process.env.SUPPLIER_WEBHOOK_TOKEN ?? "",
  cronSecret: () => process.env.CRON_SECRET ?? "",
};

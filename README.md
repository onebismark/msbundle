# MSBUNDLE

Ghana mobile-data store (MTN, Telecel, AirtelTigo) at **[msbundle.vercel.app](https://msbundle.vercel.app)**. Customers pay with Paystack. Bundles are delivered automatically through wholesale supplier APIs, and no single supplier is required.

```
Customer ──► /api/checkout ──► Paystack checkout (MoMo / card)
                                   │
              Paystack webhook ◄───┘  (signature + amount checked with your secret key)
                    │
                    ▼
         Router picks a supplier ──► DataHub GH      ─┐
         (speed / success / cost)    Moolre          ─┤
                                     MyDataCity /    ─┤──► bundle lands on the number
                                     any custom API  ─┘
                    ▲                                   │
     supplier webhook / status checks ◄─────────────────┘
```

- **Frontend**: Vite + Tailwind, written in React and run with Preact in the browser for a fast first load (`src/`)
- **Backend**: Vercel serverless functions (`api/`)
- **Database**: Supabase Postgres, tables prefixed `msb_` (`supabase/migrations/001_msbundle_init.sql`)

## How it stays legit and safe

- Prices come from the database. The browser never sets the amount.
- An order is only delivered after Paystack confirms it, through the signed webhook **or** a direct `verify` call. Wrong amounts are never delivered.
- Every delivery uses a unique reference, so a repeated webhook or retry can't send the same bundle twice.
- The admin login is checked on the server, and the password is stored as a salted scrypt hash. Sessions are signed tokens that last 12 hours.
- All `msb_` tables have RLS on with no policies. Only the server's service-role key can touch them.

## 1. Database (Supabase)

Open the Supabase **SQL Editor** in the project you're using and run `supabase/migrations/001_msbundle_init.sql`. It creates `msb_bundles`, `msb_orders`, `msb_settings` and `msb_webhook_events`, then adds starter bundles.

## 2. Vercel environment variables

Go to Project → Settings → Environment Variables. See `.env.example` for the full list.

| Variable | What |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (service_role / secret key) |
| `PAYSTACK_SECRET_KEY` | `sk_test_…` first, then `sk_live_…` |
| `SITE_URL` | e.g. `https://msbundle.vercel.app` (where Paystack sends customers back) |
| `ADMIN_PASSWORD` | first login only; change it in /admin/settings |
| `ADMIN_SESSION_SECRET` | any long random string (40+ chars) |
| `SECRETS_KEY` | another long random string; encrypts provider keys saved in the dashboard. Set it once and never change it |
| `DATAHUB_API_KEY`, `MOOLRE_*` | optional; you can type these in **/admin/providers** instead |
| `SUPPLIER_WEBHOOK_TOKEN` | random string; also put it in the supplier webhook URL |
| `CRON_SECRET` | random string; Vercel Cron uses it for the daily clean-up |

The old `VITE_PAYSTACK_PUBLIC_KEY` is no longer used. Delete it.

## 3. Webhooks

- **Paystack**: `https://YOUR-DOMAIN/api/paystack/webhook`. If the Paystack account is shared with another site (such as Markmix Digital), don't replace that site's webhook: in /admin/settings, **Add MSBUNDLE webhook to Paystack** adds it as an extra webhook through Paystack's API. With no other site, you can paste the URL in Paystack → Settings → API Keys & Webhooks instead. Payments still confirm without it, because the order page and the admin also check Paystack directly.
- **DataHub**: webhook URL = `https://YOUR-DOMAIN/api/supplier/webhook?token=SUPPLIER_WEBHOOK_TOKEN`

The admin shows both URLs ready to copy (Settings → Payments & delivery).

## 4. Bundles and prices

In **/admin/bundles**, each bundle has:
- **Selling price**, plus the service fee (set in Suppliers & store, 3% by default)
- **Base cost** for profit reports
- **DataHub**: network key (`YELLO` MTN, `mtn_xpress`, `TELECEL`, `AT_PREMIUM` iShare, `AT_BIGTIME`), capacity in GB, and your cost
- **Moolre**: bundle id (open **Moolre catalogue** to copy ids and costs) and your cost

**Bulk markup** sets every price to cost + X% (or + GHS X), rounded up.

## 5. Delivery routing (/admin/suppliers)

- **Automatic**: each order goes to the best supplier right now. "Best" means the highest 7-day success rate and the fastest average delivery, or the cheapest if you choose cost mode. Suppliers are skipped when they're switched off, have no API key, can't sell that bundle, have a wallet too low to cover it, or failed 3 times in a row (skipped for 15 minutes). If a supplier refuses an order outright, the next one is tried straight away.
- **DataHub only / Moolre only / Manual**
- Health cards show success rate, average delivery time, wallet balance and the last error. A red banner appears when a wallet drops below your alert level.
- On any order you can **Send (best supplier)**, **Via DataHub**, **Via Moolre**, **Refund customer** (through Paystack) or **Check status now**.

## 6. API keys & providers (/admin/providers)

- Paste or rotate any provider key. It's saved encrypted (AES-256-GCM) and used by the very next order, with no redeploy. Keys are only ever shown masked (`••••1234`), and each one shows whether it came from the dashboard or from Vercel.
- **Turn off** a provider that's down, and orders go to the others straight away.
- **MyDataCity** is a one-tap preset: pick it, paste your API key, and set its plan codes on each bundle.
- **+ Custom API provider** connects any other wholesaler, whatever language their server is written in. You fill in their URL, headers and body using placeholders (`{{phone}}`, `{{networkCode}}`, `{{plan}}`, `{{reference}}`, `{{apiKey}}`, `{{sizeMB1000}}` for 1 GB = 1000 MB…). Then you say where their JSON reply puts the reference and status (`data.status`) and which values mean delivered or failed. Finally, set that provider's plan code and cost on each bundle.
- **Test connection** checks the keys without buying anything.

## 7. Site layout (/admin/site)

Edit everything visitors see without touching code:
- shop name, tagline and logo (uploads are shrunk to 128 px)
- colours, light/dark default and corner style
- which home sections show (hero, bundles, how it works, why us, FAQ, contact) and in what order
- every heading and paragraph, the FAQ (also used on Help), contact details, social links, the floating WhatsApp button, order page text, the menu, the footer and SEO

Visitors' browsers keep the last layout, so pages open instantly and update in the background.

## 8. Shop controls

Open or close checkout with a message, set an announcement banner, and change the service fee. All of these are in /admin/suppliers.

## 9. Orders and earnings

- **/admin/orders**: every order with its payment and delivery status; open one for the full history and the actions above.
- **/admin/earnings**: revenue and profit for today, the last 7 days, the last 30 days or all time, by network and by bundle.

Customers can check an order any time at **/track**.

## Local development

```bash
npm install
npx vercel dev     # runs the site and /api together (plain `npm run dev` has no API)
```

## Launch checklist

1. Run the SQL. Set the env vars with **test** Paystack keys and deploy.
2. Buy a bundle with Paystack test MoMo and check it goes Paid → Processing (use a real supplier key with a small wallet).
3. Fund your supplier wallets and set real costs and prices.
4. Switch to `sk_live_…`, add the live webhook URL in Paystack and redeploy.
5. Change the admin password.

# MS Bundle

A clean, modern Ghana mobile-data reseller built with Vite + React + TypeScript + Tailwind v4.

- **Customer site** (`/`) — browse MTN / Telecel / AirtelTigo bundles, buy via Paystack
- **Admin panel** (`/admin`) — manage orders, edit bundle prices, track earnings
- **No backend** required for the MVP — data lives in `localStorage`; Paystack handles payments client-side
- Dark + light themes, mobile-first, premium UI

## 🚀 Local development

```bash
npm install
npm run dev
```

Open http://localhost:5173

## 🔑 Paystack setup

The checkout uses [Paystack Inline JS](https://paystack.com/docs/payments/accept-payments/) — only the **public key** ships to the browser.

1. Sign in at https://dashboard.paystack.com
2. **Settings → API Keys & Webhooks** → copy your **Public key** (starts with `pk_test_…` or `pk_live_…`)
3. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
4. Paste your key:
   ```
   VITE_PAYSTACK_PUBLIC_KEY=pk_test_xxxxxxxxxxxx
   ```
5. Restart the dev server.

Confirm it worked: open `/admin/settings` — the "Paystack" card should say **Test** or **Live** with the masked key.

**Test cards/MoMo** for the Paystack popup: https://paystack.com/docs/payments/test-payments/

> **Without a key**, the checkout runs in **no-charge mode** — orders are saved without taking money. Useful while building, but don't ship to real customers without a key set.

## 📦 Push to GitHub

If you haven't already initialized git in this folder:

```bash
git init
git add .
git commit -m "Initial commit"
```

Make sure `.env` is **not** in the commit — it's gitignored by default. Verify:

```bash
git status            # .env should NOT appear
git ls-files | grep env   # should only show .env.example
```

Then create an empty repo on github.com (private is fine; Vercel works with private repos), and:

```bash
git remote add origin https://github.com/YOUR_USERNAME/ms-bundle.git
git branch -M main
git push -u origin main
```

## ☁️ Deploy to Vercel

1. Go to https://vercel.com/new and sign in with GitHub
2. **Import** the `ms-bundle` repo
3. Vercel auto-detects Vite — leave the defaults (Framework: Vite, Build command: `npm run build`, Output: `dist`)
4. Click **Environment Variables** and add:
   - **Name:** `VITE_PAYSTACK_PUBLIC_KEY`
   - **Value:** your Paystack public key
   - **Environments:** Production, Preview, Development (all three)
5. Click **Deploy**

You'll get a URL like `ms-bundle-xxxx.vercel.app`. Every push to `main` re-deploys automatically.

### Custom domain

In Vercel → your project → **Settings → Domains** → add your domain (e.g. `msbundle.gh`). Vercel walks you through the DNS records to add at your registrar.

## 🔐 Admin access

- URL: `/admin/login`
- **Default password:** `admin1234`
- Change it immediately at `/admin/settings` after deploying.

The password is stored in the admin's browser `localStorage`. This is **prototype-grade auth** — not safe for handling real money long-term. When you add a backend, replace this with proper server-side auth.

## 🛠️ What's where

```
src/
  lib/              # data layer + helpers
    networks.ts     # network constants + static bundle defaults
    bundles.ts      # bundle CRUD (seeds from defaults on first load)
    orders.ts       # order CRUD, stats, filters, earnings
    pricing.ts      # fee + profit math
    paystack.ts     # Paystack Inline JS wrapper
    admin.ts        # admin auth (localStorage)
    theme.ts        # dark / light theme toggle
    contact.ts      # WhatsApp number, email, etc.
  components/       # shared components (Header, Footer, BuyModal, etc.)
    admin/          # admin-only components (sidebar, layout, copy button)
  pages/            # customer pages
    admin/          # admin pages (Dashboard, Orders, Bundles, Earnings, Settings)
```

## 🛒 Customer flow

1. Browse bundles on `/`
2. Tap a bundle → modal opens with phone input + price breakdown
3. Click **Pay** → Paystack popup → complete payment
4. On success → `/order/MSB-XXXXXX` (the success page)
5. Track later at `/track?id=MSB-XXXXXX`

## 👨‍💼 Admin flow

1. Log in at `/admin/login`
2. **Dashboard** — pending count, today's revenue, today's profit
3. **Orders** — search, filter, click any order
4. **Order detail** — copy phone, mark as Processing → Delivered, edit recipient phone, add notes
5. **Bundles** — add / edit / delete bundles. Each has a supplier price (cost) + selling price
6. **Earnings** — period filter, profit breakdown by network, top-earning bundles
7. **Settings** — change password, see Paystack status, export orders as CSV/JSON

## ⚠️ Known limitations (and what to add later)

- **No server-side Paystack verification.** A determined attacker could fake an `onSuccess` callback. For higher stakes, add a Vercel serverless function that verifies the transaction with the Paystack secret key before saving the order.
- **Bundle delivery is manual.** Admin sees the order, fulfills it via their data wholesaler, then marks as Delivered. Hook up the wholesaler's API later to automate.
- **Customer data is per-browser.** localStorage is fine for a personal-use admin tool, but if you want multiple admins or proper history, swap to Supabase / Firebase / Postgres.
- **No SMS notifications yet.** Customers see their order on `/order/:id` and `/track` only.

## License

Private project — not for redistribution.

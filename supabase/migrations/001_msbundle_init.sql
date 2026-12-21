-- MSBUNDLE schema. Tables are prefixed msb_ so they can share a Supabase
-- project with other apps. Every table has RLS on and NO policies: only the
-- server (service-role key, inside the Vercel API) can read or write them.

create table if not exists public.msb_bundles (
  id               text primary key,
  network          text not null check (network in ('MTN','TELECEL','AT')),
  size             text not null,
  size_gb          numeric(10,2) not null default 0,
  validity         text not null default '',
  price            numeric(10,2) not null check (price > 0),   -- selling price (before service fee)
  supplier_price   numeric(10,2) not null default 0,           -- fallback cost if no per-supplier cost
  active           boolean not null default true,
  is_default       boolean not null default false,
  sort             int not null default 0,
  -- DataHub GH: network key (YELLO | TELECEL | AT_PREMIUM | AT_BIGTIME | mtn_xpress) and capacity in GB
  datahub_network  text,
  datahub_plan     text,
  datahub_cost     numeric(10,2),
  datahub_enabled  boolean not null default true,
  -- Moolre: bundle id from POST /open/sales/bundles
  moolre_plan      text,
  moolre_cost      numeric(10,2),
  moolre_enabled   boolean not null default true,
  -- Codes for providers added in the dashboard: { "<provider id>": { "plan": "…", "cost": 4.2, "enabled": true } }
  provider_codes   jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.msb_orders (
  id                  text primary key,            -- MSB-XXXXXX, also the Paystack reference
  bundle_id           text references public.msb_bundles(id) on delete set null,
  network             text not null,
  plan_size           text not null,
  validity            text not null default '',
  base_price          numeric(10,2) not null,
  supplier_price      numeric(10,2),
  fee                 numeric(10,2) not null default 0,
  total               numeric(10,2) not null,
  phone               text not null,
  email               text,
  -- awaiting_payment -> pending (paid) -> processing (at supplier) -> completed | failed | refunded
  status              text not null default 'awaiting_payment'
                      check (status in ('awaiting_payment','pending','processing','completed','failed','refunded')),
  source              text not null default 'web',
  paystack_ref        text unique,
  paid_at             timestamptz,
  paid_amount         numeric(10,2),
  pay_channel         text,
  supplier            text,
  supplier_ref        text,
  supplier_status     text,
  supplier_message    text,
  supplier_checked_at timestamptz,
  sent_at             timestamptz,
  delivered_at        timestamptz,
  attempts            int not null default 0,
  attempt_log         jsonb not null default '[]'::jsonb,
  admin_note          text,
  status_history      jsonb not null default '[]'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists msb_orders_status_idx   on public.msb_orders(status);
create index if not exists msb_orders_phone_idx    on public.msb_orders(phone);
create index if not exists msb_orders_created_idx  on public.msb_orders(created_at desc);
create index if not exists msb_orders_supplier_idx on public.msb_orders(supplier, sent_at desc);
create index if not exists msb_orders_bundle_idx   on public.msb_orders(bundle_id);

create table if not exists public.msb_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.msb_webhook_events (
  id          bigserial primary key,
  source      text not null,
  event       text,
  reference   text,
  payload     jsonb,
  received_at timestamptz not null default now()
);

alter table public.msb_bundles        enable row level security;
alter table public.msb_orders         enable row level security;
alter table public.msb_settings       enable row level security;
alter table public.msb_webhook_events enable row level security;

-- Starter bundles. Prices/costs are placeholders: set your real numbers in /admin/bundles.
insert into public.msb_bundles (id, network, size, size_gb, validity, supplier_price, price, is_default, datahub_network, datahub_plan, sort) values
  ('mtn-1',  'MTN','1 GB', 1, 'Non-expiry', 4.5, 6,   true,'YELLO','1', 1),
  ('mtn-2',  'MTN','2 GB', 2, 'Non-expiry', 8.5, 11,  true,'YELLO','2', 2),
  ('mtn-5',  'MTN','5 GB', 5, 'Non-expiry', 19,  25,  true,'YELLO','5', 3),
  ('mtn-10', 'MTN','10 GB',10,'Non-expiry', 37,  48,  true,'YELLO','10',4),
  ('mtn-20', 'MTN','20 GB',20,'Non-expiry', 70,  90,  true,'YELLO','20',5),
  ('mtn-50', 'MTN','50 GB',50,'Non-expiry', 165, 210, true,'YELLO','50',6),
  ('tc-5',   'TELECEL','5 GB', 5, 'Non-expiry', 18, 24, true,'TELECEL','5', 11),
  ('tc-10',  'TELECEL','10 GB',10,'Non-expiry', 34, 45, true,'TELECEL','10',12),
  ('tc-15',  'TELECEL','15 GB',15,'Non-expiry', 50, 65, true,'TELECEL','15',13),
  ('tc-20',  'TELECEL','20 GB',20,'Non-expiry', 66, 86, true,'TELECEL','20',14),
  ('at-1',   'AT','1 GB', 1, 'Non-expiry', 4,  5.5,  true,'AT_PREMIUM','1', 21),
  ('at-2',   'AT','2 GB', 2, 'Non-expiry', 8,  10.5, true,'AT_PREMIUM','2', 22),
  ('at-5',   'AT','5 GB', 5, 'Non-expiry', 19, 24,   true,'AT_PREMIUM','5', 23),
  ('at-10',  'AT','10 GB',10,'Non-expiry', 37, 47,   true,'AT_PREMIUM','10',24),
  ('at-15',  'AT','15 GB',15,'Non-expiry', 55, 70,   true,'AT_PREMIUM','15',25)
on conflict (id) do nothing;

insert into public.msb_settings (key, value) values
  ('store', '{"open": true, "closedMessage": "We are restocking. Please check back shortly.", "announcement": ""}'),
  ('pricing', '{"feeRate": 0.03}'),
  ('routing', '{"mode": "auto", "prefer": "speed", "enabled": {"datahub": true, "moolre": true}, "lowBalanceAlert": 100}')
on conflict (key) do nothing;

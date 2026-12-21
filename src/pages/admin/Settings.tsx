import { useState } from "react";
import { Link } from "react-router-dom";
import {
  changePassword,
  connectPaystackWebhook,
  getAdminInfo,
  isDefaultPassword,
  PASSWORD_RULES,
  runReconcile,
} from "../../lib/admin";
import {
  downloadFile,
  exportOrdersAsCSV,
  exportOrdersAsJSON,
  getOrders,
} from "../../lib/orders";
import { getAllBundles } from "../../lib/bundles";
import { CopyButton } from "../../components/admin/CopyButton";

export function Settings() {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
          <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
          Settings
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">
          Admin settings
        </h1>
        <p className="mt-2 text-sm text-fg-muted">
          Payment and delivery status, webhooks, password and exports.
        </p>
      </div>

      <IntegrationSection />
      <PasswordSection />
      <DataSection />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Integrations                                                               */
/* -------------------------------------------------------------------------- */

function Badge({ tone, children }: { tone: "green" | "amber" | "red"; children: React.ReactNode }) {
  const cls = {
    green: "bg-brand-green/12 text-brand-green-700 dark:text-brand-green ring-brand-green/30",
    amber: "bg-amber-500/12 text-amber-700 dark:text-amber-300 ring-amber-500/30",
    red: "bg-red-500/12 text-red-600 dark:text-red-300 ring-red-500/30",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md ring-1 ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

function UrlRow({ label, url, hint }: { label: string; url: string; hint: string }) {
  return (
    <div className="rounded-xl bg-summary ring-1 ring-line p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">{label}</div>
        <CopyButton value={url} label="Copy" />
      </div>
      <div className="mt-1 font-mono text-xs text-fg break-all">{url}</div>
      <p className="mt-1.5 text-xs text-fg-muted">{hint}</p>
    </div>
  );
}

function IntegrationSection() {
  const info = getAdminInfo();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  if (!info) return null;
  const site = info.siteUrl;

  const handleReconcile = async () => {
    setBusy(true);
    setResult(null);
    try {
      const r = await runReconcile();
      setResult(`Checked: ${r.verified} payments confirmed, ${r.sent} sent to supplier, ${r.refreshed} delivery updates.`);
    } catch (e) {
      setResult(e instanceof Error ? e.message : "Failed");
    }
    setBusy(false);
  };

  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
      <header className="px-6 py-5 border-b border-line">
        <h2 className="text-base font-semibold text-fg">Payments &amp; delivery</h2>
        <p className="text-xs text-fg-subtle mt-1">Set in Vercel → Project → Settings → Environment Variables.</p>
      </header>
      <div className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-fg">Paystack</div>
            <div className="text-xs text-fg-muted">PAYSTACK_SECRET_KEY</div>
          </div>
          {info.paystack === "live" ? <Badge tone="green">Live</Badge> : info.paystack === "test" ? <Badge tone="amber">Test</Badge> : <Badge tone="red">Not set</Badge>}
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-fg">Suppliers</div>
            <div className="text-xs text-fg-muted">
              Routing: <span className="font-mono">{info.routing.mode}</span> ·{" "}
              {info.health.filter((h) => h.configured).map((h) => h.label).join(", ") || "no API keys set"}
            </div>
          </div>
          <Link to="/admin/suppliers" className="text-xs font-semibold text-brand-green-600 dark:text-brand-green hover:underline">
            Manage →
          </Link>
        </div>

        <PaystackWebhook site={site} />
        <UrlRow
          label="Supplier webhook URL"
          url={`${site}/api/supplier/webhook?token=YOUR_SUPPLIER_WEBHOOK_TOKEN`}
          hint="Paste in your supplier's dashboard (DataHub → API → Webhook). Replace the token with SUPPLIER_WEBHOOK_TOKEN."
        />

        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleReconcile}
            disabled={busy}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line hover:bg-surface-hover disabled:opacity-50"
          >
            {busy ? "Checking…" : "Check stuck orders now"}
          </button>
          {result && <span className="text-xs text-fg-muted">{result}</span>}
        </div>
      </div>
    </section>
  );
}

function PaystackWebhook({ site }: { site: string }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ ok: boolean; message: string; endpoints?: { name: string; url: string }[] } | null>(null);
  const connect = async () => {
    setBusy(true);
    try {
      setRes(await connectPaystackWebhook());
    } catch (e) {
      setRes({ ok: false, message: e instanceof Error ? e.message : "Failed" });
    }
    setBusy(false);
  };
  return (
    <div className="rounded-xl bg-summary ring-1 ring-line p-4 space-y-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">Paystack webhook</div>
      <div className="font-mono text-xs text-fg break-all">{site}/api/paystack/webhook</div>
      <p className="text-xs text-fg-muted">
        Using the same Paystack account as another site (e.g. Markmix Digital)? Don't replace its webhook. Click below and
        MSBUNDLE is added as an <span className="font-semibold">extra</span> webhook through Paystack's API. If you don't have
        another site, you can also paste this URL in Paystack → Settings → API Keys &amp; Webhooks. Customers are sent back
        to their order page automatically, so the dashboard Callback URL can stay as it is.
      </p>
      <button type="button" onClick={connect} disabled={busy}
        className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line hover:bg-surface-hover disabled:opacity-50">
        {busy ? "Connecting…" : "Add MSBUNDLE webhook to Paystack"}
      </button>
      {res && (
        <div className={`text-xs ${res.ok ? "text-brand-green-700 dark:text-brand-green" : "text-red-600 dark:text-red-300"}`}>
          {res.message}
          {res.endpoints && res.endpoints.length > 0 && (
            <ul className="mt-1 text-fg-muted">{res.endpoints.map((e) => <li key={e.url} className="font-mono break-all">{e.name ? `${e.name}: ` : ""}{e.url}</li>)}</ul>
          )}
          {!res.ok && <p className="mt-1 text-fg-muted">Payments still confirm without it: the order page and the admin check Paystack directly.</p>}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Password                                                                   */
/* -------------------------------------------------------------------------- */

function PasswordSection() {
  const [oldPwd, setOldPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const isDefault = isDefaultPassword();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (newPwd !== confirmPwd) {
      setError("New password and confirmation don't match.");
      return;
    }
    if (newPwd.length < PASSWORD_RULES.minLength) {
      setError(`Password must be at least ${PASSWORD_RULES.minLength} characters.`);
      return;
    }
    setBusy(true);
    const result = await changePassword(oldPwd, newPwd);
    setBusy(false);
    if (result.ok) {
      setSuccess(true);
      setOldPwd("");
      setNewPwd("");
      setConfirmPwd("");
      setTimeout(() => setSuccess(false), 3000);
    } else {
      setError(result.message);
    }
  };

  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
      <header className="px-6 py-5 border-b border-line">
        <h2 className="text-base font-semibold text-fg">Admin password</h2>
        <p className="text-xs text-fg-subtle mt-1">
          {isDefault ? (
            <span className="text-amber-600 dark:text-amber-300 font-medium">
              You're using ADMIN_PASSWORD from Vercel — set your own here.
            </span>
          ) : (
            "Stored as a salted hash on the server."
          )}
        </p>
      </header>

      <form onSubmit={handleSave} className="p-6 space-y-4">
        <PasswordField id="current" label="Current password" value={oldPwd} onChange={setOldPwd} autoComplete="current-password" />
        <PasswordField id="new" label="New password" value={newPwd} onChange={setNewPwd} autoComplete="new-password" />
        <PasswordField id="confirm" label="Confirm new password" value={confirmPwd} onChange={setConfirmPwd} autoComplete="new-password" />

        {error && (
          <div className="rounded-lg bg-red-500/10 ring-1 ring-red-500/30 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-lg bg-brand-green/12 ring-1 ring-brand-green/30 px-3.5 py-2.5 text-sm text-brand-green-700 dark:text-brand-green">
            Password changed.
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-fg-subtle">Minimum {PASSWORD_RULES.minLength} characters.</p>
          <button
            type="submit"
            disabled={!oldPwd || !newPwd || !confirmPwd || busy}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 disabled:from-surface-hover disabled:to-surface-hover disabled:text-fg-subtle disabled:cursor-not-allowed transition"
          >
            {busy ? "Saving…" : "Change password"}
          </button>
        </div>
      </form>
    </section>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2"
      >
        {label}
      </label>
      <div className="flex items-center rounded-xl bg-surface ring-1 ring-line focus-within:ring-brand-blue/60 focus-within:bg-surface-hover transition">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          className="flex-1 bg-transparent px-4 py-2.5 text-base text-fg focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          className="px-3 text-fg-subtle hover:text-fg transition"
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Data export                                                                */
/* -------------------------------------------------------------------------- */

function DataSection() {
  const ordersCount = getOrders().length;
  const customBundlesCount = getAllBundles().length;

  const stamp = new Date().toISOString().slice(0, 10);

  const handleExportCSV = () => {
    downloadFile(exportOrdersAsCSV(), `msbundle-orders-${stamp}.csv`, "text/csv");
  };
  const handleExportJSON = () => {
    downloadFile(
      exportOrdersAsJSON(),
      `msbundle-orders-${stamp}.json`,
      "application/json",
    );
  };

  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
      <header className="px-6 py-5 border-b border-line">
        <h2 className="text-base font-semibold text-fg">Export &amp; backup</h2>
        <p className="text-xs text-fg-subtle mt-1">
          Save a copy of every order. Keep a monthly copy for your accounts.
        </p>
      </header>

      <div className="p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={ordersCount === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover hover:ring-line-strong disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <DownloadIcon />
            Download CSV
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            disabled={ordersCount === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover hover:ring-line-strong disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            <DownloadIcon />
            Download JSON
          </button>
        </div>
        <div className="text-xs text-fg-subtle">
          Currently {ordersCount} order{ordersCount === 1 ? "" : "s"} ·{" "}
          {customBundlesCount} bundle{customBundlesCount === 1 ? "" : "s"} in the database.
        </div>
      </div>
    </section>
  );
}

function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 2v8M4 7l3 3 3-3M2 12h10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}


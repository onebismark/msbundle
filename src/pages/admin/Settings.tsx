import { useState } from "react";
import {
  changePassword,
  getCurrentPassword,
  isDefaultPassword,
  PASSWORD_RULES,
} from "../../lib/admin";
import {
  clearAllOrders,
  downloadFile,
  exportOrdersAsCSV,
  exportOrdersAsJSON,
  getOrders,
} from "../../lib/orders";
import { getAllBundles, resetToDefaults } from "../../lib/bundles";
import {
  isPaystackConfigured,
  isPaystackLiveMode,
  isPaystackTestMode,
  maskPaystackKey,
} from "../../lib/paystack";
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
          Manage admin access, export your data, and clean up test orders.
        </p>
      </div>

      <PasswordSection />
      <PaystackSection />
      <DataSection />
      <ApiSection />
      <DangerSection />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Paystack status                                                            */
/* -------------------------------------------------------------------------- */

function PaystackSection() {
  const configured = isPaystackConfigured();
  const live = isPaystackLiveMode();
  const test = isPaystackTestMode();

  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
      <header className="px-6 py-5 border-b border-line flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-base font-semibold text-fg">Paystack</h2>
          <p className="text-xs text-fg-subtle mt-1">
            Payment provider — Mobile Money, card, bank transfer.
          </p>
        </div>
        {configured ? (
          live ? (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md bg-brand-green/12 text-brand-green-700 dark:text-brand-green ring-1 ring-brand-green/30">
              <DotIcon /> Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/30">
              <DotIcon /> Test
            </span>
          )
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md bg-fg-subtle/15 text-fg-muted ring-1 ring-line">
            <DotIcon /> Not configured
          </span>
        )}
      </header>

      <div className="p-6 space-y-4">
        {configured ? (
          <>
            <div className="rounded-xl bg-summary ring-1 ring-line p-4 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                Public key in use
              </div>
              <div className="font-mono text-sm text-fg">
                {maskPaystackKey()}
              </div>
            </div>
            {test && (
              <p className="text-xs text-fg-muted">
                You're in <span className="font-semibold text-fg">test mode</span>.
                Payments use test cards and test MoMo numbers — no real money
                moves. Switch to your <span className="font-mono">pk_live_</span> key
                in the deployment to take real payments.
              </p>
            )}
            {live && (
              <p className="text-xs text-fg-muted">
                Live mode is active. Real customers can pay real money. Make
                sure your Paystack settlement account is verified.
              </p>
            )}
          </>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="text-fg-muted">
              No Paystack key is set, so the checkout runs in "no charge" mode —
              orders are recorded without taking real money.
            </p>
            <ol className="space-y-1.5 text-xs text-fg-muted list-decimal list-inside">
              <li>
                Sign in at{" "}
                <a
                  href="https://dashboard.paystack.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-green-600 dark:text-brand-green hover:underline"
                >
                  dashboard.paystack.com
                </a>{" "}
                and copy your{" "}
                <span className="font-mono text-fg">pk_test_…</span> public key.
              </li>
              <li>
                Add{" "}
                <span className="font-mono text-fg bg-summary px-1.5 py-0.5 rounded">
                  VITE_PAYSTACK_PUBLIC_KEY=pk_test_…
                </span>{" "}
                to your <span className="font-mono">.env</span> (locally) and as an
                environment variable on Vercel.
              </li>
              <li>Redeploy / restart the dev server.</li>
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}

function DotIcon() {
  return (
    <span className="h-1.5 w-1.5 rounded-full bg-current" />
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
  const isDefault = isDefaultPassword();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPwd !== confirmPwd) {
      setError("New password and confirmation don't match.");
      return;
    }

    const result = changePassword(oldPwd, newPwd);
    if (result.ok) {
      setSuccess(true);
      setOldPwd("");
      setNewPwd("");
      setConfirmPwd("");
      setTimeout(() => setSuccess(false), 3000);
      return;
    }

    if (result.reason === "wrong-old") {
      setError("Current password is incorrect.");
    } else if (result.reason === "too-short") {
      setError(`Password must be at least ${PASSWORD_RULES.minLength} characters.`);
    } else if (result.reason === "same") {
      setError("New password must be different from the current one.");
    }
  };

  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
      <header className="px-6 py-5 border-b border-line">
        <h2 className="text-base font-semibold text-fg">Admin password</h2>
        <p className="text-xs text-fg-subtle mt-1">
          {isDefault ? (
            <span className="text-amber-600 dark:text-amber-300 font-medium">
              You're still using the default password — change it now.
            </span>
          ) : (
            "Used to sign in to /admin. Stored locally in your browser."
          )}
        </p>
      </header>

      <form onSubmit={handleSave} className="p-6 space-y-4">
        <PasswordField
          id="current"
          label="Current password"
          value={oldPwd}
          onChange={setOldPwd}
          autoComplete="current-password"
        />
        <PasswordField
          id="new"
          label="New password"
          value={newPwd}
          onChange={setNewPwd}
          autoComplete="new-password"
        />
        <PasswordField
          id="confirm"
          label="Confirm new password"
          value={confirmPwd}
          onChange={setConfirmPwd}
          autoComplete="new-password"
        />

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
          <p className="text-xs text-fg-subtle">
            Minimum {PASSWORD_RULES.minLength} characters.
          </p>
          <button
            type="submit"
            disabled={!oldPwd || !newPwd || !confirmPwd}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 disabled:from-surface-hover disabled:to-surface-hover disabled:text-fg-subtle disabled:cursor-not-allowed transition"
          >
            Change password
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
  const customBundlesCount = getAllBundles().filter((b) => !b.isDefault).length;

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
          Save a copy of every order. Useful before you clear test data.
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
          {customBundlesCount} custom bundle{customBundlesCount === 1 ? "" : "s"}
          {" "}in this browser.
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* API section (coming soon)                                                  */
/* -------------------------------------------------------------------------- */

function ApiSection() {
  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
      <header className="px-6 py-5 border-b border-line flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-fg">Provider API</h2>
          <p className="text-xs text-fg-subtle mt-1">
            Automatic delivery via a telecom provider integration.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md bg-brand-blue/12 text-brand-blue dark:text-brand-blue-300 ring-1 ring-brand-blue/30">
          <SparkleIcon />
          Coming soon
        </span>
      </header>

      <div className="p-6 grid sm:grid-cols-2 gap-3">
        <PlaceholderCard
          icon={<KeyIcon />}
          title="Wholesale provider API"
          description="Auto-deliver bundles via your data wholesaler instead of doing it manually."
        />
        <PlaceholderCard
          icon={<WebhookIcon />}
          title="Delivery webhook"
          description="Get delivery confirmations from the provider and auto-update order status."
        />
        <PlaceholderCard
          icon={<MailIcon />}
          title="SMS notifications"
          description="Send order updates straight to the recipient's number."
        />
        <PlaceholderCard
          icon={<CardIcon />}
          title="Payment verification"
          description="Server-side Paystack verification so payment success can't be faked."
        />
      </div>
    </section>
  );
}

function PlaceholderCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl bg-surface ring-1 ring-line p-4 opacity-60">
      <div className="flex items-center gap-2 text-fg">
        <span className="text-fg-subtle">{icon}</span>
        <span className="font-semibold text-sm">{title}</span>
      </div>
      <p className="mt-1.5 text-xs text-fg-subtle leading-relaxed">
        {description}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Danger zone                                                                */
/* -------------------------------------------------------------------------- */

function DangerSection() {
  const [confirmingOrders, setConfirmingOrders] = useState(false);
  const [confirmingBundles, setConfirmingBundles] = useState(false);
  const [version, setVersion] = useState(0);

  const ordersCount = getOrders().length;
  const allBundles = getAllBundles();
  const customBundlesCount = allBundles.filter((b) => !b.isDefault).length;
  const editedDefaults = allBundles.filter((b) => b.isDefault).length;
  const currentPassword = getCurrentPassword();

  void version; // touch dependency

  const handleClearOrders = () => {
    clearAllOrders();
    setConfirmingOrders(false);
    setVersion((v) => v + 1);
  };
  const handleResetBundles = () => {
    resetToDefaults();
    setConfirmingBundles(false);
    setVersion((v) => v + 1);
  };

  return (
    <section className="rounded-2xl ring-1 ring-red-500/30 bg-red-500/[0.04] overflow-hidden">
      <header className="px-6 py-5 border-b border-red-500/20">
        <h2 className="text-base font-semibold text-red-600 dark:text-red-300">
          Danger zone
        </h2>
        <p className="text-xs text-fg-muted mt-1">
          Destructive actions. Make sure you've exported what you need first.
        </p>
      </header>

      <div className="p-6 space-y-4">
        {/* Clear all orders */}
        <DangerRow
          title="Delete all orders"
          description={`Permanently remove all ${ordersCount} order${ordersCount === 1 ? "" : "s"} from local storage.`}
          confirming={confirmingOrders}
          onConfirm={handleClearOrders}
          onCancel={() => setConfirmingOrders(false)}
          onPress={() => setConfirmingOrders(true)}
          disabled={ordersCount === 0}
          actionLabel="Delete orders"
        />
        {/* Reset bundles to defaults */}
        <DangerRow
          title="Reset bundles to defaults"
          description={`Remove ${customBundlesCount} custom bundle${customBundlesCount === 1 ? "" : "s"} and revert ${editedDefaults} default${editedDefaults === 1 ? "" : "s"} back to factory prices.`}
          confirming={confirmingBundles}
          onConfirm={handleResetBundles}
          onCancel={() => setConfirmingBundles(false)}
          onPress={() => setConfirmingBundles(true)}
          disabled={allBundles.length === 0}
          actionLabel="Reset bundles"
        />

        {/* Show current password (since it's local-only) */}
        <div className="rounded-xl bg-summary ring-1 ring-line p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                Current admin password
              </div>
              <div className="mt-1 font-mono text-sm text-fg">
                {currentPassword.replace(/./g, "•")}
              </div>
            </div>
            <CopyButton value={currentPassword} label="Copy" />
          </div>
          <p className="mt-2 text-xs text-fg-subtle">
            Stored in this browser's localStorage. Not visible to anyone else
            on the internet — but anyone with access to this device can read it.
          </p>
        </div>
      </div>
    </section>
  );
}

function DangerRow({
  title,
  description,
  confirming,
  onConfirm,
  onCancel,
  onPress,
  disabled,
  actionLabel,
}: {
  title: string;
  description: string;
  confirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onPress: () => void;
  disabled: boolean;
  actionLabel: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 flex-wrap">
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-fg">{title}</div>
        <div className="text-xs text-fg-muted mt-0.5">{description}</div>
      </div>
      {confirming ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className="px-3.5 py-2 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition"
          >
            Yes, do it
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-lg text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onPress}
          disabled={disabled}
          className="px-3.5 py-2 rounded-lg text-sm font-semibold text-red-600 dark:text-red-300 bg-red-500/10 ring-1 ring-red-500/30 hover:bg-red-500/15 hover:ring-red-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Icons                                                                      */
/* -------------------------------------------------------------------------- */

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

function KeyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <circle cx="4" cy="7" r="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M6.5 7H12l-1.5 1.5L12 10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WebhookIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <circle cx="3.5" cy="10.5" r="1.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="10.5" cy="10.5" r="1.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="7" cy="3.5" r="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M5 10l1.5-3M7.5 5l1.5 4M5.5 11h3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect
        x="1.5"
        y="3"
        width="11"
        height="8"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="m1.5 4 5.5 4 5.5-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect
        x="1.5"
        y="3"
        width="11"
        height="8"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M1.5 6h11" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
      <path d="M6 0l1 5 5 1-5 1-1 5-1-5-5-1 5-1 1-5z" />
    </svg>
  );
}

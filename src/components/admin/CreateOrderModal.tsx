import { useMemo, useState } from "react";
import {
  createOrderManually,
  formatPhone,
  isValidGhanaPhone,
  type Order,
  type OrderStatus,
} from "../../lib/orders";
import {
  getAllPlansForAdmin,
  type StoredBundle,
} from "../../lib/bundles";
import { NETWORKS, getNetwork, type NetworkCode } from "../../lib/networks";
import {
  formatGHS,
  formatSignedGHS,
  calculateProfit,
} from "../../lib/pricing";

type ManualStatus = Extract<OrderStatus, "pending" | "processing" | "completed">;

const INITIAL_STATUSES: { value: ManualStatus; label: string; description: string }[] = [
  {
    value: "pending",
    label: "Pending",
    description: "Paid to you directly — send it via the supplier API now",
  },
  {
    value: "processing",
    label: "Processing",
    description: "You're working on it now",
  },
  {
    value: "completed",
    label: "Delivered",
    description: "Already delivered — log the sale",
  },
];

export function CreateOrderModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (order: Order) => void;
}) {
  const allBundles = useMemo(
    () => getAllPlansForAdmin().filter((b) => b.active),
    [],
  );

  const [network, setNetwork] = useState<NetworkCode>("MTN");
  const [bundleId, setBundleId] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<ManualStatus>("pending");
  const [note, setNote] = useState("");

  const bundles = useMemo(
    () => allBundles.filter((b) => b.network === network),
    [allBundles, network],
  );
  const selected: StoredBundle | undefined = useMemo(
    () => bundles.find((b) => b.id === bundleId),
    [bundles, bundleId],
  );

  const phoneValid = isValidGhanaPhone(phone);
  const canSubmit = !!selected && phoneValid;

  // Manual orders carry no online-payment fee.
  const fee = 0;
  const total = selected ? selected.price : 0;
  const profit = selected
    ? calculateProfit(selected.supplierPrice, selected.price)
    : 0;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !phoneValid || saving) return;
    setSaving(true);
    setError(null);
    try {
      const created = await createOrderManually({
        bundleId: selected.id,
        phone: formatPhone(phone),
        status,
        adminNote: note || "Created manually by admin",
        // "Pending" manual orders go straight to the supplier API.
        autoSend: status === "pending",
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create order");
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <div
        className="relative w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-card ring-1 ring-line shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 px-6 py-5 border-b border-line bg-card flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-fg">Create order</h2>
            <p className="text-xs text-fg-subtle mt-0.5">
              For orders received outside the website (WhatsApp, in-person…).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid place-items-center h-8 w-8 rounded-full text-fg-muted hover:bg-surface hover:text-fg transition shrink-0"
          >
            <CloseIcon />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Network */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">
              Network
            </label>
            <div className="grid grid-cols-3 gap-2">
              {NETWORKS.map((n) => {
                const active = n.code === network;
                return (
                  <button
                    key={n.code}
                    type="button"
                    onClick={() => {
                      setNetwork(n.code);
                      setBundleId(null);
                    }}
                    className={`py-2.5 rounded-xl text-sm font-semibold transition ${
                      active
                        ? `${n.activeBg} ${n.activeText} ring-1 ring-line-strong shadow-sm`
                        : "bg-surface ring-1 ring-line text-fg-muted hover:bg-surface-hover hover:text-fg"
                    }`}
                  >
                    {n.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bundle picker */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">
              Bundle
            </label>
            {bundles.length === 0 ? (
              <div className="rounded-xl bg-surface ring-1 ring-line p-4 text-sm text-fg-muted">
                No active bundles for {getNetwork(network).name}. Add one in{" "}
                <a
                  href="/admin/bundles"
                  className="text-brand-green-600 dark:text-brand-green font-semibold hover:underline"
                >
                  Bundles
                </a>
                .
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[200px] overflow-y-auto pr-1">
                {bundles.map((b) => {
                  const active = b.id === bundleId;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBundleId(b.id)}
                      className={`text-left rounded-xl p-3 transition ${
                        active
                          ? "bg-gradient-to-br from-brand-blue/15 to-brand-green/15 ring-2 ring-brand-green"
                          : "bg-surface ring-1 ring-line hover:bg-surface-hover hover:ring-line-strong"
                      }`}
                    >
                      <div className="font-bold text-fg tabular-nums">
                        {b.size}
                      </div>
                      <div className="text-[10px] text-fg-subtle">
                        {b.validity}
                      </div>
                      <div className="mt-2 text-xs font-semibold text-brand-green-700 dark:text-brand-green tabular-nums">
                        {formatGHS(b.price)}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Phone */}
          <div>
            <label
              htmlFor="recipient"
              className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2"
            >
              Recipient number
            </label>
            <div
              className={`flex items-center rounded-xl bg-surface ring-1 transition ${
                phone && !phoneValid
                  ? "ring-red-500/60"
                  : "ring-line focus-within:ring-brand-blue/60 focus-within:bg-surface-hover"
              }`}
            >
              <span className="pl-4 pr-2 text-fg-subtle font-medium select-none">
                🇬🇭
              </span>
              <input
                id="recipient"
                type="tel"
                inputMode="numeric"
                placeholder="024 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="flex-1 bg-transparent pr-4 py-3 text-base text-fg placeholder:text-fg-subtle focus:outline-none"
              />
            </div>
            {phone && !phoneValid && (
              <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">
                Enter a valid Ghana number (10 digits, starts with 0).
              </p>
            )}
          </div>

          {/* Initial status */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">
              Initial status
            </label>
            <div className="grid sm:grid-cols-3 gap-2">
              {INITIAL_STATUSES.map((s) => {
                const active = status === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setStatus(s.value)}
                    className={`text-left p-3 rounded-xl transition ${
                      active
                        ? "bg-fg/[0.06] ring-2 ring-fg/40"
                        : "bg-surface ring-1 ring-line hover:bg-surface-hover hover:ring-line-strong"
                    }`}
                  >
                    <div className="text-sm font-semibold text-fg">
                      {s.label}
                    </div>
                    <div className="text-[10px] text-fg-subtle mt-0.5 leading-tight">
                      {s.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note */}
          <div>
            <label
              htmlFor="note"
              className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2"
            >
              Note (optional)
            </label>
            <input
              id="note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. WhatsApp order from a customer"
              className="w-full rounded-xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 focus:bg-surface-hover px-4 py-2.5 text-sm text-fg placeholder:text-fg-subtle focus:outline-none transition"
            />
          </div>

          {/* Summary */}
          {selected && (
            <div className="rounded-xl bg-summary ring-1 ring-line p-4 space-y-2 text-sm">
              <Row
                label={`${getNetwork(network).name} · ${selected.size}`}
                value={formatGHS(selected.price)}
              />
              <Row label="Service fee" value={formatGHS(fee)} subtle />
              <div className="border-t border-line my-1" />
              <Row label="Customer pays" value={formatGHS(total)} bold />
              <div className="pt-2 mt-2 border-t border-line">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-fg-subtle">Your profit</span>
                  <span
                    className={`tabular-nums font-semibold ${
                      profit > 0
                        ? "text-brand-green-700 dark:text-brand-green"
                        : profit < 0
                          ? "text-red-600 dark:text-red-400"
                          : "text-fg-muted"
                    }`}
                  >
                    {formatSignedGHS(profit)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-500/10 ring-1 ring-red-500/30 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={!canSubmit || saving}
              className="flex-1 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 disabled:from-surface-hover disabled:to-surface-hover disabled:text-fg-subtle disabled:cursor-not-allowed transition shadow-[0_8px_24px_-8px_rgba(30,215,96,0.4)] disabled:shadow-none"
            >
              {saving ? "Creating…" : "Create order"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-xl font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  subtle = false,
  bold = false,
}: {
  label: string;
  value: string;
  subtle?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={
          subtle
            ? "text-fg-subtle"
            : bold
              ? "text-fg font-semibold"
              : "text-fg-muted"
        }
      >
        {label}
      </span>
      <span
        className={`tabular-nums ${
          bold ? "text-fg font-bold" : subtle ? "text-fg-subtle" : "text-fg"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M3 3l8 8M11 3l-8 8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

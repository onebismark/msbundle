import { useEffect, useState } from "react";
import { getNetwork, type Plan } from "../lib/networks";
import { guessNetwork, isValidGhanaPhone } from "../lib/orders";
import {
  calculateFee,
  calculateTotal,
  formatGHS,
  FEE_PERCENT_LABEL,
} from "../lib/pricing";
import { goToPaystack, startCheckout } from "../lib/paystack";
import { getStoreInfo } from "../lib/bundles";

export function BuyModal({
  plan,
  onClose,
}: {
  plan: Plan;
  onClose: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [confirmPhone, setConfirmPhone] = useState("");
  const [mounted, setMounted] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const phoneValid = isValidGhanaPhone(phone);
  const digits = (v: string) => v.replace(/\D/g, "");
  const confirmed = phoneValid && digits(confirmPhone) === digits(phone);
  const network = getNetwork(plan.network);
  const fee = calculateFee(plan.price);
  const total = calculateTotal(plan.price);
  const guessed = phoneValid ? guessNetwork(phone) : null;
  const networkMismatch = !!guessed && guessed !== plan.network;
  const store = getStoreInfo();

  useEffect(() => {
    setMounted(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !processing) onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, processing]);

  const handlePay = async () => {
    if (!confirmed || processing) return;
    setError(null);
    setProcessing(true);
    try {
      const res = await startCheckout({ bundleId: plan.id, phone });
      goToPaystack(res); // leaves the page; Paystack brings the customer back to /order/:id
    } catch (e) {
      setProcessing(false);
      setError(e instanceof Error ? e.message : "Couldn't start payment. Please try again.");
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 transition-opacity duration-200 ${
        mounted ? "opacity-100" : "opacity-0"
      }`}
      onClick={processing ? undefined : onClose}
      aria-modal="true"
      role="dialog"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" />

      <div
        className={`relative w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-card ring-1 ring-line shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] overflow-hidden transition-all duration-200 ${
          mounted
            ? "translate-y-0 sm:scale-100 opacity-100"
            : "translate-y-8 sm:translate-y-0 sm:scale-95 opacity-0"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          disabled={processing}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 z-10 grid place-items-center h-9 w-9 rounded-full text-fg-muted hover:bg-surface hover:text-fg disabled:opacity-40 transition"
        >
          <CloseIcon />
        </button>

        {/* Gradient header */}
        <div className="relative p-6 pt-7 pb-6 border-b border-line">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-brand-blue/10 via-brand-green/5 to-transparent" />
          <div className="relative">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md ${network.badgeBg} ${network.badgeText}`}
              >
                {network.name}
              </span>
              <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-fg-subtle">
                Checkout
              </span>
            </div>
            <div className="mt-4 flex items-baseline gap-3 flex-wrap">
              <div className="text-4xl font-bold text-fg tabular-nums tracking-tight">
                {plan.size}
              </div>
              <div className="text-sm text-fg-subtle">{plan.validity}</div>
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
              <li className="inline-flex items-center gap-1.5">
                <CheckMicro /> Delivered in 5–30 min
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckMicro /> Paystack secured
              </li>
            </ul>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div>
            <label
              htmlFor="recipient"
              className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2"
            >
              Recipient number
            </label>
            <div
              className={`flex items-center rounded-2xl bg-surface ring-1 transition ${
                phone && !phoneValid
                  ? "ring-red-500/60"
                  : "ring-line focus-within:ring-brand-blue/60 focus-within:bg-surface-hover"
              }`}
            >
              <span className="pl-4 pr-2 py-3 text-fg-subtle font-medium select-none">
                🇬🇭
              </span>
              <input
                id="recipient"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="024 123 4567"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
                disabled={processing}
                autoFocus
                className="flex-1 bg-transparent pr-4 py-3.5 text-base text-fg placeholder:text-fg-subtle focus:outline-none disabled:opacity-60"
              />
            </div>
            {phone && !phoneValid && (
              <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">
                Enter a valid Ghana number (10 digits, starts with 0).
              </p>
            )}
            {networkMismatch && (
              <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
                Heads up: {phone.slice(0, 3)} is usually a {getNetwork(guessed!).name} number, but this is a {network.name} bundle. Only continue if the number was ported to {network.name}.
              </p>
            )}
            {phoneValid && (
              <input
                type="tel"
                inputMode="numeric"
                placeholder="Type the number again to confirm"
                value={confirmPhone}
                onChange={(e) => {
                  setConfirmPhone(e.target.value);
                  setError(null);
                }}
                disabled={processing}
                className="mt-2 w-full rounded-xl bg-surface ring-1 ring-line px-4 py-3 text-base text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-brand-blue disabled:opacity-60"
              />
            )}
            {phoneValid && confirmPhone && !confirmed && (
              <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">The two numbers don't match.</p>
            )}
            <p className="mt-2 text-[11px] text-fg-subtle">
              Data sent to a wrong number can't be reversed, so please double-check.
            </p>
          </div>

          <div className="rounded-2xl bg-summary ring-1 ring-line p-4 space-y-2.5 text-sm">
            <Row
              label={`${network.name} · ${plan.size}`}
              value={formatGHS(plan.price)}
            />
            <Row
              label={`Service fee (${FEE_PERCENT_LABEL})`}
              value={formatGHS(fee)}
              subtle
            />
            <div className="border-t border-line my-1" />
            <Row label="Total" value={formatGHS(total)} bold />
          </div>

          {error && (
            <div className="rounded-lg bg-red-500/10 ring-1 ring-red-500/30 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handlePay}
            disabled={!confirmed || processing || !store.open}
            className="w-full py-4 rounded-2xl font-bold text-white text-base bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 active:brightness-95 disabled:from-surface-hover disabled:to-surface-hover disabled:text-fg-subtle disabled:cursor-not-allowed transition shadow-[0_14px_40px_-10px_rgba(30,215,96,0.45)] disabled:shadow-none"
          >
            {!store.open ? "Checkout paused" : processing ? "Opening secure checkout…" : `Pay ${formatGHS(total)}`}
          </button>

          <div className="flex items-center justify-center gap-2 text-xs text-fg-subtle">
            <LockIcon />
            Secured by Paystack · MoMo · Visa · Mastercard · Bank
          </div>
        </div>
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
          bold ? "text-fg font-bold text-base" : subtle ? "text-fg-subtle" : "text-fg"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M4 4l8 8M12 4l-8 8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <rect x="2.5" y="5.5" width="7" height="5" rx="1" stroke="currentColor" />
      <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" stroke="currentColor" />
    </svg>
  );
}

function CheckMicro() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
      <path
        d="M2 5L4 7L8 3"
        stroke="currentColor"
        className="text-brand-green"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

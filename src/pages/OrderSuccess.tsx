import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchPublicOrder, formatPhoneDisplay, type Order, type OrderStatus } from "../lib/orders";
import { getNetwork } from "../lib/networks";
import { FEE_PERCENT_LABEL, formatGHS } from "../lib/pricing";
import { CONTACT, waMeLink } from "../lib/contact";

export function OrderSuccess() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | undefined>(undefined);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");

  // Poll the server: confirms the Paystack payment, then follows delivery.
  useEffect(() => {
    if (!id) return;
    let alive = true;
    let timer = 0;
    let tries = 0;
    const refresh = async () => {
      try {
        const o = await fetchPublicOrder(id);
        if (!alive) return;
        if (o) {
          setOrder(o);
          setState("ready");
        } else setState("missing");
        const done = o && (o.status === "completed" || o.status === "failed");
        tries++;
        if (!done) timer = window.setTimeout(refresh, tries < 12 ? 4000 : 15000);
      } catch {
        if (alive) {
          setState((s) => (s === "ready" ? s : "error"));
          timer = window.setTimeout(refresh, 8000);
        }
      }
    };
    refresh();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [id]);

  if (!id) return null;
  if (state === "loading") {
    return <div className="max-w-2xl mx-auto px-4 pt-24 pb-24 text-center text-fg-muted">Checking your order…</div>;
  }
  if (state === "error" && !order) {
    return <div className="max-w-2xl mx-auto px-4 pt-24 pb-24 text-center text-fg-muted">Couldn't reach the server. Retrying…</div>;
  }
  if (!order) return <NotFound id={id} />;
  if (order.paid === false) return <AwaitingPayment id={order.id} />;

  const net = getNetwork(order.network);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-20">
      {/* Success hero */}
      <div className="text-center animate-fade-in-up">
        <div className="relative inline-grid place-items-center h-20 w-20 rounded-full bg-brand-green text-ink-950 shadow-[0_0_36px_rgba(30,215,96,0.55)]">
          <span className="absolute inset-0 rounded-full bg-brand-green/40 animate-ping" />
          <span className="relative">
            <CheckIcon />
          </span>
        </div>
        <h1 className="mt-7 text-3xl sm:text-4xl lg:text-5xl font-bold text-fg tracking-tight">
          Order placed!
        </h1>
        <p className="mt-3 text-fg-muted max-w-md mx-auto">
          Your bundle is being processed. Delivery typically takes{" "}
          <span className="text-fg font-semibold">5 to 30 minutes</span>.
        </p>
      </div>

      {/* Order ID card */}
      <div
        className="mt-8 card-shadow rounded-2xl bg-card ring-1 ring-line p-5 animate-fade-in-up"
        style={{ animationDelay: "80ms" }}
      >
        <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
          Order ID
        </div>
        <div className="mt-1 flex items-center justify-between gap-3">
          <div className="font-mono text-2xl text-fg tracking-wider">
            {order.id}
          </div>
          <CopyIdButton value={order.id} />
        </div>
        <p className="mt-2 text-xs text-fg-subtle">
          Save this ID. You'll need it if you contact support.
        </p>
      </div>

      {/* Order details */}
      <div
        className="mt-4 card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden animate-fade-in-up"
        style={{ animationDelay: "120ms" }}
      >
        <div className="p-5 grid sm:grid-cols-2 gap-4">
          <Field label="Network">
            <span
              className={`inline-flex text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-0.5 rounded-md ${net.badgeBg} ${net.badgeText}`}
            >
              {net.name}
            </span>
          </Field>
          <Field label="Bundle">
            <div className="text-fg font-semibold">
              {order.planSize}{" "}
              <span className="text-fg-subtle font-normal">·</span>{" "}
              {order.validity}
            </div>
          </Field>
          <Field label="Recipient">
            <div className="text-fg font-mono">
              {formatPhoneDisplay(order.phone)}
            </div>
          </Field>
          <Field label="Amount paid">
            <div className="text-fg font-bold tabular-nums">
              {formatGHS(order.total)}
            </div>
            <div className="text-[11px] text-fg-subtle mt-0.5">
              incl. {FEE_PERCENT_LABEL} fee
            </div>
          </Field>
        </div>
      </div>

      {/* What happens next */}
      <div
        className="mt-4 card-shadow rounded-2xl bg-card ring-1 ring-line p-5 animate-fade-in-up"
        style={{ animationDelay: "160ms" }}
      >
        <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-fg-subtle">
          What happens next
        </h2>
        <ol className="mt-4 space-y-3.5">
          <NextStep
            label="Order received"
            sub={`Saved at ${formatTime(order.createdAt)}`}
            state="done"
          />
          <NextStep
            label="Processing"
            sub="We're sending it to the network now"
            state={stateFor(order.status, "processing")}
          />
          <NextStep
            label="Delivered to your line"
            sub="Bundle drops in 5 to 30 minutes"
            state={stateFor(order.status, "delivered")}
          />
        </ol>
      </div>

      {/* Action buttons */}
      <div
        className="mt-6 flex flex-col sm:flex-row gap-3 animate-fade-in-up"
        style={{ animationDelay: "200ms" }}
      >
        <Link
          to={`/track?id=${order.id}`}
          className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition shadow-[0_10px_30px_-8px_rgba(30,215,96,0.45)]"
        >
          Track this order
          <ArrowRightIcon />
        </Link>
        <Link
          to="/"
          className="flex-1 inline-flex items-center justify-center px-6 py-3.5 rounded-2xl font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover hover:ring-line-strong transition"
        >
          Buy another bundle
        </Link>
      </div>

      {/* Footer */}
      <div
        className="mt-10 text-center text-sm text-fg-muted animate-fade-in-up"
        style={{ animationDelay: "240ms" }}
      >
        Need help?{" "}
        <a
          href={waMeLink(`Hi MS Bundle, I need help with order ${order.id}`)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-green-600 dark:text-brand-green font-semibold hover:underline"
        >
          WhatsApp us
        </a>{" "}
        on{" "}
        <span className="text-fg font-mono">{CONTACT.whatsappDisplay}</span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sub-components                                                             */
/* -------------------------------------------------------------------------- */

function NotFound({ id }: { id: string }) {
  return (
    <div className="max-w-md mx-auto px-4 pt-20 pb-20 text-center">
      <div className="text-2xl font-bold text-fg">Order not found</div>
      <p className="mt-2 text-fg-muted">
        We couldn't find an order with ID{" "}
        <span className="font-mono text-fg">{id}</span>.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition"
      >
        Back to home
      </Link>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {label}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

type StepState = "done" | "active" | "pending" | "failed";

function stateFor(orderStatus: OrderStatus, step: "processing" | "delivered"): StepState {
  if (orderStatus === "failed") {
    return step === "processing" ? "failed" : "pending";
  }
  if (step === "processing") {
    if (orderStatus === "completed") return "done";
    if (orderStatus === "processing") return "active";
    return "pending";
  }
  // delivered step
  if (orderStatus === "completed") return "done";
  return "pending";
}

function NextStep({
  label,
  sub,
  state,
}: {
  label: string;
  sub: string;
  state: StepState;
}) {
  const dot = (
    <div
      className={`grid place-items-center h-7 w-7 rounded-full shrink-0 ${
        state === "done"
          ? "bg-brand-green text-ink-950"
          : state === "active"
            ? "bg-brand-blue text-white ring-4 ring-brand-blue/25"
            : state === "failed"
              ? "bg-red-500 text-white"
              : "bg-surface text-fg-subtle ring-1 ring-line"
      }`}
    >
      {state === "done" ? (
        <CheckSmallIcon />
      ) : state === "active" ? (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 animate-ping" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
        </span>
      ) : state === "failed" ? (
        <XSmallIcon />
      ) : (
        <span className="text-[10px]" />
      )}
    </div>
  );
  return (
    <li className="flex items-start gap-3">
      {dot}
      <div className="min-w-0 flex-1">
        <div
          className={`text-sm font-medium ${
            state === "pending" ? "text-fg-muted" : "text-fg"
          }`}
        >
          {label}
        </div>
        <div className="text-xs text-fg-subtle mt-0.5">{sub}</div>
      </div>
    </li>
  );
}

function CopyIdButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ring-1 transition ${
        copied
          ? "bg-brand-green/12 text-brand-green-700 dark:text-brand-green ring-brand-green/30"
          : "bg-surface ring-line text-fg-muted hover:text-fg hover:ring-line-strong"
      }`}
    >
      {copied ? <CheckSmallIcon /> : <ClipboardIcon />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Helpers + icons                                                            */
/* -------------------------------------------------------------------------- */

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CheckIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 12L10 18L20 6"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckSmallIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2.5 7L6 10.5L11.5 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function XSmallIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M3 3l8 8M11 3l-8 8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M3 7h8M7 3l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClipboardIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect
        x="3.5"
        y="2.5"
        width="7"
        height="9"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5 2.5V2a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}


function AwaitingPayment({ id }: { id: string }) {
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 pt-16 pb-24 text-center">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-600 dark:text-amber-300">
        Waiting for payment
      </div>
      <h1 className="mt-4 text-3xl font-bold text-fg tracking-tight">Confirming your payment…</h1>
      <p className="mt-3 text-fg-muted leading-relaxed">
        If you approved the Mobile Money prompt, this page updates by itself in a few seconds.
        Order <span className="font-mono text-fg">{id}</span>.
      </p>
      <p className="mt-3 text-sm text-fg-subtle">
        Didn't finish paying? Go back to the bundles and try again — you won't be charged twice.
      </p>
      <Link to="/" className="mt-6 inline-flex px-5 py-2.5 rounded-xl bg-surface ring-1 ring-line text-sm font-semibold text-fg">
        Back to bundles
      </Link>
    </div>
  );
}

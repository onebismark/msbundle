import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  fetchPublicOrder,
  getMyOrderIds,
  type Order,
  type OrderStatus,
} from "../lib/orders";
import { getNetwork } from "../lib/networks";
import { formatGHS, FEE_PERCENT_LABEL } from "../lib/pricing";

export function TrackOrder() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get("id") ?? "";
  const [query, setQuery] = useState(initialId);
  const [match, setMatch] = useState<Order | undefined>(undefined);
  const [recent, setRecent] = useState<Order[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  // Orders placed from this phone/browser.
  useEffect(() => {
    let alive = true;
    const ids = getMyOrderIds().slice(0, 8);
    Promise.all(ids.map((i) => fetchPublicOrder(i).catch(() => null))).then((list) => {
      if (alive) setRecent(list.filter((o): o is Order => !!o && o.paid !== false));
    });
    return () => {
      alive = false;
    };
  }, []);

  const lookup = async (id: string) => {
    if (!id.trim()) return;
    setSearching(true);
    try {
      const found = (await fetchPublicOrder(id)) ?? undefined;
      setMatch(found);
      setSearchParams(found ? { id: found.id } : {});
    } catch {
      setMatch(undefined);
    }
    setSearched(true);
    setSearching(false);
  };

  useEffect(() => {
    if (initialId) void lookup(initialId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep a match that's still in progress fresh.
  useEffect(() => {
    if (!match || match.status === "completed" || match.status === "failed") return;
    const t = window.setInterval(() => {
      fetchPublicOrder(match.id).then((o) => o && setMatch(o)).catch(() => null);
    }, 8000);
    return () => window.clearInterval(t);
  }, [match]);

  const justOrdered = useMemo(() => {
    if (!match) return false;
    return Date.now() - new Date(match.createdAt).getTime() < 60_000;
  }, [match]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void lookup(query);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-24">
      <div className="text-center animate-fade-in-up">
        <span className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-fg-muted bg-surface ring-1 ring-line rounded-full px-4 py-1.5">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-brand-blue opacity-75 animate-ping" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-blue" />
          </span>
          Order tracker
        </span>
        <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-fg">
          Track your bundle.
        </h1>
        <p className="mt-4 text-fg-muted max-w-md mx-auto leading-relaxed">
          Enter your order ID (it looks like{" "}
          <span className="text-fg font-mono">MSB-XXXXXX</span>) to see live
          delivery status.
        </p>
      </div>

      {/* Just-ordered banner */}
      {justOrdered && match && (
        <div
          className="mt-8 rounded-2xl bg-gradient-to-r from-brand-blue/15 to-brand-green/15 ring-1 ring-brand-green/40 p-5 flex items-center gap-4 animate-fade-in-up"
          style={{ animationDelay: "60ms" }}
        >
          <div className="grid place-items-center h-10 w-10 rounded-full bg-brand-green text-ink-950 shrink-0 shadow-[0_0_24px_rgba(30,215,96,0.45)]">
            <CheckIcon />
          </div>
          <div>
            <div className="font-semibold text-fg">Order received</div>
            <div className="text-sm text-fg-muted">
              We've got <span className="font-mono text-fg">{match.id}</span> —
              bundle is on its way (5 to 30 minutes).
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSearch}
        className="mt-8 flex flex-col sm:flex-row gap-2.5 animate-fade-in-up"
        style={{ animationDelay: "120ms" }}
      >
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearched(false);
          }}
          placeholder="MSB-XXXXXX"
          className="flex-1 rounded-2xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 focus:bg-surface-hover px-5 py-4 text-base text-fg placeholder:text-fg-subtle font-mono uppercase tracking-wider focus:outline-none transition"
        />
        <button
          type="submit"
          className="px-6 py-4 rounded-2xl font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 active:brightness-95 transition shadow-[0_8px_24px_-8px_rgba(30,215,96,0.4)]"
        >
          {searching ? "Looking…" : "Look up"}
        </button>
      </form>

      {/* Result */}
      {searched && !searching && query && !match && (
        <div className="mt-6 card-shadow rounded-2xl bg-card ring-1 ring-line p-6 text-center">
          <div className="text-fg-muted">
            No order found for{" "}
            <span className="font-mono text-fg">{query}</span>.
          </div>
          <div className="mt-1 text-sm text-fg-subtle">
            Double-check the ID, or{" "}
            <Link
              to="/help"
              className="text-brand-green-600 dark:text-brand-green hover:underline"
            >
              contact support
            </Link>
            .
          </div>
        </div>
      )}

      {match && <OrderCard order={match} className="mt-6" />}

      {/* Recent orders */}
      {recent.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-fg-subtle">
            Recent orders on this device
          </h2>
          <div className="mt-4 space-y-2.5">
            {recent.slice(0, 5).map((o) => (
              <button
                key={o.id}
                onClick={() => {
                  setQuery(o.id);
                  setMatch(o);
                  setSearchParams({ id: o.id });
                }}
                className="card-shadow w-full text-left rounded-2xl bg-card ring-1 ring-line hover:ring-line-strong transition p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono text-sm text-fg">{o.id}</div>
                  <div className="text-xs text-fg-subtle mt-0.5 truncate">
                    {getNetwork(o.network).name} · {o.planSize} · {o.phone} ·{" "}
                    {formatGHS(o.total)}
                  </div>
                </div>
                <StatusBadge status={o.status} />
              </button>
            ))}
          </div>
        </section>
      )}

      {recent.length === 0 && !match && (
        <div className="mt-14 text-center">
          <p className="text-fg-subtle text-sm">
            No previous orders yet.{" "}
            <Link
              to="/"
              className="text-brand-green-600 dark:text-brand-green hover:underline"
            >
              Buy your first bundle
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Order card with status timeline                                            */
/* -------------------------------------------------------------------------- */

function OrderCard({
  order,
  className = "",
}: {
  order: Order;
  className?: string;
}) {
  const net = getNetwork(order.network);
  return (
    <div
      className={`card-shadow rounded-3xl bg-card ring-1 ring-line backdrop-blur-xl overflow-hidden ${className}`}
    >
      <div className="p-6 flex items-start justify-between gap-4 border-b border-line">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
            Order ID
          </div>
          <div className="mt-1 font-mono text-lg text-fg">{order.id}</div>
        </div>
        <StatusBadge status={order.status} large />
      </div>

      {/* Timeline */}
      <div className="p-6 border-b border-line">
        <OrderTimeline status={order.status} />
      </div>

      {/* Details */}
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 p-6">
        <Field label="Network" value={net.name} />
        <Field label="Bundle" value={`${order.planSize} · ${order.validity}`} />
        <Field
          label="Recipient"
          value={`+233 ${order.phone.replace(/^0/, "")}`}
        />
        <Field
          label="Placed"
          value={new Date(order.createdAt).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        />
      </div>

      {/* Price breakdown */}
      <div className="px-6 pb-6">
        <div className="rounded-2xl bg-summary ring-1 ring-line p-4 space-y-2 text-sm">
          <Row label="Bundle" value={formatGHS(order.basePrice)} />
          <Row
            label={`Service fee (${FEE_PERCENT_LABEL})`}
            value={formatGHS(order.fee)}
            subtle
          />
          <div className="border-t border-line my-1" />
          <Row label="Total paid" value={formatGHS(order.total)} bold />
        </div>
      </div>

      <div className="px-6 pb-6 text-xs text-fg-subtle">
        Need help with this order?{" "}
        <Link
          to="/help"
          className="text-brand-green-600 dark:text-brand-green hover:underline"
        >
          Contact support
        </Link>
        .
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Order timeline                                                             */
/* -------------------------------------------------------------------------- */

const TIMELINE_STEPS = [
  { key: "placed", label: "Order placed" },
  { key: "processing", label: "Processing" },
  { key: "delivered", label: "Delivered" },
] as const;

function statusToIndex(status: OrderStatus): number {
  if (status === "completed") return 2;
  if (status === "processing") return 1;
  if (status === "pending") return 0;
  return -1; // failed
}

function OrderTimeline({ status }: { status: OrderStatus }) {
  const activeIdx = statusToIndex(status);
  const isFailed = status === "failed";

  if (isFailed) {
    return (
      <div className="rounded-2xl bg-red-500/10 ring-1 ring-red-500/30 p-4 flex items-center gap-3 text-sm">
        <div className="grid place-items-center h-9 w-9 rounded-full bg-red-500 text-white shrink-0">
          <XIcon />
        </div>
        <div>
          <div className="font-semibold text-red-600 dark:text-red-300">
            Delivery failed
          </div>
          <div className="text-fg-muted">
            We'll resend it or refund you to your original payment method.
            Contact support with your order ID if you haven't heard from us.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start">
      {TIMELINE_STEPS.map((step, i) => {
        const isComplete = i < activeIdx;
        const isActive = i === activeIdx;
        const isFuture = i > activeIdx;

        return (
          <Fragment key={step.key}>
            <div className="flex flex-col items-center gap-2 min-w-0 flex-1">
              <div
                className={`relative grid place-items-center h-10 w-10 rounded-full shrink-0 transition ${
                  isComplete
                    ? "bg-brand-green text-ink-950"
                    : isActive
                      ? "bg-brand-blue text-white ring-4 ring-brand-blue/25"
                      : "bg-surface text-fg-subtle ring-1 ring-line"
                }`}
              >
                {isComplete ? (
                  <CheckIcon />
                ) : isActive ? (
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 animate-ping" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                  </span>
                ) : (
                  <span className="text-xs font-semibold">{i + 1}</span>
                )}
              </div>
              <span
                className={`text-[11px] sm:text-xs font-semibold text-center px-1 ${
                  isFuture ? "text-fg-subtle" : "text-fg"
                }`}
              >
                {step.label}
              </span>
            </div>
            {i < TIMELINE_STEPS.length - 1 && (
              <div className="flex-1 h-10 grid place-items-center min-w-[20px]">
                <div
                  className={`h-px w-full transition ${
                    i < activeIdx ? "bg-brand-green" : "bg-line"
                  }`}
                />
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Small UI primitives                                                        */
/* -------------------------------------------------------------------------- */

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {label}
      </div>
      <div className="mt-1 text-fg">{value}</div>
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

function StatusBadge({
  status,
  large = false,
}: {
  status: OrderStatus;
  large?: boolean;
}) {
  const map: Record<
    OrderStatus,
    { label: string; ring: string; dot: string; text: string }
  > = {
    pending: {
      label: "Pending",
      ring: "ring-amber-500/40",
      dot: "bg-amber-500",
      text: "text-amber-600 dark:text-amber-300",
    },
    processing: {
      label: "Processing",
      ring: "ring-brand-blue/40",
      dot: "bg-brand-blue",
      text: "text-brand-blue dark:text-brand-blue-300",
    },
    completed: {
      label: "Delivered",
      ring: "ring-brand-green/40",
      dot: "bg-brand-green",
      text: "text-brand-green-700 dark:text-brand-green",
    },
    failed: {
      label: "Failed",
      ring: "ring-red-500/40",
      dot: "bg-red-500",
      text: "text-red-600 dark:text-red-400",
    },
  };
  const s = map[status];
  const size = large ? "px-3.5 py-2 text-sm" : "px-3 py-1.5 text-xs";
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full bg-surface ring-1 ${s.ring} ${s.text} ${size} font-semibold whitespace-nowrap`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2 7L6 11L12 3"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M3 3l8 8M11 3l-8 8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

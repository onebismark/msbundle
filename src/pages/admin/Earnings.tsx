import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  completedInPeriod,
  getEarningsByNetwork,
  getEarningsSummary,
  getTopEarningBundles,
  orderProfit,
  type BundleEarnings,
  type EarningsPeriod,
  type EarningsSummary,
  type NetworkEarnings,
  type Order,
} from "../../lib/orders";
import { getNetwork } from "../../lib/networks";
import { formatGHS, formatSignedGHS } from "../../lib/pricing";

const PERIODS: { value: EarningsPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

export function Earnings() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialPeriod = (searchParams.get("period") ?? "today") as EarningsPeriod;
  const [period, setPeriod] = useState<EarningsPeriod>(initialPeriod);

  const [data, setData] = useState<{
    summary: EarningsSummary;
    byNetwork: NetworkEarnings[];
    topBundles: BundleEarnings[];
    recentOrders: Order[];
  }>(() => ({
    summary: getEarningsSummary(period),
    byNetwork: getEarningsByNetwork(period),
    topBundles: getTopEarningBundles(period),
    recentOrders: completedInPeriod(period).slice(0, 10),
  }));

  // Persist period to URL
  useEffect(() => {
    setSearchParams(period === "today" ? {} : { period }, { replace: true });
  }, [period, setSearchParams]);

  // Refresh on period change + every 3s
  useEffect(() => {
    const refresh = () => {
      setData({
        summary: getEarningsSummary(period),
        byNetwork: getEarningsByNetwork(period),
        topBundles: getTopEarningBundles(period),
        recentOrders: completedInPeriod(period).slice(0, 10),
      });
    };
    refresh();
    const i = window.setInterval(refresh, 3000);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(i);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [period]);

  const { summary, byNetwork, topBundles, recentOrders } = data;
  const profitColor =
    summary.profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : summary.profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";

  return (
    <div className="max-w-6xl">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
          <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
          Earnings
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">
          Your earnings
        </h1>
        <p className="mt-2 text-sm text-fg-muted">
          Profit = selling price − supplier cost, calculated per completed
          order. The 3% Paystack fee is shown separately.
        </p>
      </div>

      {/* Period chips */}
      <div className="mt-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1.5 -mx-1 px-1">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            onClick={() => setPeriod(p.value)}
            className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition ${
              period === p.value
                ? "bg-fg text-page ring-1 ring-line-strong shadow-[0_4px_16px_-4px_rgba(0,0,0,0.25)]"
                : "bg-surface ring-1 ring-line text-fg-muted hover:text-fg hover:ring-line-strong"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Hero profit card */}
      <section className="mt-6 card-shadow rounded-2xl bg-card ring-1 ring-line p-6 overflow-hidden relative">
        <div className="pointer-events-none absolute -top-32 -right-20 h-[280px] w-[280px] rounded-full bg-brand-green/15 blur-[120px]" />
        <div className="relative">
          <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
            Profit · {PERIODS.find((p) => p.value === period)?.label}
          </div>
          <div className={`mt-2 text-4xl sm:text-5xl font-black tabular-nums tracking-tight ${profitColor}`}>
            {formatSignedGHS(summary.profit)}
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm">
            <span className="text-fg-muted">
              <span className="text-fg font-semibold tabular-nums">
                {summary.orders}
              </span>{" "}
              order{summary.orders === 1 ? "" : "s"}
            </span>
            {summary.orders > 0 && (
              <>
                <span className="text-fg-muted">
                  <span className="text-fg font-semibold tabular-nums">
                    {summary.avgMarginPct}%
                  </span>{" "}
                  avg margin
                </span>
                <span className="text-fg-muted">
                  <span className="text-fg font-semibold tabular-nums">
                    {formatGHS(summary.orders === 0 ? 0 : summary.profit / summary.orders)}
                  </span>{" "}
                  avg / order
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Money in/out cards */}
      <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MoneyCard
          label="Revenue"
          sublabel="Customer payments"
          value={formatGHS(summary.revenue)}
          icon={<CashIcon />}
        />
        <MoneyCard
          label="Net revenue"
          sublabel="After 3% fee"
          value={formatGHS(summary.netRevenue)}
          icon={<NetIcon />}
        />
        <MoneyCard
          label="Supplier cost"
          sublabel="Paid to wholesale"
          value={formatGHS(summary.cost)}
          icon={<TruckIcon />}
        />
        <MoneyCard
          label="Paystack fees"
          sublabel="Payment processing"
          value={formatGHS(summary.fees)}
          icon={<CardIcon />}
        />
      </div>

      {/* Network breakdown */}
      <section className="mt-8">
        <h2 className="text-base font-semibold text-fg mb-3">By network</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          {byNetwork.map((entry) => (
            <NetworkCard key={entry.network} entry={entry} />
          ))}
        </div>
      </section>

      {/* Top earning bundles */}
      <section className="mt-8 card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
        <header className="px-5 py-4 border-b border-line">
          <h2 className="text-base font-semibold text-fg">Top earning bundles</h2>
          <p className="text-xs text-fg-subtle mt-0.5">
            Grouped by network and size, sorted by total profit.
          </p>
        </header>
        {topBundles.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-fg-muted">
            No completed orders in this period.
          </div>
        ) : (
          <>
            {/* Desktop */}
            <table className="hidden md:table w-full">
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-fg-subtle border-b border-line">
                  <th className="px-5 py-3">Bundle</th>
                  <th className="px-5 py-3 text-right">Orders</th>
                  <th className="px-5 py-3 text-right">Revenue</th>
                  <th className="px-5 py-3 text-right">Cost</th>
                  <th className="px-5 py-3 text-right">Profit</th>
                  <th className="px-5 py-3 text-right">Margin</th>
                </tr>
              </thead>
              <tbody>
                {topBundles.map((b, i) => (
                  <BundleEarningsRow key={`${b.network}-${b.planSize}-${i}`} bundle={b} />
                ))}
              </tbody>
            </table>
            {/* Mobile */}
            <ul className="md:hidden divide-y divide-line">
              {topBundles.map((b, i) => (
                <BundleEarningsMobile key={`${b.network}-${b.planSize}-${i}`} bundle={b} />
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Recent completed orders */}
      <section className="mt-8 card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
        <header className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div>
            <h2 className="text-base font-semibold text-fg">Recent earnings</h2>
            <p className="text-xs text-fg-subtle mt-0.5">
              Each completed order in this period.
            </p>
          </div>
          <Link
            to="/admin/orders?status=completed"
            className="text-xs font-semibold text-brand-green-600 dark:text-brand-green hover:underline"
          >
            View all →
          </Link>
        </header>
        {recentOrders.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-fg-muted">
            No completed orders in this period.
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {recentOrders.map((o) => (
              <RecentEarningsRow key={o.id} order={o} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sub-components                                                             */
/* -------------------------------------------------------------------------- */

function MoneyCard({
  label,
  sublabel,
  value,
  icon,
}: {
  label: string;
  sublabel: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="card-shadow rounded-2xl bg-card ring-1 ring-line p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
          {label}
        </span>
        <span className="grid place-items-center h-7 w-7 rounded-lg bg-surface text-fg-subtle">
          {icon}
        </span>
      </div>
      <div className="mt-3 text-xl sm:text-2xl font-bold text-fg tabular-nums tracking-tight">
        {value}
      </div>
      <div className="text-[11px] text-fg-subtle mt-0.5">{sublabel}</div>
    </div>
  );
}

function NetworkCard({ entry }: { entry: NetworkEarnings }) {
  const net = getNetwork(entry.network);
  const s = entry.summary;
  const profitColor =
    s.profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : s.profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";
  return (
    <div className="card-shadow rounded-2xl bg-card ring-1 ring-line p-5">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-0.5 rounded-md ${net.badgeBg} ${net.badgeText}`}
        >
          {net.name}
        </span>
        <span className="text-xs text-fg-subtle tabular-nums">
          {s.orders} order{s.orders === 1 ? "" : "s"}
        </span>
      </div>
      <div className={`mt-4 text-2xl font-bold tabular-nums tracking-tight ${profitColor}`}>
        {formatSignedGHS(s.profit)}
      </div>
      <div className="text-xs text-fg-subtle mt-0.5">
        {s.avgMarginPct}% avg margin
      </div>
      <div className="mt-4 pt-4 border-t border-line space-y-1.5 text-xs">
        <Row label="Revenue (net)" value={formatGHS(s.netRevenue)} />
        <Row label="Supplier cost" value={formatGHS(s.cost)} subtle />
      </div>
    </div>
  );
}

function BundleEarningsRow({ bundle }: { bundle: BundleEarnings }) {
  const net = getNetwork(bundle.network);
  const profitColor =
    bundle.profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : bundle.profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";
  return (
    <tr className="border-b border-line last:border-b-0 hover:bg-surface transition">
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded ${net.badgeBg} ${net.badgeText}`}
          >
            {net.name}
          </span>
          <span className="font-semibold text-fg tabular-nums">
            {bundle.planSize}
          </span>
          <span className="text-xs text-fg-subtle">· {bundle.validity}</span>
        </div>
      </td>
      <td className="px-5 py-3.5 text-right tabular-nums text-fg">
        {bundle.orders}
      </td>
      <td className="px-5 py-3.5 text-right tabular-nums text-fg-muted">
        {formatGHS(bundle.revenue)}
      </td>
      <td className="px-5 py-3.5 text-right tabular-nums text-fg-muted">
        {formatGHS(bundle.cost)}
      </td>
      <td className={`px-5 py-3.5 text-right tabular-nums font-bold ${profitColor}`}>
        {formatSignedGHS(bundle.profit)}
      </td>
      <td className="px-5 py-3.5 text-right tabular-nums text-fg-subtle">
        {bundle.avgMarginPct}%
      </td>
    </tr>
  );
}

function BundleEarningsMobile({ bundle }: { bundle: BundleEarnings }) {
  const net = getNetwork(bundle.network);
  const profitColor =
    bundle.profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : bundle.profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";
  return (
    <li className="px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded ${net.badgeBg} ${net.badgeText}`}
            >
              {net.name}
            </span>
            <span className="font-semibold text-fg tabular-nums">
              {bundle.planSize}
            </span>
          </div>
          <div className="text-xs text-fg-subtle mt-0.5">
            {bundle.orders} order{bundle.orders === 1 ? "" : "s"} · {bundle.avgMarginPct}% margin
          </div>
        </div>
        <div className={`text-right tabular-nums ${profitColor}`}>
          <div className="font-bold">{formatSignedGHS(bundle.profit)}</div>
          <div className="text-[10px] text-fg-subtle font-normal">profit</div>
        </div>
      </div>
    </li>
  );
}

function RecentEarningsRow({ order }: { order: Order }) {
  const net = getNetwork(order.network);
  const profit = orderProfit(order);
  const profitColor =
    profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";
  return (
    <li>
      <Link
        to={`/admin/orders/${order.id}`}
        className="block px-5 py-3.5 hover:bg-surface transition"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 flex items-center gap-3">
            <span
              className={`inline-flex shrink-0 text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded ${net.badgeBg} ${net.badgeText}`}
            >
              {net.name}
            </span>
            <div className="min-w-0">
              <div className="font-mono text-sm text-fg truncate">
                {order.id}
              </div>
              <div className="text-xs text-fg-subtle truncate">
                {order.planSize} · {relativeTime(order.createdAt)}
              </div>
            </div>
          </div>
          <div className={`text-right shrink-0 tabular-nums ${profitColor}`}>
            <div className="font-bold text-sm">{formatSignedGHS(profit)}</div>
            <div className="text-[10px] text-fg-subtle font-normal">
              on {formatGHS(order.basePrice)}
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
}

function Row({
  label,
  value,
  subtle = false,
}: {
  label: string;
  value: string;
  subtle?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={subtle ? "text-fg-subtle" : "text-fg-muted"}>
        {label}
      </span>
      <span className={`tabular-nums ${subtle ? "text-fg-subtle" : "text-fg"}`}>
        {value}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Helpers + icons                                                            */
/* -------------------------------------------------------------------------- */

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

function CashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect x="1.5" y="3.5" width="11" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="7" cy="7" r="1.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function NetIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M1 11l4-4 3 3 5-5M9 5h4v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M1 9V3.5h7V9M8 6h3l2 2v1h-5M1 9h7M8 9h5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="3.5" cy="10.5" r="1.2" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="10.5" cy="10.5" r="1.2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect x="1.5" y="3" width="11" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M1.5 6h11" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

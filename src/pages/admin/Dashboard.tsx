import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  getOrderStats,
  getOrders,
  type OrderStats,
  type Order,
} from "../../lib/orders";
import { getNetwork } from "../../lib/networks";
import { formatGHS } from "../../lib/pricing";

export function Dashboard() {
  const [stats, setStats] = useState<OrderStats>(() => getOrderStats());
  const [orders, setOrders] = useState<Order[]>(() => getOrders());

  useEffect(() => {
    const refresh = () => {
      setStats(getOrderStats());
      setOrders(getOrders());
    };
    const i = window.setInterval(refresh, 3000);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(i);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const recentOrders = useMemo(() => orders.slice(0, 8), [orders]);
  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status === "pending").slice(0, 5),
    [orders],
  );

  return (
    <div className="max-w-6xl">
      <PageHeader
        eyebrow="Dashboard"
        title={`Welcome back${stats.pending > 0 ? "" : "."}${
          stats.pending > 0 ? `, you have ${stats.pending} pending.` : ""
        }`}
        description="A snapshot of orders, revenue and what needs your attention."
      />

      {/* Stat cards */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          label="Pending"
          value={stats.pending.toString()}
          tone="amber"
          icon={<ClockIcon />}
          href="/admin/orders?status=pending"
        />
        <StatCard
          label="Processing"
          value={stats.processing.toString()}
          tone="blue"
          icon={<LoaderIcon />}
          href="/admin/orders?status=processing"
        />
        <StatCard
          label="Orders today"
          value={stats.ordersToday.toString()}
          subValue={`${stats.ordersTotal} all-time`}
          tone="blue"
          icon={<TrendingIcon />}
        />
        <StatCard
          label="Revenue today"
          value={formatGHS(stats.revenueToday)}
          subValue={`${formatGHS(stats.revenueAll)} all-time`}
          tone="blue"
          icon={<CashIcon />}
        />
        <StatCard
          label="Earnings today"
          value={formatGHS(stats.earningsToday)}
          subValue={`profit on completed orders`}
          tone="green"
          icon={<TrendingIcon />}
          href="/admin/earnings?period=today"
        />
        <StatCard
          label="Earnings all-time"
          value={formatGHS(stats.earningsAll)}
          subValue={`across ${stats.completed} completed`}
          tone="green"
          icon={<CashIcon />}
          href="/admin/earnings?period=all"
        />
      </div>

      {/* Two-column layout */}
      <div className="mt-8 grid lg:grid-cols-[1.3fr_1fr] gap-5">
        {/* Pending queue */}
        <section className="card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          <header className="flex items-center justify-between px-5 py-4 border-b border-line">
            <div>
              <h2 className="text-base font-semibold text-fg">
                Needs your attention
              </h2>
              <p className="text-xs text-fg-subtle mt-0.5">
                {pendingOrders.length === 0
                  ? "Nothing pending — you're caught up."
                  : `${pendingOrders.length} pending order${pendingOrders.length === 1 ? "" : "s"}`}
              </p>
            </div>
            <Link
              to="/admin/orders?status=pending"
              className="text-xs font-semibold text-brand-green-600 dark:text-brand-green hover:underline"
            >
              View all →
            </Link>
          </header>

          {pendingOrders.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <div className="grid place-items-center h-12 w-12 rounded-full bg-brand-green/12 text-brand-green mx-auto">
                <CheckIcon />
              </div>
              <p className="mt-3 text-sm text-fg-muted">
                All caught up. New orders will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {pendingOrders.map((o) => (
                <PendingRow key={o.id} order={o} />
              ))}
            </ul>
          )}
        </section>

        {/* Status mix card */}
        <section className="card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          <header className="px-5 py-4 border-b border-line">
            <h2 className="text-base font-semibold text-fg">Status mix</h2>
            <p className="text-xs text-fg-subtle mt-0.5">
              All-time breakdown across {stats.ordersTotal} orders.
            </p>
          </header>

          <div className="p-5">
            <StatusBar stats={stats} />

            <ul className="mt-5 space-y-2.5 text-sm">
              <StatusRow
                label="Pending"
                count={stats.pending}
                total={stats.ordersTotal}
                dot="bg-amber-500"
              />
              <StatusRow
                label="Processing"
                count={stats.processing}
                total={stats.ordersTotal}
                dot="bg-brand-blue"
              />
              <StatusRow
                label="Completed"
                count={stats.completed}
                total={stats.ordersTotal}
                dot="bg-brand-green"
              />
              <StatusRow
                label="Failed"
                count={stats.failed}
                total={stats.ordersTotal}
                dot="bg-red-500"
              />
            </ul>

            {stats.avgOrderValue > 0 && (
              <div className="mt-5 pt-5 border-t border-line flex items-center justify-between text-sm">
                <span className="text-fg-muted">Avg order value</span>
                <span className="font-bold text-fg tabular-nums">
                  {formatGHS(stats.avgOrderValue)}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Recent activity */}
      <section className="mt-8 card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
        <header className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h2 className="text-base font-semibold text-fg">Recent orders</h2>
          <Link
            to="/admin/orders"
            className="text-xs font-semibold text-brand-green-600 dark:text-brand-green hover:underline"
          >
            View all →
          </Link>
        </header>
        {recentOrders.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-fg-muted">
            No orders yet. Bundles bought on the site will show up here in real
            time.
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {recentOrders.map((o) => (
              <RecentRow key={o.id} order={o} />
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

function PageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
        <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
        {eyebrow}
      </div>
      <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">
        {title}
      </h1>
      {description && (
        <p className="mt-2 text-sm text-fg-muted max-w-2xl">{description}</p>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  subValue,
  tone,
  icon,
  href,
}: {
  label: string;
  value: string;
  subValue?: string;
  tone: "amber" | "blue" | "green";
  icon: React.ReactNode;
  href?: string;
}) {
  const toneRing = {
    amber: "ring-amber-500/20",
    blue: "ring-brand-blue/20",
    green: "ring-brand-green/20",
  }[tone];
  const toneText = {
    amber: "text-amber-600 dark:text-amber-400",
    blue: "text-brand-blue dark:text-brand-blue-300",
    green: "text-brand-green-600 dark:text-brand-green",
  }[tone];
  const toneBg = {
    amber: "bg-amber-500/10",
    blue: "bg-brand-blue/10",
    green: "bg-brand-green/10",
  }[tone];

  const content = (
    <div
      className={`card-shadow rounded-2xl bg-card ring-1 ring-line ${toneRing} p-4 sm:p-5 transition-all ${
        href
          ? "hover:-translate-y-0.5 hover:shadow-[0_18px_50px_-18px_rgba(30,91,255,0.3)] cursor-pointer"
          : ""
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
          {label}
        </div>
        <span
          className={`grid place-items-center h-7 w-7 rounded-lg ${toneBg} ${toneText}`}
        >
          {icon}
        </span>
      </div>
      <div className="mt-3 text-2xl sm:text-3xl font-bold text-fg tabular-nums tracking-tight">
        {value}
      </div>
      {subValue && (
        <div className="text-xs text-fg-subtle mt-1 tabular-nums">{subValue}</div>
      )}
    </div>
  );

  return href ? <Link to={href}>{content}</Link> : content;
}

function StatusBar({ stats }: { stats: OrderStats }) {
  const total = stats.ordersTotal || 1;
  const segments = [
    { count: stats.pending, color: "bg-amber-500" },
    { count: stats.processing, color: "bg-brand-blue" },
    { count: stats.completed, color: "bg-brand-green" },
    { count: stats.failed, color: "bg-red-500" },
  ];
  return (
    <div className="h-2 rounded-full bg-surface overflow-hidden flex">
      {segments.map((s, i) => (
        <div
          key={i}
          className={`${s.color} transition-all`}
          style={{ width: `${(s.count / total) * 100}%` }}
        />
      ))}
    </div>
  );
}

function StatusRow({
  label,
  count,
  total,
  dot,
}: {
  label: string;
  count: number;
  total: number;
  dot: string;
}) {
  const pct = total === 0 ? 0 : Math.round((count / total) * 100);
  return (
    <li className="flex items-center justify-between">
      <span className="inline-flex items-center gap-2 text-fg">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {label}
      </span>
      <span className="text-fg-subtle tabular-nums">
        <span className="text-fg font-semibold">{count}</span>
        <span className="text-fg-subtle"> ({pct}%)</span>
      </span>
    </li>
  );
}

function PendingRow({ order }: { order: Order }) {
  const net = getNetwork(order.network);
  return (
    <li>
      <Link
        to={`/admin/orders/${order.id}`}
        className="block px-5 py-4 hover:bg-surface transition"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded ${net.badgeBg} ${net.badgeText}`}
              >
                {net.name}
              </span>
              <span className="font-mono text-sm text-fg">{order.id}</span>
            </div>
            <div className="mt-1 text-xs text-fg-subtle">
              {order.planSize} · {order.phone} · {formatGHS(order.total)}
            </div>
          </div>
          <span className="text-xs text-fg-subtle whitespace-nowrap">
            {relativeTime(order.createdAt)}
          </span>
        </div>
      </Link>
    </li>
  );
}

function RecentRow({ order }: { order: Order }) {
  const net = getNetwork(order.network);
  const statusTone = {
    pending: "text-amber-600 dark:text-amber-300",
    processing: "text-brand-blue dark:text-brand-blue-300",
    completed: "text-brand-green-600 dark:text-brand-green",
    failed: "text-red-600 dark:text-red-400",
  }[order.status];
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
                {order.planSize} · {order.phone}
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-semibold text-fg tabular-nums text-sm">
              {formatGHS(order.total)}
            </div>
            <div className={`text-[11px] font-semibold capitalize ${statusTone}`}>
              {order.status}
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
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

function ClockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M7 4v3l2 1.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LoaderIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 1.5v2M7 10.5v2M1.5 7h2M10.5 7h2M3 3l1.5 1.5M9.5 9.5L11 11M3 11l1.5-1.5M9.5 4.5L11 3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TrendingIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M1 11l4-4 3 3 5-5M9 5h4v4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect
        x="1.5"
        y="3.5"
        width="11"
        height="7"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="7" cy="7" r="1.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M3 8L6.5 11.5L13 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

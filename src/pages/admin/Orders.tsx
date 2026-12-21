import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  filterOrders,
  type Order,
  type OrderFilter,
  type OrderStatus,
} from "../../lib/orders";
import { getNetwork, NETWORKS, type NetworkCode } from "../../lib/networks";
import { formatGHS } from "../../lib/pricing";
import { CreateOrderModal } from "../../components/admin/CreateOrderModal";

type SinceFilter = "today" | "week" | "month" | "all";

const STATUSES: { value: OrderStatus | "all"; label: string; dot?: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending", dot: "bg-amber-500" },
  { value: "processing", label: "Processing", dot: "bg-brand-blue" },
  { value: "completed", label: "Delivered", dot: "bg-brand-green" },
  { value: "failed", label: "Failed", dot: "bg-red-500" },
];

const SINCE: { value: SinceFilter; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Last 7 days" },
  { value: "month", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

export function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialStatus = (searchParams.get("status") ?? "all") as
    | OrderStatus
    | "all";
  const initialNetwork = (searchParams.get("network") ?? "all") as
    | NetworkCode
    | "all";
  const initialSince = (searchParams.get("since") ?? "all") as SinceFilter;
  const initialSearch = searchParams.get("q") ?? "";

  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState<OrderStatus | "all">(initialStatus);
  const [network, setNetwork] = useState<NetworkCode | "all">(initialNetwork);
  const [since, setSince] = useState<SinceFilter>(initialSince);
  const [orders, setOrders] = useState<Order[]>([]);
  const [creating, setCreating] = useState(false);

  // Sync filters → URL
  useEffect(() => {
    const params: Record<string, string> = {};
    if (status !== "all") params.status = status;
    if (network !== "all") params.network = network;
    if (since !== "all") params.since = since;
    if (search) params.q = search;
    setSearchParams(params, { replace: true });
  }, [status, network, since, search, setSearchParams]);

  // Recompute results when filters or stored orders change
  useEffect(() => {
    const refresh = () => {
      const filters: OrderFilter = {
        status,
        network,
        since,
        search,
      };
      setOrders(filterOrders(filters));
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
  }, [status, network, since, search]);

  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status === "completed")
        .reduce((sum, o) => sum + o.total, 0),
    [orders],
  );

  const hasFilters =
    status !== "all" || network !== "all" || since !== "all" || !!search;

  return (
    <div className="max-w-6xl">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
            <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
            Orders
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">
            All orders
          </h1>
          <p className="mt-2 text-sm text-fg-muted">
            {orders.length} order{orders.length === 1 ? "" : "s"}
            {orders.length > 0 && (
              <>
                {" "}
                · {formatGHS(totalRevenue)} delivered revenue in current view
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setStatus("all");
                setNetwork("all");
                setSince("all");
                setSearch("");
              }}
              className="text-xs font-semibold text-fg-muted hover:text-fg transition inline-flex items-center gap-1"
            >
              <CloseIcon /> Clear filters
            </button>
          )}
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition shadow-[0_8px_24px_-8px_rgba(30,215,96,0.4)]"
          >
            <PlusIcon />
            Create order
          </button>
        </div>
      </div>

      {/* Create order modal */}
      {creating && (
        <CreateOrderModal
          onClose={() => setCreating(false)}
          onCreated={(order) => {
            setCreating(false);
            navigate(`/admin/orders/${order.id}`);
          }}
        />
      )}

      {/* Search + filter bar */}
      <div className="mt-6 space-y-3">
        <div className="flex items-center rounded-2xl bg-card ring-1 ring-line focus-within:ring-line-strong transition">
          <span className="pl-4 pr-2 text-fg-subtle">
            <SearchIcon />
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order ID or phone…"
            className="flex-1 bg-transparent py-3 pr-4 text-sm text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="pr-3 text-fg-subtle hover:text-fg transition"
            >
              <CloseIcon />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status chips */}
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map((s) => {
              const active = status === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setStatus(s.value)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    active
                      ? "bg-fg text-page ring-1 ring-line-strong"
                      : "bg-surface ring-1 ring-line text-fg-muted hover:text-fg"
                  }`}
                >
                  {s.dot && <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />}
                  {s.label}
                </button>
              );
            })}
          </div>

          <div className="h-5 w-px bg-line mx-1 hidden sm:block" />

          {/* Network chips */}
          <div className="flex flex-wrap gap-1.5">
            <FilterPill
              label="All networks"
              active={network === "all"}
              onClick={() => setNetwork("all")}
            />
            {NETWORKS.map((n) => (
              <FilterPill
                key={n.code}
                label={n.name}
                active={network === n.code}
                onClick={() => setNetwork(n.code)}
              />
            ))}
          </div>

          <div className="h-5 w-px bg-line mx-1 hidden sm:block" />

          {/* Date filter */}
          <select
            value={since}
            onChange={(e) => setSince(e.target.value as SinceFilter)}
            className="bg-surface ring-1 ring-line rounded-full px-3 py-1.5 text-xs font-semibold text-fg hover:ring-line-strong transition focus:outline-none focus:ring-brand-blue/60 cursor-pointer"
          >
            {SINCE.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results table */}
      <div className="mt-6 card-shadow rounded-2xl bg-card ring-1 ring-line overflow-hidden">
        {orders.length === 0 ? (
          <div className="px-5 py-20 text-center">
            <div className="grid place-items-center h-12 w-12 rounded-full bg-surface text-fg-subtle mx-auto">
              <InboxIcon />
            </div>
            <p className="mt-4 text-sm text-fg">No orders match these filters.</p>
            <p className="mt-1 text-xs text-fg-subtle">
              Try clearing filters or check back when new orders come in.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden md:table w-full">
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase tracking-wider text-fg-subtle border-b border-line">
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Network</th>
                  <th className="px-5 py-3">Bundle</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Placed</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <OrderRow key={o.id} order={o} />
                ))}
              </tbody>
            </table>

            {/* Mobile list */}
            <ul className="md:hidden divide-y divide-line">
              {orders.map((o) => (
                <OrderMobileRow key={o.id} order={o} />
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Rows                                                                       */
/* -------------------------------------------------------------------------- */

function OrderRow({ order }: { order: Order }) {
  const net = getNetwork(order.network);
  return (
    <tr className="border-b border-line last:border-b-0 hover:bg-surface transition">
      <td className="px-5 py-4">
        <Link
          to={`/admin/orders/${order.id}`}
          className="font-mono text-sm text-fg hover:text-brand-green-600 dark:hover:text-brand-green transition"
        >
          {order.id}
        </Link>
      </td>
      <td className="px-5 py-4">
        <span
          className={`inline-flex text-[10px] font-bold tracking-[0.12em] uppercase px-2 py-0.5 rounded ${net.badgeBg} ${net.badgeText}`}
        >
          {net.name}
        </span>
      </td>
      <td className="px-5 py-4 text-sm text-fg">
        <div className="font-semibold tabular-nums">{order.planSize}</div>
        <div className="text-xs text-fg-subtle">{order.validity}</div>
      </td>
      <td className="px-5 py-4 text-sm text-fg-muted font-mono">
        {order.phone}
      </td>
      <td className="px-5 py-4 text-right tabular-nums">
        <div className="font-semibold text-fg">{formatGHS(order.total)}</div>
      </td>
      <td className="px-5 py-4">
        <StatusPill status={order.status} />
      </td>
      <td className="px-5 py-4 text-right text-xs text-fg-subtle whitespace-nowrap">
        {relativeTime(order.createdAt)}
      </td>
    </tr>
  );
}

function OrderMobileRow({ order }: { order: Order }) {
  const net = getNetwork(order.network);
  return (
    <li>
      <Link
        to={`/admin/orders/${order.id}`}
        className="block px-4 py-4 hover:bg-surface transition"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-0.5 rounded ${net.badgeBg} ${net.badgeText}`}
              >
                {net.name}
              </span>
              <span className="font-mono text-sm text-fg">{order.id}</span>
            </div>
            <div className="mt-1.5 text-xs text-fg-subtle truncate">
              {order.planSize} · {order.phone} · {relativeTime(order.createdAt)}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-semibold text-fg text-sm tabular-nums">
              {formatGHS(order.total)}
            </div>
            <div className="mt-1">
              <StatusPill status={order.status} small />
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
}

function StatusPill({
  status,
  small = false,
}: {
  status: OrderStatus;
  small?: boolean;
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
  const size = small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ring-1 bg-surface ${s.ring} ${s.text} ${size} font-semibold whitespace-nowrap`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function FilterPill({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
        active
          ? "bg-fg text-page ring-1 ring-line-strong"
          : "bg-surface ring-1 ring-line text-fg-muted hover:text-fg"
      }`}
    >
      {label}
    </button>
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

function PlusIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 2v10M2 7h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M10.5 10.5L14 14"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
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

function InboxIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path
        d="M2 11l2.5-7h11L18 11M2 11v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5M2 11h4l1.5 2h5L14 11h4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

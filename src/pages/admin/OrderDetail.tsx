import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  deleteOrder,
  findOrder,
  formatPhoneDisplay,
  isValidGhanaPhone,
  type Order,
  type OrderStatus,
  updateOrderNote,
  updateOrderPhone,
  updateOrderStatus,
  retryOrder,
  refundOrder,
  refreshOrder,
} from "../../lib/orders";
import { getNetwork } from "../../lib/networks";
import {
  FEE_PERCENT_LABEL,
  calculateMargin,
  calculateProfit,
  formatGHS,
  formatSignedGHS,
} from "../../lib/pricing";
import { CopyButton } from "../../components/admin/CopyButton";

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<Order | undefined>(() =>
    id ? findOrder(id) : undefined,
  );
  const [noteDraft, setNoteDraft] = useState(order?.adminNote ?? "");
  const [noteSaved, setNoteSaved] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Re-fetch on focus / storage events / every 3s so admin sees fresh data
  useEffect(() => {
    if (!id) return;
    const refresh = () => {
      const fresh = findOrder(id);
      if (fresh) setOrder(fresh);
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
  }, [id]);

  // When the order changes (via re-fetch), update the note draft if untouched
  useEffect(() => {
    if (order) setNoteDraft(order.adminNote ?? "");
  }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  if (!id) return null;

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto py-20 text-center">
        <div className="text-2xl font-bold text-fg">Order not found</div>
        <p className="mt-2 text-sm text-fg-muted">
          We couldn't find an order with ID{" "}
          <span className="font-mono text-fg">{id}</span>.
        </p>
        <Link
          to="/admin/orders"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green-600 dark:text-brand-green hover:underline"
        >
          <ArrowLeftIcon /> Back to all orders
        </Link>
      </div>
    );
  }

  const net = getNetwork(order.network);

  const run = async (fn: () => Promise<Order | null>, ok: string) => {
    try {
      const updated = await fn();
      if (updated) {
        setOrder(updated);
        showToast(ok);
      }
      return updated;
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Something went wrong");
      return null;
    }
  };

  const handleStatusChange = (newStatus: OrderStatus) => {
    if (newStatus === order.status) return;
    void run(() => updateOrderStatus(order.id, newStatus), `Status changed to ${capitalize(newStatus)}`);
  };

  const handleSaveNote = async () => {
    const updated = await run(() => updateOrderNote(order.id, noteDraft), "Note saved");
    if (updated) {
      setNoteSaved(true);
      setTimeout(() => setNoteSaved(false), 1600);
    }
  };

  const handleSavePhone = (newPhone: string) => {
    void run(() => updateOrderPhone(order.id, newPhone), "Recipient number updated");
  };

  const handleRetry = async (supplier?: "datahub" | "moolre") => {
    setBusyAction(supplier ?? "retry");
    await run(() => retryOrder(order.id, supplier), "Sent to supplier");
    setBusyAction(null);
  };
  const handleRefund = async () => {
    if (!window.confirm(`Refund ${order.id} to the customer through Paystack?`)) return;
    setBusyAction("refund");
    await run(() => refundOrder(order.id), "Refund started on Paystack");
    setBusyAction(null);
  };
  const handleCheck = async () => {
    setBusyAction("check");
    await run(() => refreshOrder(order.id), "Status refreshed");
    setBusyAction(null);
  };

  const handleDelete = async () => {
    try {
      await deleteOrder(order.id);
      navigate("/admin/orders");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Couldn't delete");
    }
  };

  const fullCopyText = buildFullCopy(order, net.name);

  return (
    <div className="max-w-5xl">
      {/* Toast */}
      <Toast message={toast} />

      <Link
        to="/admin/orders"
        className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg transition"
      >
        <ArrowLeftIcon /> Back to orders
      </Link>

      {/* Header */}
      <div className="mt-4 flex items-start justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-0.5 rounded-md ${net.badgeBg} ${net.badgeText}`}
            >
              {net.name}
            </span>
            <StatusPill status={order.status} />
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl font-bold text-fg tracking-tight font-mono">
            {order.id}
          </h1>
          <p className="mt-2 text-sm text-fg-muted">
            Placed {relativeTime(order.createdAt)}
            {order.updatedAt && order.updatedAt !== order.createdAt && (
              <> · Updated {relativeTime(order.updatedAt)}</>
            )}
          </p>
        </div>

        <CopyButton
          value={fullCopyText}
          label="Copy full details"
          variant="button"
        />
      </div>

      {/* Workflow action panel — the centerpiece of this page */}
      <ActionPanel
        status={order.status}
        onStatusChange={handleStatusChange}
      />

      {/* Two-column layout */}
      <div className="mt-6 grid lg:grid-cols-[1.4fr,1fr] gap-5">
        <div className="space-y-5">
          {/* Recipient with edit phone */}
          <RecipientCard order={order} onSavePhone={handleSavePhone} />

          {/* Bundle */}
          <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
            <header className="px-5 py-4 border-b border-line">
              <h2 className="text-base font-semibold text-fg">Bundle</h2>
            </header>
            <dl className="p-5 grid sm:grid-cols-2 gap-4">
              <Field label="Network">
                <span
                  className={`inline-flex text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-0.5 rounded-md ${net.badgeBg} ${net.badgeText}`}
                >
                  {net.name}
                </span>
              </Field>
              <Field label="Size">
                <div className="text-lg font-bold text-fg tabular-nums">
                  {order.planSize}
                </div>
              </Field>
              <Field label="Validity">
                <div className="text-fg">{order.validity}</div>
              </Field>
              <Field label="Delivery instructions">
                <div className="text-fg-muted text-sm">
                  Send {order.planSize} {net.name} to{" "}
                  <span className="font-mono text-fg">{order.phone}</span>
                </div>
              </Field>
            </dl>
          </section>

          {/* Payment + earnings */}
          <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
            <header className="px-5 py-4 border-b border-line">
              <h2 className="text-base font-semibold text-fg">
                Payment &amp; earnings
              </h2>
            </header>
            <div className="p-5 space-y-3">
              <div className="rounded-xl bg-summary ring-1 ring-line p-4 space-y-2 text-sm">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Customer paid
                </div>
                <Row label="Bundle subtotal" value={formatGHS(order.basePrice)} />
                <Row
                  label={`Service fee (${FEE_PERCENT_LABEL})`}
                  value={formatGHS(order.fee)}
                  subtle
                />
                <div className="border-t border-line my-1" />
                <Row label="Total paid" value={formatGHS(order.total)} bold />
              </div>

              {order.supplierPrice != null ? (
                <EarningsBlock
                  supplierPrice={order.supplierPrice}
                  basePrice={order.basePrice}
                />
              ) : (
                <div className="rounded-xl bg-summary ring-1 ring-line p-4 text-xs text-fg-subtle">
                  This order was placed before supplier-cost tracking was
                  enabled, so its profit can't be calculated.
                </div>
              )}

              {order.paystackRef && (
                <div className="rounded-xl bg-summary ring-1 ring-line p-4 space-y-2 text-sm">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
                    Paystack
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-fg-muted text-xs">Reference</div>
                      <div className="font-mono text-fg text-sm break-all">
                        {order.paystackRef}
                      </div>
                    </div>
                    <CopyButton value={order.paystackRef} label="Copy ref" />
                  </div>
                  {order.paidAt && (
                    <div className="text-xs text-fg-subtle">
                      Paid at{" "}
                      {new Date(order.paidAt).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  )}
                  <a
                    href={`https://dashboard.paystack.com/#/transactions/${order.paystackRef}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-green-600 dark:text-brand-green hover:underline"
                  >
                    View on Paystack dashboard ↗
                  </a>
                </div>
              )}

              {!order.paystackRef && (
                <p className="text-xs text-fg-subtle">
                  This order was saved without a Paystack payment (manual entry).
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-5">
          {/* Admin notes */}
          <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
            <header className="px-5 py-4 border-b border-line">
              <h2 className="text-base font-semibold text-fg">Admin note</h2>
              <p className="text-xs text-fg-subtle mt-0.5">
                Internal-only. Customers never see this.
              </p>
            </header>
            <div className="p-5">
              <textarea
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Anything to flag about this order…"
                rows={5}
                className="w-full rounded-xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 focus:bg-surface-hover px-4 py-3 text-sm text-fg placeholder:text-fg-subtle resize-y focus:outline-none transition"
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <span
                  className={`text-xs font-semibold transition ${
                    noteSaved
                      ? "text-brand-green-600 dark:text-brand-green opacity-100"
                      : "opacity-0"
                  }`}
                >
                  Note saved ✓
                </span>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={noteDraft === (order.adminNote ?? "")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 disabled:from-surface-hover disabled:to-surface-hover disabled:text-fg-subtle disabled:cursor-not-allowed transition"
                >
                  Save note
                </button>
              </div>
            </div>
          </section>

          {/* History */}
          <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
            <header className="px-5 py-4 border-b border-line">
              <h2 className="text-base font-semibold text-fg">History</h2>
              <p className="text-xs text-fg-subtle mt-0.5">
                Every status change is logged here.
              </p>
            </header>
            <div className="p-5">
              <HistoryLog order={order} />
            </div>
          </section>

          {/* Delivery (supplier API) */}
          <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
            <header className="px-5 py-4 border-b border-line">
              <h2 className="text-base font-semibold text-fg">Delivery</h2>
              <p className="text-xs text-fg-muted mt-0.5">
                {order.refunded ? "Refunded to the customer." : "Automatic delivery through your supplier API."}
              </p>
            </header>
            <dl className="p-5 space-y-2 text-sm">
              <InfoRow label="Supplier" value={order.supplier ?? "—"} />
              <InfoRow label="Supplier ref" value={order.supplierRef ?? "—"} />
              <InfoRow label="Supplier status" value={order.supplierStatus ?? "—"} />
              <InfoRow label="Attempts" value={String(order.attempts ?? 0)} />
              {order.supplierMessage && (
                <p className="text-xs text-fg-muted pt-1 break-words">{order.supplierMessage}</p>
              )}
              {order.sentAt && order.deliveredAt && (
                <InfoRow label="Delivered in" value={`${Math.max(0, Math.round((Date.parse(order.deliveredAt) - Date.parse(order.sentAt)) / 1000))}s`} />
              )}
              {(order.attemptLog?.length ?? 0) > 0 && (
                <ul className="pt-2 space-y-1 text-xs text-fg-muted">
                  {order.attemptLog!.map((a, i) => (
                    <li key={i} className="break-words">
                      {new Date(a.at).toLocaleTimeString()} · <span className="font-mono">{a.supplier}</span> · {a.result}
                      {a.message ? ` — ${a.message}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </dl>
            <div className="px-5 pb-5 flex flex-wrap gap-2">
              {order.status === "processing" && (
                <button type="button" disabled={!!busyAction} onClick={handleCheck}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line hover:bg-surface-hover disabled:opacity-50">
                  {busyAction === "check" ? "Checking…" : "Check status now"}
                </button>
              )}
              {(order.status === "pending" || order.status === "failed") && !order.refunded && (
                <>
                  <button type="button" disabled={!!busyAction} onClick={() => handleRetry()}
                    className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green disabled:opacity-50">
                    {busyAction === "retry" ? "Sending…" : order.status === "failed" ? "Retry (best supplier)" : "Send (best supplier)"}
                  </button>
                  <button type="button" disabled={!!busyAction} onClick={() => handleRetry("datahub")}
                    className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line disabled:opacity-50">
                    {busyAction === "datahub" ? "Sending…" : "Via DataHub"}
                  </button>
                  <button type="button" disabled={!!busyAction} onClick={() => handleRetry("moolre")}
                    className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line disabled:opacity-50">
                    {busyAction === "moolre" ? "Sending…" : "Via Moolre"}
                  </button>
                </>
              )}
              {(order.status === "pending" || order.status === "failed") && !order.refunded && order.paystackRef && order.paidAt && (
                <button type="button" disabled={!!busyAction} onClick={handleRefund}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-red-600 dark:text-red-300 bg-red-500/10 ring-1 ring-red-500/30 disabled:opacity-50">
                  {busyAction === "refund" ? "Refunding…" : "Refund customer"}
                </button>
              )}
            </div>
          </section>

          {/* Danger zone */}
          {order.source === "admin" && order.status !== "pending" && order.status !== "processing" && (
          <section className="rounded-2xl ring-1 ring-red-500/30 bg-red-500/[0.04]">
            <header className="px-5 py-4 border-b border-red-500/20">
              <h2 className="text-base font-semibold text-red-600 dark:text-red-300">
                Danger zone
              </h2>
              <p className="text-xs text-fg-muted mt-0.5">
                Remove this manually-created order. Paid website orders are kept for your records.
              </p>
            </header>
            <div className="p-5">
              {!confirmingDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-red-600 dark:text-red-300 bg-red-500/10 ring-1 ring-red-500/30 hover:bg-red-500/15 hover:ring-red-500/50 transition"
                >
                  <TrashIcon />
                  Delete this order
                </button>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-fg">
                    Are you sure? This cannot be undone.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition"
                    >
                      <TrashIcon />
                      Yes, delete it
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="px-4 py-2 rounded-lg text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Action panel — workflow-driven, status-aware                               */
/* -------------------------------------------------------------------------- */

function ActionPanel({
  status,
  onStatusChange,
}: {
  status: OrderStatus;
  onStatusChange: (s: OrderStatus) => void;
}) {
  const config = workflowConfig(status);

  return (
    <section
      className={`mt-6 rounded-2xl ring-1 overflow-hidden card-shadow ${config.borderClass} ${config.bgClass}`}
    >
      <div className="px-5 sm:px-6 py-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className={`text-xs font-semibold uppercase tracking-[0.18em] ${config.eyebrowClass}`}>
              {config.eyebrow}
            </div>
            <h2 className="mt-1.5 text-lg sm:text-xl font-bold text-fg">
              {config.title}
            </h2>
            {config.description && (
              <p className="mt-1 text-sm text-fg-muted max-w-xl">
                {config.description}
              </p>
            )}
          </div>
        </div>

        {/* Timeline */}
        {status !== "failed" && (
          <div className="mt-5">
            <Timeline status={status} />
          </div>
        )}

        {/* Primary + secondary actions */}
        <div className="mt-5 flex flex-wrap gap-2">
          {config.primary && (
            <button
              type="button"
              onClick={() => onStatusChange(config.primary!.target)}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold transition shadow-[0_10px_30px_-8px_rgba(0,0,0,0.3)] ${config.primary.className}`}
            >
              {config.primary.icon}
              {config.primary.label}
            </button>
          )}
          {config.secondary.map((action) => (
            <button
              key={action.target}
              type="button"
              onClick={() => onStatusChange(action.target)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover hover:ring-line-strong transition"
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

type WorkflowAction = {
  target: OrderStatus;
  label: string;
};

type WorkflowConfig = {
  eyebrow: string;
  eyebrowClass: string;
  title: string;
  description?: string;
  bgClass: string;
  borderClass: string;
  primary?: WorkflowAction & {
    icon: React.ReactNode;
    className: string;
  };
  secondary: WorkflowAction[];
};

function workflowConfig(status: OrderStatus): WorkflowConfig {
  switch (status) {
    case "pending":
      return {
        eyebrow: "Awaiting fulfillment",
        eyebrowClass: "text-amber-600 dark:text-amber-300",
        title: "Customer is waiting",
        description:
          "Start processing this order when you're ready to send the bundle.",
        bgClass: "bg-amber-500/[0.04]",
        borderClass: "ring-amber-500/30",
        primary: {
          target: "processing",
          label: "Start processing",
          icon: <PlayIcon />,
          className:
            "text-white bg-gradient-to-r from-brand-blue to-brand-blue-600 hover:brightness-110",
        },
        secondary: [
          { target: "completed", label: "Mark as Delivered" },
          { target: "failed", label: "Mark as Failed" },
        ],
      };
    case "processing":
      return {
        eyebrow: "In progress",
        eyebrowClass: "text-brand-blue dark:text-brand-blue-300",
        title: "You're handling this order",
        description:
          "Mark as Delivered as soon as the bundle lands on the customer's line.",
        bgClass: "bg-brand-blue/[0.05]",
        borderClass: "ring-brand-blue/30",
        primary: {
          target: "completed",
          label: "Mark as Delivered",
          icon: <CheckIcon />,
          className:
            "text-white bg-gradient-to-r from-brand-green to-brand-green-700 hover:brightness-110",
        },
        secondary: [
          { target: "failed", label: "Mark as Failed" },
          { target: "pending", label: "Back to Pending" },
        ],
      };
    case "completed":
      return {
        eyebrow: "Delivered",
        eyebrowClass: "text-brand-green-700 dark:text-brand-green",
        title: "This order is complete",
        description: "Bundle delivered successfully. No further action needed.",
        bgClass: "bg-brand-green/[0.06]",
        borderClass: "ring-brand-green/30",
        secondary: [
          { target: "processing", label: "Reopen as Processing" },
          { target: "failed", label: "Mark as Failed" },
        ],
      };
    case "failed":
      return {
        eyebrow: "Failed delivery",
        eyebrowClass: "text-red-600 dark:text-red-300",
        title: "This order didn't go through",
        description:
          "Reopen to retry, mark Delivered if it actually went through, or refund the customer.",
        bgClass: "bg-red-500/[0.05]",
        borderClass: "ring-red-500/30",
        primary: {
          target: "pending",
          label: "Reopen as Pending",
          icon: <RefreshIcon />,
          className:
            "text-white bg-gradient-to-r from-brand-blue to-brand-blue-600 hover:brightness-110",
        },
        secondary: [
          { target: "processing", label: "Mark Processing" },
          { target: "completed", label: "Mark as Delivered" },
        ],
      };
  }
}

/* -------------------------------------------------------------------------- */
/* Recipient card with inline edit                                            */
/* -------------------------------------------------------------------------- */

function RecipientCard({
  order,
  onSavePhone,
}: {
  order: Order;
  onSavePhone: (newPhone: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(order.phone);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    setDraft(order.phone);
    setError(null);
    setEditing(true);
  };
  const cancel = () => {
    setEditing(false);
    setError(null);
  };
  const save = () => {
    if (!isValidGhanaPhone(draft)) {
      setError("Enter a valid Ghana number (10 digits, starts with 0).");
      return;
    }
    onSavePhone(draft);
    setEditing(false);
  };

  return (
    <section className="card-shadow rounded-2xl bg-card ring-1 ring-line">
      <header className="px-5 py-4 border-b border-line flex items-center justify-between">
        <h2 className="text-base font-semibold text-fg">Recipient</h2>
        {!editing && (
          <button
            type="button"
            onClick={start}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-fg-muted hover:text-fg bg-surface ring-1 ring-line hover:ring-line-strong transition"
          >
            <PencilIcon /> Edit number
          </button>
        )}
      </header>

      <div className="p-5 space-y-4">
        {editing ? (
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">
              Phone number
            </label>
            <div
              className={`flex items-center rounded-xl bg-surface ring-1 transition ${
                error
                  ? "ring-red-500/60"
                  : "ring-line focus-within:ring-brand-blue/60 focus-within:bg-surface-hover"
              }`}
            >
              <span className="pl-4 pr-2 text-fg-subtle font-medium select-none">
                🇬🇭
              </span>
              <input
                type="tel"
                inputMode="numeric"
                value={draft}
                autoFocus
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") save();
                  if (e.key === "Escape") cancel();
                }}
                className="flex-1 bg-transparent pr-4 py-3 text-base text-fg focus:outline-none"
              />
            </div>
            {error && (
              <p className="mt-1.5 text-xs text-red-500 dark:text-red-400">
                {error}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={save}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition"
              >
                Save number
              </button>
              <button
                type="button"
                onClick={cancel}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <Field label="Phone number">
              <div className="flex items-center gap-3">
                <div className="font-mono text-lg text-fg">
                  {formatPhoneDisplay(order.phone)}
                </div>
                <CopyButton value={order.phone} label="Copy number" />
              </div>
            </Field>
            <Field label="Raw digits (for USSD / SMS)">
              <div className="flex items-center gap-3">
                <div className="font-mono text-sm text-fg-muted">
                  {order.phone}
                </div>
                <CopyButton value={order.phone} label="Copy raw" />
              </div>
            </Field>
          </>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Timeline                                                                   */
/* -------------------------------------------------------------------------- */

const STEPS = [
  { key: "placed", label: "Placed" },
  { key: "processing", label: "Processing" },
  { key: "delivered", label: "Delivered" },
] as const;

function statusToIndex(status: OrderStatus): number {
  if (status === "completed") return 2;
  if (status === "processing") return 1;
  if (status === "pending") return 0;
  return -1;
}

function Timeline({ status }: { status: OrderStatus }) {
  const activeIdx = statusToIndex(status);
  return (
    <div className="flex items-start">
      {STEPS.map((step, i) => {
        const isComplete = i < activeIdx;
        const isActive = i === activeIdx;
        return (
          <Fragment key={step.key}>
            <div className="flex flex-col items-center gap-2 min-w-0 flex-1">
              <div
                className={`grid place-items-center h-9 w-9 rounded-full transition ${
                  isComplete
                    ? "bg-brand-green text-ink-950"
                    : isActive
                      ? "bg-brand-blue text-white ring-4 ring-brand-blue/25"
                      : "bg-surface text-fg-subtle ring-1 ring-line"
                }`}
              >
                {isComplete ? (
                  <SmallCheck />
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
                className={`text-[11px] font-semibold ${
                  isActive || isComplete ? "text-fg" : "text-fg-subtle"
                }`}
              >
                {step.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className="flex-1 h-9 grid place-items-center min-w-[20px]">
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
/* History                                                                    */
/* -------------------------------------------------------------------------- */

function HistoryLog({ order }: { order: Order }) {
  const entries = useMemo(() => {
    const list: { at: string; label: string }[] = [];
    list.push({
      at: order.createdAt,
      label: "Order created",
    });
    (order.statusHistory ?? []).forEach((s) => {
      list.push({
        at: s.at,
        label: `${capitalize(s.from)} → ${capitalize(s.to)}`,
      });
    });
    return list.reverse();
  }, [order]);

  return (
    <ul className="space-y-3 text-sm">
      {entries.map((e, i) => (
        <li key={i} className="flex items-start gap-3">
          <div
            className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
              i === 0 ? "bg-brand-green" : "bg-line-strong"
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="text-fg">{e.label}</div>
            <div className="text-xs text-fg-subtle">
              {new Date(e.at).toLocaleString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
              {" · "}
              {relativeTime(e.at)}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/* Toast                                                                      */
/* -------------------------------------------------------------------------- */

function Toast({ message }: { message: string | null }) {
  return (
    <div
      className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-200 ${
        message ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0 pointer-events-none"
      }`}
    >
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-brand-green text-ink-950 font-semibold shadow-[0_10px_30px_-10px_rgba(30,215,96,0.5)] ring-1 ring-brand-green/40 text-sm">
        <SmallCheck />
        {message}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Earnings + bits                                                            */
/* -------------------------------------------------------------------------- */

function EarningsBlock({
  supplierPrice,
  basePrice,
}: {
  supplierPrice: number;
  basePrice: number;
}) {
  const profit = calculateProfit(supplierPrice, basePrice);
  const margin = calculateMargin(supplierPrice, basePrice);
  const profitColor =
    profit > 0
      ? "text-brand-green-700 dark:text-brand-green"
      : profit < 0
        ? "text-red-600 dark:text-red-400"
        : "text-fg-muted";
  return (
    <div className="rounded-xl bg-brand-green/[0.04] ring-1 ring-brand-green/20 p-4 space-y-2 text-sm">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">
        Your earnings
      </div>
      <Row label="Supplier cost" value={formatGHS(supplierPrice)} subtle />
      <Row label="Selling price" value={formatGHS(basePrice)} />
      <div className="border-t border-line my-1" />
      <div className="flex items-center justify-between">
        <span className="text-fg font-semibold">Profit</span>
        <span className={`tabular-nums font-bold ${profitColor}`}>
          {formatSignedGHS(profit)}{" "}
          <span className="text-fg-subtle text-xs font-normal">
            ({margin}%)
          </span>
        </span>
      </div>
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
      <dt className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
        {label}
      </dt>
      <dd className="mt-1.5">{children}</dd>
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

function StatusPill({ status }: { status: OrderStatus }) {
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
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-surface ring-1 ${s.ring} ${s.text} px-3 py-1 text-xs font-semibold whitespace-nowrap`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Helpers + icons                                                            */
/* -------------------------------------------------------------------------- */

function buildFullCopy(order: Order, networkName: string): string {
  return [
    `Order: ${order.id}`,
    `Network: ${networkName}`,
    `Bundle: ${order.planSize} (${order.validity})`,
    `Recipient: ${order.phone}`,
    `Amount: ${formatGHS(order.total)} (base ${formatGHS(order.basePrice)} + fee ${formatGHS(order.fee)})`,
    `Status: ${capitalize(order.status)}`,
    `Placed: ${new Date(order.createdAt).toLocaleString("en-GB")}`,
  ].join("\n");
}

function capitalize(s: string | undefined): string {
  if (!s) return "";
  return s[0].toUpperCase() + s.slice(1);
}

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

function ArrowLeftIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M11 7H3M7 3L3 7l4 4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 14 14" fill="none" aria-hidden>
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

function SmallCheck() {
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

function PlayIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M4 2.5L11 7L4 11.5V2.5Z" fill="currentColor" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2 7a5 5 0 1 0 1.5-3.5L2 5M2 2v3h3"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M9.5 2.5L11.5 4.5L4 12H2v-2L9.5 2.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2.5 3.5h9M5.5 3.5V2.5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1M4 3.5l.5 8a1 1 0 0 0 1 .9h3a1 1 0 0 0 1-.9l.5-8M6 6v4M8 6v4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="font-mono text-xs text-fg text-right break-all">{value}</dd>
    </div>
  );
}

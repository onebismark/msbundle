import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getAdminInfo,
  saveProvider,
  saveSettings,
  syncAdminData,
  type RoutingSettings,
  type SupplierHealth,
} from "../../lib/admin";
import { formatGHS } from "../../lib/pricing";

const card = "card-shadow rounded-2xl bg-card ring-1 ring-line";
const field =
  "w-full rounded-xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 px-4 py-2.5 text-sm text-fg placeholder:text-fg-subtle focus:outline-none";

function useInfo() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    window.addEventListener("storage", f);
    return () => window.removeEventListener("storage", f);
  }, []);
  return getAdminInfo();
}

export function Suppliers() {
  const info = useInfo();
  if (!info) return null;
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
          <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
          Suppliers &amp; store
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">Delivery routing</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Choose how orders are sent, watch each supplier's speed and success, and control the shop.
        </p>
      </div>

      <RoutingCard routing={info.routing} providers={info.providers.map((p) => ({ id: p.id, label: p.label }))} />
      <div className="grid md:grid-cols-2 gap-5">
        {info.health.map((h) => (
          <HealthCard key={h.name} h={h} routing={info.routing} />
        ))}
      </div>
      <StoreCard />
    </div>
  );
}

/* ------------------------------- routing ------------------------------- */

function RoutingCard({ routing, providers }: { routing: RoutingSettings; providers: { id: string; label: string }[] }) {
  const MODES: { value: RoutingSettings["mode"]; label: string; hint: string }[] = [
    { value: "auto", label: "Automatic", hint: "Each order goes to the best provider right now. If one refuses, the next one is tried." },
    ...providers.map((p) => ({ value: p.id, label: `${p.label} only`, hint: `Always use ${p.label}.` })),
    { value: "manual", label: "Manual", hint: "Nothing is sent automatically. You deliver and mark orders yourself." },
  ];
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(String(routing.lowBalanceAlert));
  const save = async (patch: Partial<RoutingSettings>) => {
    setSaving(true);
    try {
      await saveSettings({ routing: patch });
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Couldn't save");
    }
    setSaving(false);
  };

  return (
    <section className={card}>
      <header className="px-6 py-5 border-b border-line flex items-center justify-between">
        <h2 className="text-base font-semibold text-fg">How orders are delivered</h2>
        {saving && <span className="text-xs text-fg-muted">Saving…</span>}
      </header>
      <div className="p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-2">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => save({ mode: m.value })}
              className={`text-left rounded-xl p-4 ring-1 transition ${
                routing.mode === m.value ? "ring-brand-green bg-brand-green/10" : "ring-line bg-surface hover:bg-surface-hover"
              }`}
            >
              <div className="text-sm font-semibold text-fg">{m.label}</div>
              <div className="text-xs text-fg-muted mt-1">{m.hint}</div>
            </button>
          ))}
        </div>

        {routing.mode === "auto" && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">In automatic mode, prefer</div>
            <div className="flex gap-2">
              {(["speed", "cost"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => save({ prefer: p })}
                  className={`px-4 py-2 rounded-lg text-sm font-semibold ring-1 ${
                    routing.prefer === p ? "ring-brand-green bg-brand-green/10 text-fg" : "ring-line bg-surface text-fg-muted"
                  }`}
                >
                  {p === "speed" ? "Fastest & most reliable" : "Cheapest cost"}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-fg-subtle">
              Speed mode ranks by the last 7 days' success rate and average delivery time. A supplier that fails 3 times in a
              row is skipped for 15 minutes, and one whose wallet can't cover the bundle is skipped.
            </p>
          </div>
        )}

        <div className="flex items-end gap-2 max-w-sm">
          <label className="flex-1 text-xs text-fg-muted space-y-1">
            <span>Warn me when a wallet is below (GHS)</span>
            <input className={field} inputMode="decimal" value={alert} onChange={(e) => setAlert(e.target.value)} />
          </label>
          <button type="button" onClick={() => save({ lowBalanceAlert: Number(alert) || 0 })}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-surface ring-1 ring-line hover:bg-surface-hover">
            Save
          </button>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------- health -------------------------------- */

function fmtDuration(sec: number | null) {
  if (sec == null) return "—";
  if (sec < 90) return `${sec}s`;
  return `${Math.round(sec / 60)} min`;
}

function HealthCard({ h, routing }: { h: SupplierHealth; routing: RoutingSettings }) {
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      await saveProvider({ id: h.name, enabled: !h.enabled });
      if (routing.enabled[h.name] === false) await saveSettings({ routing: { enabled: { ...routing.enabled, [h.name]: true } } });
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Couldn't save");
    }
    setBusy(false);
  };
  const status = !h.configured
    ? { label: "No API key", cls: "bg-fg-subtle/15 text-fg-muted ring-line" }
    : !h.enabled
      ? { label: "Off", cls: "bg-fg-subtle/15 text-fg-muted ring-line" }
      : h.tripped
        ? { label: "Paused (failing)", cls: "bg-red-500/12 text-red-600 dark:text-red-300 ring-red-500/30" }
        : { label: "Active", cls: "bg-brand-green/12 text-brand-green-700 dark:text-brand-green ring-brand-green/30" };
  const low = h.balance && h.balance.amount < routing.lowBalanceAlert;

  return (
    <section className={card}>
      <header className="px-5 py-4 border-b border-line flex items-center justify-between gap-3">
        <div className="text-base font-semibold text-fg">{h.label}</div>
        <span className={`text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md ring-1 ${status.cls}`}>{status.label}</span>
      </header>
      <div className="p-5 grid grid-cols-2 gap-3 text-sm">
        <Stat label="Success (7d)" value={h.successRate == null ? "—" : `${Math.round(h.successRate * 100)}%`} />
        <Stat label="Avg delivery" value={fmtDuration(h.avgDeliverySec)} />
        <Stat label="Sent (7d)" value={`${h.sent7d}`} sub={`${h.completed7d} ok · ${h.failed7d} failed`} />
        <Stat label="In progress" value={`${h.processingNow}`} />
        <Stat
          label="Wallet"
          value={h.balance ? formatGHS(h.balance.amount) : "—"}
          sub={h.balance ? `as of ${new Date(h.balance.at).toLocaleString()}` : "shown after the first order"}
          warn={!!low}
        />
        <Stat label="Last success" value={h.lastSuccessAt ? new Date(h.lastSuccessAt).toLocaleString() : "—"} />
      </div>
      {h.lastError && (
        <p className="px-5 pb-3 text-xs text-fg-muted break-words">
          Last error{h.lastErrorAt ? ` (${new Date(h.lastErrorAt).toLocaleString()})` : ""}: {h.lastError}
        </p>
      )}
      <div className="px-5 pb-5">
        <button type="button" disabled={busy || !h.configured} onClick={toggle}
          className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line hover:bg-surface-hover disabled:opacity-50">
          {h.enabled ? "Turn off" : "Turn on"}
        </button>
        {!h.configured && (
          <p className="mt-2 text-xs text-fg-subtle">
            Add its keys in <Link to="/admin/providers" className="underline">API keys</Link>.
          </p>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-summary ring-1 ring-line p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle">{label}</div>
      <div className={`mt-0.5 font-semibold tabular-nums ${warn ? "text-red-600 dark:text-red-300" : "text-fg"}`}>{value}</div>
      {sub && <div className="text-[11px] text-fg-subtle mt-0.5">{sub}</div>}
    </div>
  );
}

/* --------------------------------- store --------------------------------- */

function StoreCard() {
  const info = getAdminInfo()!;
  const [open, setOpen] = useState(info.store.open);
  const [closedMessage, setClosedMessage] = useState(info.store.closedMessage);
  const [announcement, setAnnouncement] = useState(info.store.announcement);
  const [fee, setFee] = useState(String(Math.round(info.pricing.feeRate * 1000) / 10));
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const rate = Number(fee) / 100;
    if (!Number.isFinite(rate) || rate < 0 || rate > 0.2) {
      setMsg("Service fee must be between 0 and 20%.");
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await saveSettings({ store: { open, closedMessage, announcement }, pricing: { feeRate: rate } });
      await syncAdminData();
      setMsg("Saved. Customers see it within a minute.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't save");
    }
    setBusy(false);
  };

  return (
    <section className={card}>
      <header className="px-6 py-5 border-b border-line">
        <h2 className="text-base font-semibold text-fg">Shop</h2>
        <p className="text-xs text-fg-subtle mt-1">Open or close checkout, post a notice, and set the service fee.</p>
      </header>
      <div className="p-6 space-y-4">
        <label className="flex items-center gap-3 text-sm text-fg">
          <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} className="h-4 w-4" />
          Shop is open (customers can pay)
        </label>
        {!open && (
          <label className="block text-xs text-fg-muted space-y-1">
            <span>Message shown while closed</span>
            <input className={field} value={closedMessage} onChange={(e) => setClosedMessage(e.target.value)} maxLength={300} />
          </label>
        )}
        <label className="block text-xs text-fg-muted space-y-1">
          <span>Announcement banner (blank = none)</span>
          <input className={field} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} maxLength={300}
            placeholder="e.g. MTN deliveries are slow today, Telecel is instant" />
        </label>
        <label className="block text-xs text-fg-muted space-y-1 max-w-xs">
          <span>Service fee on top of bundle price (%)</span>
          <input className={field} inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
          <span className="block text-fg-subtle">Paystack charges about 1.95% on Ghana MoMo/cards, so keep this above 2%.</span>
        </label>
        <div className="flex items-center gap-3">
          <button type="button" disabled={busy} onClick={save}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green disabled:opacity-50">
            {busy ? "Saving…" : "Save shop settings"}
          </button>
          {msg && <span className="text-xs text-fg-muted">{msg}</span>}
        </div>
      </div>
    </section>
  );
}

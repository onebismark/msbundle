import { useEffect, useState } from "react";
import {
  deleteProvider,
  getAdminInfo,
  saveProvider,
  testProvider,
  type CustomConfig,
  type ProviderInfo,
} from "../../lib/admin";

const card = "card-shadow rounded-2xl bg-card ring-1 ring-line";
const input =
  "w-full rounded-xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-subtle focus:outline-none";
const mono = input + " font-mono text-xs";

const SECRET_LABELS: Record<string, string> = {
  apiKey: "API key",
  apiUser: "API user (username)",
  accountNumber: "Wallet / account number",
  secret: "Secret",
  username: "Username",
  accountId: "Account ID",
};

const CUSTOM_TEMPLATE: CustomConfig = {
  baseUrl: "https://api.example.com/v1",
  headers: '{"Authorization": "Bearer {{apiKey}}"}',
  networkCodes: { MTN: "MTN", TELECEL: "TELECEL", AT: "AT" },
  purchase: {
    method: "POST",
    path: "/data/purchase",
    bodyType: "json",
    body: '{"phone": "{{phone}}", "network": "{{networkCode}}", "plan": "{{plan}}", "reference": "{{reference}}"}',
    successPath: "success",
    successValues: "true,1,success,ok",
    refPath: "data.reference",
    statusPath: "data.status",
    messagePath: "message",
    balancePath: "",
  },
  status: { method: "GET", path: "/data/status/{{ref}}", bodyType: "none", body: "", statusPath: "data.status", messagePath: "message" },
  balance: { method: "GET", path: "", bodyType: "none", body: "", balancePath: "data.balance" },
  completedValues: "successful,success,completed,delivered,done",
  failedValues: "failed,cancelled,refunded,reversed,error",
};

/** Ready-made settings for providers we know, so nothing has to be typed by hand. */
const PRESETS: { name: string; label: string; config: CustomConfig }[] = [
  {
    name: "mydatacity",
    label: "MyDataCity",
    config: {
      baseUrl: "https://mydatacity.com/api",
      headers: '{"Authorization": "Bearer {{apiKey}}"}',
      networkCodes: { MTN: "mtn", TELECEL: "telecel", AT: "at" },
      purchase: {
        method: "POST",
        path: "/purchase",
        bodyType: "json",
        body: '{"network": "{{networkCode}}", "volume": {{sizeMB1000}}, "msisdn": "{{phone}}"}',
        successPath: "status",
        successValues: "success",
        refPath: "data.reference",
        // Left blank on purpose: the order stays "processing" until /status confirms delivery.
        statusPath: "",
        messagePath: "message",
        balancePath: "data.balance",
      },
      status: { method: "GET", path: "/status?reference={{ref}}", bodyType: "none", body: "", statusPath: "data.status", messagePath: "message" },
      balance: { method: "GET", path: "/balance", bodyType: "none", body: "", balancePath: "data.balance" },
      completedValues: "completed,success,successful,delivered",
      failedValues: "failed,error,cancelled,refunded,reversed",
    },
  },
];

function useInfo() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    window.addEventListener("storage", f);
    return () => window.removeEventListener("storage", f);
  }, []);
  return getAdminInfo();
}

export function Providers() {
  const info = useInfo();
  const [adding, setAdding] = useState(false);
  if (!info) return null;

  const addCustom = async (preset?: (typeof PRESETS)[number]) => {
    setAdding(true);
    try {
      await saveProvider({
        type: "custom",
        label: preset?.label ?? "New provider",
        enabled: false,
        custom: preset?.config ?? CUSTOM_TEMPLATE,
      });
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Couldn't add");
    }
    setAdding(false);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
            <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
            Providers
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">API keys &amp; providers</h1>
          <p className="mt-2 text-sm text-fg-muted max-w-xl">
            Change a key or switch provider in seconds — no redeploy. Keys are encrypted before they're saved and are never
            shown again in full. Add any other bundle provider with "Custom API".
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.name} type="button" onClick={() => addCustom(p)} disabled={adding}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line hover:bg-surface-hover disabled:opacity-50">
              + {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => addCustom()}
            disabled={adding}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green disabled:opacity-50"
          >
            {adding ? "Adding…" : "+ Custom API provider"}
          </button>
        </div>
      </div>

      {info.providers.map((p) => (
        <ProviderCard key={p.id} p={p} />
      ))}
    </div>
  );
}

function ProviderCard({ p }: { p: ProviderInfo }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(p.label);
  const [baseUrl, setBaseUrl] = useState(p.baseUrl);
  const [secrets, setSecrets] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState<CustomConfig>(p.custom ?? CUSTOM_TEMPLATE);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const run = async (what: string, fn: () => Promise<string | void>) => {
    setBusy(what);
    setMsg(null);
    try {
      const text = await fn();
      if (text) setMsg({ ok: true, text });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Failed" });
    }
    setBusy(null);
  };

  const save = () =>
    run("save", async () => {
      await saveProvider({
        id: p.id,
        label,
        baseUrl,
        secrets,
        ...(p.type === "custom" ? { custom } : {}),
      });
      setSecrets({});
      return "Saved. New orders use it immediately.";
    });

  const toggle = () =>
    run("toggle", async () => {
      await saveProvider({ id: p.id, enabled: !p.enabled });
    });

  const test = () =>
    run("test", async () => {
      const r = await testProvider(p.id);
      if (!r.ok) throw new Error(r.message);
      return r.message;
    });

  const remove = () =>
    run("delete", async () => {
      if (!window.confirm(`Delete ${p.label}? Orders it already handled are kept.`)) return;
      await deleteProvider(p.id);
    });

  const badge = !p.configured
    ? "bg-fg-subtle/15 text-fg-muted ring-line"
    : p.enabled
      ? "bg-brand-green/12 text-brand-green-700 dark:text-brand-green ring-brand-green/30"
      : "bg-amber-500/12 text-amber-700 dark:text-amber-300 ring-amber-500/30";

  return (
    <section className={card}>
      <header className="px-5 py-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-base font-semibold text-fg">{p.label}</div>
          <div className="text-xs text-fg-muted">
            {p.type === "custom" ? "Custom API" : p.type === "datahub" ? "DataHub GH (built-in)" : "Moolre (built-in)"} · id{" "}
            <span className="font-mono">{p.id}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-bold tracking-[0.14em] uppercase px-2 py-1 rounded-md ring-1 ${badge}`}>
            {!p.configured ? "Not set up" : p.enabled ? "On" : "Off"}
          </span>
          <button type="button" onClick={toggle} disabled={!!busy || !p.configured}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface ring-1 ring-line disabled:opacity-50">
            {p.enabled ? "Turn off" : "Turn on"}
          </button>
          <button type="button" onClick={() => setOpen((v) => !v)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface ring-1 ring-line">
            {open ? "Close" : "Edit keys"}
          </button>
        </div>
      </header>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-line pt-4">
          <label className="block text-xs text-fg-muted space-y-1">
            <span>Display name</span>
            <input className={input} value={label} onChange={(e) => setLabel(e.target.value)} />
          </label>

          <div className="grid sm:grid-cols-2 gap-3">
            {Object.entries(p.secrets).map(([field, st]) => (
              <label key={field} className="block text-xs text-fg-muted space-y-1">
                <span>
                  {SECRET_LABELS[field] ?? field}{" "}
                  {st.set ? (
                    <span className="text-fg-subtle">
                      — current {st.masked} ({st.source === "env" ? "from Vercel" : "saved here"})
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-300">— not set</span>
                  )}
                </span>
                <input
                  className={mono}
                  type="password"
                  autoComplete="off"
                  placeholder={st.set ? "Leave blank to keep" : "Paste here"}
                  value={secrets[field] ?? ""}
                  onChange={(e) => setSecrets((s) => ({ ...s, [field]: e.target.value }))}
                />
                {st.source === "dashboard" && (
                  <button type="button" className="text-[11px] text-red-600 dark:text-red-300 underline"
                    onClick={() => setSecrets((s) => ({ ...s, [field]: "__clear__" }))}>
                    {secrets[field] === "__clear__" ? "Will be removed on save" : "Remove saved value"}
                  </button>
                )}
              </label>
            ))}
          </div>

          {p.type === "datahub" && (
            <label className="block text-xs text-fg-muted space-y-1">
              <span>Base URL (only if DataHub gives you a different one)</span>
              <input className={mono} value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://app.datahubgh.com/api/external" />
            </label>
          )}

          {p.type === "custom" && <CustomForm value={custom} onChange={setCustom} />}

          {msg && (
            <div className={`rounded-lg px-3.5 py-2.5 text-sm ring-1 ${msg.ok
              ? "bg-brand-green/12 ring-brand-green/30 text-brand-green-700 dark:text-brand-green"
              : "bg-red-500/10 ring-red-500/30 text-red-600 dark:text-red-300"}`}>
              {msg.text}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={save} disabled={!!busy}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green disabled:opacity-50">
              {busy === "save" ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={test} disabled={!!busy}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line disabled:opacity-50">
              {busy === "test" ? "Testing…" : "Test connection"}
            </button>
            {p.type === "custom" && (
              <button type="button" onClick={remove} disabled={!!busy}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-red-600 dark:text-red-300 bg-red-500/10 ring-1 ring-red-500/30 disabled:opacity-50">
                Delete
              </button>
            )}
          </div>
          <p className="text-[11px] text-fg-subtle">Test connection never buys anything. Save first, then test.</p>
        </div>
      )}
      {!open && msg && <p className="px-5 pb-4 text-xs text-fg-muted">{msg.text}</p>}
    </section>
  );
}

/* --------------------------- custom provider form --------------------------- */

function CustomForm({ value, onChange }: { value: CustomConfig; onChange: (v: CustomConfig) => void }) {
  const set = (patch: Partial<CustomConfig>) => onChange({ ...value, ...patch });
  const setP = (patch: Partial<CustomConfig["purchase"]>) => set({ purchase: { ...value.purchase, ...patch } });
  const setS = (patch: Partial<CustomConfig["status"]>) => set({ status: { ...value.status, ...patch } });
  const setB = (patch: Partial<CustomConfig["balance"]>) => set({ balance: { ...value.balance, ...patch } });

  return (
    <div className="space-y-4">
      <details className="rounded-xl bg-summary ring-1 ring-line p-3 text-xs text-fg-muted">
        <summary className="cursor-pointer font-semibold text-fg">How this works (any API, any language)</summary>
        <p className="mt-2">
          It doesn't matter if the provider's server is PHP, Node, Python or Java — they all speak HTTP. Copy their docs into
          these boxes: the URL, the headers, and the request body with placeholders. Then tell MSBUNDLE where in their JSON reply
          to find the reference and status (dot paths like <span className="font-mono">data.status</span>).
        </p>
        <p className="mt-2 font-mono leading-relaxed">
          {"{{phone}}"} 0241234567 · {"{{phone233}}"} 233241234567 · {"{{phoneIntl}}"} +233… · {"{{network}}"} MTN/TELECEL/AT ·{" "}
          {"{{networkCode}}"} · {"{{plan}}"} bundle code (set per bundle) · {"{{sizeGB}}"} · {"{{sizeMB}}"} (1 GB = 1024) · {"{{sizeMB1000}}"} (1 GB = 1000) · {"{{reference}}"} unique ref ·{" "}
          {"{{ref}}"} provider's ref · {"{{apiKey}}"} {"{{secret}}"} {"{{username}}"} {"{{accountId}}"}
        </p>
      </details>

      <label className="block text-xs text-fg-muted space-y-1">
        <span>Base URL</span>
        <input className={mono} value={value.baseUrl} onChange={(e) => set({ baseUrl: e.target.value })} />
      </label>
      <label className="block text-xs text-fg-muted space-y-1">
        <span>Headers (JSON)</span>
        <textarea className={mono} rows={2} value={value.headers} onChange={(e) => set({ headers: e.target.value })} />
      </label>
      <div className="grid grid-cols-3 gap-2">
        {(["MTN", "TELECEL", "AT"] as const).map((n) => (
          <label key={n} className="block text-xs text-fg-muted space-y-1">
            <span>{n} code</span>
            <input className={mono} value={value.networkCodes[n]} onChange={(e) => set({ networkCodes: { ...value.networkCodes, [n]: e.target.value } })} />
          </label>
        ))}
      </div>

      <Fieldset title="1. Buy bundle (required)">
        <Endpoint value={value.purchase} onChange={(e) => setP(e)} />
        <div className="grid sm:grid-cols-2 gap-2">
          <Path label="Success field" value={value.purchase.successPath} onChange={(v) => setP({ successPath: v })} hint="blank = any 2xx reply" />
          <Path label="…counts as success when it is" value={value.purchase.successValues} onChange={(v) => setP({ successValues: v })} />
          <Path label="Their reference" value={value.purchase.refPath} onChange={(v) => setP({ refPath: v })} />
          <Path label="Status field" value={value.purchase.statusPath} onChange={(v) => setP({ statusPath: v })} />
          <Path label="Message field" value={value.purchase.messagePath} onChange={(v) => setP({ messagePath: v })} />
          <Path label="Wallet balance field" value={value.purchase.balancePath} onChange={(v) => setP({ balancePath: v })} />
        </div>
      </Fieldset>

      <Fieldset title="2. Check status (recommended)">
        <Endpoint value={value.status} onChange={(e) => setS(e)} />
        <div className="grid sm:grid-cols-2 gap-2">
          <Path label="Status field" value={value.status.statusPath} onChange={(v) => setS({ statusPath: v })} />
          <Path label="Message field" value={value.status.messagePath} onChange={(v) => setS({ messagePath: v })} />
        </div>
      </Fieldset>

      <Fieldset title="3. Wallet balance (optional — used by Test connection)">
        <Endpoint value={value.balance} onChange={(e) => setB(e)} />
        <Path label="Balance field" value={value.balance.balancePath} onChange={(v) => setB({ balancePath: v })} />
      </Fieldset>

      <div className="grid sm:grid-cols-2 gap-2">
        <Path label="Status values meaning DELIVERED" value={value.completedValues} onChange={(v) => set({ completedValues: v })} />
        <Path label="Status values meaning FAILED" value={value.failedValues} onChange={(v) => set({ failedValues: v })} />
      </div>
      <p className="text-[11px] text-fg-subtle">
        Then open each bundle in Bundles and set this provider's plan code and cost. Webhook URL for this provider: the same
        supplier webhook shown in Settings.
      </p>
    </div>
  );
}

function Fieldset({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl ring-1 ring-line p-3 space-y-2">
      <div className="text-xs font-semibold text-fg">{title}</div>
      {children}
    </div>
  );
}

function Endpoint<T extends CustomConfig["status"] | CustomConfig["purchase"] | CustomConfig["balance"]>({
  value,
  onChange,
}: {
  value: T;
  onChange: (patch: Partial<T>) => void;
}) {
  return (
    <>
      <div className="grid grid-cols-[90px_1fr_90px] gap-2">
        <select className={mono} value={value.method} onChange={(e) => onChange({ method: e.target.value } as Partial<T>)}>
          <option>GET</option>
          <option>POST</option>
          <option>PUT</option>
        </select>
        <input className={mono} placeholder="/path/{{ref}}" value={value.path} onChange={(e) => onChange({ path: e.target.value } as Partial<T>)} />
        <select className={mono} value={value.bodyType} onChange={(e) => onChange({ bodyType: e.target.value } as Partial<T>)}>
          <option value="json">JSON</option>
          <option value="form">Form</option>
          <option value="none">No body</option>
        </select>
      </div>
      {value.method !== "GET" && value.bodyType !== "none" && (
        <textarea className={mono} rows={3} placeholder='{"phone": "{{phone}}"}' value={value.body}
          onChange={(e) => onChange({ body: e.target.value } as Partial<T>)} />
      )}
    </>
  );
}

function Path({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <label className="block text-xs text-fg-muted space-y-1">
      <span>{label}{hint ? <span className="text-fg-subtle"> ({hint})</span> : null}</span>
      <input className={mono} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

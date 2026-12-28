import type { FulfilInput, Supplier, SupplierResult } from "./types.js";

/**
 * A provider configured entirely from the admin dashboard.
 * Works with any HTTP/JSON API, whatever language it was written in:
 * you describe the request (URL, headers, body template) and where to read
 * the answer (JSON paths), and MSBUNDLE does the rest.
 *
 * Template variables: {{phone}} 0241234567 · {{phone233}} 233241234567 · {{phoneIntl}} +233241234567
 *   {{network}} MTN|TELECEL|AT · {{networkCode}} your mapping · {{plan}} bundle code (default: size in GB)
 *   {{sizeGB}} · {{sizeMB}} (1 GB = 1024) · {{sizeMB1000}} (1 GB = 1000) · {{reference}} unique order reference · {{orderId}} · {{ref}} provider's ref (status calls)
 *   {{apiKey}} · {{secret}} · {{username}} · {{accountId}}
 */

export type CustomEndpoint = {
  method: "GET" | "POST" | "PUT";
  path: string; // appended to baseUrl, may contain {{vars}}
  bodyType: "json" | "form" | "none";
  body: string; // template
};

export type CustomConfig = {
  baseUrl: string;
  headers: string; // JSON object template, e.g. {"Authorization":"Bearer {{apiKey}}"}
  secrets: { apiKey?: string; secret?: string; username?: string; accountId?: string };
  networkCodes: { MTN: string; TELECEL: string; AT: string };
  purchase: CustomEndpoint & {
    successPath: string; // e.g. "success" or "status" — blank means "any 2xx is success"
    successValues: string; // e.g. "true,1,success,ok"
    refPath: string; // e.g. "data.reference"
    statusPath: string; // e.g. "data.status"
    messagePath: string; // e.g. "message"
    balancePath: string; // e.g. "balance.current" (optional)
  };
  status: CustomEndpoint & { statusPath: string; messagePath: string };
  balance: CustomEndpoint & { balancePath: string };
  completedValues: string; // e.g. "SUCCESSFUL,delivered,completed,success"
  failedValues: string; // e.g. "FAILED,failed,cancelled,refunded,reversed"
};

const list = (s: string) =>
  s.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

export function readPath(obj: unknown, path: string): unknown {
  if (!path) return undefined;
  let cur: unknown = obj;
  for (const key of path.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

function vars(cfg: CustomConfig, input: FulfilInput | null, plan?: string): Record<string, string> {
  const p = input?.phone ?? "";
  const v: Record<string, string> = {
    apiKey: cfg.secrets.apiKey ?? "",
    secret: cfg.secrets.secret ?? "",
    username: cfg.secrets.username ?? "",
    accountId: cfg.secrets.accountId ?? "",
  };
  if (input) {
    Object.assign(v, {
      phone: p,
      phone233: p ? "233" + p.slice(1) : "",
      phoneIntl: p ? "+233" + p.slice(1) : "",
      network: input.network,
      networkCode: cfg.networkCodes[input.network] || input.network,
      plan: plan || String(input.sizeGB),
      sizeGB: String(input.sizeGB),
      sizeMB: String(Math.round(input.sizeGB * 1024)),
      sizeMB1000: String(Math.round(input.sizeGB * 1000)),
      reference: input.clientRef,
      orderId: input.orderId,
      ref: input.supplierRef || input.clientRef,
    });
  }
  return v;
}

function render(tpl: string, v: Record<string, string>, mode: "raw" | "json" | "url" = "raw"): string {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => {
    const val = v[k] ?? "";
    if (mode === "json") return JSON.stringify(val).slice(1, -1);
    if (mode === "url") return encodeURIComponent(val);
    return val;
  });
}

async function call(cfg: CustomConfig, ep: CustomEndpoint, v: Record<string, string>) {
  let headers: Record<string, string> = {};
  try {
    headers = JSON.parse(render(cfg.headers || "{}", v, "json"));
  } catch {
    throw new Error("Headers are not valid JSON");
  }
  const url = cfg.baseUrl.replace(/\/$/, "") + render(ep.path, v, "url");
  const init: RequestInit = { method: ep.method, headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(20_000) };
  if (ep.method !== "GET" && ep.bodyType !== "none") {
    if (ep.bodyType === "json") {
      const body = render(ep.body || "{}", v, "json");
      try {
        JSON.parse(body);
      } catch {
        throw new Error("Body template is not valid JSON");
      }
      init.body = body;
      (init.headers as Record<string, string>)["content-type"] = "application/json";
    } else {
      init.body = render(ep.body || "", v, "url");
      (init.headers as Record<string, string>)["content-type"] = "application/x-www-form-urlencoded";
    }
  }
  const res = await fetch(url, init);
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* non-JSON reply */
  }
  return { res, body };
}

function mapState(cfg: CustomConfig, raw: unknown): SupplierResult["state"] {
  const s = String(raw ?? "").toLowerCase();
  if (s && list(cfg.completedValues).includes(s)) return "completed";
  if (s && list(cfg.failedValues).includes(s)) return "failed";
  return "processing";
}

const str = (x: unknown) => (x == null ? undefined : typeof x === "object" ? JSON.stringify(x) : String(x));

export function makeCustom(id: string, label: string, cfg: CustomConfig): Supplier {
  const planFor = (input: FulfilInput) => input.bundle?.provider_codes?.[id]?.plan || undefined;
  const self: Supplier = {
    name: id,
    label,
    configured: () => !!cfg.baseUrl && !!cfg.purchase?.path,
    supports: (input) => {
      const c = input.bundle?.provider_codes?.[id];
      return c?.enabled !== false && c?.plan !== "-";
    },
    cost: (input) => {
      const c = input.bundle?.provider_codes?.[id]?.cost ?? input.bundle?.supplier_price;
      return c == null ? null : Number(c);
    },

    async send(input) {
      const v = vars(cfg, input, planFor(input));
      const { res, body } = await call(cfg, cfg.purchase, v);
      const p = cfg.purchase;
      const message = str(readPath(body, p.messagePath)) ?? (typeof body === "string" ? body.slice(0, 200) : undefined);
      const balRaw = readPath(body, p.balancePath);
      const balance = balRaw != null && Number.isFinite(Number(balRaw)) ? Number(balRaw) : undefined;
      if (res.status >= 500) return { state: "processing", message: message ?? `Provider error ${res.status}` };
      const okFlag = p.successPath ? list(p.successValues || "true,1,success,ok").includes(String(readPath(body, p.successPath)).toLowerCase()) : true;
      if (!res.ok || !okFlag) {
        return { state: "failed", rejected: true, rawStatus: String(res.status), message: message ?? `Refused (${res.status})`, balance };
      }
      const rawStatus = str(readPath(body, p.statusPath));
      return { state: mapState(cfg, rawStatus), ref: str(readPath(body, p.refPath)) ?? input.clientRef, rawStatus, message, balance };
    },

    async status(input) {
      if (!cfg.status?.path) return { state: "processing", message: "No status endpoint configured" };
      const { res, body } = await call(cfg, cfg.status, vars(cfg, input, planFor(input)));
      if (!res.ok) return { state: "processing", message: `Status check failed (${res.status})` };
      const rawStatus = str(readPath(body, cfg.status.statusPath));
      return { state: mapState(cfg, rawStatus), ref: input.supplierRef ?? undefined, rawStatus, message: str(readPath(body, cfg.status.messagePath)) };
    },

    async balance() {
      if (!cfg.balance?.path) return null;
      const { res, body } = await call(cfg, cfg.balance, vars(cfg, null));
      if (!res.ok) throw new Error(`Balance check failed (${res.status})`);
      const b = Number(readPath(body, cfg.balance.balancePath));
      return Number.isFinite(b) ? b : null;
    },
  };
  return self;
}

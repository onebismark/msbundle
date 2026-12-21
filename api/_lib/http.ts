export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

export function fail(message: string, status = 400): Response {
  return json({ ok: false, error: message }, status);
}

export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    return {} as T;
  }
}

/** Wrap a handler so unexpected errors become a clean 500 instead of a crash page. */
export function handle(fn: (request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    try {
      return await fn(request);
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "Server error";
      return fail(msg.startsWith("Missing environment") ? msg : "Server error, please try again.", 500);
    }
  };
}

/* ---------------------------- phone helpers ---------------------------- */

const PREFIX_NETWORK: Record<string, "MTN" | "TELECEL" | "AT"> = {
  "024": "MTN", "054": "MTN", "055": "MTN", "059": "MTN", "025": "MTN", "053": "MTN",
  "020": "TELECEL", "050": "TELECEL",
  "026": "AT", "056": "AT", "027": "AT", "057": "AT",
};

/** Normalises +233 / 233 / 0 forms to 0XXXXXXXXX. Returns "" if invalid. */
export function normalizePhone(input: string): string {
  let d = String(input ?? "").replace(/\D/g, "");
  if (d.startsWith("233") && d.length === 12) d = "0" + d.slice(3);
  if (d.length === 9) d = "0" + d;
  return /^0[235]\d{8}$/.test(d) ? d : "";
}

export function networkForPhone(phone: string): "MTN" | "TELECEL" | "AT" | null {
  return PREFIX_NETWORK[phone.slice(0, 3)] ?? null;
}

export function maskPhone(phone: string): string {
  return phone.length === 10 ? `${phone.slice(0, 3)} ••• ${phone.slice(6)}` : phone;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

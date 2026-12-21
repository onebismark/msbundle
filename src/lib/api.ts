/** Tiny fetch wrapper for the /api functions. */

const TOKEN_KEY = "msbundle.admin.token";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string | null {
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const { token, expiresAt } = JSON.parse(raw) as { token: string; expiresAt: number };
    if (!token || expiresAt < Date.now()) return null;
    return token;
  } catch {
    return null;
  }
}

export function setToken(token: string | null, expiresAt = 0): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, JSON.stringify({ token, expiresAt }));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, init);
  } catch {
    throw new ApiError("Network problem — check your connection and try again.", 0);
  }
  const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || body.ok === false) {
    if (res.status === 401 && path.startsWith("/api/admin")) {
      setToken(null);
      if (!location.pathname.startsWith("/admin/login")) location.assign("/admin/login");
    }
    throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status);
  }
  return body as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path);
}

export function apiPost<T>(path: string, data: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function adminCall<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  const token = getToken();
  return request<T>("/api/admin", {
    method: "POST",
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ action, ...data }),
  });
}

/** Tell every page that polls the data layer to re-read now. */
export function notifyDataChanged(): void {
  window.dispatchEvent(new Event("storage"));
}

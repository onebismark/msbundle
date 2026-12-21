/**
 * Admin auth — prototype-grade, no backend.
 * Password lives in localStorage so it can be changed. Session is a flag in localStorage.
 *
 * This is NOT secure for production. When a real backend is wired up, replace this
 * with server-validated sessions and HTTPS-only cookies.
 */

const PASSWORD_KEY = "msbundle.admin.password";
const SESSION_KEY = "msbundle.admin.session";
const DEFAULT_PASSWORD = "admin1234";
const MIN_PASSWORD_LENGTH = 4;

export const DEFAULT_ADMIN_PASSWORD = DEFAULT_PASSWORD;

export function getCurrentPassword(): string {
  try {
    return localStorage.getItem(PASSWORD_KEY) || DEFAULT_PASSWORD;
  } catch {
    return DEFAULT_PASSWORD;
  }
}

export function isDefaultPassword(): boolean {
  return getCurrentPassword() === DEFAULT_PASSWORD;
}

export function login(password: string): boolean {
  if (password === getCurrentPassword()) {
    try {
      localStorage.setItem(SESSION_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    return true;
  }
  return false;
}

export function logout(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function isAuthenticated(): boolean {
  try {
    return !!localStorage.getItem(SESSION_KEY);
  } catch {
    return false;
  }
}

export type PasswordChangeResult =
  | { ok: true }
  | { ok: false; reason: "wrong-old" | "too-short" | "same" };

export function changePassword(
  oldPassword: string,
  newPassword: string,
): PasswordChangeResult {
  if (oldPassword !== getCurrentPassword()) {
    return { ok: false, reason: "wrong-old" };
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, reason: "too-short" };
  }
  if (newPassword === oldPassword) {
    return { ok: false, reason: "same" };
  }
  try {
    localStorage.setItem(PASSWORD_KEY, newPassword);
  } catch {
    /* ignore */
  }
  return { ok: true };
}

export const PASSWORD_RULES = {
  minLength: MIN_PASSWORD_LENGTH,
};

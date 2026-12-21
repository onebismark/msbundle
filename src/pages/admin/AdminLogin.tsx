import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { isAuthenticated, login } from "../../lib/admin";

export function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  // Already authenticated → redirect (uses <Navigate> so we don't navigate during render)
  if (isAuthenticated()) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      if (await login(password)) {
        navigate("/admin", { replace: true });
        return;
      }
      setError("Incorrect password.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't sign in.");
    }
    setBusy(false);
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 bg-page">
      {/* Background glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[480px] w-[480px] rounded-full bg-brand-blue/20 blur-[160px]" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[300px] w-[300px] rounded-full bg-brand-green/15 blur-[140px]" />
      </div>

      <div className="relative w-full max-w-sm">
        <Link to="/" className="flex items-center justify-center gap-3 mb-8 animate-fade-in-up">
          <img
            src="/ms-app-icon.png"
            alt=""
            aria-hidden
            className="h-12 w-12 rounded-xl shadow-[0_0_24px_rgba(30,91,255,0.45)]"
          />
          <div className="text-left">
            <div className="text-lg font-bold text-fg leading-tight">MS Bundle</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green font-semibold">
              Admin panel
            </div>
          </div>
        </Link>

        <div
          className="card-shadow rounded-2xl bg-card ring-1 ring-line p-7 sm:p-8 animate-fade-in-up"
          style={{ animationDelay: "60ms" }}
        >
          <h1 className="text-2xl font-bold text-fg tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-fg-muted">
            Enter the admin password to manage orders and bundles.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2"
              >
                Password
              </label>
              <div
                className={`flex items-center rounded-xl bg-surface ring-1 transition ${
                  error
                    ? "ring-red-500/60"
                    : "ring-line focus-within:ring-brand-blue/60 focus-within:bg-surface-hover"
                }`}
              >
                <span className="pl-3.5 pr-1 text-fg-subtle">
                  <LockIcon />
                </span>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  autoFocus
                  className="flex-1 bg-transparent py-3 text-base text-fg placeholder:text-fg-subtle focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="px-3 py-3 text-fg-subtle hover:text-fg transition"
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {error && (
                <p className="mt-2 text-xs text-red-500 dark:text-red-400">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={!password || busy}
              className="w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 active:brightness-95 disabled:from-surface-hover disabled:to-surface-hover disabled:text-fg-subtle disabled:cursor-not-allowed transition shadow-[0_10px_30px_-8px_rgba(30,215,96,0.4)] disabled:shadow-none"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-line text-xs text-fg-subtle leading-relaxed">
            First sign-in uses the <span className="font-mono text-fg">ADMIN_PASSWORD</span>{" "}
            you set in Vercel. Change it in Settings afterwards.
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link
            to="/"
            className="text-sm text-fg-muted hover:text-fg transition inline-flex items-center gap-1.5"
          >
            <ArrowLeftIcon />
            Back to site
          </Link>
        </div>
      </div>
    </div>
  );
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect
        x="3.5"
        y="7"
        width="9"
        height="7"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M1.5 8s2.5-5 6.5-5 6.5 5 6.5 5-2.5 5-6.5 5-6.5-5-6.5-5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M2 2l12 12M5.5 5.5C3 6.8 1.5 8 1.5 8S4 13 8 13c1.2 0 2.2-.3 3-.7M10.5 10.5C13 9.2 14.5 8 14.5 8S12 3 8 3c-.5 0-1 .1-1.5.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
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

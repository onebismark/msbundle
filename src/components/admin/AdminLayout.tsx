import { useEffect, useState } from "react";
import { Navigate, Outlet, ScrollRestoration } from "react-router-dom";
import { hasSynced, isAuthenticated, isDefaultPassword, loadAdminInfo, lowBalanceSuppliers, syncAdminData } from "../../lib/admin";
import { AdminSidebar } from "./AdminSidebar";

export function AdminLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [ready, setReady] = useState(hasSynced());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [, force] = useState(0);
  const authed = isAuthenticated();

  // Load orders + bundles from the server, then keep them fresh.
  useEffect(() => {
    if (!authed) return;
    let alive = true;
    const tick = async (first = false) => {
      try {
        if (first) await loadAdminInfo();
        await syncAdminData();
        if (alive) {
          setReady(true);
          setLoadError(null);
          force((n) => n + 1);
        }
      } catch (e) {
        if (alive && first) setLoadError(e instanceof Error ? e.message : "Couldn't reach the server");
      }
    };
    tick(true);
    const i = window.setInterval(() => {
      if (document.visibilityState === "visible") tick();
    }, 10_000);
    return () => {
      alive = false;
      window.clearInterval(i);
    };
  }, [authed]);

  if (!authed) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!ready) {
    return (
      <div className="min-h-screen bg-page text-fg grid place-items-center px-6 text-center">
        {loadError ? (
          <div className="max-w-sm">
            <div className="text-lg font-semibold">Couldn't load the admin</div>
            <p className="mt-2 text-sm text-fg-muted">{loadError}</p>
            <button
              type="button"
              onClick={() => location.reload()}
              className="mt-4 px-4 py-2 rounded-xl bg-surface ring-1 ring-line text-sm font-semibold"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="text-sm text-fg-muted">Loading orders…</div>
        )}
      </div>
    );
  }

  const showDefaultPasswordBanner = isDefaultPassword();

  return (
    <div className="min-h-screen bg-page text-fg flex">
      <AdminSidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between gap-3 px-4 h-14 bg-header backdrop-blur-xl border-b border-line">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="grid place-items-center h-9 w-9 rounded-full text-fg-muted hover:bg-surface hover:text-fg transition"
          >
            <MenuIcon />
          </button>
          <div className="flex items-center gap-2">
            <img
              src="/ms-app-icon.png"
              alt=""
              aria-hidden
              className="h-7 w-7 rounded-md"
            />
            <span className="font-bold text-sm">Admin</span>
          </div>
          <div className="w-9" />
        </header>

        {/* Default password banner */}
        {showDefaultPasswordBanner && <DefaultPasswordBanner />}
        {lowBalanceSuppliers().map((h) => (
          <div key={h.name} className="bg-red-500/10 border-b border-red-500/30 px-4 sm:px-6 lg:px-8 py-2.5 text-sm text-red-700 dark:text-red-200">
            {h.label} wallet is low ({h.balance ? `GHS ${h.balance.amount.toFixed(2)}` : ""}). Top it up so orders keep delivering.
          </div>
        ))}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      <ScrollRestoration />
    </div>
  );
}

function DefaultPasswordBanner() {
  return (
    <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-3 text-sm text-amber-700 dark:text-amber-200">
      <WarningIcon />
      <span className="flex-1">
        You're still signing in with the ADMIN_PASSWORD from Vercel.{" "}
        <a
          href="/admin/settings"
          className="font-semibold underline hover:no-underline"
        >
          Change it now
        </a>
        .
      </span>
    </div>
  );
}

function MenuIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
      <path
        d="M2 5h14M2 9h14M2 13h14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M8 2l6.5 12h-13L8 2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M8 6.5v3M8 11.5v.01"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

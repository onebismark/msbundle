import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { logout } from "../../lib/admin";
import { getOrders } from "../../lib/orders";
import { ThemeToggle } from "../ThemeToggle";

const NAV = [
  { to: "/admin", label: "Dashboard", end: true, icon: <DashboardIcon /> },
  { to: "/admin/orders", label: "Orders", icon: <OrdersIcon />, badgeKey: "pending" as const },
  { to: "/admin/bundles", label: "Bundles", icon: <BundlesIcon /> },
  { to: "/admin/site", label: "Site layout", icon: <DashboardIcon /> },
  { to: "/admin/suppliers", label: "Suppliers & store", icon: <BundlesIcon /> },
  { to: "/admin/providers", label: "API keys", icon: <SettingsIcon /> },
  { to: "/admin/earnings", label: "Earnings", icon: <EarningsIcon /> },
  { to: "/admin/settings", label: "Settings", icon: <SettingsIcon /> },
];

export function AdminSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [pendingCount, setPendingCount] = useState(0);
  const navigate = useNavigate();

  // Refresh the pending-orders badge periodically
  useEffect(() => {
    const refresh = () => {
      setPendingCount(getOrders().filter((o) => o.status === "pending").length);
    };
    refresh();
    const i = window.setInterval(refresh, 3000);
    window.addEventListener("storage", refresh);
    return () => {
      window.clearInterval(i);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/admin/login");
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          className="lg:hidden fixed inset-0 z-30 bg-black/50"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 transform transition-transform lg:transform-none flex flex-col bg-card border-r border-line ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand */}
        <div className="px-5 pt-5 pb-4 flex items-center justify-between">
          <Link to="/admin" onClick={onClose} className="flex items-center gap-2.5">
            <img
              src="/ms-icon-96.png"
              alt=""
              aria-hidden="true"
              className="h-8 w-8 rounded-lg shadow-[0_0_14px_rgba(30,91,255,0.35)]"
            />
            <div className="leading-tight">
              <div className="font-bold text-fg">MS Bundle</div>
              <div className="text-[10px] uppercase tracking-[0.16em] text-brand-green-600 dark:text-brand-green font-semibold">
                Admin
              </div>
            </div>
          </Link>

          {/* Mobile close */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="lg:hidden grid place-items-center h-8 w-8 rounded-full text-fg-muted hover:bg-surface hover:text-fg transition"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? "bg-surface text-fg ring-1 ring-line"
                    : "text-fg-muted hover:bg-surface hover:text-fg"
                }`
              }
            >
              <span className="text-fg-subtle group-hover:text-fg transition">
                {item.icon}
              </span>
              <span className="flex-1">{item.label}</span>
              {item.badgeKey === "pending" && pendingCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-brand-green text-ink-950 text-[10px] font-bold tabular-nums">
                  {pendingCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="border-t border-line p-3 space-y-2">
          <Link
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-fg-muted hover:bg-surface hover:text-fg transition"
          >
            <ExternalIcon />
            Visit site
          </Link>

          <div className="flex items-center gap-2 px-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 flex items-center gap-2 justify-center px-3 py-2 rounded-full text-sm font-semibold text-fg bg-surface ring-1 ring-line hover:ring-line-strong hover:bg-surface-hover transition"
            >
              <LogoutIcon />
              Sign out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Icons                                                                      */
/* -------------------------------------------------------------------------- */

function DashboardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="2" y="2" width="5.5" height="6" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.5" y="2" width="5.5" height="4" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2" y="9" width="5.5" height="5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.5" y="7" width="5.5" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function OrdersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M2 5l6-3 6 3v6l-6 3-6-3V5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M2 5l6 3 6-3M8 8v6" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function BundlesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="2" y="2" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.5" y="2" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2" y="8.5" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.5" y="8.5" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function EarningsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M2 12l3.5-4 3 3L13 4M9 4h4v4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M2 14h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 1.5v1.7M8 12.8v1.7M3 8H1.5M14.5 8H13M4.5 4.5L3.5 3.5M12.5 12.5L11.5 11.5M4.5 11.5L3.5 12.5M12.5 3.5L11.5 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M5 3H3v8h8V9M6 8l5-5M8 3h3v3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M9 4V2.5a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V10"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M6 7h6m0 0L9.5 4.5M12 7l-2.5 2.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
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

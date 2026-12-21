import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { ThemeToggle } from "./ThemeToggle";
import { useSite } from "../lib/site";

/** Internal links use the router (instant), anything else is a normal link. */
export function SmartLink({ to, className, children, onClick }: { to: string; className?: string; children: React.ReactNode; onClick?: () => void }) {
  if (to.startsWith("/")) {
    return (
      <NavLink to={to} end={to === "/"} onClick={onClick}
        className={({ isActive }) => `${className ?? ""} ${isActive ? "is-active" : ""}`}>
        {children}
      </NavLink>
    );
  }
  return <a href={to} className={className} target="_blank" rel="noopener noreferrer" onClick={onClick}>{children}</a>;
}

export function Header() {
  const site = useSite();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 bg-header border-b border-line">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2 min-w-0" onClick={() => setOpen(false)}>
          {site.brand.logoUrl && (
            <img src={site.brand.logoUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-lg object-cover" />
          )}
          <span className="font-bold text-fg truncate">{site.brand.name}</span>
        </Link>

        <nav className="hidden sm:flex items-center gap-1">
          {site.nav.map((n) => (
            <SmartLink key={n.url + n.label} to={n.url}
              className="px-3 py-1.5 rounded-lg text-sm font-medium text-fg-muted hover:text-fg hover:bg-surface [&.is-active]:text-fg [&.is-active]:bg-surface">
              {n.label}
            </SmartLink>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          {site.theme.showToggle && <ThemeToggle />}
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}
            className="sm:hidden grid place-items-center h-9 w-9 rounded-lg text-fg hover:bg-surface">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
              <path d={open ? "M4 4l10 10M14 4 4 14" : "M2 5h14M2 9h14M2 13h14"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav className="sm:hidden border-t border-line px-2 py-2 bg-header">
          {site.nav.map((n) => (
            <SmartLink key={n.url + n.label} to={n.url} onClick={() => setOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-[15px] font-medium text-fg-muted [&.is-active]:text-fg [&.is-active]:bg-surface">
              {n.label}
            </SmartLink>
          ))}
        </nav>
      )}
    </header>
  );
}

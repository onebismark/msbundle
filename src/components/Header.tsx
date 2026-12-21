import { NavLink } from "react-router-dom";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { to: "/", label: "Buy Data", end: true },
  { to: "/track", label: "Track Order" },
  { to: "/help", label: "Help" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-30 backdrop-blur-xl bg-header border-b border-line">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        <NavLink to="/" className="flex items-center gap-2.5 shrink-0">
          <img
            src="/ms-app-icon.png"
            alt=""
            aria-hidden="true"
            className="h-9 w-9 rounded-lg shadow-[0_0_18px_rgba(30,91,255,0.35)]"
          />
          <span className="font-bold text-fg text-lg tracking-tight">
            MS Bundle
          </span>
        </NavLink>

        <nav className="hidden sm:flex items-center gap-1 rounded-full bg-surface ring-1 ring-line p-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `px-4 py-1.5 text-sm font-medium rounded-full transition ${
                  isActive
                    ? "bg-fg text-page shadow-sm"
                    : "text-fg-muted hover:text-fg"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <NavLink
            to="/"
            end
            className="hidden sm:inline-flex items-center text-sm font-semibold px-4 py-2 rounded-full text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 shadow-[0_0_24px_rgba(30,215,96,0.30)]"
          >
            Buy now
          </NavLink>
        </div>
      </div>

      {/* Mobile nav */}
      <nav className="sm:hidden flex items-center gap-1 px-3 pb-2.5 -mt-1 overflow-x-auto">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `px-3.5 py-1.5 text-sm font-medium rounded-full whitespace-nowrap transition ${
                isActive
                  ? "bg-fg text-page"
                  : "text-fg-muted bg-surface ring-1 ring-line"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}

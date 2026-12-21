import { useEffect, useState } from "react";
import { getCurrentTheme, toggleTheme, type Theme } from "../lib/theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setLocalTheme] = useState<Theme>("dark");

  useEffect(() => {
    setLocalTheme(getCurrentTheme());
  }, []);

  const handleClick = () => {
    setLocalTheme(toggleTheme());
  };

  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label}
      title={label}
      className={`relative grid place-items-center h-9 w-9 rounded-full bg-surface ring-1 ring-line text-fg-muted hover:text-fg hover:ring-line-strong transition ${className}`}
    >
      <span className="sr-only">{label}</span>
      <span
        className={`absolute transition-all duration-300 ${
          isDark ? "opacity-100 scale-100 rotate-0" : "opacity-0 scale-50 -rotate-90"
        }`}
        aria-hidden
      >
        <SunIcon />
      </span>
      <span
        className={`absolute transition-all duration-300 ${
          isDark ? "opacity-0 scale-50 rotate-90" : "opacity-100 scale-100 rotate-0"
        }`}
        aria-hidden
      >
        <MoonIcon />
      </span>
    </button>
  );
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M20 14.5A8 8 0 0 1 9.5 4a1 1 0 0 0-1.4-1.1A9.5 9.5 0 1 0 21.1 15.9 1 1 0 0 0 20 14.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

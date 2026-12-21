import { useState } from "react";

type Variant = "icon" | "inline" | "button";

export function CopyButton({
  value,
  label = "Copy",
  variant = "icon",
  className = "",
}: {
  value: string;
  label?: string;
  variant?: Variant;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback for older browsers
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Copied" : label}
        title={copied ? "Copied!" : label}
        className={`inline-grid place-items-center h-7 w-7 rounded-md bg-surface ring-1 ring-line text-fg-muted hover:text-fg hover:ring-line-strong transition ${className}`}
      >
        {copied ? <CheckIcon /> : <ClipboardIcon />}
      </button>
    );
  }

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
          copied
            ? "text-brand-green-600 dark:text-brand-green"
            : "text-fg-muted hover:text-fg"
        } transition ${className}`}
      >
        {copied ? <CheckIcon /> : <ClipboardIcon />}
        {copied ? "Copied" : label}
      </button>
    );
  }

  // variant === "button"
  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
        copied
          ? "bg-brand-green/15 text-brand-green-700 dark:text-brand-green ring-1 ring-brand-green/30"
          : "bg-surface ring-1 ring-line text-fg hover:bg-surface-hover hover:ring-line-strong"
      } ${className}`}
    >
      {copied ? <CheckIcon /> : <ClipboardIcon />}
      {copied ? "Copied" : label}
    </button>
  );
}

function ClipboardIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect
        x="3.5"
        y="2.5"
        width="7"
        height="9"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5 2.5V2a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M2.5 7L6 10.5L11.5 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

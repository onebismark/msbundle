import { useSyncExternalStore } from "react";
import { DEFAULT_SITE, type SiteConfig } from "../../shared/site";
import { setContactFromSite } from "./contact";

export type { SiteConfig } from "../../shared/site";
export { DEFAULT_SITE, SECTION_LABELS } from "../../shared/site";

const RADII = {
  square: { lg: "4px", xl: "6px", "2xl": "8px", "3xl": "10px" },
  soft: { lg: "8px", xl: "12px", "2xl": "16px", "3xl": "22px" },
  round: { lg: "12px", xl: "18px", "2xl": "24px", "3xl": "32px" },
} as const;

const KEY = "msbundle.site";
let site: SiteConfig = DEFAULT_SITE;
const listeners = new Set<() => void>();

try {
  const raw = localStorage.getItem(KEY);
  if (raw) site = { ...DEFAULT_SITE, ...(JSON.parse(raw) as SiteConfig) };
} catch {
  /* ignore */
}
apply(site);


function apply(s: SiteConfig) {
  setContactFromSite(s);
  if (typeof document === "undefined") return;
  const root = document.documentElement.style;
  root.setProperty("--accent", s.theme.accent);
  root.setProperty("--accent2", s.theme.accent2);
  const r = RADII[s.theme.radius] ?? RADII.soft;
  for (const [k, v] of Object.entries(r)) root.setProperty(`--r-${k}`, v);
  document.title = s.seo.title;
  document.querySelector('meta[name="description"]')?.setAttribute("content", s.seo.description);
}

export function getSite(): SiteConfig {
  return site;
}

export function setSite(next: SiteConfig): void {
  site = next;
  apply(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function useSite(): SiteConfig {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => site,
  );
}

export function waLink(text?: string): string {
  const base = `https://wa.me/${site.contact.whatsapp}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

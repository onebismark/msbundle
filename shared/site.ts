/**
 * Everything a visitor sees, editable from /admin/site.
 * Shared by the browser (defaults + types) and the API (sanitising).
 */

export type SectionId = "hero" | "bundles" | "steps" | "why" | "faq" | "contact";
export type LinkItem = { label: string; url: string };
export type TextItem = { title: string; text: string };
export type FaqItem = { q: string; a: string };

export type SiteConfig = {
  brand: { name: string; tagline: string; logoUrl: string };
  theme: { mode: "light" | "dark" | "system"; accent: string; accent2: string; radius: "square" | "soft" | "round"; showToggle: boolean };
  seo: { title: string; description: string };
  nav: LinkItem[];
  sections: { id: SectionId; enabled: boolean }[];
  hero: { eyebrow: string; title: string; highlight: string; subtitle: string; cta: string; badges: string[] };
  bundles: { title: string; subtitle: string; showBestValue: boolean; showFilters: boolean };
  steps: { title: string; items: TextItem[] };
  why: { title: string; items: TextItem[] };
  faq: { title: string; items: FaqItem[] };
  contact: {
    title: string;
    text: string;
    whatsapp: string; // international digits, e.g. 233552628597
    email: string;
    hours: string;
    socials: LinkItem[];
    floatingWhatsApp: boolean;
  };
  order: { deliveryTime: string; successTitle: string; successText: string; supportText: string };
  footer: { text: string; links: LinkItem[]; copyright: string };
};

export const SECTION_LABELS: Record<SectionId, string> = {
  hero: "Hero (top banner)",
  bundles: "Bundles & prices",
  steps: "How it works",
  why: "Why choose us",
  faq: "Questions (FAQ)",
  contact: "Contact",
};

export const DEFAULT_SITE: SiteConfig = {
  brand: { name: "MS Bundle", tagline: "Cheap, reliable data for every Ghanaian network.", logoUrl: "/ms-icon-96.png" },
  theme: { mode: "light", accent: "#1E5BFF", accent2: "#16B850", radius: "soft", showToggle: true },
  seo: {
    title: "MS Bundle — Cheap Data Bundles in Ghana",
    description: "Buy MTN, Telecel and AirtelTigo data bundles in minutes. Pay with Mobile Money or card.",
  },
  nav: [
    { label: "Buy data", url: "/" },
    { label: "Track order", url: "/track" },
    { label: "Help", url: "/help" },
  ],
  sections: [
    { id: "hero", enabled: true },
    { id: "bundles", enabled: true },
    { id: "steps", enabled: true },
    { id: "why", enabled: true },
    { id: "faq", enabled: true },
    { id: "contact", enabled: true },
  ],
  hero: {
    eyebrow: "MTN · Telecel · AirtelTigo",
    title: "Data bundles,",
    highlight: "delivered in minutes.",
    subtitle: "Pick a bundle, enter the number, pay with Mobile Money. That's it.",
    cta: "See prices",
    badges: ["5–30 min delivery", "Paystack secured", "Open 24/7"],
  },
  bundles: { title: "Today's prices", subtitle: "All bundles are non-expiry unless stated.", showBestValue: true, showFilters: true },
  steps: {
    title: "How it works",
    items: [
      { title: "Choose a bundle", text: "Pick your network and the size you need." },
      { title: "Pay securely", text: "Mobile Money or card through Paystack." },
      { title: "Get your data", text: "It lands on the number automatically, usually within minutes." },
    ],
  },
  why: {
    title: "Why MS Bundle",
    items: [
      { title: "Fair prices", text: "Cheaper than buying straight from the network for most bundles." },
      { title: "Automatic delivery", text: "No waiting for someone to send it by hand." },
      { title: "Real support", text: "Chat with us on WhatsApp any time something isn't right." },
    ],
  },
  faq: {
    title: "Questions",
    items: [
      { q: "How long does delivery take?", a: "Usually 5–30 minutes after payment. Track it any time with your order ID." },
      { q: "Which numbers can I send to?", a: "Any MTN, Telecel or AirtelTigo number in Ghana, including numbers that aren't yours." },
      { q: "What if my data doesn't arrive?", a: "Contact us with your order ID. We resend it or refund you to your original payment method." },
      { q: "Do the bundles expire?", a: "Most of our bundles don't expire. The validity is shown on each bundle." },
    ],
  },
  contact: {
    title: "Need help?",
    text: "Message us on WhatsApp with your order ID and we'll sort it out.",
    whatsapp: "233552628597",
    email: "markmixstudios@gmail.com",
    hours: "Open 24/7",
    socials: [
      { label: "WhatsApp Channel", url: "https://whatsapp.com/channel/0029VaJe1CG4SpkEO7SnJo0Y" },
      { label: "X", url: "https://x.com/msbundle_" },
    ],
    floatingWhatsApp: true,
  },
  order: {
    deliveryTime: "5–30 minutes",
    successTitle: "Payment received",
    successText: "Your bundle is on its way. This page updates by itself.",
    supportText: "Not received after 30 minutes? Message us with your order ID.",
  },
  footer: { text: "Cheap, reliable data for every Ghanaian network.", links: [], copyright: "MS Bundle" },
};

/* ------------------------------- sanitising ------------------------------- */

const str = (v: unknown, fallback: string, max = 300) => (typeof v === "string" ? v.slice(0, max) : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const color = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], fallback: T): T => (opts.includes(v as T) ? (v as T) : fallback);

function url(v: unknown, fallback: string): string {
  if (typeof v !== "string") return fallback;
  const s = v.trim();
  if (!s) return "";
  if (s.startsWith("/") || /^https:\/\//i.test(s) || /^mailto:/i.test(s) || /^tel:/i.test(s)) return s.slice(0, 500);
  return fallback;
}

function links(v: unknown, fallback: LinkItem[], max = 8): LinkItem[] {
  if (!Array.isArray(v)) return fallback;
  return v
    .slice(0, max)
    .map((x) => ({ label: str((x as LinkItem)?.label, "", 40).trim(), url: url((x as LinkItem)?.url, "") }))
    .filter((x) => x.label && x.url);
}

function textItems(v: unknown, fallback: TextItem[]): TextItem[] {
  if (!Array.isArray(v)) return fallback;
  return v.slice(0, 8).map((x) => ({ title: str((x as TextItem)?.title, "", 80), text: str((x as TextItem)?.text, "", 400) })).filter((x) => x.title || x.text);
}

/** Merge anything the admin sends onto the defaults, dropping bad values. */
export function sanitizeSite(input: unknown, base: SiteConfig = DEFAULT_SITE): SiteConfig {
  const i = (input ?? {}) as Partial<Record<keyof SiteConfig, Record<string, unknown>>> & Record<string, unknown>;
  const g = (k: keyof SiteConfig) => (i[k] && typeof i[k] === "object" ? (i[k] as Record<string, unknown>) : {});
  const b = base;

  const logo = g("brand").logoUrl;
  const logoUrl =
    typeof logo === "string" && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(logo) && logo.length < 200_000
      ? logo
      : url(logo, b.brand.logoUrl);

  const ids = Object.keys(SECTION_LABELS) as SectionId[];
  let sections = b.sections;
  if (Array.isArray(i.sections)) {
    const seen = new Set<SectionId>();
    sections = (i.sections as { id: SectionId; enabled: boolean }[])
      .filter((s) => ids.includes(s?.id) && !seen.has(s.id) && seen.add(s.id))
      .map((s) => ({ id: s.id, enabled: s.enabled !== false }));
    for (const id of ids) if (!seen.has(id)) sections.push({ id, enabled: false });
  }

  const hero = g("hero");
  const faq = g("faq");
  const contact = g("contact");
  return {
    brand: { name: str(g("brand").name, b.brand.name, 40) || b.brand.name, tagline: str(g("brand").tagline, b.brand.tagline, 160), logoUrl },
    theme: {
      mode: oneOf(g("theme").mode, ["light", "dark", "system"] as const, b.theme.mode),
      accent: color(g("theme").accent, b.theme.accent),
      accent2: color(g("theme").accent2, b.theme.accent2),
      radius: oneOf(g("theme").radius, ["square", "soft", "round"] as const, b.theme.radius),
      showToggle: bool(g("theme").showToggle, b.theme.showToggle),
    },
    seo: { title: str(g("seo").title, b.seo.title, 80), description: str(g("seo").description, b.seo.description, 200) },
    nav: links(i.nav, b.nav, 6),
    sections,
    hero: {
      eyebrow: str(hero.eyebrow, b.hero.eyebrow, 80),
      title: str(hero.title, b.hero.title, 80),
      highlight: str(hero.highlight, b.hero.highlight, 80),
      subtitle: str(hero.subtitle, b.hero.subtitle, 240),
      cta: str(hero.cta, b.hero.cta, 30),
      badges: Array.isArray(hero.badges) ? (hero.badges as unknown[]).slice(0, 4).map((x) => str(x, "", 40)).filter(Boolean) : b.hero.badges,
    },
    bundles: {
      title: str(g("bundles").title, b.bundles.title, 80),
      subtitle: str(g("bundles").subtitle, b.bundles.subtitle, 200),
      showBestValue: bool(g("bundles").showBestValue, b.bundles.showBestValue),
      showFilters: bool(g("bundles").showFilters, b.bundles.showFilters),
    },
    steps: { title: str(g("steps").title, b.steps.title, 80), items: textItems(g("steps").items, b.steps.items) },
    why: { title: str(g("why").title, b.why.title, 80), items: textItems(g("why").items, b.why.items) },
    faq: {
      title: str(faq.title, b.faq.title, 80),
      items: Array.isArray(faq.items)
        ? (faq.items as FaqItem[]).slice(0, 20).map((x) => ({ q: str(x?.q, "", 160), a: str(x?.a, "", 800) })).filter((x) => x.q && x.a)
        : b.faq.items,
    },
    contact: {
      title: str(contact.title, b.contact.title, 80),
      text: str(contact.text, b.contact.text, 300),
      whatsapp: typeof contact.whatsapp === "string" ? contact.whatsapp.replace(/\D/g, "").slice(0, 15) : b.contact.whatsapp,
      email: typeof contact.email === "string" && (contact.email === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) ? contact.email : b.contact.email,
      hours: str(contact.hours, b.contact.hours, 60),
      socials: links(contact.socials, b.contact.socials, 6),
      floatingWhatsApp: bool(contact.floatingWhatsApp, b.contact.floatingWhatsApp),
    },
    order: {
      deliveryTime: str(g("order").deliveryTime, b.order.deliveryTime, 40),
      successTitle: str(g("order").successTitle, b.order.successTitle, 80),
      successText: str(g("order").successText, b.order.successText, 300),
      supportText: str(g("order").supportText, b.order.supportText, 300),
    },
    footer: {
      text: str(g("footer").text, b.footer.text, 200),
      links: links(g("footer").links, b.footer.links, 8),
      copyright: str(g("footer").copyright, b.footer.copyright, 60),
    },
  };
}

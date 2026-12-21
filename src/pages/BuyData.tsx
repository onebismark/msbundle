import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BuyModal } from "../components/BuyModal";
import { NETWORKS, getNetwork, type NetworkFilter, type Plan } from "../lib/networks";
import { bundlesStatus, getPlansForFilter, getStoreInfo, loadPublicBundles } from "../lib/bundles";
import { calculateTotal, formatGHS } from "../lib/pricing";
import { useSite, waLink, type SiteConfig } from "../lib/site";

/**
 * Home page. Every section, its order and its text come from Site Layout (/admin/site).
 * Deliberately plain: no blur, no scroll effects, system fonts — so it opens fast on any phone.
 */
export function BuyData() {
  const site = useSite();
  const [version, setVersion] = useState(0);
  const [activePlan, setActivePlan] = useState<Plan | null>(null);

  useEffect(() => {
    const onChange = () => setVersion((v) => v + 1);
    window.addEventListener("storage", onChange);
    loadPublicBundles();
    return () => window.removeEventListener("storage", onChange);
  }, []);

  const store = getStoreInfo();
  void version;

  return (
    <div className="max-w-5xl mx-auto px-4">
      {(store.announcement || !store.open) && (
        <div className={`mt-4 rounded-xl px-4 py-3 text-sm border ${store.open ? "bg-brand-blue/10 border-brand-blue/25 text-fg" : "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"}`}>
          {!store.open && <strong>Checkout is paused. </strong>}
          {!store.open ? store.closedMessage : store.announcement}
          {!store.open && store.announcement && <span className="block mt-1">{store.announcement}</span>}
        </div>
      )}

      {site.sections.filter((s) => s.enabled).map((s) => {
        switch (s.id) {
          case "hero":
            return <Hero key="hero" site={site} />;
          case "bundles":
            return <Bundles key="bundles" site={site} version={version} onBuy={setActivePlan} />;
          case "steps":
            return <Cards key="steps" title={site.steps.title} items={site.steps.items} numbered />;
          case "why":
            return <Cards key="why" title={site.why.title} items={site.why.items} />;
          case "faq":
            return <Faq key="faq" site={site} />;
          case "contact":
            return <Contact key="contact" site={site} />;
          default:
            return null;
        }
      })}

      {activePlan && <BuyModal plan={activePlan} onClose={() => setActivePlan(null)} />}
    </div>
  );
}

/* --------------------------------- hero --------------------------------- */

function Hero({ site }: { site: SiteConfig }) {
  const h = site.hero;
  return (
    <section className="pt-10 sm:pt-16 pb-2">
      {h.eyebrow && <div className="text-sm font-semibold text-brand-blue">{h.eyebrow}</div>}
      <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-fg leading-[1.08] max-w-2xl">
        {h.title} {h.highlight && <span className="text-brand-blue">{h.highlight}</span>}
      </h1>
      {h.subtitle && <p className="mt-4 text-lg text-fg-muted max-w-xl leading-relaxed">{h.subtitle}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {h.cta && (
          <a href="#bundles" className="px-5 py-3 rounded-xl font-semibold text-white bg-brand-blue hover:opacity-90 active:opacity-80">
            {h.cta}
          </a>
        )}
        <Link to="/track" className="px-5 py-3 rounded-xl font-semibold text-fg bg-surface border border-line hover:bg-surface-hover">
          Track an order
        </Link>
      </div>
      {h.badges.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg-muted">
          {h.badges.map((b) => (
            <li key={b} className="inline-flex items-center gap-1.5">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden className="text-brand-green">
                <path d="M3 7.5 5.8 10 11 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {b}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* -------------------------------- bundles -------------------------------- */

function Bundles({ site, version, onBuy }: { site: SiteConfig; version: number; onBuy: (p: Plan) => void }) {
  const [filter, setFilter] = useState<NetworkFilter>("ALL");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const all = useMemo(() => getPlansForFilter("ALL"), [version]);
  const plans = filter === "ALL" ? all : all.filter((p) => p.network === filter);
  const state = bundlesStatus();

  const best = useMemo(() => {
    const out: Record<string, string> = {};
    if (!site.bundles.showBestValue) return out;
    for (const n of NETWORKS) {
      const list = all.filter((p) => p.network === n.code && p.sizeGB > 0);
      if (list.length < 2) continue;
      out[n.code] = list.reduce((a, b) => (b.price / b.sizeGB < a.price / a.sizeGB ? b : a)).id;
    }
    return out;
  }, [all, site.bundles.showBestValue]);

  return (
    <section id="bundles" className="pt-12 scroll-mt-16">
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-fg">{site.bundles.title}</h2>
          {site.bundles.subtitle && <p className="mt-1 text-fg-muted">{site.bundles.subtitle}</p>}
        </div>
      </div>

      {site.bundles.showFilters && (
        <div className="mt-5 flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
          {(["ALL", ...NETWORKS.map((n) => n.code)] as NetworkFilter[]).map((code) => {
            const active = filter === code;
            const net = code === "ALL" ? null : getNetwork(code);
            return (
              <button key={code} type="button" onClick={() => setFilter(code)}
                className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap border ${active
                  ? net ? `${net.activeBg} ${net.activeText} border-transparent` : "bg-fg text-page border-transparent"
                  : "bg-card text-fg-muted border-line hover:text-fg"}`}>
                {net ? net.name : "All"}
              </button>
            );
          })}
        </div>
      )}

      {plans.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-line bg-card p-6 text-center text-sm text-fg-muted">
          {state.status === "error" ? (
            <>Couldn't load bundles. <button type="button" className="font-semibold underline" onClick={() => loadPublicBundles()}>Try again</button></>
          ) : state.status === "ready" ? "No bundles available right now." : "Loading prices…"}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {plans.map((p) => (
            <BundleCard key={p.id} plan={p} best={best[p.network] === p.id} onBuy={() => onBuy(p)} />
          ))}
        </div>
      )}
    </section>
  );
}

function BundleCard({ plan, best, onBuy }: { plan: Plan; best: boolean; onBuy: () => void }) {
  const net = getNetwork(plan.network);
  return (
    <button type="button" onClick={onBuy}
      className="text-left rounded-2xl border border-line bg-card p-4 hover:border-brand-blue/50 active:scale-[0.98] transition-transform [content-visibility:auto]">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${net.badgeBg} ${net.badgeText}`}>{net.name}</span>
        {best && <span className="text-[11px] font-semibold text-brand-green">Best value</span>}
      </div>
      <div className="mt-3 text-2xl font-bold text-fg tabular-nums">{plan.size}</div>
      <div className="text-xs text-fg-subtle">{plan.validity}</div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="font-semibold text-fg tabular-nums">{formatGHS(calculateTotal(plan.price))}</span>
        <span className="text-sm font-semibold text-brand-blue">Buy →</span>
      </div>
    </button>
  );
}

/* ------------------------------ text sections ------------------------------ */

function Cards({ title, items, numbered = false }: { title: string; items: { title: string; text: string }[]; numbered?: boolean }) {
  if (!items.length) return null;
  return (
    <section className="pt-14">
      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-fg">{title}</h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {items.map((it, i) => (
          <div key={i} className="rounded-2xl border border-line bg-card p-5">
            {numbered && (
              <div className="h-8 w-8 rounded-full bg-brand-blue/12 text-brand-blue grid place-items-center text-sm font-bold">{i + 1}</div>
            )}
            <div className={`${numbered ? "mt-3" : ""} font-semibold text-fg`}>{it.title}</div>
            <p className="mt-1 text-sm text-fg-muted leading-relaxed">{it.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Faq({ site, limit }: { site: SiteConfig; limit?: number }) {
  const items = limit ? site.faq.items.slice(0, limit) : site.faq.items;
  if (!items.length) return null;
  return (
    <section className="pt-14">
      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-fg">{site.faq.title}</h2>
      <div className="mt-5 rounded-2xl border border-line bg-card divide-y divide-line">
        {items.map((f, i) => (
          <details key={i} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-fg">
              {f.q}
              <span className="text-fg-subtle group-open:rotate-45 transition-transform text-xl leading-none">+</span>
            </summary>
            <p className="mt-2 text-sm text-fg-muted leading-relaxed whitespace-pre-line">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Contact({ site }: { site: SiteConfig }) {
  const c = site.contact;
  return (
    <section className="pt-14">
      <div className="rounded-2xl border border-line bg-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-fg">{c.title}</h2>
          {c.text && <p className="mt-1 text-fg-muted max-w-md">{c.text}</p>}
          {c.hours && <p className="mt-1 text-sm text-fg-subtle">{c.hours}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {c.whatsapp && (
            <a href={waLink(`Hi ${site.brand.name}`)} target="_blank" rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl font-semibold text-white bg-[#1faa53] hover:opacity-90">WhatsApp us</a>
          )}
          {c.email && (
            <a href={`mailto:${c.email}`} className="px-5 py-3 rounded-xl font-semibold text-fg bg-surface border border-line">Email</a>
          )}
        </div>
      </div>
    </section>
  );
}

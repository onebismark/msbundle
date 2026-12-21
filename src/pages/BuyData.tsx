import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  NETWORKS,
  getNetwork,
  type Network,
  type NetworkFilter,
  type Plan,
} from "../lib/networks";
import { bundlesStatus, getPlansForFilter, getStoreInfo, loadPublicBundles } from "../lib/bundles";
import { calculateTotal, formatGHS } from "../lib/pricing";
import { BuyModal } from "../components/BuyModal";

export function BuyData() {
  const [filter, setFilter] = useState<NetworkFilter>("ALL");
  const [activePlan, setActivePlan] = useState<Plan | null>(null);

  const [version, setVersion] = useState(0);

  // Prices come from the server so every visitor sees the same, current list.
  useEffect(() => {
    const onChange = () => setVersion((v) => v + 1);
    window.addEventListener("storage", onChange);
    loadPublicBundles();
    return () => window.removeEventListener("storage", onChange);
  }, []);
  const loadState = bundlesStatus();
  const store = getStoreInfo();

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plans = useMemo(() => getPlansForFilter(filter), [filter, version]);

  // When filter = ALL, render grouped sections (MTN, Telecel, AT)
  const grouped = useMemo(() => {
    if (filter !== "ALL") return null;
    return NETWORKS.map((network) => ({
      network,
      plans: plans.filter((p) => p.network === network.code),
    }));
  }, [filter, plans]);

  // Lowest GHS-per-GB plan per network → "Best value" tag.
  // Computed from the LIVE active plans so admin edits influence which one wins.
  const bestValueIds = useMemo(() => {
    const allActive = getPlansForFilter("ALL");
    const map: Record<string, string> = {};
    NETWORKS.forEach((n) => {
      const np = allActive.filter((p) => p.network === n.code);
      if (np.length === 0) return;
      const best = np.reduce((prev, curr) => {
        const prevPpgb = calculateTotal(prev.price) / prev.sizeGB;
        const currPpgb = calculateTotal(curr.price) / curr.sizeGB;
        return currPpgb < prevPpgb ? curr : prev;
      });
      map[n.code] = best.id;
    });
    return map;
  }, [plans]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-12 pb-24">
      {(store.announcement || !store.open) && (
        <div
          className={`mb-6 rounded-2xl px-4 py-3 text-sm ring-1 ${
            store.open
              ? "bg-brand-blue/10 ring-brand-blue/30 text-fg"
              : "bg-amber-500/10 ring-amber-500/30 text-amber-800 dark:text-amber-200"
          }`}
        >
          {!store.open && <span className="font-semibold">Checkout is paused. </span>}
          {!store.open ? store.closedMessage : store.announcement}
          {!store.open && store.announcement && <span className="block mt-1">{store.announcement}</span>}
        </div>
      )}
      <Hero />

      {/* Bundles section */}
      <section id="bundles" className="mt-16 sm:mt-24 scroll-mt-24">
        <SectionHeader
          eyebrow="Browse bundles"
          title="Pick your bundle"
          aside={`${plans.length} available`}
        />

        {loadState.status !== "ready" && plans.length === 0 && (
          <div className="mt-6 rounded-2xl bg-card ring-1 ring-line p-6 text-center text-sm text-fg-muted">
            {loadState.status === "error" ? (
              <>
                Couldn't load bundles. {loadState.error}{" "}
                <button type="button" className="font-semibold underline" onClick={() => loadPublicBundles()}>
                  Try again
                </button>
              </>
            ) : (
              "Loading today's prices…"
            )}
          </div>
        )}

        {/* Filter chips */}
        <div
          className="mt-7 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1.5 -mx-1 px-1 animate-fade-in-up"
          style={{ animationDelay: "120ms" }}
        >
          <FilterChip
            label="All bundles"
            active={filter === "ALL"}
            onClick={() => setFilter("ALL")}
            activeClass="bg-fg text-page"
          />
          {NETWORKS.map((n) => (
            <FilterChip
              key={n.code}
              label={n.name}
              active={filter === n.code}
              onClick={() => setFilter(n.code)}
              activeClass={`${n.activeBg} ${n.activeText}`}
            />
          ))}
        </div>

        {/* Bundle grid(s) */}
        <div className="mt-7">
          {grouped ? (
            grouped.map((g, idx) => (
              <NetworkSection
                key={g.network.code}
                network={g.network}
                plans={g.plans}
                bestValueId={bestValueIds[g.network.code]}
                onBuy={setActivePlan}
                style={{ animationDelay: `${180 + idx * 80}ms` }}
              />
            ))
          ) : (
            <BundleGrid
              plans={plans}
              bestValueIds={bestValueIds}
              onBuy={setActivePlan}
            />
          )}
        </div>
      </section>

      <HowItWorks />
      <FaqSnippet />
      <CtaBanner onScrollUp={scrollToTop} />

      {activePlan && (
        <BuyModal plan={activePlan} onClose={() => setActivePlan(null)} />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Hero                                                                       */
/* -------------------------------------------------------------------------- */

function Hero() {
  return (
    <section className="text-center max-w-4xl mx-auto pt-2 sm:pt-8">
      <div className="inline-flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-fg-muted bg-surface ring-1 ring-line rounded-full px-4 py-1.5 animate-fade-in-up">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-brand-green opacity-75 animate-ping" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-green" />
        </span>
        Live across Ghana
      </div>

      <h1
        className="mt-7 text-[2.6rem] sm:text-6xl lg:text-7xl xl:text-[5.5rem] leading-[0.95] font-bold tracking-tight text-fg animate-fade-in-up"
        style={{ animationDelay: "80ms" }}
      >
        Buy{" "}
        <span className="relative inline-block">
          <span className="bg-gradient-to-br from-brand-blue via-brand-blue-300 to-brand-green bg-clip-text text-transparent">
            affordable
          </span>
          <span className="absolute -inset-x-2 -inset-y-1 bg-gradient-to-br from-brand-blue/15 to-brand-green/15 blur-2xl -z-10" />
        </span>{" "}
        data bundles.
      </h1>

      <p
        className="mt-6 text-lg sm:text-xl text-fg-muted max-w-xl mx-auto leading-relaxed animate-fade-in-up"
        style={{ animationDelay: "160ms" }}
      >
        Mobile data for any Ghanaian line, delivered fast.
      </p>

      {/* Trust strip */}
      <div
        className="mt-9 flex flex-wrap justify-center items-center gap-x-6 gap-y-3 text-sm text-fg-muted animate-fade-in-up"
        style={{ animationDelay: "240ms" }}
      >
        <TrustItem icon={<BoltIcon />} accent="text-brand-green">
          <span className="text-fg font-semibold">5–30 min</span> delivery
        </TrustItem>
        <Dot />
        <TrustItem icon={<ShieldIcon />} accent="text-brand-blue">
          <span className="text-fg font-semibold">Paystack</span> secured
        </TrustItem>
        <Dot />
        <TrustItem icon={<ClockIcon />} accent="text-brand-blue-300">
          Open <span className="text-fg font-semibold">24/7</span>
        </TrustItem>
      </div>
    </section>
  );
}

function TrustItem({
  icon,
  accent,
  children,
}: {
  icon: React.ReactNode;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={accent}>{icon}</span>
      <span>{children}</span>
    </span>
  );
}

function Dot() {
  return <span className="hidden sm:inline text-fg-subtle">·</span>;
}

/* -------------------------------------------------------------------------- */
/* Section header                                                             */
/* -------------------------------------------------------------------------- */

function SectionHeader({
  eyebrow,
  title,
  description,
  aside,
  centered = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  aside?: string;
  centered?: boolean;
}) {
  return (
    <div className={centered ? "text-center max-w-2xl mx-auto" : ""}>
      <div
        className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green animate-fade-in-up inline-flex items-center gap-2"
      >
        <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
        {eyebrow}
      </div>
      <div
        className={`mt-3 flex items-end justify-between gap-3 flex-wrap animate-fade-in-up ${centered ? "flex-col items-center" : ""}`}
        style={{ animationDelay: "60ms" }}
      >
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-fg tracking-tight">
          {title}
        </h2>
        {aside && (
          <span className="text-sm text-fg-subtle whitespace-nowrap pb-1">
            {aside}
          </span>
        )}
      </div>
      {description && (
        <p
          className={`mt-3 text-fg-muted leading-relaxed max-w-xl animate-fade-in-up ${centered ? "mx-auto" : ""}`}
          style={{ animationDelay: "120ms" }}
        >
          {description}
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Filter chip                                                                */
/* -------------------------------------------------------------------------- */

function FilterChip({
  label,
  active,
  onClick,
  activeClass,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  activeClass: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
        active
          ? `${activeClass} ring-1 ring-line-strong shadow-[0_4px_16px_-4px_rgba(0,0,0,0.25)] scale-[1.02]`
          : "bg-surface ring-1 ring-line text-fg-muted hover:text-fg hover:ring-line-strong"
      }`}
    >
      {label}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Network section + grid                                                     */
/* -------------------------------------------------------------------------- */

function NetworkSection({
  network,
  plans,
  bestValueId,
  onBuy,
  style,
}: {
  network: Network;
  plans: Plan[];
  bestValueId?: string;
  onBuy: (plan: Plan) => void;
  style?: React.CSSProperties;
}) {
  return (
    <div className="mt-12 first:mt-0 animate-fade-in-up" style={style}>
      <div className="flex items-center gap-3 mb-5">
        <span
          className={`inline-flex text-[11px] font-bold tracking-[0.14em] uppercase px-2.5 py-1 rounded-md ${network.badgeBg} ${network.badgeText}`}
        >
          {network.name}
        </span>
        <div className="flex-1 h-px bg-gradient-to-r from-line via-line to-transparent" />
        <span className="text-xs text-fg-subtle whitespace-nowrap">
          {plans.length} bundles
        </span>
      </div>
      <BundleGrid
        plans={plans}
        bestValueIds={bestValueId ? { [network.code]: bestValueId } : {}}
        onBuy={onBuy}
      />
    </div>
  );
}

function BundleGrid({
  plans,
  bestValueIds,
  onBuy,
}: {
  plans: Plan[];
  bestValueIds: Record<string, string>;
  onBuy: (plan: Plan) => void;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {plans.map((p, i) => (
        <div
          key={p.id}
          className="animate-fade-in-up"
          style={{ animationDelay: `${i * 30}ms` }}
        >
          <BundleCard
            plan={p}
            isBestValue={bestValueIds[p.network] === p.id}
            onBuy={() => onBuy(p)}
          />
        </div>
      ))}
    </div>
  );
}

function BundleCard({
  plan,
  isBestValue,
  onBuy,
}: {
  plan: Plan;
  isBestValue: boolean;
  onBuy: () => void;
}) {
  const network = getNetwork(plan.network);
  const total = calculateTotal(plan.price);

  // Split "10 GB" into the number and its unit for layered typography.
  const sizeMatch = plan.size.match(/^([\d.]+)\s*(.+)$/);
  const sizeNumber = sizeMatch?.[1] ?? plan.size;
  const sizeUnit = sizeMatch?.[2] ?? "";

  // Network-specific accent for the radial glow in the top-right corner.
  const accentRgb: Record<typeof plan.network, string> = {
    MTN: "255, 204, 0",
    TELECEL: "230, 0, 0",
    AT: "0, 62, 143",
  };
  const accent = accentRgb[plan.network];

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <button
      type="button"
      onClick={onBuy}
      onMouseMove={handleMouseMove}
      className="card-shadow group relative w-full text-left rounded-2xl bg-card ring-1 ring-line hover:ring-line-strong hover:-translate-y-1 hover:shadow-[0_28px_60px_-24px_rgba(30,91,255,0.32)] active:translate-y-0 transition-all duration-300 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:ring-offset-2 focus-visible:ring-offset-page h-full"
    >
      {/* Network-tinted radial glow (top-right) */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-300 group-hover:opacity-150"
        style={{
          background: `radial-gradient(ellipse 80% 70% at 100% 0%, rgba(${accent}, 0.13), transparent 65%)`,
        }}
        aria-hidden
      />

      {/* Mouse-tracking spotlight */}
      <div className="spotlight pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      <div className="relative z-10 p-5 sm:p-6 flex flex-col h-full">
        {/* Top row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`inline-flex text-[10px] font-bold tracking-[0.12em] uppercase px-2 py-1 rounded-md ${network.badgeBg} ${network.badgeText}`}
            >
              {network.name}
            </span>
            {isBestValue && (
              <span className="inline-flex items-center gap-1 text-[9px] font-bold tracking-[0.14em] uppercase px-1.5 py-1 rounded-md bg-brand-green/12 text-brand-green-700 dark:text-brand-green-300 ring-1 ring-brand-green/30">
                <SparkleIcon />
                Best
              </span>
            )}
          </div>
          <span className="grid place-items-center h-8 w-8 rounded-full bg-surface/80 backdrop-blur ring-1 ring-line text-fg-subtle group-hover:bg-brand-green group-hover:text-ink-950 group-hover:ring-brand-green/40 group-hover:scale-110 transition-all duration-300 shrink-0">
            <ArrowUpRightIcon />
          </span>
        </div>

        {/* Size — large number, smaller unit */}
        <div className="mt-7 sm:mt-9">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[2.5rem] sm:text-[3rem] font-black text-fg tabular-nums tracking-tight leading-[0.95]">
              {sizeNumber}
            </span>
            <span className="text-base sm:text-lg font-bold text-fg-muted">
              {sizeUnit}
            </span>
          </div>
          <div className="text-xs text-fg-subtle mt-2.5 font-medium">
            {plan.validity}
          </div>
        </div>

        {/* Push price to the bottom of the card */}
        <div className="flex-1 min-h-4" />

        {/* Price footer */}
        <div className="flex items-center justify-end gap-3">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-line" />
          <span className="text-xl sm:text-2xl font-extrabold text-fg tabular-nums">
            {formatGHS(total)}
          </span>
        </div>
      </div>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* How it works                                                               */
/* -------------------------------------------------------------------------- */

function HowItWorks() {
  return (
    <section className="mt-28 sm:mt-36">
      <SectionHeader
        eyebrow="How it works"
        title="Tap a bundle. Pay. Done."
        description="From browsing to delivery in three quick steps — no app, no account, no fuss."
        centered
      />

      <div className="mt-12 grid sm:grid-cols-3 gap-4">
        {[
          {
            n: "01",
            title: "Pick your bundle",
            body: "Filter by network or browse them all. Tap the one that fits your day.",
            tint: "from-brand-blue/15 to-transparent",
            accent: "text-brand-blue dark:text-brand-blue-300",
            icon: <CursorClickIcon />,
          },
          {
            n: "02",
            title: "Pay with Mobile Money",
            body: "MTN MoMo, Telecel Cash, AT Money or card — secured by Paystack.",
            tint: "from-brand-green/15 to-transparent",
            accent: "text-brand-green-600 dark:text-brand-green",
            icon: <CardIcon />,
          },
          {
            n: "03",
            title: "Bundle arrives fast",
            body: "Data drops on the line within 5 to 30 minutes of payment.",
            tint: "from-brand-blue-700/15 to-transparent",
            accent: "text-brand-blue dark:text-brand-blue-300",
            icon: <BoltIcon />,
          },
        ].map((s) => (
          <div
            key={s.n}
            className="card-shadow relative rounded-2xl bg-card ring-1 ring-line p-6 overflow-hidden"
          >
            <div
              className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${s.tint}`}
            />
            <div className="relative">
              <div className={`inline-flex items-center gap-2 ${s.accent}`}>
                <span className="grid place-items-center h-8 w-8 rounded-lg bg-surface ring-1 ring-line">
                  {s.icon}
                </span>
                <span className="font-bold text-sm tracking-[0.18em]">{s.n}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-fg">{s.title}</h3>
              <p className="mt-2 text-sm text-fg-muted leading-relaxed">
                {s.body}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* FAQ snippet                                                                */
/* -------------------------------------------------------------------------- */

function FaqSnippet() {
  const items = [
    {
      q: "How long does delivery take?",
      a: "Usually 5 to 30 minutes after payment is confirmed. If it takes longer than 30 minutes, message us on WhatsApp with your order ID.",
    },
    {
      q: "Can I buy data for another person's number?",
      a: "Yes. Enter their number in the checkout pop-up and we'll deliver the bundle directly to that line.",
    },
    {
      q: "Why is there a 3% fee?",
      a: "It covers the secure Paystack payment processing and our delivery infrastructure. The total you see at checkout is exactly what you pay — no hidden charges.",
    },
  ];

  return (
    <section className="mt-28 sm:mt-36 max-w-3xl mx-auto">
      <SectionHeader eyebrow="FAQ" title="Quick answers" centered />

      <div className="mt-10 space-y-3">
        {items.map((item) => (
          <details
            key={item.q}
            className="group card-shadow rounded-2xl bg-card ring-1 ring-line open:ring-line-strong transition"
          >
            <summary className="cursor-pointer list-none flex items-center justify-between gap-3 px-5 py-4 text-fg font-medium">
              <span>{item.q}</span>
              <PlusIcon className="text-fg-subtle group-open:rotate-45 group-open:text-brand-green transition-transform shrink-0" />
            </summary>
            <div className="px-5 pb-5 -mt-1 text-sm text-fg-muted leading-relaxed">
              {item.a}
            </div>
          </details>
        ))}
      </div>
      <div className="mt-6 text-center">
        <Link
          to="/help"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-green-600 dark:text-brand-green hover:underline"
        >
          See all FAQs <ArrowRightIcon />
        </Link>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* CTA Banner (above footer)                                                  */
/* -------------------------------------------------------------------------- */

function CtaBanner({ onScrollUp }: { onScrollUp: () => void }) {
  return (
    <section className="mt-28 sm:mt-36">
      <div className="relative rounded-3xl overflow-hidden ring-1 ring-line">
        {/* Gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-brand-blue-700 via-brand-blue to-brand-green-700" />

        {/* Dot pattern overlay */}
        <div className="absolute inset-0 bg-dots text-white opacity-[0.10]" />

        {/* Soft glow */}
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[320px] w-[640px] rounded-full bg-brand-green/40 blur-[120px]" />
        <div className="absolute -bottom-20 right-0 h-[260px] w-[260px] rounded-full bg-brand-blue/40 blur-[100px]" />

        {/* Shine sweep */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-0 -left-1/3 h-full w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-12 animate-shine" />
        </div>

        <div className="relative px-6 py-16 sm:px-12 sm:py-20 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/80 bg-white/10 ring-1 ring-white/20 rounded-full px-3.5 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            Ready when you are
          </div>
          <h2 className="mt-5 text-3xl sm:text-5xl lg:text-6xl font-bold text-white tracking-tight">
            Your next bundle is{" "}
            <span className="block sm:inline">one tap away.</span>
          </h2>
          <p className="mt-4 text-white/80 max-w-xl mx-auto leading-relaxed">
            Pick any bundle from MTN, Telecel or AirtelTigo. Pay with MoMo. Done
            in minutes.
          </p>
          <button
            type="button"
            onClick={onScrollUp}
            className="mt-8 inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white text-ink-950 font-semibold hover:bg-white/95 hover:scale-[1.02] active:scale-100 transition shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
          >
            Browse bundles
            <ArrowUpIcon />
          </button>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Icons                                                                      */
/* -------------------------------------------------------------------------- */

function ArrowRightIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M3 7h8M7 3l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M4 10L10 4M5 4h5v5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
      <path d="M6 0l1 5 5 1-5 1-1 5-1-5-5-1 5-1 1-5z" />
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 11V3M3 7l4-4 4 4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden
    >
      <path
        d="M8 3v10M3 8h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M8 1L2 8h4l-1 5 6-7H7l1-5Z" fill="currentColor" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M7 1l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V3l5-2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M7 4v3l2 1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CursorClickIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path
        d="M5 3v3.5M3 5h3.5M9 4l3.5 8.5L9 11l-2 1V8l-3 2.5L4 7"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <rect
        x="1.5"
        y="3"
        width="11"
        height="8"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M1.5 6h11" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M4 9h2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

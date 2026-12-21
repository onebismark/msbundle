import { Link } from "react-router-dom";
import { CONTACT, mailtoLink, waMeLink } from "../lib/contact";

const FAQS = [
  {
    q: "How long does delivery take?",
    a: `Usually ${CONTACT.deliveryTime} after payment is confirmed. If it takes longer than 30 minutes, please contact us on WhatsApp with your order ID.`,
  },
  {
    q: "Which networks do you support?",
    a: "MTN, Telecel and AirtelTigo — all data bundle sizes available on our buy page are deliverable on those three networks across Ghana.",
  },
  {
    q: "Can I buy data for someone else's number?",
    a: "Yes. Just enter the recipient's number at step 3 of the buy page and we'll deliver the bundle directly to that line.",
  },
  {
    q: "What payment methods do you accept?",
    a: "MTN Mobile Money, Telecel Cash, AT Money, Visa and Mastercard — all processed securely through Paystack.",
  },
  {
    q: "Will I receive a confirmation?",
    a: "Yes. You'll get an order ID (e.g. MSB-A1B2C3) immediately. You can track delivery status anytime on the Track Order page.",
  },
  {
    q: "What if my bundle doesn't arrive?",
    a: "Contact support with your MSB- order ID. We'll either re-deliver the bundle within minutes or refund the full amount to your original payment method.",
  },
  {
    q: "Can I get a refund?",
    a: "Yes — any failed delivery is refunded in full to your original payment method, usually within 1–5 working days, depending on your bank or MoMo provider.",
  },
  {
    q: "Do you operate 24/7?",
    a: "Yes — orders are delivered around the clock and we're on WhatsApp 24/7. Even at 3am, you can reach us.",
  },
];

export function Help() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-20">
      <div className="text-center">
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-fg-muted bg-surface ring-1 ring-line rounded-full px-3.5 py-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-green shadow-[0_0_8px_var(--color-brand-green)]" />
          Help center
        </span>
        <h1 className="mt-5 text-4xl sm:text-5xl font-bold tracking-tight text-fg">
          We've got you.
        </h1>
        <p className="mt-4 text-fg-muted max-w-md mx-auto">
          Answers to the most common questions, plus a direct line if you still
          need a human.
        </p>
      </div>

      {/* Contact strip */}
      <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <ContactCard
          icon={<WhatsAppIcon />}
          label="WhatsApp"
          value={CONTACT.whatsappDisplay}
          href={waMeLink()}
          external
          accent="from-brand-green/25 to-brand-green/0 ring-brand-green/30"
        />
        <ContactCard
          icon={<MailIcon />}
          label="Email"
          value={CONTACT.email}
          href={mailtoLink()}
          accent="from-brand-blue/25 to-brand-blue/0 ring-brand-blue/30"
        />
        <ContactCard
          icon={<MegaphoneIcon />}
          label="WhatsApp Channel"
          value="Follow updates"
          href={CONTACT.whatsappChannelUrl}
          external
          accent="from-brand-green/15 to-brand-blue/15 ring-line-strong"
        />
        <ContactCard
          icon={<XIcon />}
          label="X (Twitter)"
          value={CONTACT.xHandle}
          href={CONTACT.xUrl}
          external
          accent="from-fg/10 to-fg/0 ring-line"
        />
      </div>

      <div className="mt-4 text-center text-xs text-fg-subtle">
        Open {CONTACT.hours} · Bundles delivered in {CONTACT.deliveryTime}
      </div>

      {/* FAQ */}
      <section className="mt-14">
        <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-fg-subtle">
          Frequently asked
        </h2>
        <div className="mt-5 space-y-3">
          {FAQS.map((item) => (
            <details
              key={item.q}
              className="group card-shadow rounded-2xl bg-card ring-1 ring-line open:ring-line-strong transition"
            >
              <summary className="cursor-pointer list-none flex items-center justify-between px-5 py-4 text-fg font-medium">
                <span>{item.q}</span>
                <PlusIcon className="text-fg-subtle group-open:rotate-45 transition-transform shrink-0 ml-3" />
              </summary>
              <div className="px-5 pb-5 -mt-1 text-sm text-fg-muted leading-relaxed">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-14 text-center">
        <p className="text-fg-muted">Still stuck?</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <a
            href={waMeLink("Hi MS Bundle, I need help with…")}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 py-3 rounded-2xl font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green hover:brightness-110 transition shadow-[0_8px_28px_-8px_rgba(30,215,96,0.35)]"
          >
            Message us on WhatsApp
          </a>
          <Link
            to="/track"
            className="px-6 py-3 rounded-2xl font-semibold text-fg bg-surface ring-1 ring-line hover:bg-surface-hover transition"
          >
            Track an order
          </Link>
        </div>
      </div>
    </div>
  );
}

function ContactCard({
  icon,
  label,
  value,
  href,
  external = false,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href?: string;
  external?: boolean;
  accent: string;
}) {
  const Wrapper: React.ElementType = href ? "a" : "div";
  const externalAttrs = href && external
    ? { target: "_blank", rel: "noopener noreferrer" }
    : {};
  return (
    <Wrapper
      {...(href ? { href } : {})}
      {...externalAttrs}
      className={`block card-shadow rounded-2xl bg-gradient-to-br ${accent} ring-1 p-5 transition hover:brightness-110`}
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-card ring-1 ring-line grid place-items-center text-fg shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {label}
          </div>
          <div className="text-fg font-medium truncate">{value}</div>
        </div>
      </div>
    </Wrapper>
  );
}

function PlusIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.5 3.5A10.4 10.4 0 0 0 12.1 0C6.3 0 1.6 4.7 1.6 10.5c0 1.9.5 3.6 1.4 5.2L1.5 21l5.5-1.4c1.5.8 3.2 1.3 5 1.3h.1c5.8 0 10.5-4.7 10.5-10.5 0-2.8-1.1-5.4-3.1-7.4ZM12.1 19.1h-.1a8.5 8.5 0 0 1-4.3-1.2l-.3-.2-3.3.9.9-3.2-.2-.3a8.6 8.6 0 0 1-1.4-4.6c0-4.7 3.9-8.6 8.7-8.6 2.3 0 4.5.9 6.1 2.5a8.5 8.5 0 0 1 2.5 6.1c0 4.7-3.9 8.6-8.6 8.6Zm4.7-6.4c-.3-.1-1.5-.7-1.8-.8-.2-.1-.4-.1-.6.1s-.6.8-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.4-.5c.1-.1.2-.3.2-.4 0-.2 0-.3-.1-.4l-.7-1.7c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.7.1.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3Z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="m3 7 9 6 9-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function MegaphoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 11v2a2 2 0 0 0 2 2h1l3 4h2v-14H9l-3 4H5a2 2 0 0 0-2 2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M14 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zM17.083 19.77h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

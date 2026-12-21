import { useState } from "react";
import { getAdminInfo, resetSite, saveSite } from "../../lib/admin";
import { DEFAULT_SITE, SECTION_LABELS, type SiteConfig } from "../../lib/site";

/**
 * Site Layout — edit everything customers see: brand, colours, sections and
 * their order, every heading and paragraph, FAQ, contact, menus and SEO.
 */

const input =
  "w-full rounded-xl bg-surface ring-1 ring-line focus:ring-brand-blue/60 px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-subtle focus:outline-none";
const card = "card-shadow rounded-2xl bg-card ring-1 ring-line";
const small = "px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface ring-1 ring-line hover:bg-surface-hover disabled:opacity-40";

type Path = (string | number)[];

function setIn<T>(obj: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [k, ...rest] = path;
  const copy: Record<string | number, unknown> = Array.isArray(obj) ? [...(obj as unknown[])] as unknown as Record<number, unknown> : { ...(obj as Record<string, unknown>) };
  copy[k] = setIn((obj as Record<string | number, unknown>)[k], rest, value);
  return copy as T;
}

export function SiteLayout() {
  const info = getAdminInfo();
  const [site, setSiteState] = useState<SiteConfig>(info?.site ?? DEFAULT_SITE);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const set = (path: Path, value: unknown) => {
    setSiteState((s) => setIn(s, path, value));
    setDirty(true);
    setMsg(null);
  };

  const save = async () => {
    setBusy(true);
    try {
      const saved = await saveSite(site);
      setSiteState(saved);
      setDirty(false);
      setMsg({ ok: true, text: "Saved. Visitors see the changes on their next page load." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't save" });
    }
    setBusy(false);
  };

  const reset = async () => {
    if (!window.confirm("Reset the whole site layout to the original text and colours?")) return;
    setBusy(true);
    try {
      setSiteState(await resetSite());
      setDirty(false);
      setMsg({ ok: true, text: "Back to the defaults." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Couldn't reset" });
    }
    setBusy(false);
  };

  return (
    <div className="max-w-3xl space-y-5 pb-24">
      <div>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green inline-flex items-center gap-2">
          <span className="h-1 w-6 rounded-full bg-gradient-to-r from-brand-blue to-brand-green" />
          Site layout
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-fg tracking-tight">Edit your website</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Change any text, colour, section or link. Nothing goes live until you press Save.
        </p>
      </div>

      <Panel title="Brand" open>
        <Field label="Shop name">
          <input className={input} value={site.brand.name} onChange={(e) => set(["brand", "name"], e.target.value)} maxLength={40} />
        </Field>
        <Field label="Tagline">
          <input className={input} value={site.brand.tagline} onChange={(e) => set(["brand", "tagline"], e.target.value)} maxLength={160} />
        </Field>
        <LogoField value={site.brand.logoUrl} onChange={(v) => set(["brand", "logoUrl"], v)} />
      </Panel>

      <Panel title="Colours & look">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Main colour">
            <ColorInput value={site.theme.accent} onChange={(v) => set(["theme", "accent"], v)} />
          </Field>
          <Field label="Second colour (ticks, success)">
            <ColorInput value={site.theme.accent2} onChange={(v) => set(["theme", "accent2"], v)} />
          </Field>
          <Field label="Default theme">
            <select className={input} value={site.theme.mode} onChange={(e) => set(["theme", "mode"], e.target.value)}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">Follow the visitor's phone</option>
            </select>
          </Field>
          <Field label="Corners">
            <select className={input} value={site.theme.radius} onChange={(e) => set(["theme", "radius"], e.target.value)}>
              <option value="square">Sharp</option>
              <option value="soft">Soft</option>
              <option value="round">Round</option>
            </select>
          </Field>
        </div>
        <Check label="Show the light/dark switch" checked={site.theme.showToggle} onChange={(v) => set(["theme", "showToggle"], v)} />
      </Panel>

      <Panel title="Home page sections" open>
        <p className="text-xs text-fg-muted">Turn sections on or off and move them up or down.</p>
        <ul className="space-y-2">
          {site.sections.map((s, i) => (
            <li key={s.id} className="flex items-center gap-2 rounded-xl bg-surface ring-1 ring-line px-3 py-2">
              <input type="checkbox" checked={s.enabled} onChange={(e) => set(["sections", i, "enabled"], e.target.checked)} aria-label={`Show ${SECTION_LABELS[s.id]}`} />
              <span className={`flex-1 text-sm ${s.enabled ? "text-fg" : "text-fg-subtle line-through"}`}>{SECTION_LABELS[s.id]}</span>
              <button type="button" className={small} disabled={i === 0}
                onClick={() => { const a = [...site.sections]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set(["sections"], a); }}>↑</button>
              <button type="button" className={small} disabled={i === site.sections.length - 1}
                onClick={() => { const a = [...site.sections]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; set(["sections"], a); }}>↓</button>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Hero (top of the home page)">
        <Field label="Small line above the title">
          <input className={input} value={site.hero.eyebrow} onChange={(e) => set(["hero", "eyebrow"], e.target.value)} />
        </Field>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Title">
            <input className={input} value={site.hero.title} onChange={(e) => set(["hero", "title"], e.target.value)} />
          </Field>
          <Field label="Coloured part of the title">
            <input className={input} value={site.hero.highlight} onChange={(e) => set(["hero", "highlight"], e.target.value)} />
          </Field>
        </div>
        <Field label="Text under the title">
          <textarea className={input} rows={2} value={site.hero.subtitle} onChange={(e) => set(["hero", "subtitle"], e.target.value)} />
        </Field>
        <Field label="Button text">
          <input className={input} value={site.hero.cta} onChange={(e) => set(["hero", "cta"], e.target.value)} />
        </Field>
        <Field label="Ticks under the button (one per line, up to 4)">
          <textarea className={input} rows={3} value={site.hero.badges.join("\n")}
            onChange={(e) => set(["hero", "badges"], e.target.value.split("\n").slice(0, 4))} />
        </Field>
      </Panel>

      <Panel title="Bundles section">
        <Field label="Heading">
          <input className={input} value={site.bundles.title} onChange={(e) => set(["bundles", "title"], e.target.value)} />
        </Field>
        <Field label="Text under the heading">
          <input className={input} value={site.bundles.subtitle} onChange={(e) => set(["bundles", "subtitle"], e.target.value)} />
        </Field>
        <Check label="Show network filter buttons" checked={site.bundles.showFilters} onChange={(v) => set(["bundles", "showFilters"], v)} />
        <Check label={`Show "Best value" tag`} checked={site.bundles.showBestValue} onChange={(v) => set(["bundles", "showBestValue"], v)} />
        <p className="text-xs text-fg-subtle">Prices and bundles themselves are edited in Bundles.</p>
      </Panel>

      <Panel title="How it works">
        <Field label="Heading">
          <input className={input} value={site.steps.title} onChange={(e) => set(["steps", "title"], e.target.value)} />
        </Field>
        <ItemsEditor items={site.steps.items} onChange={(v) => set(["steps", "items"], v)} a="title" b="text" aLabel="Step" bLabel="Description" />
      </Panel>

      <Panel title="Why choose us">
        <Field label="Heading">
          <input className={input} value={site.why.title} onChange={(e) => set(["why", "title"], e.target.value)} />
        </Field>
        <ItemsEditor items={site.why.items} onChange={(v) => set(["why", "items"], v)} a="title" b="text" aLabel="Point" bLabel="Description" />
      </Panel>

      <Panel title="Questions (FAQ) — also shown on the Help page">
        <Field label="Heading">
          <input className={input} value={site.faq.title} onChange={(e) => set(["faq", "title"], e.target.value)} />
        </Field>
        <ItemsEditor items={site.faq.items} onChange={(v) => set(["faq", "items"], v)} a="q" b="a" aLabel="Question" bLabel="Answer" max={20} />
      </Panel>

      <Panel title="Contact & support">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="WhatsApp number (with 233, no +)">
            <input className={input} inputMode="numeric" value={site.contact.whatsapp} onChange={(e) => set(["contact", "whatsapp"], e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="Email">
            <input className={input} type="email" value={site.contact.email} onChange={(e) => set(["contact", "email"], e.target.value)} />
          </Field>
        </div>
        <Field label="Heading">
          <input className={input} value={site.contact.title} onChange={(e) => set(["contact", "title"], e.target.value)} />
        </Field>
        <Field label="Text">
          <textarea className={input} rows={2} value={site.contact.text} onChange={(e) => set(["contact", "text"], e.target.value)} />
        </Field>
        <Field label="Opening hours">
          <input className={input} value={site.contact.hours} onChange={(e) => set(["contact", "hours"], e.target.value)} />
        </Field>
        <Check label="Show the floating WhatsApp button" checked={site.contact.floatingWhatsApp} onChange={(v) => set(["contact", "floatingWhatsApp"], v)} />
        <div className="text-xs font-semibold text-fg-muted">Social links</div>
        <LinksEditor items={site.contact.socials} onChange={(v) => set(["contact", "socials"], v)} max={6} />
      </Panel>

      <Panel title="Order pages">
        <Field label="Delivery time (shown in several places)">
          <input className={input} value={site.order.deliveryTime} onChange={(e) => set(["order", "deliveryTime"], e.target.value)} />
        </Field>
        <Field label="After payment — title">
          <input className={input} value={site.order.successTitle} onChange={(e) => set(["order", "successTitle"], e.target.value)} />
        </Field>
        <Field label="After payment — text">
          <textarea className={input} rows={2} value={site.order.successText} onChange={(e) => set(["order", "successText"], e.target.value)} />
        </Field>
        <Field label="Support line">
          <input className={input} value={site.order.supportText} onChange={(e) => set(["order", "supportText"], e.target.value)} />
        </Field>
      </Panel>

      <Panel title="Menu & footer">
        <div className="text-xs font-semibold text-fg-muted">Top menu (use /track, /help or a full https:// link)</div>
        <LinksEditor items={site.nav} onChange={(v) => set(["nav"], v)} max={6} />
        <Field label="Footer text">
          <input className={input} value={site.footer.text} onChange={(e) => set(["footer", "text"], e.target.value)} />
        </Field>
        <div className="text-xs font-semibold text-fg-muted">Extra footer links (terms, privacy…)</div>
        <LinksEditor items={site.footer.links} onChange={(v) => set(["footer", "links"], v)} max={8} />
        <Field label="Copyright name">
          <input className={input} value={site.footer.copyright} onChange={(e) => set(["footer", "copyright"], e.target.value)} />
        </Field>
      </Panel>

      <Panel title="Google & sharing (SEO)">
        <Field label="Page title">
          <input className={input} value={site.seo.title} onChange={(e) => set(["seo", "title"], e.target.value)} maxLength={80} />
        </Field>
        <Field label="Description">
          <textarea className={input} rows={2} value={site.seo.description} onChange={(e) => set(["seo", "description"], e.target.value)} maxLength={200} />
        </Field>
      </Panel>

      <div className="fixed bottom-0 inset-x-0 lg:left-64 z-30 bg-header border-t border-line">
        <div className="max-w-3xl px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-2 flex-wrap">
          <button type="button" onClick={save} disabled={busy || !dirty}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-brand-blue disabled:opacity-50">
            {busy ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </button>
          <a href="/" target="_blank" rel="noopener noreferrer" className="px-4 py-2.5 rounded-lg text-sm font-semibold bg-surface ring-1 ring-line">
            View site
          </a>
          <button type="button" onClick={reset} disabled={busy} className="px-4 py-2.5 rounded-lg text-sm font-semibold text-fg-muted">
            Reset to default
          </button>
          {msg && <span className={`text-xs ${msg.ok ? "text-brand-green" : "text-red-500"}`}>{msg.text}</span>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- building blocks ------------------------------- */

function Panel({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className={`${card} group`} open={open}>
      <summary className="px-5 py-4 cursor-pointer list-none flex items-center justify-between font-semibold text-fg">
        {title}
        <span className="text-fg-subtle group-open:rotate-45 transition-transform text-xl leading-none">+</span>
      </summary>
      <div className="px-5 pb-5 space-y-3 border-t border-line pt-4">{children}</div>
    </details>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs text-fg-muted space-y-1">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-fg">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 rounded-lg bg-transparent" />
      <input className={input + " font-mono"} value={value} onChange={(e) => onChange(e.target.value)} maxLength={7} />
    </div>
  );
}

function LogoField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const onFile = (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      // Shrink to 128×128 so the logo stays tiny and the site stays fast.
      const size = 128;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d")!;
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      onChange(c.toDataURL("image/png"));
      URL.revokeObjectURL(url);
    };
    img.onerror = () => setErr("That file isn't an image.");
    img.src = url;
  };
  return (
    <div className="flex items-center gap-3">
      {value ? <img src={value} alt="" className="h-14 w-14 rounded-xl object-cover ring-1 ring-line" /> : <div className="h-14 w-14 rounded-xl bg-surface ring-1 ring-line" />}
      <div className="space-y-1">
        <label className={small + " inline-block cursor-pointer"}>
          Upload logo
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {value && value !== DEFAULT_SITE.brand.logoUrl && (
          <button type="button" className={small + " ml-2"} onClick={() => onChange(DEFAULT_SITE.brand.logoUrl)}>Use default</button>
        )}
        <p className="text-[11px] text-fg-subtle">Square images look best. It's resized to 128 px automatically.</p>
        {err && <p className="text-[11px] text-red-500">{err}</p>}
      </div>
    </div>
  );
}

function ItemsEditor<A extends string, B extends string>({
  items, onChange, a, b, aLabel, bLabel, max = 8,
}: {
  items: Record<A | B, string>[];
  onChange: (v: Record<A | B, string>[]) => void;
  a: A; b: B; aLabel: string; bLabel: string; max?: number;
}) {
  const upd = (i: number, k: A | B, v: string) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const move = (i: number, d: number) => {
    const arr = [...items];
    [arr[i], arr[i + d]] = [arr[i + d], arr[i]];
    onChange(arr);
  };
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="rounded-xl bg-surface ring-1 ring-line p-3 space-y-2">
          <input className={input} placeholder={aLabel} value={it[a]} onChange={(e) => upd(i, a, e.target.value)} />
          <textarea className={input} rows={2} placeholder={bLabel} value={it[b]} onChange={(e) => upd(i, b, e.target.value)} />
          <div className="flex gap-2">
            <button type="button" className={small} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className={small} disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className={small + " text-red-500"} onClick={() => onChange(items.filter((_, j) => j !== i))}>Remove</button>
          </div>
        </div>
      ))}
      {items.length < max && (
        <button type="button" className={small} onClick={() => onChange([...items, { [a]: "", [b]: "" } as Record<A | B, string>])}>
          + Add {aLabel.toLowerCase()}
        </button>
      )}
    </div>
  );
}

function LinksEditor({ items, onChange, max }: { items: { label: string; url: string }[]; onChange: (v: { label: string; url: string }[]) => void; max: number }) {
  return (
    <div className="space-y-2">
      {items.map((l, i) => (
        <div key={i} className="grid grid-cols-[1fr_1.4fr_auto] gap-2">
          <input className={input} placeholder="Label" value={l.label} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
          <input className={input + " font-mono text-xs"} placeholder="/help or https://…" value={l.url} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
          <button type="button" className={small + " text-red-500"} onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label="Remove link">✕</button>
        </div>
      ))}
      {items.length < max && (
        <button type="button" className={small} onClick={() => onChange([...items, { label: "", url: "" }])}>+ Add link</button>
      )}
    </div>
  );
}

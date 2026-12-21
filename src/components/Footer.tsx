import { Link } from "react-router-dom";
import { useSite } from "../lib/site";
import { SmartLink } from "./Header";

export function Footer() {
  const site = useSite();
  const links = [...site.nav, ...site.footer.links];
  return (
    <footer className="border-t border-line mt-16">
      <div className="max-w-5xl mx-auto px-4 py-10 grid gap-8 sm:grid-cols-3 text-sm">
        <div>
          <Link to="/" className="flex items-center gap-2">
            {site.brand.logoUrl && <img src={site.brand.logoUrl} alt="" width={28} height={28} loading="lazy" className="h-7 w-7 rounded-md object-cover" />}
            <span className="font-bold text-fg">{site.brand.name}</span>
          </Link>
          {site.footer.text && <p className="mt-3 text-fg-muted leading-relaxed">{site.footer.text}</p>}
        </div>
        <div>
          <div className="font-semibold text-fg">Links</div>
          <ul className="mt-3 space-y-2">
            {links.map((l) => (
              <li key={l.url + l.label}>
                <SmartLink to={l.url} className="text-fg-muted hover:text-fg">{l.label}</SmartLink>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="font-semibold text-fg">Contact</div>
          <ul className="mt-3 space-y-2 text-fg-muted">
            {site.contact.whatsapp && (
              <li><a className="hover:text-fg" href={`https://wa.me/${site.contact.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
            )}
            {site.contact.email && <li><a className="hover:text-fg break-all" href={`mailto:${site.contact.email}`}>{site.contact.email}</a></li>}
            {site.contact.socials.map((s) => (
              <li key={s.url}><a className="hover:text-fg" href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>
            ))}
            {site.contact.hours && <li>{site.contact.hours}</li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="max-w-5xl mx-auto px-4 py-4 text-xs text-fg-subtle flex flex-wrap gap-2 justify-between">
          <span>© {new Date().getFullYear()} {site.footer.copyright || site.brand.name}</span>
          <span>Payments secured by Paystack</span>
        </div>
      </div>
    </footer>
  );
}

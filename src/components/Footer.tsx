import { Link } from "react-router-dom";
import { CONTACT, waMeLink, mailtoLink } from "../lib/contact";

export function Footer() {
  return (
    <footer className="border-t border-line bg-page">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid gap-10 sm:grid-cols-3">
        <div>
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/ms-app-icon.png"
              alt=""
              aria-hidden="true"
              className="h-9 w-9 rounded-lg"
            />
            <span className="font-bold text-fg text-lg tracking-tight">
              MS Bundle
            </span>
          </Link>
          <p className="mt-4 text-sm text-fg-subtle leading-relaxed max-w-xs">
            Cheap, reliable mobile data delivered in minutes — for every
            Ghanaian network.
          </p>

          {/* Social icons */}
          <div className="mt-5 flex items-center gap-2">
            <a
              href={CONTACT.whatsappChannelUrl}
              aria-label="MS Bundle on WhatsApp Channel"
              target="_blank"
              rel="noopener noreferrer"
              className="grid place-items-center h-9 w-9 rounded-full bg-surface ring-1 ring-line text-fg-muted hover:text-fg hover:ring-line-strong transition"
            >
              <WhatsAppIcon />
            </a>
            <a
              href={CONTACT.xUrl}
              aria-label="MS Bundle on X"
              target="_blank"
              rel="noopener noreferrer"
              className="grid place-items-center h-9 w-9 rounded-full bg-surface ring-1 ring-line text-fg-muted hover:text-fg hover:ring-line-strong transition"
            >
              <XIcon />
            </a>
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
            Quick links
          </div>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link to="/" className="text-fg-muted hover:text-fg">
                Buy data
              </Link>
            </li>
            <li>
              <Link to="/track" className="text-fg-muted hover:text-fg">
                Track order
              </Link>
            </li>
            <li>
              <Link to="/help" className="text-fg-muted hover:text-fg">
                Help &amp; FAQ
              </Link>
            </li>
            <li>
              <a
                href={CONTACT.whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-fg-muted hover:text-fg"
              >
                WhatsApp Channel
              </a>
            </li>
          </ul>
        </div>

        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
            Get in touch
          </div>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <a href={waMeLink()} className="text-fg-muted hover:text-fg">
                WhatsApp · {CONTACT.whatsappDisplay}
              </a>
            </li>
            <li>
              <a href={mailtoLink()} className="text-fg-muted hover:text-fg">
                {CONTACT.email}
              </a>
            </li>
            <li>
              <a
                href={CONTACT.xUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-fg-muted hover:text-fg"
              >
                X · {CONTACT.xHandle}
              </a>
            </li>
            <li className="text-fg-subtle">Open {CONTACT.hours}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-fg-subtle">
          <div>© {new Date().getFullYear()} MS Bundle. All rights reserved.</div>
          <div className="flex gap-5">
            <a href="#" className="hover:text-fg">Terms</a>
            <a href="#" className="hover:text-fg">Privacy</a>
            <span className="text-fg-subtle">·</span>
            <span>Secured by Paystack</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M20.5 3.5A10.4 10.4 0 0 0 12.1 0C6.3 0 1.6 4.7 1.6 10.5c0 1.9.5 3.6 1.4 5.2L1.5 21l5.5-1.4c1.5.8 3.2 1.3 5 1.3h.1c5.8 0 10.5-4.7 10.5-10.5 0-2.8-1.1-5.4-3.1-7.4ZM12.1 19.1h-.1a8.5 8.5 0 0 1-4.3-1.2l-.3-.2-3.3.9.9-3.2-.2-.3a8.6 8.6 0 0 1-1.4-4.6c0-4.7 3.9-8.6 8.7-8.6 2.3 0 4.5.9 6.1 2.5a8.5 8.5 0 0 1 2.5 6.1c0 4.7-3.9 8.6-8.6 8.6Zm4.7-6.4c-.3-.1-1.5-.7-1.8-.8-.2-.1-.4-.1-.6.1s-.6.8-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.4-.5c.1-.1.2-.3.2-.4 0-.2 0-.3-.1-.4l-.7-1.7c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.7.1.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3Z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zM17.083 19.77h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

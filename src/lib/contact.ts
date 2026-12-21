/**
 * Contact details used across the site. Filled from the Site Layout settings
 * (/admin/site); these are only the first-load defaults.
 */
import type { SiteConfig } from "../../shared/site";

export const CONTACT = {
  whatsappDisplay: "+233 55 262 8597",
  whatsappE164: "233552628597",
  email: "markmixstudios@gmail.com",
  whatsappChannelUrl: "https://whatsapp.com/channel/0029VaJe1CG4SpkEO7SnJo0Y",
  xUrl: "https://x.com/msbundle_",
  xHandle: "@msbundle_",
  hours: "24/7",
  deliveryTime: "5–30 minutes",
  deliveryStat: "5–30m",
};

function display(e164: string) {
  const d = e164.replace(/\D/g, "");
  return d.startsWith("233") && d.length === 12 ? `+233 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : `+${d}`;
}

export function setContactFromSite(s: SiteConfig): void {
  CONTACT.whatsappE164 = s.contact.whatsapp;
  CONTACT.whatsappDisplay = display(s.contact.whatsapp);
  CONTACT.email = s.contact.email;
  CONTACT.hours = s.contact.hours.replace(/^open\s*/i, "") || CONTACT.hours;
  CONTACT.deliveryTime = s.order.deliveryTime;
  CONTACT.deliveryStat = s.order.deliveryTime.replace(/\s*minutes?/i, "m");
  const ch = s.contact.socials.find((x) => /whatsapp\.com\/channel/.test(x.url));
  if (ch) CONTACT.whatsappChannelUrl = ch.url;
  const x = s.contact.socials.find((l) => /(^|\/\/)(www\.)?(x|twitter)\.com\//.test(l.url));
  if (x) {
    CONTACT.xUrl = x.url;
    CONTACT.xHandle = "@" + (x.url.split("/").filter(Boolean).pop() ?? "");
  }
}

export const waMeLink = (text?: string) => {
  const base = `https://wa.me/${CONTACT.whatsappE164}`;
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
};

export const mailtoLink = (subject?: string) => {
  const base = `mailto:${CONTACT.email}`;
  if (!subject) return base;
  return `${base}?subject=${encodeURIComponent(subject)}`;
};

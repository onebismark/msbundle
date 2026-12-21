/**
 * Single source of truth for MS Bundle contact info.
 * Update values here once — they propagate to footer, help page, FAQs etc.
 */

export const CONTACT = {
  /** Local Ghana format, used for display */
  whatsappDisplay: "+233 55 262 8597",
  /** International format used in wa.me links (no +, no spaces) */
  whatsappE164: "233552628597",
  email: "markmixstudios@gmail.com",
  whatsappChannelUrl:
    "https://whatsapp.com/channel/0029VaJe1CG4SpkEO7SnJo0Y",
  xUrl: "https://x.com/msbundle_",
  xHandle: "@msbundle_",
  hours: "24/7",
  /** Customer-facing delivery time window */
  deliveryTime: "5–30 minutes",
  /** Compact form used in stat tiles */
  deliveryStat: "5–30m",
} as const;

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

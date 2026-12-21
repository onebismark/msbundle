import { useSite, waLink } from "../lib/site";

/** One-tap WhatsApp support button (can be switched off in Site Layout). */
export function FloatingSupport() {
  const site = useSite();
  return (
    <a
      href={waLink(`Hi ${site.brand.name}, I need help with…`)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-4 right-4 z-40 grid place-items-center h-13 w-13 h-[52px] w-[52px] rounded-full bg-[#25D366] text-white shadow-lg active:scale-95 transition-transform"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M20.5 3.5A10.4 10.4 0 0 0 12.1 0C6.3 0 1.6 4.7 1.6 10.5c0 1.9.5 3.6 1.4 5.2L1.5 21l5.5-1.4c1.5.8 3.2 1.3 5 1.3h.1c5.8 0 10.5-4.7 10.5-10.5 0-2.8-1.1-5.4-3.1-7.4ZM12.1 19.1h-.1a8.5 8.5 0 0 1-4.3-1.2l-.3-.2-3.3.9.9-3.2-.2-.3a8.6 8.6 0 0 1-1.4-4.6c0-4.7 3.9-8.6 8.7-8.6 2.3 0 4.5.9 6.1 2.5a8.5 8.5 0 0 1 2.5 6.1c0 4.7-3.9 8.6-8.6 8.6Zm4.7-6.4c-.3-.1-1.5-.7-1.8-.8-.2-.1-.4-.1-.6.1s-.6.8-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.4-.5c.1-.1.2-.3.2-.4 0-.2 0-.3-.1-.4l-.7-1.7c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.7.1.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3Z" />
      </svg>
    </a>
  );
}

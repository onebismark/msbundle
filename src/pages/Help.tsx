import { useSite } from "../lib/site";
import { Contact, Faq } from "./BuyData";

export function Help() {
  const site = useSite();
  return (
    <div className="max-w-3xl mx-auto px-4 pt-10 pb-6">
      <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-fg">Help</h1>
      <p className="mt-2 text-fg-muted">
        Bundles usually arrive in {site.order.deliveryTime}. Keep your order ID — it starts with MSB-.
      </p>
      <Faq site={site} />
      <Contact site={site} />
    </div>
  );
}

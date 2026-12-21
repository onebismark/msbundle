import { Outlet, ScrollRestoration } from "react-router-dom";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { FloatingSupport } from "./FloatingSupport";
import { useSite } from "../lib/site";

export function SiteLayout() {
  const site = useSite();
  return (
    <div className="min-h-screen flex flex-col bg-page text-fg">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {site.contact.floatingWhatsApp && site.contact.whatsapp && <FloatingSupport />}
      <ScrollRestoration />
    </div>
  );
}

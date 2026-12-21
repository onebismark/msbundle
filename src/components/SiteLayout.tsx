import { Outlet, ScrollRestoration } from "react-router-dom";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { BackgroundGlow } from "./BackgroundGlow";
import { FloatingSupport } from "./FloatingSupport";

export function SiteLayout() {
  return (
    <div className="relative min-h-screen flex flex-col bg-page text-fg">
      <BackgroundGlow />
      <Header />
      <main className="flex-1 relative z-10">
        <Outlet />
      </main>
      <Footer />
      <FloatingSupport />
      <ScrollRestoration />
    </div>
  );
}

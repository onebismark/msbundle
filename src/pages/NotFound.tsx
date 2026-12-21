import { Link, useLocation } from "react-router-dom";

/** Shown for any address that doesn't exist — never the hosting provider's error page. */
export function NotFound({ admin = false }: { admin?: boolean }) {
  const { pathname } = useLocation();
  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center">
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-green-600 dark:text-brand-green">404</div>
      <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-fg">This page isn't here.</h1>
      <p className="mt-3 text-fg-muted">
        Nothing lives at <span className="font-mono text-fg break-all">{pathname}</span>. It may have moved, or the link has a typo.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
        <Link to={admin ? "/admin" : "/"} className="px-5 py-2.5 rounded-xl font-semibold text-white bg-gradient-to-r from-brand-blue to-brand-green">
          {admin ? "Back to dashboard" : "Buy data"}
        </Link>
        {!admin && (
          <Link to="/track" className="px-5 py-2.5 rounded-xl font-semibold text-fg bg-surface ring-1 ring-line">
            Track an order
          </Link>
        )}
      </div>
    </div>
  );
}

/** Used if a page crashes, so the visitor still gets a way back. */
export function PageError() {
  return (
    <div className="min-h-screen bg-page text-fg grid place-items-center px-6 text-center">
      <div className="max-w-sm">
        <h1 className="text-2xl font-bold">Something went wrong.</h1>
        <p className="mt-2 text-sm text-fg-muted">Please refresh. If it keeps happening, contact support.</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={() => location.reload()} className="px-4 py-2 rounded-xl bg-surface ring-1 ring-line text-sm font-semibold">
            Refresh
          </button>
          <a href="/" className="px-4 py-2 rounded-xl bg-surface ring-1 ring-line text-sm font-semibold">Home</a>
        </div>
      </div>
    </div>
  );
}

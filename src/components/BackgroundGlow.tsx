export function BackgroundGlow() {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden
    >
      {/* Vibrant glow clouds */}
      <div className="absolute -top-48 -left-32 h-[640px] w-[640px] rounded-full bg-brand-blue/12 dark:bg-brand-blue/30 blur-[200px]" />
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[540px] w-[540px] rounded-full bg-brand-green/8 dark:bg-brand-green/22 blur-[200px]" />
      <div className="absolute top-1/3 -right-40 h-[520px] w-[520px] rounded-full bg-brand-blue-700/12 dark:bg-brand-blue-700/32 blur-[200px]" />
      <div className="absolute -bottom-32 -left-24 h-[440px] w-[440px] rounded-full bg-brand-green/5 dark:bg-brand-green/14 blur-[200px]" />

      {/* Radial fade-in from top */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(30,91,255,0.06),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(30,91,255,0.12),transparent_70%)]" />

      {/* Subtle dot grid texture */}
      <div className="absolute inset-0 bg-dots text-fg-subtle opacity-[0.07] dark:opacity-[0.06]" />

      {/* Vignette: fades dots & glow near the very bottom of the viewport */}
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-page to-transparent" />
    </div>
  );
}

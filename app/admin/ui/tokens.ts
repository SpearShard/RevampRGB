/**
 * RGB Studio — Modern SaaS CMS design tokens.
 * Bright neutral surfaces, quiet borders, readable controls, restrained brand accent.
 */
export const ui = {
  pageTitle: "text-2xl font-semibold tracking-[-0.025em] text-slate-900",
  sectionTitle: "text-base font-semibold tracking-[-0.015em] text-slate-900",
  body: "text-sm leading-6 text-slate-700",
  helper: "text-[13px] leading-5 text-slate-500",
  label: "block text-xs font-medium text-slate-600",
  surfaceBase: "bg-slate-50",
  surfaceLow: "bg-white",
  surfaceContainer: "bg-white",
  surfaceHigh: "bg-slate-100",
  input: "w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200",
  select: "rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 transition-colors focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200",
  btnPrimary: "inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-50",
  btnTonal: "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 disabled:opacity-50",
  btnGhost: "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 disabled:opacity-50",
  btnDanger: "inline-flex items-center justify-center gap-2 rounded-lg bg-red-50 px-3.5 py-2 text-[13px] font-medium text-red-700 transition-colors hover:bg-red-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:opacity-50",
} as const;

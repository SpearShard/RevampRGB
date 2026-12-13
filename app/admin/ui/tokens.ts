/**
 * Material Design 3 Tonal Surface & Editorial Typography Tokens
 * Deep charcoal neutral hierarchy with restrained RGB brand accents.
 */

export const ui = {
  // Typography
  pageTitle: "text-2xl font-medium tracking-[-0.025em] text-[#F2F4F7]",
  sectionTitle: "text-base font-medium tracking-[-0.015em] text-[#F2F4F7]",
  body: "text-sm leading-6 text-[#D1D5DB]",
  helper: "text-[13px] leading-5 text-[#9CA3AF]",
  label: "block text-[11px] font-medium uppercase tracking-[0.08em] text-[#9CA3AF]",

  // Tonal Surfaces (M3 hierarchy without border clutter)
  surfaceBase: "bg-[#0B0C0E]",
  surfaceLow: "bg-[#101215]",
  surfaceContainer: "bg-[#15171B]",
  surfaceHigh: "bg-[#1C1F24]",

  // Inputs & Controls
  input:
    "w-full rounded-lg bg-[#15171B] px-3.5 py-2.5 text-sm text-[#F2F4F7] placeholder:text-[#6B7280] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-in focus:bg-[#181A1F] focus:outline-none focus:ring-2 focus:ring-white/30",
  select:
    "rounded-lg bg-[#15171B] px-3 py-2 text-[13px] text-[#E5E7EB] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-in focus:outline-none focus:ring-2 focus:ring-white/30",

  // Buttons
  btnPrimary:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-[#F2F4F7] px-4 py-2 text-[13px] font-medium text-[#0B0C0E] transition-colors duration-150 ease-in hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/50 disabled:opacity-50",
  btnTonal:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1F24] px-3.5 py-2 text-[13px] font-medium text-[#E5E7EB] transition-colors duration-150 ease-in hover:bg-[#252930] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:opacity-50",
  btnGhost:
    "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-[#9CA3AF] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#F2F4F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:opacity-50",
  btnDanger:
    "inline-flex items-center justify-center gap-2 rounded-lg bg-red-500/15 px-3.5 py-2 text-[13px] font-medium text-red-300 transition-colors duration-150 ease-in hover:bg-red-500/25 hover:text-red-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400/40 disabled:opacity-50",
} as const;

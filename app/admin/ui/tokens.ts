/**
 * Linear × Payload Dark Design Tokens
 * True-neutral obsidian surfaces, crisp 1px hairlines, tight typography,
 * sharp calm geometry (6–10px radii), and restrained RGB status cues.
 */

export const ui = {
  // Typography
  pageTitle: "text-[22px] font-medium tracking-[-0.028em] text-[#FAFAFA]",
  sectionTitle: "text-[14px] font-medium tracking-[-0.012em] text-[#FAFAFA]",
  body: "text-[13.5px] leading-6 text-[#D4D4D8]",
  helper: "text-[12.5px] leading-5 text-[#A1A1AA]",
  label: "block text-[11px] font-medium uppercase tracking-[0.07em] text-[#71717A]",

  // Neutral Obsidian Surfaces (1px hairline hierarchy)
  surfaceBase: "bg-[#09090B]",
  surfaceLow: "bg-[#0E0E11]",
  surfaceContainer: "bg-[#121215]",
  surfaceHigh: "bg-[#18181B]",

  // Inputs & Controls
  input:
    "w-full rounded-[7px] bg-[#0E0E11] px-3 py-2 text-[13.5px] text-[#FAFAFA] placeholder:text-[#52525B] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-out hover:ring-white/[0.14] focus:bg-[#121215] focus:outline-none focus:ring-1 focus:ring-white/35",
  select:
    "rounded-[7px] bg-[#0E0E11] px-3 py-1.5 text-[13px] text-[#E4E4E7] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-out hover:ring-white/[0.14] focus:outline-none focus:ring-1 focus:ring-white/35",

  // Buttons
  btnPrimary:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-[#FAFAFA] px-3.5 py-1.5 text-[13px] font-medium text-[#09090B] transition-colors duration-150 ease-out hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-50",
  btnTonal:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-[#141417] px-3 py-1.5 text-[13px] font-medium text-[#E4E4E7] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-out hover:bg-[#1C1C21] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:opacity-50",
  btnGhost:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-[13px] font-medium text-[#A1A1AA] transition-colors duration-150 ease-out hover:bg-white/[0.05] hover:text-[#FAFAFA] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:opacity-50",
  btnDanger:
    "inline-flex items-center justify-center gap-1.5 rounded-[7px] bg-red-500/10 px-3 py-1.5 text-[13px] font-medium text-red-400 ring-1 ring-inset ring-red-500/20 transition-colors duration-150 ease-out hover:bg-red-500/20 hover:text-red-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400/40 disabled:opacity-50",
} as const;

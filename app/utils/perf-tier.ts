export function isLowEndDevice(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return true;
    }
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (nav.connection?.saveData) return true;
    if (typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4) return true;
    if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4) {
      return true;
    }
  } catch {
    // ignore browser capability errors
  }
  return false;
}

export function getOptimalDpr(desktopCap = 1.5, mobileCap = 1.25): number {
  if (typeof window === "undefined") return 1;
  if (isLowEndDevice()) return 1;
  const isMobile = window.innerWidth < 768;
  return Math.min(window.devicePixelRatio || 1, isMobile ? mobileCap : desktopCap);
}

export function getGlassDpr(): number {
  if (typeof window === "undefined") return 1;
  if (isLowEndDevice() || window.innerWidth < 768) return 1;
  return Math.min(window.devicePixelRatio || 1, 1.25);
}

"use client";

import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;

  return (
    <footer className="relative z-[10] mt-[50px] md:z-auto w-full bg-black px-4 py-5 text-center text-white sm:py-5">
      <small className="block py-px text-[11px] text-white/75 sm:text-xs">
        RGB Design - Roshni Gera © 2024
      </small>
    </footer>
  );
}

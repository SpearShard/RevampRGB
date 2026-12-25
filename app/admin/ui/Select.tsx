"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
};

type Props = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  onFocus?: () => void;
  className?: string;
  size?: "sm" | "md";
};

export default function Select({
  id,
  value,
  onChange,
  options,
  placeholder = "Select…",
  onFocus,
  className = "",
  size = "sm",
}: Props) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  const closeMenu = () => {
    if (!open || closing) return;
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 140);
  };

  const toggleMenu = () => {
    if (open) {
      closeMenu();
    } else {
      onFocus?.();
      setClosing(false);
      setOpen(true);
    }
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        closeMenu();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeMenu();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  });

  const paddingClass =
    size === "md" ? "px-3.5 py-2.5 text-sm" : "px-3 py-2 text-[13px]";

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleMenu}
        className={`flex w-full items-center justify-between gap-2.5 rounded-lg bg-[#121215] ${paddingClass} text-left text-[#E4E4E7] ring-1 ring-inset ring-white/[0.08] transition-colors duration-150 ease-in hover:bg-[#16161A] focus:outline-none focus:ring-2 focus:ring-white/30`}
      >
        <span
          className={`truncate ${selected ? "text-[#FAFAFA]" : "text-[#71717A]"}`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#71717A] transition-transform duration-150 ease-in ${
            open && !closing ? "rotate-180 text-[#D4D4D8]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute left-0 right-0 z-40 mt-1.5 min-w-[180px] max-h-64 overflow-y-auto rounded-xl bg-[#181B20] p-1.5 ring-1 ring-white/[0.1] shadow-2xl transition-all duration-150 ease-in ${
            closing
              ? "opacity-0 -translate-y-1 scale-[0.98]"
              : "cms-dropdown-enter"
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  closeMenu();
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors duration-150 ease-in ${
                  isSelected
                    ? "bg-[#202024] text-[#FAFAFA] font-medium"
                    : "text-[#D4D4D8] hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate">{opt.label}</p>
                  {opt.description && (
                    <p className="truncate text-[11px] text-[#71717A]">
                      {opt.description}
                    </p>
                  )}
                </div>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#FAFAFA]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

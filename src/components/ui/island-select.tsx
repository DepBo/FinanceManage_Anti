"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";

export interface IslandSelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface IslandSelectProps<T extends string = string> {
  value: T;
  options: ReadonlyArray<IslandSelectOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

export function IslandSelect<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = "",
}: IslandSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number>(() =>
    Math.max(0, options.findIndex((o) => o.value === value))
  );
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setHoveredIdx(Math.max(0, options.findIndex((o) => o.value === value)));
        setOpen(true);
        return;
      }
      setHoveredIdx((prev) =>
        e.key === "ArrowDown"
          ? (prev + 1) % options.length
          : (prev - 1 + options.length) % options.length
      );
    } else if (e.key === "Enter" || e.key === " ") {
      if (open) {
        e.preventDefault();
        const picked = options[hoveredIdx];
        if (picked) onChange(picked.value);
        setOpen(false);
      }
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setHoveredIdx(Math.max(0, options.findIndex((o) => o.value === value)));
          setOpen((prev) => !prev);
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-full border-2 bg-island-card px-4 text-sm font-bold text-island-bark transition-colors focus:outline-none focus:ring-2 focus:ring-island-honey/35 ${
          open ? "border-island-honey" : "border-island-border hover:border-island-bark-muted/50"
        }`}
      >
        <span className="truncate">{selectedOption?.label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-island-sky" : "text-island-bark-muted"
          }`}
        />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          style={{
            backgroundColor: "var(--island-select-bg)",
            borderColor: "var(--island-select-border)",
          }}
          className="absolute right-0 top-[calc(100%+8px)] z-40 min-w-[205px] rounded-[28px] border-2 p-2.5 shadow-[0_10px_28px_rgba(35,29,23,0.22)]"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isActive = idx === hoveredIdx;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className="cursor-pointer py-0.5"
              >
                <div
                  style={{
                    backgroundColor: isActive ? "var(--island-select-active)" : "transparent",
                    color:
                      isActive || isSelected
                        ? "var(--island-select-text)"
                        : "var(--island-select-muted)",
                  }}
                  className="relative flex items-center justify-center rounded-full px-6 py-2 text-sm font-extrabold transition-colors"
                >
                  {/* Signature orange triangle pointer cleanly aligned inside the bubble */}
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-2.5 h-0 w-0 border-y-[5px] border-l-[8px] border-y-transparent border-l-[#F2992E]"
                    />
                  ) : null}
                  <span className="truncate">{opt.label}</span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

"use client";

import { useRef, type KeyboardEvent } from "react";
import type { WeekStartDay } from "@/lib/dates";
import {
  formatWeekSpanLabel,
  getWeekdayLabel,
  WEEKDAY_ORDER,
  type Locale,
} from "@/lib/i18n";

interface WeekStartDayPickerProps {
  value: WeekStartDay;
  onChange: (day: WeekStartDay) => void;
  label: string;
  locale: Locale;
  disabled?: boolean;
}

export function WeekStartDayPicker({
  value,
  onChange,
  label,
  locale,
  disabled = false,
}: WeekStartDayPickerProps) {
  const spanText = formatWeekSpanLabel(value, locale);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (disabled) return;
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % WEEKDAY_ORDER.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + WEEKDAY_ORDER.length) % WEEKDAY_ORDER.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = WEEKDAY_ORDER.length - 1;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    onChange(WEEKDAY_ORDER[nextIdx]);
    buttonRefs.current[nextIdx]?.focus();
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[13.5px] font-extrabold text-island-bark">
          {label}
        </span>
        <span className="rounded-full border border-island-leaf-soft-border bg-island-leaf-soft px-2.5 py-0.5 text-[12px] font-extrabold text-island-leaf-ink">
          {spanText}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-7 gap-1.5"
      >
        {WEEKDAY_ORDER.map((day, idx) => {
          const selected = day === value;
          const { short, full } = getWeekdayLabel(day, locale);
          return (
            <button
              key={day}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={full}
              title={full}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(day)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`min-h-[40px] cursor-pointer rounded-[14px] border-2 px-1 text-[13px] font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60 ${
                selected
                  ? "border-island-leaf-deep bg-island-leaf text-white shadow-[0_3px_0_var(--island-leaf-deep)]"
                  : "border-island-border bg-island-card text-island-bark hover:bg-island-sand shadow-[0_2px_0_var(--island-border)]"
              }`}
            >
              {short}
            </button>
          );
        })}
      </div>
    </div>
  );
}

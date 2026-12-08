"use client";

import { useState } from "react";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { getAppMessages } from "@/lib/i18n";
import {
  formatInputDigits,
  getQuickAmountSuggestions,
} from "@/lib/quick-amounts";

interface QuickAmountChipsProps {
  value: string;
  onSelect: (formattedDigits: string) => void;
}

export function QuickAmountChips({ value, onSelect }: QuickAmountChipsProps) {
  const { locale } = useIslandApp();
  const [pickedDigits, setPickedDigits] = useState<string | null>(null);
  const currentDigits = value.replace(/\D/g, "");

  if (pickedDigits !== null && currentDigits === pickedDigits) {
    return null;
  }

  const suggestions = getQuickAmountSuggestions(value);
  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div
      className="mt-2 grid grid-cols-3 gap-2"
      role="group"
      aria-label={getAppMessages(locale).common.quickAmountGroupAria}
    >
      {suggestions.map((amount) => {
        const formatted = formatInputDigits(String(amount));
        return (
          <button
            key={amount}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setPickedDigits(String(amount));
              onSelect(formatted);
            }}
            className="min-h-[38px] cursor-pointer rounded-full border-2 border-island-border bg-island-sand/75 px-2.5 py-1.5 font-display text-sm font-extrabold tabular-money text-island-bark shadow-[0_3px_0_var(--island-border)] transition-all hover:border-island-honey-deep hover:bg-island-honey-soft active:translate-y-[2px] active:shadow-[0_1px_0_var(--island-border)]"
          >
            {formatted}
          </button>
        );
      })}
    </div>
  );
}

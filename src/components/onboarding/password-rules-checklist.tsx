"use client";

import { Check } from "lucide-react";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { getAppMessages } from "@/lib/i18n";
import { evaluatePasswordStrength } from "@/lib/password-policy";

export function PasswordRulesChecklist({ password }: { password: string }) {
  const { locale } = useIslandApp();
  const t = getAppMessages(locale).passwordRules;
  const { checks } = evaluatePasswordStrength(password, locale);

  const rules = [
    {
      key: "length",
      short: "8+",
      label: t.length,
      ok: checks.minLength && checks.maxLength,
    },
    { key: "hasUpper", short: "A-Z", label: t.upper, ok: checks.hasUpper },
    { key: "hasLower", short: "a-z", label: t.lower, ok: checks.hasLower },
    { key: "hasNumber", short: "0-9", label: t.number, ok: checks.hasNumber },
    { key: "hasSpecial", short: "!@#", label: t.special, ok: checks.hasSpecial },
  ];

  const metCount = rules.filter((r) => r.ok).length;
  const activeBarClass =
    metCount === 5
      ? "bg-island-leaf"
      : metCount >= 3
        ? "bg-island-honey"
        : "bg-island-coral";

  return (
    <div className="pt-2" aria-live="polite">
      {/* 5-segment strength bar */}
      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
        {rules.map((r, idx) => (
          <span
            key={r.key}
            className={`h-1.5 rounded-full transition-colors ${
              idx < metCount
                ? activeBarClass
                : "border border-island-border bg-island-sand"
            }`}
          />
        ))}
      </div>

      {/* Single-row 5 symbol chips */}
      <div className="mt-1.5 grid grid-cols-5 gap-1.5">
        {rules.map((r) => (
          <span
            key={r.key}
            title={r.label}
            className={`flex items-center justify-center gap-0.5 whitespace-nowrap rounded-full border py-0.5 text-[11px] font-extrabold transition-colors ${
              r.ok
                ? "border-island-leaf-soft-border bg-island-leaf-soft text-island-leaf-ink"
                : "border-island-border bg-island-sand/50 text-island-bark-muted"
            }`}
          >
            {r.ok ? (
              <Check aria-hidden="true" className="h-2.5 w-2.5 shrink-0" strokeWidth={3} />
            ) : null}
            <span className="sr-only">
              {r.ok ? t.metSr : t.unmetSr}
              {r.label}
            </span>
            <span>{r.short}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

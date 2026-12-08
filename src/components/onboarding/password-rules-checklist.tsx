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
      label: t.length,
      ok: checks.minLength && checks.maxLength,
    },
    { key: "hasUpper", label: t.upper, ok: checks.hasUpper },
    { key: "hasLower", label: t.lower, ok: checks.hasLower },
    { key: "hasNumber", label: t.number, ok: checks.hasNumber },
    { key: "hasSpecial", label: t.special, ok: checks.hasSpecial },
  ];

  return (
    <div className="flex flex-wrap gap-1.5 pt-1" aria-live="polite">
      {rules.map((r) => (
        <span
          key={r.key}
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold transition-colors ${
            r.ok
              ? "border-island-leaf-soft-border bg-island-leaf-soft text-island-leaf-ink"
              : "border-island-border bg-island-sand/50 text-island-bark-muted"
          }`}
        >
          {r.ok ? <Check aria-hidden="true" className="h-3 w-3" strokeWidth={3} /> : null}
          <span className="sr-only">{r.ok ? t.metSr : t.unmetSr}</span>
          <span>{r.label}</span>
        </span>
      ))}
    </div>
  );
}

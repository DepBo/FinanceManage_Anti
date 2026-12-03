import type { InputHTMLAttributes } from "react";

interface IslandInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function IslandInput({
  label,
  hint,
  error,
  id,
  className = "",
  ...rest
}: IslandInputProps) {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-sm font-bold text-island-bark">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={`min-h-[46px] w-full rounded-[16px] border-2 bg-island-card px-4 py-2.5 text-base font-semibold text-island-bark placeholder:font-medium placeholder:text-island-bark-muted/65 focus:border-island-leaf focus:outline-none focus:ring-2 focus:ring-island-leaf/30 ${
          error ? "border-island-coral" : "border-island-border"
        } ${className}`}
        {...rest}
      />
      {error ? (
        <p className="text-xs font-bold text-island-coral" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs font-medium text-island-bark-muted">{hint}</p>
      ) : null}
    </div>
  );
}

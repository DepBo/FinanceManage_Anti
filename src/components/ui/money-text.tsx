import { formatVnd } from "@/lib/money";

interface MoneyTextProps {
  amount: number;
  signed?: boolean;
  tone?: "default" | "income" | "expense" | "auto";
  className?: string;
}

export function MoneyText({
  amount,
  signed = false,
  tone = "default",
  className = "",
}: MoneyTextProps) {
  let colorClass = "text-island-bark";
  if (tone === "income") {
    colorClass = "text-island-leaf-deep";
  } else if (tone === "expense") {
    colorClass = "text-island-coral";
  } else if (tone === "auto") {
    if (amount > 0) colorClass = "text-island-leaf-deep";
    else if (amount < 0) colorClass = "text-island-coral";
  }

  return (
    <span className={`tabular-money font-extrabold ${colorClass} ${className}`}>
      {formatVnd(amount, { signed })}
    </span>
  );
}

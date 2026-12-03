import type { HTMLAttributes, ReactNode } from "react";

interface IslandCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: "paper" | "sand" | "leaf" | "honey";
  padding?: "none" | "sm" | "md" | "lg";
}

const variantClasses: Record<NonNullable<IslandCardProps["variant"]>, string> = {
  paper: "bg-island-card border-2 border-island-border shadow-[0_4px_0_var(--island-border)]",
  sand: "bg-island-sand border-2 border-island-border shadow-[0_3px_0_var(--island-border)]",
  leaf: "bg-island-leaf-soft border-2 border-island-leaf-soft-border shadow-[0_4px_0_var(--island-leaf-soft-border)]",
  honey: "bg-island-honey-soft border-2 border-island-honey-soft-border shadow-[0_4px_0_var(--island-honey-soft-border)]",
};

const paddingClasses: Record<NonNullable<IslandCardProps["padding"]>, string> = {
  none: "",
  sm: "p-3.5",
  md: "p-5",
  lg: "p-6",
};

export function IslandCard({
  children,
  variant = "paper",
  padding = "md",
  className = "",
  ...rest
}: IslandCardProps) {
  return (
    <div
      className={`rounded-[24px] ${variantClasses[variant]} ${paddingClasses[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

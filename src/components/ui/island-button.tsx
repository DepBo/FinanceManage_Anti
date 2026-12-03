import type { ButtonHTMLAttributes, ReactNode } from "react";

interface IslandButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "leaf" | "coral" | "sky" | "honey" | "sand" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
}

const variantClasses: Record<NonNullable<IslandButtonProps["variant"]>, string> = {
  leaf:
    "bg-island-leaf text-white border-2 border-island-leaf-deep shadow-[0_4px_0_var(--island-leaf-deep)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_var(--island-leaf-deep)]",
  coral:
    "bg-island-coral text-white border-2 border-island-coral-deep shadow-[0_4px_0_var(--island-coral-deep)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_var(--island-coral-deep)]",
  sky:
    "bg-island-sky text-white border-2 border-island-sky-deep shadow-[0_4px_0_var(--island-sky-deep)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_var(--island-sky-deep)]",
  honey:
    "bg-island-honey text-island-bark border-2 border-island-honey-deep shadow-[0_4px_0_var(--island-honey-deep)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_var(--island-honey-deep)]",
  sand:
    "bg-island-sand text-island-bark border-2 border-island-border shadow-[0_3px_0_var(--island-border)] hover:bg-[#ECE0C4] active:translate-y-[2px] active:shadow-[0_1px_0_var(--island-border)]",
  ghost:
    "bg-transparent text-island-bark-muted border-2 border-transparent hover:bg-island-sand/70 hover:text-island-bark",
};

const sizeClasses: Record<NonNullable<IslandButtonProps["size"]>, string> = {
  sm: "min-h-[38px] px-3.5 py-1.5 text-sm",
  md: "min-h-[44px] px-5 py-2.5 text-[15px]",
  lg: "min-h-[50px] px-6 py-3 text-base",
};

export function IslandButton({
  children,
  variant = "leaf",
  size = "md",
  fullWidth = false,
  className = "",
  disabled,
  type = "button",
  ...rest
}: IslandButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-bold transition-transform duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-island-cream disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0 ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

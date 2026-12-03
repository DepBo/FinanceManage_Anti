import {
  Bike,
  BookOpen,
  Coffee,
  Coins,
  Gift,
  HeartPulse,
  Home,
  ShoppingBag,
  Sparkles,
  Tag,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  utensils: Utensils,
  bike: Bike,
  home: Home,
  "shopping-bag": ShoppingBag,
  sparkles: Sparkles,
  "heart-pulse": HeartPulse,
  "book-open": BookOpen,
  tag: Tag,
  wallet: Wallet,
  gift: Gift,
  coins: Coins,
  coffee: Coffee,
  zap: Zap,
};

export const AVAILABLE_CATEGORY_ICONS = Object.keys(ICON_MAP);

export function CategoryIcon({
  name,
  className = "h-4 w-4",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? Tag;
  return <Icon className={className} />;
}

import type { WeekStartDay } from "@/lib/dates";
import type { Locale } from "@/lib/i18n";

export const CURRENT_ONBOARDING_GUIDE_VERSION = 1;

export type OnboardingSlideId =
  | "overview"
  | "record"
  | "piggy"
  | "bills"
  | "reports"
  | "ready";

export interface OnboardingSlideConfig {
  id: OnboardingSlideId;
  title: string;
  description: string;
  tintLight: string;
  tintDark: string;
  dotColorLight: string;
  dotColorDark: string;
}

const WEEKDAY_FULL_VI: Record<WeekStartDay, string> = {
  1: "Thứ Hai",
  2: "Thứ Ba",
  3: "Thứ Tư",
  4: "Thứ Năm",
  5: "Thứ Sáu",
  6: "Thứ Bảy",
  7: "Chủ Nhật",
};

const WEEKDAY_FULL_EN: Record<WeekStartDay, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

const WEEKDAY_SHORT_VI = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;
const WEEKDAY_SHORT_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function getGuideProgressStorageKey(
  ledgerId: string,
  version: number = CURRENT_ONBOARDING_GUIDE_VERSION
): string {
  return `capa_onboarding_progress_${ledgerId}_v${version}`;
}

export function getWeekEndDay(weekStartDay: WeekStartDay): WeekStartDay {
  return (weekStartDay === 1 ? 7 : weekStartDay - 1) as WeekStartDay;
}

export function getWeekdayName(day: WeekStartDay, locale: Locale): string {
  return locale === "en" ? WEEKDAY_FULL_EN[day] : WEEKDAY_FULL_VI[day];
}

export function getRotatedWeekShortLabels(
  weekStartDay: WeekStartDay,
  locale: Locale
): string[] {
  const base = locale === "en" ? WEEKDAY_SHORT_EN : WEEKDAY_SHORT_VI;
  const startIdx = weekStartDay - 1;
  return Array.from({ length: 7 }, (_, i) => base[(startIdx + i) % 7]);
}

export function buildOnboardingSlides(params: {
  displayName: string;
  weekStartDay: WeekStartDay;
  locale: Locale;
  platform?: "web" | "mobile";
}): OnboardingSlideConfig[] {
  const { locale, weekStartDay } = params;
  const safeName =
    params.displayName.trim() || (locale === "en" ? "friend" : "bạn");
  const firstDay = getWeekdayName(weekStartDay, locale);
  const lastDay = getWeekdayName(getWeekEndDay(weekStartDay), locale);
  const isWeb = params.platform !== "mobile";

  if (locale === "en") {
    return [
      {
        id: "overview",
        title: `${safeName}'s ledger is ready!`,
        description:
          "Set your starting weekly budget to see your remaining balance and daily safe pace at a glance. Numbers shown here are examples.",
        tintLight: "#A4E6D5",
        tintDark: "#1F3F37",
        dotColorLight: "rgba(255,255,255,0.62)",
        dotColorDark: "rgba(255,255,255,0.12)",
      },
      {
        id: "record",
        title: "Log income & spending in seconds",
        description:
          "Tap Add Expense or Add Income, save 1-tap Quick Presets for daily habits, and customize your own Categories anytime.",
        tintLight: "#FFD6A8",
        tintDark: "#463322",
        dotColorLight: "rgba(255,255,255,0.62)",
        dotColorDark: "rgba(255,255,255,0.12)",
      },
      {
        id: "piggy",
        title: "Grow your Piggy Bank goals",
        description:
          "Create savings goals for trips or gadgets — pick the Piggy Bank category while logging an expense to deposit directly.",
        tintLight: "#FFE5A8",
        tintDark: "#453A1E",
        dotColorLight: "rgba(255,255,255,0.62)",
        dotColorDark: "rgba(255,255,255,0.12)",
      },
      {
        id: "bills",
        title: "Never miss fixed monthly bills",
        description:
          "Add rent, Wi-Fi, or utilities once in Fixed Bills. Tap Paid when due to record it into your weekly ledger automatically.",
        tintLight: "#DDD7FF",
        tintDark: "#322A48",
        dotColorLight: "rgba(255,255,255,0.62)",
        dotColorDark: "rgba(255,255,255,0.12)",
      },
      {
        id: "reports",
        title: `Review ${firstDay} → ${lastDay}`,
        description:
          "Open Reports to track your bamboo cashflow (7-day & 4-week monthly), baked pie chart, and month-over-month trends.",
        tintLight: "#BDE6FF",
        tintDark: "#1E3648",
        dotColorLight: "rgba(255,255,255,0.62)",
        dotColorDark: "rgba(255,255,255,0.12)",
      },
      {
        id: "ready",
        title: `Welcome aboard, ${safeName}!`,
        description: isWeb
          ? "Switch Day/Night Island, export Excel backups, sync with Mobile, and hang out with Capa mascot & custom cursor. Reopen this guide anytime in Settings."
          : "Switch Day/Night Island, export Excel backups, and sync seamlessly with Web. Reopen this guide anytime in Settings.",
        tintLight: "#C8F0D2",
        tintDark: "#213B29",
        dotColorLight: "rgba(255,255,255,0.62)",
        dotColorDark: "rgba(255,255,255,0.12)",
      },
    ];
  }

  return [
    {
      id: "overview",
      title: `Sổ của ${safeName} đã sẵn sàng!`,
      description:
        "Đặt tiền đầu tuần để xem số dư còn lại, tiền vào – tiền ra và định mức chi mỗi ngày. Các con số trong hướng dẫn chỉ là ví dụ.",
      tintLight: "#A4E6D5",
      tintDark: "#1F3F37",
      dotColorLight: "rgba(255,255,255,0.62)",
      dotColorDark: "rgba(255,255,255,0.12)",
    },
    {
      id: "record",
      title: "Ghi thu chi chỉ trong vài giây",
      description:
        "Chọn Ghi chi tiêu hoặc Nhận thêm tiền, dùng Chi tiêu nhanh 1 chạm cho khoản quen thuộc và tự tạo Danh mục riêng.",
      tintLight: "#FFD6A8",
      tintDark: "#463322",
      dotColorLight: "rgba(255,255,255,0.62)",
      dotColorDark: "rgba(255,255,255,0.12)",
    },
    {
      id: "piggy",
      title: "Nuôi heo đất cho mục tiêu riêng",
      description:
        "Tạo các khoản mục tiêu tiết kiệm hoặc bỏ heo chung — chỉ cần chọn danh mục Heo đất ngay lúc ghi chi tiêu.",
      tintLight: "#FFE5A8",
      tintDark: "#453A1E",
      dotColorLight: "rgba(255,255,255,0.62)",
      dotColorDark: "rgba(255,255,255,0.12)",
    },
    {
      id: "bills",
      title: "Nhớ gọn các khoản cố định",
      description:
        "Thêm tiền nhà, điện, mạng 1 lần trong Cố định. Khi đến hạn, bấm Đã trả để tự động ghi thẳng vào Sổ tuần.",
      tintLight: "#DDD7FF",
      tintDark: "#322A48",
      dotColorLight: "rgba(255,255,255,0.62)",
      dotColorDark: "rgba(255,255,255,0.12)",
    },
    {
      id: "reports",
      title: `Xem lại tuần ${firstDay} → ${lastDay}`,
      description:
        "Mở Thống kê để nhìn biểu đồ cây trúc 7 ngày & 4 tuần tháng, biểu đồ bánh và so sánh chênh lệch với tháng trước.",
      tintLight: "#BDE6FF",
      tintDark: "#1E3648",
      dotColorLight: "rgba(255,255,255,0.62)",
      dotColorDark: "rgba(255,255,255,0.12)",
    },
    {
      id: "ready",
      title: `Cùng lên đảo nhé, ${safeName}!`,
      description: isWeb
        ? "Đảo Sáng / Đảo Đêm, xuất Excel sao lưu, đồng bộ Web & App, cùng linh vật & chuột Capa đang chờ bạn. Xem lại hướng dẫn bất cứ lúc nào ở Thiết bị."
        : "Đảo Sáng / Đảo Đêm, xuất Excel sao lưu và đồng bộ mượt giữa Web & App. Bạn có thể mở lại hướng dẫn bất cứ lúc nào trong Thiết bị.",
      tintLight: "#C8F0D2",
      tintDark: "#213B29",
      dotColorLight: "rgba(255,255,255,0.62)",
      dotColorDark: "rgba(255,255,255,0.12)",
    },
  ];
}

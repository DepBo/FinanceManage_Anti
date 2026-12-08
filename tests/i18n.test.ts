import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/lib/default-categories";
import {
  formatApiErrorMessage,
  formatDateShort,
  formatMonthLabel,
  getAppMessages,
  normalizeLocale,
  translateCategoryName,
  translateWeekdayShort,
} from "@/lib/i18n";
import { evaluatePasswordStrength } from "@/lib/password-policy";
import { filterAndSortTransactions } from "@/lib/tx-filter";

describe("i18n helpers", () => {
  it("normalizes unknown locale values safely to vi", () => {
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("vi")).toBe("vi");
    expect(normalizeLocale(null)).toBe("vi");
    expect(normalizeLocale("fr")).toBe("vi");
  });

  it("translates only isDefault===true Vietnamese categories into English and preserves custom categories", () => {
    for (const cat of DEFAULT_CATEGORIES) {
      const en = translateCategoryName(cat.name, "en", true);
      expect(en).not.toBe(cat.name);
      expect(en.length).toBeGreaterThan(2);
      expect(translateCategoryName(cat.name, "vi", true)).toBe(cat.name);
      expect(translateCategoryName(cat.name, "en", false)).toBe(cat.name);
    }
    expect(translateCategoryName("Lương", "en", false)).toBe("Lương");
    expect(translateCategoryName("Trà sữa nhà làm", "en", false)).toBe("Trà sữa nhà làm");
  });

  it("formats dates, months, and weekdays in both vi and en", () => {
    expect(formatDateShort("2026-12-08", "vi")).toBe("08/12");
    expect(formatDateShort("2026-12-08", "en")).toBe("Dec 8");
    expect(formatMonthLabel("2026-12", "vi")).toBe("Tháng 12/2026");
    expect(formatMonthLabel("2026-12", "en")).toBe("Dec 2026");
    expect(translateWeekdayShort("T2", "en")).toBe("Mon");
    expect(translateWeekdayShort("CN", "en")).toBe("Sun");
    expect(translateWeekdayShort("T2", "vi")).toBe("T2");
  });

  it("matches English default category names when searching transactions", () => {
    const txs = [
      {
        id: "1",
        type: "expense" as const,
        amount: 45000,
        occurredOn: "2026-12-08",
        createdAt: "2026-12-08T08:00:00Z",
        note: "Bún bò",
        billOccurrenceId: null,
        category: {
          id: "c1",
          name: "Ăn uống",
          icon: "utensils",
          color: "#E56B55",
          kind: "expense" as const,
          isDefault: true,
        },
      },
      {
        id: "2",
        type: "expense" as const,
        amount: 30000,
        occurredOn: "2026-12-08",
        createdAt: "2026-12-08T09:00:00Z",
        note: "Grab",
        billOccurrenceId: null,
        category: {
          id: "c2",
          name: "Đi lại",
          icon: "bike",
          color: "#6BBCD1",
          kind: "expense" as const,
          isDefault: true,
        },
      },
    ];
    const results = filterAndSortTransactions(txs, {
      typeFilter: "all",
      categoryId: "all",
      query: "food",
      sortBy: "newest",
    });
    expect(results).toHaveLength(1);
    expect(results[0].id).toBe("1");
  });

  it("localizes password strength and API error messages in English", () => {
    expect(evaluatePasswordStrength("short", "en").errorMessage).toContain("at least 8");
    expect(evaluatePasswordStrength("onlylower1", "en").errorMessage).toContain("uppercase");
    expect(
      formatApiErrorMessage(
        { code: "INVALID_CREDENTIALS", message: "Email hoặc mật khẩu không đúng." },
        "en",
        "Fallback error"
      )
    ).toBe("Incorrect email or password.");
    expect(
      formatApiErrorMessage(
        { code: "UNKNOWN_SERVER_CODE", message: "Lỗi tiếng Việt" },
        "en",
        "Fallback error"
      )
    ).toBe("Fallback error");
  });

  it("exposes symmetric top-level message namespaces for vi and en", () => {
    expect(Object.keys(getAppMessages("en"))).toEqual(Object.keys(getAppMessages("vi")));
  });
});

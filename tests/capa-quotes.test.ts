import { describe, expect, it } from "vitest";
import {
  CAPA_QUOTE_BANK,
  CapaQuoteEngine,
  resolveTimeSlot,
} from "@/lib/capa-quotes";

describe("CAPA_QUOTE_BANK & CapaQuoteEngine", () => {
  it("contains 170+ unique quotes with zero duplicate IDs or exact duplicate texts", () => {
    expect(CAPA_QUOTE_BANK.length).toBeGreaterThanOrEqual(170);
    const ids = new Set(CAPA_QUOTE_BANK.map((q) => q.id));
    const texts = new Set(CAPA_QUOTE_BANK.map((q) => q.text));
    expect(ids.size).toBe(CAPA_QUOTE_BANK.length);
    expect(texts.size).toBe(CAPA_QUOTE_BANK.length);
  });

  it("returns the exact 6-click spam quote and end-of-week quote", () => {
    const engine = new CapaQuoteEngine();
    const spam = engine.pickEventQuote("click_spam_6");
    expect(spam?.text).toBe("Chạm mình hoài là mình đòi lì xì 5k bỏ heo đó nha!");
    expect(spam?.expression).toBe("dizzy");

    const endWeek = engine.pickEventQuote("end_of_week");
    expect(endWeek?.text).toBe(
      "Một tuần trôi nhanh ghê, nhớ tự thưởng cho mình một giấc ngủ ngon nha."
    );
  });

  it("interpolates live balance and piggy bank goal variables accurately", () => {
    const engine = new CapaQuoteEngine();
    const piggy = engine.pickEventQuote(
      "piggy_progress",
      {
        hasPiggyGoals: true,
        activeGoal: {
          name: "Du lịch Đà Lạt",
          progressPercent: 85,
          remainingToTarget: 1500000,
        },
      },
      () => 0
    );
    expect(piggy?.text).toContain("Du lịch Đà Lạt");
    expect(piggy?.text).toContain("1.500.000đ");
  });

  it("hides all balance-sensitive quotes when hideBalances is enabled", () => {
    const engine = new CapaQuoteEngine();
    const hidden = engine.pickEventQuote("balance_normal", {
      hideBalances: true,
      remainingBalance: 5280000,
    });
    expect(hidden).toBeNull();
  });

  it("matches expense category quotes and avoids repeating the last 15 picks", () => {
    const engine = new CapaQuoteEngine(15);
    const milkTea = engine.pickEventQuote("expense_added", {
      expenseCategoryName: "Trà sữa chiều",
    });
    expect(milkTea?.text).toBe("Trân châu có ngon không? Hỏi giùm Capa.");

    const seen = new Set<string>();
    for (let i = 0; i < 15; i++) {
      const q = engine.pickSpontaneousQuote(
        {
          hour: 10,
          spentPercent: 40,
          remainingBalance: 1200000,
          totalExpense: 800000,
          dailyAllowance: 200000,
          hasPiggyGoals: true,
          totalSaved: 2500000,
          activeGoal: {
            name: "Mua bàn phím",
            progressPercent: 60,
            remainingToTarget: 600000,
          },
        },
        () => 0
      );
      expect(seen.has(q.id)).toBe(false);
      seen.add(q.id);
    }
  });

  it("maps hours to all 5 time slots", () => {
    expect(resolveTimeSlot(7)).toBe("morning");
    expect(resolveTimeSlot(12)).toBe("noon");
    expect(resolveTimeSlot(15)).toBe("afternoon");
    expect(resolveTimeSlot(20)).toBe("evening");
    expect(resolveTimeSlot(1)).toBe("late_night");
  });
});

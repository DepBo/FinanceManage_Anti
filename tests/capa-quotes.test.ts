import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import {
  CAPA_QUOTE_BANK,
  CapaQuoteEngine,
  resolveTimeSlot,
} from "@/lib/capa-quotes";

describe("CAPA_QUOTE_BANK & CapaQuoteEngine", () => {
  it("preserves the approved 179 entries, including their metadata", () => {
    expect(CAPA_QUOTE_BANK).toHaveLength(179);
    expect(createHash("sha256").update(JSON.stringify(CAPA_QUOTE_BANK)).digest("hex"))
      .toBe("0f32f9e144b40cf3a4e267e819f196739ea5c18c2e904f571d59e646fced664f");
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

  it("guards every template and never substitutes a missing variable", () => {
    for (const q of CAPA_QUOTE_BANK) {
      const keys = Array.from(q.text.matchAll(/\{(\w+)\}/g), m => m[1]);
      expect(keys.sort(), q.id).toEqual([...(q.requiredVars ?? [])].sort());
    }
    const engine = new CapaQuoteEngine();
    expect(engine.pickEventQuote("balance_normal")).toBeNull();
    expect(engine.pickEventQuote("expense_added", { expenseCategoryName: "Khác" })).toBeNull();
    expect(engine.pickEventQuote("piggy_progress", {
      activeGoal: { name: " ", progressPercent: 85, remainingToTarget: 500 },
    })).toBeNull();
  });

  it("keeps the 15 most recent spontaneous picks fresh across bucket changes", () => {
    const engine = new CapaQuoteEngine();
    const recent: string[] = [];
    for (let i = 0; i < 180; i++) {
      const quote = engine.pickSpontaneousQuote({
        hour: i % 24, spentPercent: i % 101, loggedToday: false,
        hasPiggyGoals: false, remainingBalance: 1234567, hideBalances: true,
      }, () => (i * 13 % 97) / 97);
      expect(recent).not.toContain(quote.id);
      expect(quote.text).not.toMatch(/\{|1\.234\.567/);
      recent.push(quote.id);
      if (recent.length > 15) recent.shift();
    }
  });

  it("does not repeat the week-end special on the next spontaneous pick", () => {
    const engine = new CapaQuoteEngine();
    const pick = () => engine.pickSpontaneousQuote({ daysLeft: 1 }, () => 0).id;
    expect(pick()).toBe("special_end_of_week_ag_01");
    expect(pick()).not.toBe("special_end_of_week_ag_01");
  });
});

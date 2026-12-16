import { afterEach, describe, expect, it, vi } from "vitest";
import { CAPA_QUOTE_EVENT, emitCapaEvent } from "@/lib/capa-events";
import { CapaClicks, CapaSpeech } from "@/lib/capa-speech";
import { buildSavingsContext, buildWeekContext } from "@/lib/capa-context";
import type { WeekSummary } from "@/lib/weeks";
import type { SavingsGoalItem } from "@/lib/savings-goals";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup() {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", { hidden: false });
  vi.spyOn(Math, "random").mockReturnValue(0);
  const show = vi.fn();
  const hide = vi.fn();
  const speech = new CapaSpeech("vi", show, hide);
  speech.setActive(true);
  return { speech, show, hide };
}

describe("pixel Capa", () => {
  it("emits once in a browser and does nothing during SSR", () => {
    const detail = { trigger: "piggy_deposit", amount: 15000 } as const;
    expect(() => emitCapaEvent(detail)).not.toThrow();
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    const received = vi.fn();
    target.addEventListener(CAPA_QUOTE_EVENT, e => received((e as CustomEvent).detail));
    emitCapaEvent(detail);
    expect(received).toHaveBeenCalledExactlyOnceWith(detail);
  });

  it("uses a sliding 2000 ms window even while spamming", () => {
    const clicks = new CapaClicks();
    expect([0, 500, 800, 900, 1000, 2000, 2001, 3001, 5100].map(t => clicks.record(t)))
      .toEqual(["click_1", "click_2", "click_fast", "click_fast", "click_fast",
        "click_spam_6", "click_spam_6", "click_fast", "click_1"]);
  });

  it("shares one idle timer with AFK, wakes once and stops on dismissal", () => {
    const { speech, show } = setup();
    vi.advanceTimersByTime(27_999);
    expect(show).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(show).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(92_000);
    expect(show).toHaveBeenLastCalledWith("Alo… còn ai ở đây không?");
    expect(vi.getTimerCount()).toBe(0);
    speech.activity(new Event("pointermove"));
    expect(show).toHaveBeenLastCalledWith("A, bạn về rồi!");
    speech.dismiss();
    show.mockClear();
    speech.onEvent({ trigger: "theme_light" });
    vi.advanceTimersByTime(130_000);
    expect(show).not.toHaveBeenCalled();
    for (let i = 0; i < 6; i++) speech.click();
    expect(show).toHaveBeenLastCalledWith("Chạm mình hoài là mình đòi lì xì 5k bỏ heo đó nha!");
    expect(vi.getTimerCount()).toBe(1);
  });

  it("pauses, defers a confirmed write until modal close and discards hidden events", () => {
    const { speech, show } = setup();
    speech.dismiss();
    speech.setActive(false);
    speech.onEvent({ trigger: "expense_added", amount: 30000, categoryName: "Trà sữa" });
    vi.advanceTimersByTime(150_000);
    expect(show).not.toHaveBeenCalled();
    speech.setActive(true);
    expect(show).toHaveBeenCalledExactlyOnceWith("Trân châu có ngon không? Hỏi giùm Capa.");
    expect(vi.getTimerCount()).toBe(1);
    vi.stubGlobal("document", { hidden: true });
    speech.setActive(false);
    speech.onEvent({ trigger: "piggy_created" });
    expect(vi.getTimerCount()).toBe(0);
    vi.stubGlobal("document", { hidden: false });
    speech.setActive(true);
    expect(show).toHaveBeenCalledTimes(1);
  });

  it("uses the latest privacy and locale when a payment completes", () => {
    const { speech, show } = setup();
    speech.setContext({ hideBalances: true });
    speech.onEvent({ trigger: "income_added", amount: 123456, categoryName: "Thưởng" });
    expect(show.mock.calls[0][0]).not.toContain("123.456");
    speech.setLocale("en");
    speech.onEvent({ trigger: "theme_dark" });
    expect(show).toHaveBeenLastCalledWith("Time for stargazing!");
  });

  it("uses the configured week, includes today and ignores a stale summary", () => {
    const week = {
      weekStart: "2026-12-10", totalExpense: 20000, currentBalance: 80000,
      transactions: [{ occurredOn: "2026-12-16", amount: 20000, type: "expense", category: { name: "Cà phê" } }],
    } as WeekSummary;
    const source = { today: "2026-12-16", week, spentPercent: 20 };
    expect(buildWeekContext({ ...source, weekStartDay: 4 })).toMatchObject({
      daysLeft: 1, isEndOfWeek: true, dailyAllowance: 80000, loggedToday: true,
      todayExpense: 20000, coffeeCountWeek: 1, largestToday: { amount: 20000, categoryName: "Cà phê" },
    });
    expect(buildWeekContext({ ...source, weekStartDay: 3 })).toEqual({
      daysLeft: 7, isEndOfWeek: false,
    });
  });

  it("throttles drag quotes with cooldown and probability so dragging never spams", () => {
    const { speech, show } = setup();
    // setup() mocks Math.random() => 0 (< 0.28), so first drag_start fires once
    speech.drag("drag_start");
    expect(show).toHaveBeenCalledTimes(1);
    expect(show).toHaveBeenLastCalledWith("Ê ê thả mình xuống, chóng mặt quá!");

    // Immediate drag_drop in the same gesture is suppressed by 60s cooldown
    speech.drag("drag_drop");
    expect(show).toHaveBeenCalledTimes(1);

    // After 60s cooldown, high random roll still stays quiet most of the time
    vi.advanceTimersByTime(60_000);
    show.mockClear();
    vi.spyOn(Math, "random").mockReturnValue(0.8);
    speech.drag("drag_drop");
    expect(show).not.toHaveBeenCalled();

    // Low random roll after cooldown lets drag_drop speak once
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    speech.drag("drag_drop");
    expect(show).toHaveBeenCalledTimes(1);
    expect(show).toHaveBeenLastCalledWith("Góc mới này thoáng mát phết!");
  });

  it("distinguishes missing cache, an empty default piggy and a targeted goal", () => {
    const base = { isDefault: true, status: "active" } as SavingsGoalItem;
    const goal = { ...base, isDefault: false, title: "Biển", targetAmount: 1000, savedAmount: 820 };
    expect(buildSavingsContext().hasPiggyGoals).toBeUndefined();
    expect(buildSavingsContext({ goals: [base], totalSaved: 0 }).hasPiggyGoals).toBe(false);
    expect(buildSavingsContext({ goals: [base, goal], totalSaved: 920 })).toMatchObject({
      hasPiggyGoals: true, totalSaved: 920,
      activeGoal: { name: "Biển", progressPercent: 82, remainingToTarget: 180 },
    });
  });
});

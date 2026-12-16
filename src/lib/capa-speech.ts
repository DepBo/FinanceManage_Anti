import type { CapaEvent } from "@/lib/capa-events";
import { CapaQuoteEngine, type CapaQuoteContext, type CapaQuoteTrigger } from "@/lib/capa-quotes";
import type { Locale } from "@/lib/i18n";

const AFK_MS = 120_000;
const DRAG_COOLDOWN_MS = 60_000;
const DRAG_CHANCE = 0.28;
const ENGLISH: Partial<Record<CapaQuoteTrigger, string>> = {
  click_1: "You called?",
  click_2: "Tell me all about it!",
  click_fast: "Whoa, the island is wobbling!",
  click_spam_6: "One more tap and you owe the piggy bank 5k!",
  drag_start: "Wheee!",
  drag_drop: "Nice view from here!",
  afk_idle: "Hello… anyone there?",
  afk_return: "Welcome back!",
  income_added: "Cha-ching! Income logged.",
  expense_added: "Expense logged!",
  piggy_created: "Welcome to the island, little piggy!",
  piggy_deposit: "Your piggy bank just got a little heavier!",
  piggy_withdraw: "Savings are there when you need them.",
  theme_dark: "Time for stargazing!",
  theme_light: "Where are my sunglasses?",
};

export class CapaClicks {
  private readonly times: number[] = [];

  record(now: number) {
    while (this.times.length && now - this.times[0] > 2000) this.times.shift();
    if (this.times.length === 6) this.times.shift();
    this.times.push(now);
    switch (this.times.length) {
      case 1: return "click_1";
      case 2: return "click_2";
      case 6: return "click_spam_6";
      default: return "click_fast";
    }
  }
}

// Owned by a single mounted pixel companion. No React state or network access.
export class CapaSpeech {
  private readonly quotes = new CapaQuoteEngine();
  private readonly clicks = new CapaClicks();
  private context: CapaQuoteContext = {};
  private timer: number | null = null;
  private lastActivity = performance.now();
  private lastDragSpeech = -DRAG_COOLDOWN_MS;
  private away = false;
  private muted = false;
  private active = false;
  private pending?: CapaEvent;

  constructor(
    private locale: Locale,
    private readonly show: (text: string) => void,
    private readonly hide: () => void,
  ) {}

  setContext(ctx: CapaQuoteContext) {
    if (ctx.hideBalances && !this.context.hideBalances) this.hide();
    this.context = ctx;
  }

  setLocale(locale: Locale) {
    this.locale = locale;
    this.hide();
  }

  private cancel() {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(nextQuoteAt = performance.now() + 28_000 + Math.random() * 14_000) {
    this.cancel();
    if (!this.active || this.muted || this.away || document.hidden) return;
    const deadline = Math.min(nextQuoteAt, this.lastActivity + AFK_MS);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.active || document.hidden) return;
      const now = performance.now();
      if (now - this.lastActivity >= AFK_MS) {
        this.away = true;
        this.say("afk_idle");
        return;
      }
      // A recent input may have moved the AFK deadline since scheduling.
      if (now < nextQuoteAt) return this.schedule(nextQuoteAt);
      if (this.locale === "vi") this.show(this.quotes.pickSpontaneousQuote(this.context).text);
      else this.show("Time for a little stretch?");
      this.schedule();
    }, Math.max(0, Math.ceil(deadline - performance.now())));
  }

  activity = (event: Event) => {
    if (!this.active || this.muted) return;
    const now = performance.now();
    if (event.type !== "pointerdown" && event.type !== "keydown" && now - this.lastActivity < 1000) return;
    this.lastActivity = now;
    if (!this.away) return;
    this.away = false;
    this.say("afk_return");
    this.schedule();
  };

  setActive(active: boolean) {
    if (document.hidden) this.pending = undefined;
    if (active === this.active) return;
    this.active = active;
    if (!active) {
      this.cancel();
      this.hide();
      return;
    }
    this.away = false;
    this.lastActivity = performance.now();
    if (this.pending) {
      const event = this.pending;
      this.pending = undefined;
      this.onEvent(event);
    } else this.schedule();
  }

  private say(trigger: CapaQuoteTrigger, context: CapaQuoteContext = {}) {
    if (document.hidden) return;
    if (this.locale === "en") {
      const line = ENGLISH[trigger];
      if (line) this.show(line);
      return;
    }
    const quote = this.quotes.pickEventQuote(trigger, context);
    if (quote) this.show(quote.text);
    else if (trigger === "expense_added") this.show("Đã ghi khoản chi!");
  }

  onEvent(event: CapaEvent) {
    if (document.hidden) return;
    // Modal success fires before React commits its close. Keep only the latest.
    if (!this.active) {
      this.pending = event;
      return;
    }
    if (this.muted && !("amount" in event)) return;
    this.muted = false;
    this.away = false;
    this.lastActivity = performance.now();
    const trigger = event.trigger === "income_added" && /^(lương|salary)\b/iu.test(event.categoryName)
      && this.locale === "vi" ? "payday" : event.trigger;
    this.say(trigger, {
      hideBalances: this.context.hideBalances,
      lastAmount: "amount" in event ? event.amount : undefined,
      expenseCategoryName: "categoryName" in event ? event.categoryName : undefined,
    });
    this.schedule();
  }

  click() {
    if (!this.active) return;
    this.muted = false;
    this.away = false;
    this.lastActivity = performance.now();
    this.say(this.clicks.record(this.lastActivity));
    this.schedule();
  }

  drag(trigger: "drag_start" | "drag_drop") {
    if (this.muted || this.pending) return;
    const now = performance.now();
    if (now - this.lastDragSpeech < DRAG_COOLDOWN_MS) return;
    if (Math.random() >= DRAG_CHANCE) return;
    this.lastDragSpeech = now;
    this.say(trigger);
  }

  dismiss() {
    this.muted = true;
    this.pending = undefined;
    this.cancel();
    this.hide();
  }
}

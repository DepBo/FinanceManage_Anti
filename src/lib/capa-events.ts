export const CAPA_QUOTE_EVENT = "capa:quote-event";

export type CapaEvent =
  | { trigger: "theme_dark" | "theme_light" | "piggy_created" }
  | { trigger: "piggy_deposit" | "piggy_withdraw"; amount: number }
  | { trigger: "expense_added" | "income_added"; amount: number; categoryName: string };

export function emitCapaEvent(detail: CapaEvent) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CAPA_QUOTE_EVENT, { detail }));
  }
}

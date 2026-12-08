export function formatInputDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function getQuickAmountSuggestions(
  rawInput: string,
  maxAmount = 1_000_000_000
): number[] {
  const digits = rawInput.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return [];

  const base = Number(digits);
  if (!Number.isSafeInteger(base) || base <= 0) return [];

  let candidate: number;
  if (base < 10) {
    candidate = base * 10_000;
  } else if (base < 1_000) {
    candidate = base * 1_000;
  } else {
    candidate = base * 10;
  }

  const suggestions: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    const val = candidate * 10 ** i;
    if (Number.isSafeInteger(val) && val <= maxAmount) {
      suggestions.push(val);
    }
  }

  return suggestions;
}

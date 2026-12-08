import { describe, expect, it } from "vitest";
import {
  formatInputDigits,
  getQuickAmountSuggestions,
} from "@/lib/quick-amounts";

describe("formatInputDigits", () => {
  it("strips non-digits and adds Vietnamese dot separators", () => {
    expect(formatInputDigits("")).toBe("");
    expect(formatInputDigits("abc")).toBe("");
    expect(formatInputDigits("100000")).toBe("100.000");
    expect(formatInputDigits("1.250.000đ")).toBe("1.250.000");
  });
});

describe("getQuickAmountSuggestions", () => {
  it("returns 3 banking-style suggestions for common prefixes", () => {
    expect(getQuickAmountSuggestions("1")).toEqual([10_000, 100_000, 1_000_000]);
    expect(getQuickAmountSuggestions("5")).toEqual([50_000, 500_000, 5_000_000]);
    expect(getQuickAmountSuggestions("25")).toEqual([25_000, 250_000, 2_500_000]);
    expect(getQuickAmountSuggestions("150")).toEqual([150_000, 1_500_000, 15_000_000]);
    expect(getQuickAmountSuggestions("1500")).toEqual([15_000, 150_000, 1_500_000]);
  });

  it("handles empty, zero, and formatted inputs", () => {
    expect(getQuickAmountSuggestions("")).toEqual([]);
    expect(getQuickAmountSuggestions("0")).toEqual([]);
    expect(getQuickAmountSuggestions("000")).toEqual([]);
    expect(getQuickAmountSuggestions("2.5")).toEqual([25_000, 250_000, 2_500_000]);
  });

  it("caps suggestions cleanly at maxAmount (1_000_000_000)", () => {
    expect(getQuickAmountSuggestions("1000000000")).toEqual([]);
    expect(getQuickAmountSuggestions("50000000")).toEqual([500_000_000]);
    expect(getQuickAmountSuggestions("10000000")).toEqual([100_000_000, 1_000_000_000]);
  });
});

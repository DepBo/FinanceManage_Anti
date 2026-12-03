import { describe, it, expect } from "vitest";
import {
  MIN_TX_AMOUNT_VND,
  MIN_OPENING_BALANCE_VND,
  MAX_AMOUNT_VND,
  MoneyError,
  parseSafeVnd,
  assertTxAmount,
  assertOpeningAmount,
  sumVnd,
  formatVnd,
  calcDeltaPercent,
} from "@/lib/money";

describe("money bounds and precision", () => {
  it("exposes exact VND bounds matching Postgres CHECK constraints", () => {
    expect(MIN_TX_AMOUNT_VND).toBe(1);
    expect(MIN_OPENING_BALANCE_VND).toBe(0);
    expect(MAX_AMOUNT_VND).toBe(1_000_000_000_000);
  });

  it("parses Postgres BIGINT strings, bigints, and safe integers accurately", () => {
    expect(parseSafeVnd("1000000000000")).toBe(1_000_000_000_000);
    expect(parseSafeVnd("0")).toBe(0);
    expect(parseSafeVnd("-50000")).toBe(-50_000);
    expect(parseSafeVnd(0n)).toBe(0);
    expect(parseSafeVnd(1_000_000_000_000n)).toBe(1_000_000_000_000);
    expect(parseSafeVnd(250_000)).toBe(250_000);
  });

  it("rejects decimals, scientific notation, NaN, Infinity, garbage strings, and unsafe integers", () => {
    expect(() => parseSafeVnd("100.5")).toThrow(MoneyError);
    expect(() => parseSafeVnd(10.5)).toThrow(MoneyError);
    expect(() => parseSafeVnd(Number.NaN)).toThrow(MoneyError);
    expect(() => parseSafeVnd(Number.POSITIVE_INFINITY)).toThrow(MoneyError);
    expect(() => parseSafeVnd("1e10")).toThrow(MoneyError);
    expect(() => parseSafeVnd("9007199254740992")).toThrow(MoneyError);
    expect(() => parseSafeVnd("-9007199254740992")).toThrow(MoneyError);
    expect(() => parseSafeVnd("abc")).toThrow(MoneyError);
    expect(() => parseSafeVnd("")).toThrow(MoneyError);
  });

  it("enforces transaction amount bounds [1, MAX_AMOUNT_VND]", () => {
    expect(assertTxAmount(1)).toBe(1);
    expect(assertTxAmount(MAX_AMOUNT_VND)).toBe(MAX_AMOUNT_VND);
    expect(() => assertTxAmount(0)).toThrow(MoneyError);
    expect(() => assertTxAmount(-1)).toThrow(MoneyError);
    expect(() => assertTxAmount(MAX_AMOUNT_VND + 1)).toThrow(MoneyError);
    expect(() => assertTxAmount(100.5)).toThrow(MoneyError);
  });

  it("enforces opening balance bounds [0, MAX_AMOUNT_VND]", () => {
    expect(assertOpeningAmount(0)).toBe(0);
    expect(assertOpeningAmount(MAX_AMOUNT_VND)).toBe(MAX_AMOUNT_VND);
    expect(() => assertOpeningAmount(-1)).toThrow(MoneyError);
    expect(() => assertOpeningAmount(MAX_AMOUNT_VND + 1)).toThrow(MoneyError);
  });

  it("sums BIGINT strings safely via BigInt and throws on aggregate overflow", () => {
    expect(sumVnd(["600000000000", "600000000000"])).toBe(1_200_000_000_000);
    expect(sumVnd([])).toBe(0);
    expect(sumVnd([500_000, "-150000", 50_000n])).toBe(400_000);
    expect(() => sumVnd(["5000000000000000", "5000000000000000"])).toThrow(MoneyError);
  });

  it("formats VND cleanly with dots and optional sign", () => {
    expect(formatVnd(0)).toBe("0đ");
    expect(formatVnd(150_000)).toBe("150.000đ");
    expect(formatVnd(1_250_000)).toBe("1.250.000đ");
    expect(formatVnd(-50_000)).toBe("-50.000đ");
    expect(formatVnd(50_000, { signed: true })).toBe("+50.000đ");
    expect(formatVnd(-50_000, { signed: true })).toBe("-50.000đ");
    expect(formatVnd(0, { signed: true })).toBe("0đ");
  });

  it("calculates MoM delta percent safely with zero guard", () => {
    expect(calcDeltaPercent(200_000, 0)).toBeNull();
    expect(calcDeltaPercent(0, 0)).toBeNull();
    expect(calcDeltaPercent(150_000, 100_000)).toBe(50);
    expect(calcDeltaPercent(75_000, 100_000)).toBe(-25);
    expect(calcDeltaPercent(100_000, 300_000)).toBe(-66.7);
  });
});

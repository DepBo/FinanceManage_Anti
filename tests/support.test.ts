import { describe, expect, it } from "vitest";
import {
  buildVietQrPayload,
  buildVietQrUrl,
  computeCrc16Ccitt,
  deriveSupportMemo,
  getSupportBankConfig,
  SUPPORT_MAX_AMOUNT,
  SUPPORT_MIN_AMOUNT,
  SUPPORT_TIERS,
} from "@/lib/support";

describe("Capa Support VietQR helpers", () => {
  it("generates a deterministic 6-char unambiguous memo per ledger", () => {
    const ledgerId = "34a90e54-9927-45d6-9a77-06b6d0965f59";
    const memo1 = deriveSupportMemo(ledgerId);
    const memo2 = deriveSupportMemo(ledgerId);
    const memoOther = deriveSupportMemo("aaaaaaaa-1111-2222-3333-444444444444");

    expect(memo1).toBe(memo2);
    expect(memo1).toMatch(/^CAPA [2-9A-HJ-NP-Z]{6}$/);
    expect(memo1).not.toBe(memoOther);
  });

  it("matches official NAPAS MoMo VietQR CRC16-CCITT checksum", () => {
    const officialPayloadWithoutCrc =
      "00020101021138630010A000000727013300069710250119PSP26017152000002270208QRIBFTTA53037045802VN62190515MOMOW2W513783016304";
    expect(computeCrc16Ccitt(officialPayloadWithoutCrc)).toBe("E296");
  });

  it("builds a valid local EMVCo NAPAS VietQR payload with MoMo 971025, amount, and memo", () => {
    const bank = getSupportBankConfig();
    expect(bank.bankBin).toBe("971025");
    expect(bank.accountNo).toBe("0902943981");
    expect(bank.accountName).toBe("PHAM LE NHAT MINH");

    const payload = buildVietQrPayload(10_000, "CAPA 2FJ4P9", bank);
    expect(payload).toContain("0010A000000727");
    expect(payload).toContain("000697102501100902943981");
    expect(payload).toContain("5303704");
    expect(payload).toContain("540510000");
    expect(payload).toContain("0811CAPA 2FJ4P9");
    // Verify CRC16 matches the last 4 hex chars
    const body = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(computeCrc16Ccitt(body)).toBe(crc);
  });

  it("clamps amounts and caps preset tiers at 50,000 VND", () => {
    expect(SUPPORT_TIERS.map((t) => t.amount)).toEqual([10_000, 25_000, 50_000]);
    expect(buildVietQrUrl(100, "CAPA TEST22")).toContain(`amount=${SUPPORT_MIN_AMOUNT}`);
    expect(buildVietQrUrl(999_999_999, "CAPA TEST22")).toContain(`amount=${SUPPORT_MAX_AMOUNT}`);
  });
});

import { describe, expect, it } from "vitest";
import {
  buildVietQrPayload,
  buildVietQrUrl,
  computeCrc16Ccitt,
  deriveSupportCode,
  deriveSupportMemo,
  extractSupportCodeFromContent,
  getSupportBankConfig,
  SUPPORT_MAX_AMOUNT,
  SUPPORT_MIN_AMOUNT,
  SUPPORT_TIERS,
} from "@/lib/support";

describe("Capa Support VietQR & SePay helpers", () => {
  it("generates a deterministic 6-char unambiguous code & memo per ledger", () => {
    const ledgerId = "34a90e54-9927-45d6-9a77-06b6d0965f59";
    const code = deriveSupportCode(ledgerId);
    const memo1 = deriveSupportMemo(ledgerId);
    const memo2 = deriveSupportMemo(ledgerId);
    const memoOther = deriveSupportMemo("aaaaaaaa-1111-2222-3333-444444444444");

    expect(code).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
    expect(memo1).toBe(`SEVQR CAPA ${code}`);
    expect(memo1).toBe(memo2);
    expect(memo1).not.toBe(memoOther);
  });

  it("matches official NAPAS VietinBank VietQR CRC16-CCITT checksum", () => {
    const officialVietinWithoutCrc =
      "00020101021138560010A0000007270126000697041501121068806395300208QRIBFTTA53037045802VN6304";
    expect(computeCrc16Ccitt(officialVietinWithoutCrc)).toBe("8FDB");
  });

  it("builds a valid local EMVCo NAPAS VietQR payload with VietinBank 970415, amount, and memo", () => {
    const bank = getSupportBankConfig();
    expect(bank.bankBin).toBe("970415");
    expect(bank.bankDisplayName).toBe("VietinBank");
    expect(bank.accountNo).toBe("106880639530");
    expect(bank.accountName).toBe("PHAM LE NHAT MINH");

    const payload = buildVietQrPayload(25_000, "SEVQR CAPA 2FJ4P9", bank);
    expect(payload).toContain("0010A000000727");
    expect(payload).toContain("00069704150112106880639530");
    expect(payload).toContain("5303704");
    expect(payload).toContain("540525000");
    expect(payload).toContain("0817SEVQR CAPA 2FJ4P9");
    const body = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(computeCrc16Ccitt(body)).toBe(crc);
  });

  it("extracts support codes reliably from Vietnamese bank transfer memos", () => {
    expect(extractSupportCodeFromContent("SEVQR CAPA 2FJ4P9")).toBe("2FJ4P9");
    expect(extractSupportCodeFromContent("CAPA 2FJ4P9")).toBe("2FJ4P9");
    expect(extractSupportCodeFromContent("CAPA2FJ4P9")).toBe("2FJ4P9");
    expect(extractSupportCodeFromContent("MBVCB.998877.SEVQR CAPA 2FJ4P9.CT tu NGUYEN VAN A")).toBe("2FJ4P9");
    expect(extractSupportCodeFromContent("chuyen tien capa-2fj4p9")).toBe("2FJ4P9");
    expect(extractSupportCodeFromContent("chuyen tien an trua")).toBeNull();
  });

  it("clamps amounts and caps preset tiers at 50,000 VND", () => {
    expect(SUPPORT_TIERS.map((t) => t.amount)).toEqual([10_000, 25_000, 50_000]);
    expect(buildVietQrUrl(100, "CAPA TEST22")).toContain(`amount=${SUPPORT_MIN_AMOUNT}`);
    expect(buildVietQrUrl(999_999_999, "CAPA TEST22")).toContain(`amount=${SUPPORT_MAX_AMOUNT}`);
  });
});

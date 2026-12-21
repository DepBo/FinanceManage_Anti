import { describe, expect, it } from "vitest";
import {
  buildVietQrUrl,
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

  it("uses MoMo 971025 and 0902943981 by default and builds valid dynamic VietQR URL", () => {
    const bank = getSupportBankConfig();
    expect(bank.bankBin).toBe("971025");
    expect(bank.accountNo).toBe("0902943981");
    expect(bank.accountName).toBe("PHAM LE NHAT MINH");

    const url = buildVietQrUrl(25_000, "CAPA 7K4M9P", bank);
    expect(url).toContain("https://img.vietqr.io/image/971025-0902943981-qr_only.png?");
    expect(url).toContain("amount=25000");
    expect(url).toContain("addInfo=CAPA+7K4M9P");
    expect(url).toContain("accountName=PHAM+LE+NHAT+MINH");
  });

  it("clamps amounts and caps preset tiers at 50,000 VND", () => {
    expect(SUPPORT_TIERS.map((t) => t.amount)).toEqual([10_000, 25_000, 50_000]);
    expect(buildVietQrUrl(100, "CAPA TEST22")).toContain(`amount=${SUPPORT_MIN_AMOUNT}`);
    expect(buildVietQrUrl(999_999_999, "CAPA TEST22")).toContain(`amount=${SUPPORT_MAX_AMOUNT}`);
  });
});

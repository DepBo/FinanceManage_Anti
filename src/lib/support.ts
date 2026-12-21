export interface SupportBankConfig {
  bankBin: string;
  bankDisplayName: string;
  accountNo: string;
  accountNoFormatted: string;
  accountName: string;
}

export type SupportTierArtKey = "tangerine" | "milktea" | "basket";

export interface SupportTier {
  amount: number;
  artKey: SupportTierArtKey;
  labelVi: string;
  labelEn: string;
  popular?: boolean;
}

const DEFAULT_BANK_BIN = "970415";
const DEFAULT_BANK_NAME = "VietinBank";
const DEFAULT_ACCOUNT_NO = "106880639530";
const DEFAULT_ACCOUNT_NAME = "PHAM LE NHAT MINH";

function formatAccountNo(raw: string): string {
  const digits = raw.replace(/\s+/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

export function getSupportBankConfig(): SupportBankConfig {
  const bankBin = process.env.NEXT_PUBLIC_SUPPORT_BANK_BIN?.trim() || DEFAULT_BANK_BIN;
  const bankDisplayName =
    process.env.NEXT_PUBLIC_SUPPORT_BANK_NAME?.trim() || DEFAULT_BANK_NAME;
  const accountNo = (
    process.env.NEXT_PUBLIC_SUPPORT_ACCOUNT_NO?.trim() || DEFAULT_ACCOUNT_NO
  ).replace(/\s+/g, "");
  const accountName =
    process.env.NEXT_PUBLIC_SUPPORT_ACCOUNT_NAME?.trim() || DEFAULT_ACCOUNT_NAME;

  return {
    bankBin,
    bankDisplayName,
    accountNo,
    accountNoFormatted: formatAccountNo(accountNo),
    accountName,
  };
}

export const SUPPORT_TIERS: ReadonlyArray<SupportTier> = [
  { amount: 10_000, artKey: "tangerine", labelVi: "1 quả quýt", labelEn: "1 tangerine" },
  {
    amount: 25_000,
    artKey: "milktea",
    labelVi: "1 ly trà sữa",
    labelEn: "1 milk tea",
    popular: true,
  },
  { amount: 50_000, artKey: "basket", labelVi: "1 giỏ quýt", labelEn: "1 basket" },
];

export const SUPPORT_DEFAULT_AMOUNT = 25_000;
export const SUPPORT_MIN_AMOUNT = 5_000;
export const SUPPORT_MAX_AMOUNT = 50_000_000;

const SUPPORT_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * Deterministic 6-character unambiguous support code derived from the user's ledger ID.
 * Produces the exact same code ("XXXXXX") across Web and Mobile for the same account.
 */
export function deriveSupportCode(ledgerId: string | null | undefined): string {
  const seed = (ledgerId ?? "").trim() || "guest-island";
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i * 31), 0x85ebca6b) >>> 0;
  }

  let code = "";
  let mixed = h1;
  for (let i = 0; i < 6; i++) {
    if (i === 3) mixed = h2;
    code += SUPPORT_CODE_ALPHABET[mixed % SUPPORT_CODE_ALPHABET.length];
    mixed = Math.floor(mixed / SUPPORT_CODE_ALPHABET.length) ^ ((h1 >>> (i + 1)) + i * 17);
    mixed = mixed >>> 0;
  }
  return code;
}

export function deriveSupportMemo(ledgerId: string | null | undefined): string {
  // "SEVQR" is required by VietinBank for automatic SePay transaction sync.
  return `SEVQR CAPA ${deriveSupportCode(ledgerId)}`;
}

/**
 * Extracts the 6-char support code from bank transfer memos (handles spaces stripped by banks,
 * e.g. "CAPA 2FJ4P9", "CAPA2FJ4P9", or wrapped like "MBVCB.12345.CAPA 2FJ4P9.CT tu ...").
 */
export function extractSupportCodeFromContent(content: string | null | undefined): string | null {
  if (!content) return null;
  const normalized = content
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const match = normalized.match(/CAPA[\s\-_.:]*([2-9A-HJ-NP-Z]{6})(?![A-Z0-9])/);
  return match ? match[1] : null;
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

export function computeCrc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let b = 0; b < 8; b++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Builds an official NAPAS 247 EMVCo VietQR string locally (no external image server needed).
 * Banking apps scanning this QR auto-fill Bank (MoMo), Account No, Amount, and Transfer Memo.
 */
export function buildVietQrPayload(
  amount: number,
  memo: string,
  config: SupportBankConfig = getSupportBankConfig()
): string {
  const safeAmount = Math.max(
    SUPPORT_MIN_AMOUNT,
    Math.min(SUPPORT_MAX_AMOUNT, Math.round(amount))
  );
  // Strip diacritics / non-ASCII from memo for universal bank compatibility
  const safeMemo = memo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .slice(0, 50);

  const beneficiary = tlv("00", config.bankBin) + tlv("01", config.accountNo);
  const merchantAccount =
    tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");
  const additionalData = safeMemo ? tlv("08", safeMemo) : "";

  const withoutCrc =
    tlv("00", "01") + // Payload Format Indicator
    tlv("01", "12") + // Dynamic QR (with amount)
    tlv("38", merchantAccount) + // NAPAS VietQR
    tlv("53", "704") + // Currency: VND
    tlv("54", String(safeAmount)) + // Amount
    tlv("58", "VN") + // Country: VN
    (additionalData ? tlv("62", additionalData) : "") +
    "6304";

  return `${withoutCrc}${computeCrc16Ccitt(withoutCrc)}`;
}

export function buildVietQrUrl(
  amount: number,
  memo: string,
  config: SupportBankConfig = getSupportBankConfig()
): string {
  const safeAmount = Math.max(
    SUPPORT_MIN_AMOUNT,
    Math.min(SUPPORT_MAX_AMOUNT, Math.round(amount))
  );
  const params = new URLSearchParams({
    amount: String(safeAmount),
    addInfo: memo,
    accountName: config.accountName,
  });
  return `https://img.vietqr.io/image/${encodeURIComponent(config.bankBin)}-${encodeURIComponent(
    config.accountNo
  )}-qr_only.png?${params.toString()}`;
}

export function formatSupportVnd(amount: number): string {
  return Math.max(0, Math.round(amount)).toLocaleString("vi-VN");
}

const SUPPORTER_STORAGE_PREFIX = "capa_supporter_v1:";

export function readLocalSupporterFlag(ledgerId: string | null | undefined): boolean {
  if (typeof window === "undefined" || !ledgerId) return false;
  try {
    return window.localStorage.getItem(`${SUPPORTER_STORAGE_PREFIX}${ledgerId}`) === "1";
  } catch {
    return false;
  }
}

export function saveLocalSupporterFlag(ledgerId: string | null | undefined): void {
  if (typeof window === "undefined" || !ledgerId) return;
  try {
    window.localStorage.setItem(`${SUPPORTER_STORAGE_PREFIX}${ledgerId}`, "1");
  } catch {
    // Ignore storage quota / private mode errors
  }
}

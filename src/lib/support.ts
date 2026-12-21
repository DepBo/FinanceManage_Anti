export interface SupportBankConfig {
  bankBin: string;
  bankDisplayName: string;
  accountNo: string;
  accountNoFormatted: string;
  accountName: string;
}

export interface SupportTier {
  amount: number;
  emoji: string;
  labelVi: string;
  labelEn: string;
  popular?: boolean;
}

const DEFAULT_BANK_BIN = "971025";
const DEFAULT_BANK_NAME = "MoMo";
const DEFAULT_ACCOUNT_NO = "0902943981";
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
  { amount: 10_000, emoji: "🍊", labelVi: "1 quả quýt", labelEn: "1 tangerine" },
  {
    amount: 25_000,
    emoji: "🧋",
    labelVi: "1 ly trà sữa",
    labelEn: "1 milk tea",
    popular: true,
  },
  { amount: 50_000, emoji: "🧺", labelVi: "1 giỏ quýt", labelEn: "1 basket" },
];

export const SUPPORT_DEFAULT_AMOUNT = 25_000;
export const SUPPORT_MIN_AMOUNT = 5_000;
export const SUPPORT_MAX_AMOUNT = 50_000_000;

const SUPPORT_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * Deterministic 6-character unambiguous support code derived from the user's ledger ID.
 * Produces the exact same memo ("CAPA XXXXXX") across Web and Mobile for the same account.
 */
export function deriveSupportMemo(ledgerId: string | null | undefined): string {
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
  return `CAPA ${code}`;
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

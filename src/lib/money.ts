export const MIN_TX_AMOUNT_VND = 1;
export const MIN_OPENING_BALANCE_VND = 0;
export const MAX_AMOUNT_VND = 1_000_000_000_000; // 1.000 tỷ VNĐ
export const MAX_SAFE_AGGREGATE_VND = 9_000_000_000_000_000;

const MIN_SAFE_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const MAX_AGGREGATE_BIGINT = BigInt(MAX_SAFE_AGGREGATE_VND);
const STRICT_INT_REGEX = /^-?\d+$/;

export class MoneyError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "MoneyError";
    this.code = code;
  }
}

function toExactBigInt(input: string | number | bigint): bigint {
  if (typeof input === "bigint") {
    return input;
  }

  if (typeof input === "number") {
    if (!Number.isFinite(input) || !Number.isInteger(input) || !Number.isSafeInteger(input)) {
      throw new MoneyError(
        "INVALID_AMOUNT",
        "Số tiền phải là số nguyên hợp lệ trong phạm vi an toàn."
      );
    }
    return BigInt(input);
  }

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!STRICT_INT_REGEX.test(trimmed)) {
      throw new MoneyError(
        "INVALID_AMOUNT",
        "Số tiền không hợp lệ (chỉ chấp nhận số nguyên VNĐ, không dùng số thập phân)."
      );
    }
    return BigInt(trimmed);
  }

  throw new MoneyError("INVALID_AMOUNT", "Kiểu dữ liệu số tiền không hợp lệ.");
}

export function parseSafeVnd(input: string | number | bigint): number {
  const bi = toExactBigInt(input);
  if (bi < MIN_SAFE_BIGINT || bi > MAX_SAFE_BIGINT) {
    throw new MoneyError(
      "AMOUNT_OVERFLOW",
      "Số tiền vượt quá giới hạn số nguyên an toàn của hệ thống."
    );
  }
  return Number(bi);
}

export function assertTxAmount(input: string | number | bigint): number {
  const amount = parseSafeVnd(input);
  if (amount < MIN_TX_AMOUNT_VND || amount > MAX_AMOUNT_VND) {
    throw new MoneyError(
      "AMOUNT_OUT_OF_RANGE",
      `Số tiền phải từ ${formatVnd(MIN_TX_AMOUNT_VND)} đến ${formatVnd(MAX_AMOUNT_VND)}.`
    );
  }
  return amount;
}

export function assertOpeningAmount(input: string | number | bigint): number {
  const amount = parseSafeVnd(input);
  if (amount < MIN_OPENING_BALANCE_VND || amount > MAX_AMOUNT_VND) {
    throw new MoneyError(
      "AMOUNT_OUT_OF_RANGE",
      `Số tiền đầu tuần phải từ ${formatVnd(MIN_OPENING_BALANCE_VND)} đến ${formatVnd(MAX_AMOUNT_VND)}.`
    );
  }
  return amount;
}

export function sumVnd(values: ReadonlyArray<string | number | bigint>): number {
  let total = 0n;
  for (const raw of values) {
    total += toExactBigInt(raw);
    if (total > MAX_AGGREGATE_BIGINT || total < -MAX_AGGREGATE_BIGINT) {
      throw new MoneyError(
        "AGGREGATE_OVERFLOW",
        "Tổng số tiền vượt quá giới hạn an toàn tính toán."
      );
    }
  }
  return parseSafeVnd(total);
}

export function formatVnd(amount: number, opts?: { signed?: boolean }): string {
  const safe = parseSafeVnd(amount);
  const abs = Math.abs(safe);
  const grouped = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (safe < 0) return `-${grouped}đ`;
  if (opts?.signed && safe > 0) return `+${grouped}đ`;
  return `${grouped}đ`;
}

export function calcDeltaPercent(current: number, previous: number): number | null {
  const cur = parseSafeVnd(current);
  const prev = parseSafeVnd(previous);
  if (prev === 0) return null;
  const rawPercent = ((cur - prev) * 100) / prev;
  return Math.round(rawPercent * 10) / 10;
}

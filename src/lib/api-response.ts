import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { MoneyError } from "@/lib/money";

export class AppError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export function jsonOk<T>(data: T, status: number = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function jsonError(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export function handleRouteError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return jsonError(err.status, err.code, err.message);
  }
  if (err instanceof MoneyError) {
    return jsonError(400, err.code, err.message);
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return jsonError(400, "VALIDATION_ERROR", first?.message ?? "Dữ liệu đầu vào không hợp lệ.");
  }
  console.error("[API Error]", err);
  return jsonError(500, "INTERNAL_ERROR", "Có lỗi máy chủ, vui lòng thử lại sau.");
}

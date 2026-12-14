import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, mapRpcError, requireTokenHash } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount, parseSafeVnd } from "@/lib/money";
import { getTodayDate, isValidDateString } from "@/lib/dates";

export type SavingsGoalStatus = "active" | "completed" | "archived";
export interface SavingsGoalItem {
  id: string;
  title: string;
  icon: string;
  color: string;
  targetAmount: number | null;
  savedAmount: number;
  progressPercent: number | null;
  txCount: number;
  isDefault: boolean;
  status: SavingsGoalStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoalsSummary {
  totalSaved: number;
  goals: SavingsGoalItem[];
}

type RawGoal = Omit<SavingsGoalItem, "targetAmount" | "savedAmount" | "txCount" | "progressPercent"> & {
  targetAmount: string | number | null;
  savedAmount: string | number;
  txCount: string | number;
  progressPercent: string | number | null;
};

export function normalizeSavingsGoalsSummary(
  data?: { totalSaved: string | number; goals: RawGoal[] } | null
): SavingsGoalsSummary {
  return {
    totalSaved: parseSafeVnd(data?.totalSaved ?? 0),
    goals: (data?.goals ?? []).map(g => ({
      ...g,
      savedAmount: parseSafeVnd(g.savedAmount),
      targetAmount: g.targetAmount == null ? null : parseSafeVnd(g.targetAmount),
      progressPercent: g.progressPercent == null ? null : Number(g.progressPercent),
      txCount: Number(g.txCount),
    })),
  };
}

export async function ensurePiggyBankSetup(ledgerId: string) {
  const { error } = await getSupabaseAdmin().rpc("ensure_piggy_bank_setup", { p_ledger_id: ledgerId });
  if (error) throw new AppError(500, "PIGGY_BANK_SETUP_FAILED", "Không thể khởi tạo heo đất.");
}

const amount = z.union([z.number(), z.string()]).transform(assertTxAmount);
const createGoal = z.object({
  title: z.string().trim().min(1).max(120),
  icon: z.string().trim().min(1).max(32).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  targetAmount: amount.nullable().optional(),
  sortOrder: z.number().int().min(0).max(2147483647).optional(),
});
const patchGoal = createGoal.partial().extend({
  status: z.enum(["active", "completed", "archived"]).optional(),
}).refine(fields => Object.keys(fields).length > 0);
const transfer = z.object({
  amount,
  occurredOn: z.string().optional(),
  note: z.string().trim().max(240).nullish(),
  markCompleted: z.boolean().optional(),
});

export type GoalContext = { params: Promise<{ id: string }> };

export function savingsError(err: unknown) {
  const response = handleRouteError(err);
  if (err instanceof AppError && err.status === 401) clearSessionCookie(response);
  return response;
}

export async function saveGoal(request: Request, context?: GoalContext, archive = false) {
  try {
    const token = requireTokenHash(request);
    const id = context ? z.string().uuid().parse((await context.params).id) : null;
    const fields = archive ? { status: "archived" } :
      (id ? patchGoal : createGoal).parse(await request.json().catch(() => null));
    const { data, error } = await getSupabaseAdmin().rpc("save_savings_goal_rpc", {
      p_token_hash: token, p_id: id, p_fields: fields,
    });
    if (error || !data) mapRpcError(error, "GOAL_SAVE_FAILED", "Không thể lưu heo đất.");
    const summary = normalizeSavingsGoalsSummary(data.summary);
    return jsonOk({ id: data.id, summary }, id ? 200 : 201);
  } catch (err) {
    return savingsError(err);
  }
}

export async function transferSavings(request: Request, context: GoalContext, type: "expense" | "income") {
  try {
    const token = requireTokenHash(request);
    const id = z.string().uuid().parse((await context.params).id);
    const fields = transfer.parse(await request.json().catch(() => null));
    const date = fields.occurredOn ?? getTodayDate();
    if (!isValidDateString(date)) throw new AppError(400, "INVALID_DATE", "Ngày giao dịch không hợp lệ.");
    const { data, error } = await getSupabaseAdmin().rpc("transfer_savings_rpc", {
      p_token_hash: token, p_id: id, p_type: type, p_amount: fields.amount,
      p_occurred_on: date, p_note: fields.note || null,
      p_mark_completed: type === "income" && fields.markCompleted === true,
    });
    if (error || !data) mapRpcError(error, "SAVINGS_TRANSFER_FAILED", "Không thể ghi giao dịch heo đất.");
    return jsonOk({
      transaction: { ...data.transaction, amount: parseSafeVnd(data.transaction.amount) },
      summary: normalizeSavingsGoalsSummary(data.summary),
    }, 201);
  } catch (err) {
    return savingsError(err);
  }
}

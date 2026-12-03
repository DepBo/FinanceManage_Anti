import { z } from "zod";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getWeekSummary, upsertOpeningBalance } from "@/lib/weeks";
import { assertOpeningAmount } from "@/lib/money";

const putBudgetSchema = z.object({
  openingAmount: z.union([z.number(), z.string()]),
  note: z.string().trim().max(200).nullable().optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ weekStart: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { weekStart } = await context.params;
    const summary = await getWeekSummary(session.ledgerId, weekStart);
    return jsonOk(summary);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ weekStart: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { weekStart } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = putBudgetSchema.parse(body);
    const safeAmount = assertOpeningAmount(parsed.openingAmount);

    const saved = await upsertOpeningBalance(
      session.ledgerId,
      weekStart,
      safeAmount,
      parsed.note
    );
    return jsonOk(saved);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

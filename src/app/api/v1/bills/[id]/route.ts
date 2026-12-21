import { z } from "zod";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount } from "@/lib/money";
import { getCurrentMonth } from "@/lib/dates";
import { deleteRecurringBill, updateRecurringBill } from "@/lib/bills";

const patchBillSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  amount: z.union([z.number(), z.string()]).optional(),
  dueDay: z.number().int().min(1).max(31).optional(),
  categoryId: z.string().uuid().optional(),
  note: z.string().trim().max(240).nullable().optional(),
  effectiveMonth: z.string().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = patchBillSchema.parse(body);

    const effectiveMonth = parsed.effectiveMonth ?? getCurrentMonth(session.timezone);
    await updateRecurringBill(
      session.ledgerId,
      id,
      {
        title: parsed.title,
        amount: parsed.amount !== undefined ? assertTxAmount(parsed.amount) : undefined,
        dueDay: parsed.dueDay,
        categoryId: parsed.categoryId,
        note: parsed.note,
      },
      effectiveMonth
    );

    return jsonOk({ updated: true, id, effectiveMonth });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    await deleteRecurringBill(session.ledgerId, id);
    return jsonOk({ deleted: true, id });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

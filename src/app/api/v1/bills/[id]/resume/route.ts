import { z } from "zod";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getCurrentMonth } from "@/lib/dates";
import { resumeRecurringBill } from "@/lib/bills";

const resumeBillSchema = z
  .object({
    effectiveMonth: z.string().optional(),
  })
  .optional();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = resumeBillSchema.parse(body);

    const effectiveMonth = parsed?.effectiveMonth ?? getCurrentMonth(session.timezone);
    await resumeRecurringBill(session.ledgerId, id, effectiveMonth);

    return jsonOk({ resumed: true, id, effectiveMonth });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

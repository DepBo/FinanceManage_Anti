import { z } from "zod";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getTodayDate } from "@/lib/dates";
import { payOccurrence } from "@/lib/bills";

const paySchema = z
  .object({
    occurredOn: z.string().optional(),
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
    const parsed = paySchema.parse(body);

    const occurredOn = parsed?.occurredOn ?? getTodayDate(session.timezone);
    const result = await payOccurrence(session.ledgerId, id, occurredOn);

    return jsonOk(result);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

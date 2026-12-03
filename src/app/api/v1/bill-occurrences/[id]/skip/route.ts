import { z } from "zod";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { setOccurrenceSkip } from "@/lib/bills";

const skipSchema = z.object({
  skipped: z.boolean().default(true),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = skipSchema.parse(body);
    await setOccurrenceSkip(session.ledgerId, id, parsed.skipped);
    return jsonOk({ updated: true, id, skipped: parsed.skipped });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

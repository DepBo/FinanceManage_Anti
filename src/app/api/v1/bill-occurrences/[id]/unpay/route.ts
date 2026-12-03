import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { unpayOccurrence } from "@/lib/bills";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireActiveSession(request);
    const { id } = await context.params;
    await unpayOccurrence(session.ledgerId, id);
    return jsonOk({ unpaid: true, id });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

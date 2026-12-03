import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getCurrentMonth } from "@/lib/dates";
import { getMonthlyReport } from "@/lib/analytics";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const url = new URL(request.url);
    const month = url.searchParams.get("month") ?? getCurrentMonth(session.timezone);
    const report = await getMonthlyReport(session.ledgerId, month);
    return jsonOk(report);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

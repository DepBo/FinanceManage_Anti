import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getTodayDate, getWeekStartMonday } from "@/lib/dates";
import { getWeeklyReport } from "@/lib/analytics";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const url = new URL(request.url);
    const weekStart =
      url.searchParams.get("weekStart") ??
      getWeekStartMonday(getTodayDate(session.timezone));
    const report = await getWeeklyReport(session.ledgerId, weekStart);
    return jsonOk(report);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, mapRpcError, requireTokenHash } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getTodayDate, getWeekStartMonday, isIsoMonday } from "@/lib/dates";
import { buildWeeklyReportFromRaw } from "@/lib/analytics";

export async function GET(request: Request) {
  try {
    const tokenHash = requireTokenHash(request);
    const url = new URL(request.url);
    const weekStart = url.searchParams.get("weekStart") ?? getWeekStartMonday(getTodayDate());
    if (!isIsoMonday(weekStart)) {
      throw new AppError(400, "INVALID_WEEK_START", "Ngày đầu tuần phải là Thứ 2 (YYYY-MM-DD).");
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("get_weekly_report_rpc", {
      p_token_hash: tokenHash,
      p_week_start: weekStart,
    });

    if (error || !data) {
      mapRpcError(error, "WEEKLY_REPORT_FAILED", "Không thể tải tổng kết tuần.");
    }

    const report = buildWeeklyReportFromRaw({
      weekStart: data.weekStart,
      weekEnd: data.weekEnd,
      openingAmount: data.openingAmount,
      rows: data.rows ?? [],
    });

    return jsonOk(report);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

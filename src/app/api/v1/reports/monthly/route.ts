import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, mapRpcError, requireTokenHash } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getCurrentMonth, isValidMonthString } from "@/lib/dates";
import { buildMonthlyReportFromRaw } from "@/lib/analytics";

export async function GET(request: Request) {
  try {
    const tokenHash = requireTokenHash(request);
    const url = new URL(request.url);
    const month = url.searchParams.get("month") ?? getCurrentMonth();
    if (!isValidMonthString(month)) {
      throw new AppError(400, "INVALID_MONTH", "Tháng không hợp lệ (YYYY-MM).");
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("get_monthly_report_rpc", {
      p_token_hash: tokenHash,
      p_month: month,
    });

    if (error || !data) {
      mapRpcError(error, "MONTHLY_REPORT_FAILED", "Không thể tải thống kê tháng.");
    }

    const report = buildMonthlyReportFromRaw({
      month: data.month,
      previousMonth: data.previousMonth,
      curRows: data.curRows ?? [],
      prevRows: data.prevRows ?? [],
      occs: data.occs ?? [],
    });

    return jsonOk(report);
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

import { normalizeSavingsGoalsSummary } from "@/lib/savings-goals";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  clearSessionCookie,
  mapRpcError,
  requireTokenHash,
} from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { normalizeWeekDashboard } from "@/lib/weeks";
import { parseSafeVnd } from "@/lib/money";
import { isValidDateString } from "@/lib/dates";
import { isAdminEmail } from "@/lib/feedback";

export async function GET(request: Request) {
  try {
    const tokenHash = requireTokenHash(request);
    const weekStart = new URL(request.url).searchParams.get("weekStart");
    if (weekStart !== null && !isValidDateString(weekStart)) {
      throw new AppError(400, "INVALID_WEEK_START", "Ngày đầu tuần không hợp lệ (YYYY-MM-DD).");
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.rpc("get_app_bootstrap_rpc", {
      p_token_hash: tokenHash,
      p_week_start: weekStart,
    });

    if (error || !data) {
      mapRpcError(error, "BOOTSTRAP_FAILED", "Không thể tải dữ liệu tuần này.");
    }

    const mePayload =
      data.me && typeof data.me === "object" && "ledger" in data.me
        ? {
            ...data.me,
            ledger: {
              ...data.me.ledger,
              isAdmin: isAdminEmail(data.me.ledger?.email),
            },
          }
        : data.me;

    const response = jsonOk({
      me: mePayload,
      savingsGoals: normalizeSavingsGoalsSummary(data.savingsGoals),
      week: normalizeWeekDashboard(data.week),
      quickPresets: (data.quickPresets ?? []).map((preset: { amount: string | number }) => ({
        ...preset,
        amount: parseSafeVnd(preset.amount),
      })),
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

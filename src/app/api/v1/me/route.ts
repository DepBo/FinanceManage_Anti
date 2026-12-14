import { isValidWeekStartDay, type WeekStartDay } from "@/lib/dates";
import { canChangePassword } from "@/lib/supabase-auth";
import { z } from "zod";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";

const patchMeSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên hiển thị của bạn.")
    .max(60, "Tên hiển thị tối đa 60 ký tự.").optional(),
  weekStartDay: z.custom<WeekStartDay>(isValidWeekStartDay, "Ngày đầu tuần phải là số nguyên từ 1 đến 7.").optional(),
}).refine((value) => value.displayName !== undefined || value.weekStartDay !== undefined, {
  message: "Vui lòng nhập tên hiển thị hoặc chọn ngày đầu tuần.",
});

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    return jsonOk({
      ledger: {
        id: session.ledgerId,
        displayName: session.displayName,
        email: session.email,
        timezone: session.timezone,
        weekStartDay: session.weekStartDay,
        canChangePassword: await canChangePassword(session),
        needsOnboarding: session.needsOnboarding,
      },
      device: {
        id: session.sessionId,
        deviceName: session.deviceName,
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
        expiresAt: session.expiresAt,
      },
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) {
      clearSessionCookie(res);
    }
    return res;
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const body = await request.json().catch(() => null);
    const parsed = patchMeSchema.parse(body);

    const supabase = getSupabaseAdmin();
    const passwordEnabled = await canChangePassword(session);
    const updatePayload = {
      ...(parsed.displayName !== undefined && { display_name: parsed.displayName }),
      ...(parsed.weekStartDay !== undefined && { week_start_day: parsed.weekStartDay }),
      ...(session.needsOnboarding && { onboarding_completed_at: new Date().toISOString() }),
    };

    const { data, error } = await supabase
      .from("ledgers")
      .update(updatePayload)
      .eq("id", session.ledgerId)
      .select("id, display_name, email, timezone, week_start_day, onboarding_completed_at")
      .single();

    if (error || !data) {
      throw new AppError(500, "PROFILE_UPDATE_FAILED", "Không thể cập nhật hồ sơ.");
    }

    return jsonOk({
      ledger: {
        id: data.id,
        displayName: data.display_name,
        email: data.email ?? null,
        timezone: data.timezone,
        weekStartDay: data.week_start_day,
        canChangePassword: passwordEnabled,
        needsOnboarding: data.onboarding_completed_at == null,
      },
      device: {
        id: session.sessionId,
        deviceName: session.deviceName,
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
        expiresAt: session.expiresAt,
      },
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) {
      clearSessionCookie(res);
    }
    return res;
  }
}

import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { clearSessionCookie } from "@/lib/auth";
import { isFeedbackStatus, requireAdminSession } from "@/lib/feedback";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdminSession(request);
    const { id } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new AppError(400, "VALIDATION_ERROR", "Mã góp ý không hợp lệ.");
    }

    const body = await request.json().catch(() => null);
    const nextStatus = body?.status;
    if (!isFeedbackStatus(nextStatus)) {
      throw new AppError(400, "VALIDATION_ERROR", "Trạng thái xử lý không hợp lệ.");
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("feedbacks")
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, status, updated_at")
      .maybeSingle();

    if (error) {
      throw new AppError(500, "FEEDBACK_UPDATE_FAILED", "Không thể cập nhật trạng thái góp ý.");
    }
    if (!data) {
      throw new AppError(404, "NOT_FOUND", "Không tìm thấy góp ý này.");
    }

    return jsonOk({
      id: data.id,
      status: data.status,
      updatedAt: data.updated_at,
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

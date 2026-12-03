import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { assertTxAmount, parseSafeVnd } from "@/lib/money";
import { getTodayDate, isValidDateString } from "@/lib/dates";

const createTxSchema = z.object({
  type: z.enum(["expense", "income"]),
  amount: z.union([z.number(), z.string()]),
  categoryId: z.string().uuid("Danh mục không hợp lệ."),
  occurredOn: z.string().optional(),
  note: z.string().trim().max(240, "Ghi chú tối đa 240 ký tự.").nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const body = await request.json().catch(() => null);
    const parsed = createTxSchema.parse(body);

    const safeAmount = assertTxAmount(parsed.amount);
    const occurredOn = parsed.occurredOn ?? getTodayDate(session.timezone);
    if (!isValidDateString(occurredOn)) {
      throw new AppError(400, "INVALID_DATE", "Ngày giao dịch không hợp lệ (YYYY-MM-DD).");
    }

    const supabase = getSupabaseAdmin();

    // Ensure category belongs to this ledger and matches transaction kind
    const { data: cat, error: catErr } = await supabase
      .from("categories")
      .select("id, name, icon, color, kind, is_archived")
      .eq("id", parsed.categoryId)
      .eq("ledger_id", session.ledgerId)
      .maybeSingle();

    if (catErr) {
      throw new AppError(500, "CATEGORY_LOOKUP_FAILED", "Không thể kiểm tra danh mục.");
    }
    if (!cat || cat.is_archived) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy danh mục hợp lệ trong sổ.");
    }
    if (cat.kind !== parsed.type) {
      throw new AppError(400, "CATEGORY_KIND_MISMATCH", "Danh mục không khớp loại thu/chi.");
    }

    const { data: inserted, error: insErr } = await supabase
      .from("transactions")
      .insert({
        ledger_id: session.ledgerId,
        category_id: cat.id,
        type: parsed.type,
        amount: safeAmount,
        occurred_on: occurredOn,
        note: parsed.note?.trim() ? parsed.note.trim() : null,
      })
      .select("id, type, amount, occurred_on, note, bill_occurrence_id, created_at")
      .single();

    if (insErr || !inserted) {
      throw new AppError(500, "TRANSACTION_CREATE_FAILED", "Không thể lưu giao dịch.");
    }

    return jsonOk(
      {
        transaction: {
          id: inserted.id,
          type: inserted.type,
          amount: parseSafeVnd(inserted.amount),
          occurredOn: inserted.occurred_on,
          note: inserted.note,
          billOccurrenceId: inserted.bill_occurrence_id,
          createdAt: inserted.created_at,
          category: {
            id: cat.id,
            name: cat.name,
            icon: cat.icon,
            color: cat.color,
            kind: cat.kind,
          },
        },
      },
      201
    );
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

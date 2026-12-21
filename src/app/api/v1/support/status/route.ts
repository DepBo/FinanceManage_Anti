import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError, jsonOk } from "@/lib/api-response";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { deriveSupportCode, deriveSupportMemo } from "@/lib/support";
import { parseSafeVnd } from "@/lib/money";

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const supportCode = deriveSupportCode(session.ledgerId);
    const memo = deriveSupportMemo(session.ledgerId);
    const supabase = getSupabaseAdmin();

    const { data: ledger, error: ledgerErr } = await supabase
      .from("ledgers")
      .select("support_code, supporter_since, supporter_total_vnd")
      .eq("id", session.ledgerId)
      .maybeSingle();

    // Graceful fallback if the migration has not been applied yet on this DB
    if (ledgerErr) {
      const response = jsonOk({
        supportCode,
        memo,
        isSupporter: false,
        supporterSince: null,
        totalDonatedVnd: 0,
        latestDonation: null,
        webhookReady: false,
      });
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    }

    // Persist deterministic support_code once so SePay webhook can look up this ledger in O(1)
    if (ledger && !ledger.support_code) {
      await supabase
        .from("ledgers")
        .update({ support_code: supportCode })
        .eq("id", session.ledgerId)
        .is("support_code", null);
    }

    const { data: latest } = await supabase
      .from("support_donations")
      .select("id, amount, transferred_at, created_at")
      .eq("ledger_id", session.ledgerId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const totalDonatedVnd = parseSafeVnd(ledger?.supporter_total_vnd ?? 0);
    const isSupporter = Boolean(ledger?.supporter_since) || totalDonatedVnd > 0;

    const response = jsonOk({
      supportCode: ledger?.support_code ?? supportCode,
      memo: `SEVQR CAPA ${ledger?.support_code ?? supportCode}`,
      isSupporter,
      supporterSince: ledger?.supporter_since ?? null,
      totalDonatedVnd,
      latestDonation: latest
        ? {
            id: latest.id,
            amount: parseSafeVnd(latest.amount),
            paidAt: latest.transferred_at ?? latest.created_at,
          }
        : null,
      webhookReady: true,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

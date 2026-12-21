import crypto from "crypto";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { extractSupportCodeFromContent } from "@/lib/support";

interface SePayWebhookPayload {
  id?: number | string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  code?: string | null;
  content?: string;
  transferType?: string;
  transferAmount?: number | string;
  referenceCode?: string;
  description?: string;
}

function verifySePayApiKey(request: Request): { ok: boolean; status: number; reason?: string } {
  const expected = process.env.SEPAY_WEBHOOK_API_KEY?.trim();
  if (!expected) {
    return { ok: false, status: 503, reason: "SEPAY_WEBHOOK_API_KEY_NOT_CONFIGURED" };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  // SePay sends: "Authorization: Apikey <YOUR_API_KEY>"
  const match = authHeader.match(/^(?:Apikey|Bearer)\s+(.+)$/i);
  const provided = match?.[1]?.trim() ?? "";
  if (!provided) {
    return { ok: false, status: 401, reason: "MISSING_API_KEY" };
  }

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return { ok: false, status: 401, reason: "INVALID_API_KEY" };
  }
  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) {
    return { ok: false, status: 401, reason: "INVALID_API_KEY" };
  }
  return { ok: true, status: 200 };
}

function parseSePayTimestamp(raw: string | undefined): string | null {
  if (!raw) return null;
  // SePay format is typically "YYYY-MM-DD HH:mm:ss" in Vietnam time (+07:00)
  const trimmed = raw.trim();
  const vnMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/);
  if (vnMatch) {
    const parsed = new Date(`${vnMatch[1]}T${vnMatch[2]}+07:00`);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
}

export async function POST(request: Request) {
  const auth = verifySePayApiKey(request);
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.reason },
      { status: auth.status }
    );
  }

  const payload = (await request.json().catch(() => null)) as SePayWebhookPayload | null;
  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ success: false, error: "INVALID_JSON" }, { status: 400 });
  }

  const transferType = String(payload.transferType ?? "").toLowerCase();
  const amount = Math.round(Number(payload.transferAmount ?? 0));
  const sepayTxId = Number(payload.id);

  // Ignore outgoing transfers or invalid amounts cleanly with 200 so SePay won't retry
  if (transferType !== "in" || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(sepayTxId)) {
    return NextResponse.json({ success: true, ignored: true }, { status: 200 });
  }

  const rawContent = String(payload.content ?? payload.description ?? "").trim();
  const supportCode =
    extractSupportCodeFromContent(payload.code ?? "") ??
    extractSupportCodeFromContent(rawContent);

  // Ignore transfers without a CAPA support code so unrelated SEVQR transfers never pollute the DB
  if (!supportCode) {
    return NextResponse.json({ success: true, ignored: true, reason: "NO_CAPA_CODE" }, { status: 200 });
  }

  const supabase = getSupabaseAdmin();

  const { data: ledgerRow } = await supabase
    .from("ledgers")
    .select("id, supporter_since, supporter_total_vnd")
    .eq("support_code", supportCode)
    .maybeSingle();
  const matchedLedger = ledgerRow ?? null;

  const { error: insertErr } = await supabase.from("support_donations").insert({
    ledger_id: matchedLedger?.id ?? null,
    support_code: supportCode,
    sepay_tx_id: sepayTxId,
    amount,
    gateway: payload.gateway ? String(payload.gateway).slice(0, 80) : null,
    content: rawContent ? rawContent.slice(0, 500) : null,
    reference_code: payload.referenceCode ? String(payload.referenceCode).slice(0, 120) : null,
    transferred_at: parseSePayTimestamp(payload.transactionDate),
  });

  if (insertErr) {
    // Idempotent handling for duplicate webhook delivery on the same SePay transaction ID
    if (insertErr.code === "23505") {
      return NextResponse.json({ success: true, duplicate: true }, { status: 200 });
    }
    return NextResponse.json(
      { success: false, error: "DB_INSERT_FAILED" },
      { status: 500 }
    );
  }

  if (matchedLedger) {
    const prevTotal = Number(matchedLedger.supporter_total_vnd ?? 0);
    const nextTotal = (Number.isFinite(prevTotal) ? prevTotal : 0) + amount;
    await supabase
      .from("ledgers")
      .update({
        supporter_since: matchedLedger.supporter_since ?? new Date().toISOString(),
        supporter_total_vnd: nextTotal,
      })
      .eq("id", matchedLedger.id);
  }

  return NextResponse.json(
    {
      success: true,
      matched: Boolean(matchedLedger),
      supportCode,
    },
    { status: 200 }
  );
}

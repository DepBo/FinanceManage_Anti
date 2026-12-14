import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { clearSessionCookie, requireActiveSession } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/api-response";
import { parseSafeVnd, sumVnd } from "@/lib/money";
import { getMonthDateRange, isValidMonthString } from "@/lib/dates";

const YEAR_REGEX = /^\d{4}$/;

function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  // Neutralize Excel formula injection on untrusted text
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function sanitizeExcelText(value: string | null | undefined): string {
  if (!value) return "";
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export async function GET(request: Request) {
  try {
    const session = await requireActiveSession(request);
    const url = new URL(request.url);
    const format = (url.searchParams.get("format") ?? "json").toLowerCase();
    const scope = (url.searchParams.get("scope") ?? "all").toLowerCase();
    const period = url.searchParams.get("period") ?? "";

    if (!["json", "csv", "xlsx"].includes(format)) {
      throw new AppError(400, "INVALID_FORMAT", "Định dạng xuất phải là json, csv hoặc xlsx.");
    }
    if (!["all", "month", "year"].includes(scope)) {
      throw new AppError(400, "INVALID_SCOPE", "Phạm vi xuất phải là all, month hoặc year.");
    }

    let dateStart: string | null = null;
    let dateEnd: string | null = null;
    let monthFilterStart: string | null = null;
    let monthFilterEnd: string | null = null;
    let fileSuffix = "tat-ca";

    if (scope === "month") {
      if (!isValidMonthString(period)) {
        throw new AppError(400, "INVALID_PERIOD", "Tháng xuất không hợp lệ (YYYY-MM).");
      }
      const range = getMonthDateRange(period);
      dateStart = range.start;
      dateEnd = range.end;
      monthFilterStart = period;
      monthFilterEnd = period;
      fileSuffix = period;
    } else if (scope === "year") {
      if (!YEAR_REGEX.test(period)) {
        throw new AppError(400, "INVALID_PERIOD", "Năm xuất không hợp lệ (YYYY).");
      }
      dateStart = `${period}-01-01`;
      dateEnd = `${period}-12-31`;
      monthFilterStart = `${period}-01`;
      monthFilterEnd = `${period}-12`;
      fileSuffix = period;
    }

    const supabase = getSupabaseAdmin();

    let txQuery = supabase
      .from("transactions")
      .select(
        "id, type, amount, occurred_on, note, bill_occurrence_id, created_at, categories!inner(id, name, kind)"
      )
      .eq("ledger_id", session.ledgerId)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false });

    if (dateStart && dateEnd) {
      txQuery = txQuery.gte("occurred_on", dateStart).lte("occurred_on", dateEnd);
    }

    let occQuery = supabase
      .from("bill_occurrences")
      .select(
        "id, bill_id, billing_month, title_snapshot, amount_snapshot, due_date, status, paid_at, categories!inner(name)"
      )
      .eq("ledger_id", session.ledgerId)
      .order("billing_month", { ascending: false })
      .order("due_date", { ascending: true });

    if (monthFilterStart && monthFilterEnd) {
      occQuery = occQuery
        .gte("billing_month", monthFilterStart)
        .lte("billing_month", monthFilterEnd);
    }

    let budgetQuery = supabase
      .from("weekly_budgets")
      .select("week_start, opening_amount, note")
      .eq("ledger_id", session.ledgerId)
      .order("week_start", { ascending: false });

    if (dateStart && dateEnd) {
      budgetQuery = budgetQuery.gte("week_start", dateStart).lte("week_start", dateEnd);
    }

    const [txRes, catRes, billRes, occRes, budgetRes] = await Promise.all([
      txQuery,
      supabase
        .from("categories")
        .select("id, name, kind, icon, color, is_default, is_archived")
        .eq("ledger_id", session.ledgerId)
        .order("kind", { ascending: true })
        .order("sort_order", { ascending: true }),
      supabase
        .from("recurring_bills")
        .select("id, title, amount, due_day, start_month, stopped_from_month, is_active, note")
        .eq("ledger_id", session.ledgerId)
        .order("is_active", { ascending: false }),
      occQuery,
      budgetQuery,
    ]);

    if (txRes.error || catRes.error || billRes.error || occRes.error || budgetRes.error) {
      throw new AppError(500, "EXPORT_FAILED", "Không thể tổng hợp dữ liệu để xuất.");
    }

    const transactions = (txRes.data ?? []).map((t) => {
      const cat = Array.isArray(t.categories) ? t.categories[0] : t.categories;
      return {
        id: t.id,
        occurredOn: t.occurred_on,
        type: t.type as "expense" | "income",
        categoryName: cat?.name ?? "",
        amount: parseSafeVnd(t.amount),
        note: t.note ?? "",
        isFixedBill: Boolean(t.bill_occurrence_id),
        createdAt: t.created_at,
      };
    });

    const occurrences = (occRes.data ?? []).map((o) => {
      const cat = Array.isArray(o.categories) ? o.categories[0] : o.categories;
      return {
        id: o.id,
        billingMonth: o.billing_month,
        title: o.title_snapshot,
        categoryName: cat?.name ?? "",
        amount: parseSafeVnd(o.amount_snapshot),
        dueDate: o.due_date,
        status: o.status,
        paidAt: o.paid_at,
      };
    });

    const recurringBills = (billRes.data ?? []).map((b) => ({
      id: b.id,
      title: b.title,
      amount: parseSafeVnd(b.amount),
      dueDay: b.due_day,
      startMonth: b.start_month,
      stoppedFromMonth: b.stopped_from_month,
      isActive: b.is_active,
      note: b.note ?? "",
    }));

    const weeklyBudgets = (budgetRes.data ?? []).map((w) => ({
      weekStart: w.week_start,
      openingAmount: parseSafeVnd(w.opening_amount),
      note: w.note ?? "",
    }));

    const totalIncome = sumVnd(
      transactions.filter((t) => t.type === "income").map((t) => t.amount)
    );
    const totalExpense = sumVnd(
      transactions.filter((t) => t.type === "expense").map((t) => t.amount)
    );
    const netCashflow = sumVnd([totalIncome, -BigInt(totalExpense)]);

    const filenameBase = `so-dao-capa-${fileSuffix}`;

    if (format === "json") {
      const payload = {
        exportedAt: new Date().toISOString(),
        scope,
        period: period || "all",
        ledger: {
          displayName: session.displayName,
          timezone: session.timezone,
          weekStartDay: session.weekStartDay,
        },
        summary: {
          totalIncome,
          totalExpense,
          netCashflow,
          transactionCount: transactions.length,
        },
        categories: catRes.data ?? [],
        weeklyBudgets,
        recurringBills,
        billOccurrences: occurrences,
        transactions,
      };

      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filenameBase}.json"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (format === "csv") {
      const headers = ["Ngày", "Loại", "Danh mục", "Số tiền (VNĐ)", "Ghi chú", "Nguồn"];
      const lines = [headers.map(sanitizeCsvCell).join(",")];
      for (const tx of transactions) {
        lines.push(
          [
            tx.occurredOn,
            tx.type === "income" ? "Thu nhập" : "Chi tiêu",
            tx.categoryName,
            tx.amount,
            tx.note,
            tx.isFixedBill ? "Khoản cố định" : "Thủ công",
          ]
            .map(sanitizeCsvCell)
            .join(",")
        );
      }

      const bomCsv = `\uFEFF${lines.join("\r\n")}\r\n`;
      return new NextResponse(bomCsv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Native Excel (.xlsx) with 3 styled worksheets
    const wb = new ExcelJS.Workbook();
    wb.creator = "Sổ Đảo Capa";
    wb.created = new Date();

    const styleHeader = (row: ExcelJS.Row) => {
      row.font = { bold: true, color: { argb: "FFFFFFFF" } };
      row.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4E9F68" },
      };
      row.alignment = { vertical: "middle" };
    };

    // Sheet 1: Giao dịch
    const txSheet = wb.addWorksheet("Giao dịch");
    txSheet.columns = [
      { header: "Ngày", key: "occurredOn", width: 14 },
      { header: "Loại", key: "typeLabel", width: 12 },
      { header: "Danh mục", key: "categoryName", width: 22 },
      { header: "Số tiền (VNĐ)", key: "amount", width: 18 },
      { header: "Ghi chú", key: "note", width: 36 },
      { header: "Nguồn", key: "source", width: 16 },
    ];
    styleHeader(txSheet.getRow(1));
    for (const tx of transactions) {
      txSheet.addRow({
        occurredOn: tx.occurredOn,
        typeLabel: tx.type === "income" ? "Thu nhập" : "Chi tiêu",
        categoryName: sanitizeExcelText(tx.categoryName),
        amount: tx.amount,
        note: sanitizeExcelText(tx.note),
        source: tx.isFixedBill ? "Khoản cố định" : "Thủ công",
      });
    }
    txSheet.getColumn("amount").numFmt = "#,##0";

    // Sheet 2: Khoản cố định
    const billSheet = wb.addWorksheet("Khoản cố định");
    billSheet.columns = [
      { header: "Tháng", key: "billingMonth", width: 12 },
      { header: "Tên khoản cố định", key: "title", width: 26 },
      { header: "Danh mục", key: "categoryName", width: 20 },
      { header: "Số tiền (VNĐ)", key: "amount", width: 18 },
      { header: "Ngày đến hạn", key: "dueDate", width: 14 },
      { header: "Trạng thái", key: "statusLabel", width: 16 },
    ];
    styleHeader(billSheet.getRow(1));
    for (const o of occurrences) {
      billSheet.addRow({
        billingMonth: o.billingMonth,
        title: sanitizeExcelText(o.title),
        categoryName: sanitizeExcelText(o.categoryName),
        amount: o.amount,
        dueDate: o.dueDate,
        statusLabel:
          o.status === "paid" ? "Đã đóng" : o.status === "skipped" ? "Bỏ qua" : "Chưa đóng",
      });
    }
    billSheet.getColumn("amount").numFmt = "#,##0";

    // Sheet 3: Tổng hợp
    const sumSheet = wb.addWorksheet("Tổng hợp");
    sumSheet.columns = [
      { header: "Chỉ tiêu", key: "label", width: 28 },
      { header: "Giá trị", key: "value", width: 24 },
    ];
    styleHeader(sumSheet.getRow(1));
    sumSheet.addRows([
      { label: "Sổ của", value: sanitizeExcelText(session.displayName) },
      { label: "Phạm vi xuất", value: scope === "all" ? "Toàn bộ sổ" : period },
      { label: "Số lượng giao dịch", value: transactions.length },
      { label: "Tổng thu (VNĐ)", value: totalIncome },
      { label: "Tổng chi (VNĐ)", value: totalExpense },
      { label: "Chênh lệch thu - chi (VNĐ)", value: netCashflow },
    ]);
    for (const r of [5, 6, 7]) {
      sumSheet.getRow(r).getCell("value").numFmt = "#,##0";
    }

    const arrayBuf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(arrayBuf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filenameBase}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const res = handleRouteError(err);
    if (err instanceof AppError && err.status === 401) clearSessionCookie(res);
    return res;
  }
}

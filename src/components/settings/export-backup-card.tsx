"use client";

import { useState } from "react";
import { Download, FileJson, FileSpreadsheet, FileText } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { getClientSessionGeneration } from "@/lib/client-api";
import { getCurrentMonth } from "@/lib/dates";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";

interface ExportBackupCardProps {
  defaultMonth?: string;
}

export function ExportBackupCard({ defaultMonth }: ExportBackupCardProps) {
  const { locale, clearSession } = useIslandApp();
  const t = getAppMessages(locale).exportCard;

  const curMonth = defaultMonth ?? getCurrentMonth();
  const [scope, setScope] = useState<"all" | "month" | "year">("month");
  const [month, setMonth] = useState(curMonth);
  const [year, setYear] = useState(curMonth.slice(0, 4));
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload(format: "json" | "csv" | "xlsx") {
    setError(null);
    setDownloading(format);
    try {
      const generation = getClientSessionGeneration();
      const params = new URLSearchParams({ format, scope });
      if (scope === "month") params.set("period", month);
      if (scope === "year") params.set("period", year);

      const res = await fetch(`/api/v1/export?${params.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        if (generation !== getClientSessionGeneration()) return;
        if (res.status === 401) {
          clearSession(body?.error?.code === "SESSION_REVOKED" ? "__REVOKED__" : null);
          return;
        }
        throw new Error(formatApiErrorMessage(body?.error, locale, t.exportFailed));
      }

      const blob = await res.blob();
      if (generation !== getClientSessionGeneration()) return;
      const disp = res.headers.get("content-disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disp);
      const filename = match?.[1] ?? `so-dao-capa.${format}`;

      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.downloadFailed);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <IslandCard padding="md">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-island-leaf-soft-border bg-island-leaf-soft text-island-leaf">
          <Download className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h2 className="font-display text-xl font-extrabold text-island-bark">{t.title}</h2>
          <p className="mt-0.5 text-sm font-semibold text-island-bark-muted">{t.subtitle}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {(
          [
            { key: "month", label: t.scopeMonth },
            { key: "year", label: t.scopeYear },
            { key: "all", label: t.scopeAll },
          ] as const
        ).map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setScope(opt.key)}
            className={`cursor-pointer rounded-full border-2 px-3.5 py-1.5 text-xs font-bold transition-colors ${
              scope === opt.key
                ? "border-island-leaf-deep bg-island-leaf text-white"
                : "border-island-border bg-island-sand text-island-bark-muted hover:text-island-bark"
            }`}
          >
            {opt.label}
          </button>
        ))}

        {scope === "month" ? (
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label={t.selectMonthAria}
            className="min-h-[36px] rounded-full border-2 border-island-border bg-island-card px-3 text-xs font-bold text-island-bark"
          />
        ) : null}

        {scope === "year" ? (
          <input
            type="number"
            min={2020}
            max={2100}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            aria-label={t.selectYearAria}
            className="min-h-[36px] w-24 rounded-full border-2 border-island-border bg-island-card px-3 text-xs font-bold text-island-bark"
          />
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 rounded-[14px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3 py-2 text-xs font-bold text-island-coral">
          {error}
        </p>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <IslandButton
          variant="leaf"
          size="sm"
          disabled={downloading !== null}
          onClick={() => handleDownload("xlsx")}
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>{downloading === "xlsx" ? t.generating : t.excelBtn}</span>
        </IslandButton>
        <IslandButton
          variant="sky"
          size="sm"
          disabled={downloading !== null}
          onClick={() => handleDownload("csv")}
        >
          <FileText className="h-4 w-4" />
          <span>{downloading === "csv" ? t.generating : t.csvBtn}</span>
        </IslandButton>
        <IslandButton
          variant="sand"
          size="sm"
          disabled={downloading !== null}
          onClick={() => handleDownload("json")}
        >
          <FileJson className="h-4 w-4" />
          <span>{downloading === "json" ? t.generating : t.jsonBtn}</span>
        </IslandButton>
      </div>
    </IslandCard>
  );
}

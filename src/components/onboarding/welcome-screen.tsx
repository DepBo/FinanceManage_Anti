"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Sparkles } from "lucide-react";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { IslandInput } from "@/components/ui/island-input";
import { apiFetch, ClientApiError } from "@/lib/client-api";

export interface LedgerCreatedPayload {
  ledger: { id: string; displayName: string; timezone: string };
  device: { id: string; deviceName: string; expiresAt: string };
  recoveryCode?: string;
}

interface WelcomeScreenProps {
  revokedNotice?: string | null;
  onAuthenticated: (payload: LedgerCreatedPayload) => void;
}

export function WelcomeScreen({ revokedNotice, onAuthenticated }: WelcomeScreenProps) {
  const [mode, setMode] = useState<"create" | "recover">("create");
  const [displayName, setDisplayName] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === "create") {
        const res = await apiFetch<LedgerCreatedPayload>("/api/v1/ledgers", {
          method: "POST",
          body: JSON.stringify({
            displayName,
            deviceName: deviceName.trim() || undefined,
          }),
        });
        onAuthenticated(res);
      } else {
        const res = await apiFetch<LedgerCreatedPayload>("/api/v1/sessions/recover", {
          method: "POST",
          body: JSON.stringify({
            recoveryCode,
            deviceName: deviceName.trim() || undefined,
          }),
        });
        onAuthenticated(res);
      }
    } catch (err) {
      if (err instanceof ClientApiError) {
        setError(err.message);
      } else {
        setError("Có lỗi xảy ra, vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      {/* Island emblem header */}
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-[24px] border-2 border-[#F8A6B2] bg-[#FFF5F6] p-2 shadow-[0_5px_0_#F8A6B2]">
          <img src="/brand-logo.svg" alt="Logo" className="h-full w-full object-contain" />
        </div>
        <h1 className="font-display text-3xl font-extrabold text-island-bark">
          Sổ Đảo Xanh
        </h1>
        <p className="mt-1.5 text-[15px] font-semibold text-island-bark-muted">
          Không cần mật khẩu — đặt tên là mở sổ ghi chi tiêu ngay.
        </p>
      </div>

      {revokedNotice ? (
        <IslandCard variant="honey" padding="sm" className="mb-4">
          <p className="text-sm font-bold text-island-bark">{revokedNotice}</p>
        </IslandCard>
      ) : null}

      <IslandCard padding="lg">
        {/* Segmented pill toggle */}
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-full border-2 border-island-border bg-island-sand p-1">
          <button
            type="button"
            onClick={() => {
              setMode("create");
              setError(null);
            }}
            className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors ${
              mode === "create"
                ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                : "text-island-bark-muted hover:text-island-bark"
            }`}
          >
            <Sparkles className="h-4 w-4 text-island-leaf" />
            <span>Tạo sổ mới</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("recover");
              setError(null);
            }}
            className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors ${
              mode === "recover"
                ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
                : "text-island-bark-muted hover:text-island-bark"
            }`}
          >
            <KeyRound className="h-4 w-4 text-island-sky-deep" />
            <span>Đã có mã</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "create" ? (
            <IslandInput
              label="Bạn muốn gọi sổ theo tên gì?"
              placeholder="Ví dụ: Minh, Lan, Quỹ tuần..."
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              required
              autoFocus
            />
          ) : (
            <IslandInput
              label="Nhập mã khôi phục 16 ký tự"
              placeholder="XXXX-XXXX-XXXX-XXXX"
              value={recoveryCode}
              onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
              maxLength={32}
              required
              autoFocus
              className="tabular-money uppercase tracking-wider"
              hint="Dùng mã đã lưu khi tạo sổ để đồng bộ sang thiết bị này."
            />
          )}

          <IslandInput
            label="Tên thiết bị này (tuỳ chọn)"
            placeholder="Ví dụ: Laptop ở nhà, iPhone của mình..."
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            maxLength={100}
            hint="Giúp bạn nhận biết và ngắt kết nối từng thiết bị khi cần."
          />

          {error ? (
            <p
              role="alert"
              className="rounded-[16px] border-2 border-island-coral/40 bg-[#FDECE9] px-3.5 py-2.5 text-sm font-bold text-island-coral-deep"
            >
              {error}
            </p>
          ) : null}

          <IslandButton type="submit" variant="leaf" size="lg" fullWidth disabled={submitting}>
            {submitting
              ? "Đang chuẩn bị sổ..."
              : mode === "create"
                ? "Bắt đầu sổ chi tiêu"
                : "Mở lại sổ trên máy này"}
          </IslandButton>
        </form>
      </IslandCard>
    </main>
  );
}

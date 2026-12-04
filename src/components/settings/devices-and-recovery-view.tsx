"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, Laptop, LogOut, RefreshCw, ShieldAlert, Unplug } from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { RecoveryCodeModal } from "@/components/onboarding/recovery-code-modal";
import { ExportBackupCard } from "@/components/settings/export-backup-card";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { apiFetch, ClientApiError } from "@/lib/client-api";

interface DeviceItem {
  id: string;
  deviceName: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt: string | null;
  isCurrent: boolean;
}

function formatDateTimeVi(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DevicesAndRecoveryView() {
  const {
    me,
    loadingMe,
    revokedNotice,
    onAuthenticated,
    clearSession,
    getCached,
    setCached,
    capaVisible,
    setCapaVisible,
  } = useIslandApp();

  const [devices, setDevices] = useState<DeviceItem[]>(
    () => getCached<DeviceItem[]>("devices") ?? []
  );
  const [busy, setBusy] = useState(false);
  const [revokeOthersOnRotate, setRevokeOthersOnRotate] = useState(false);
  const [newRecoveryCode, setNewRecoveryCode] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadDevices = useCallback(async () => {
    setErrorBanner(null);
    try {
      const res = await apiFetch<{ devices: DeviceItem[] }>("/api/v1/devices");
      setCached("devices", res.devices);
      setDevices(res.devices);
    } catch (err) {
      if (err instanceof ClientApiError && err.status === 401) {
        clearSession(err.code === "SESSION_REVOKED" ? err.message : null);
      } else {
        setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể tải thiết bị.");
      }
    }
  }, [setCached, clearSession]);

  useEffect(() => {
    if (me) loadDevices();
  }, [me, loadDevices]);

  async function handleRevokeDevice(dev: DeviceItem) {
    if (
      !window.confirm(
        `Ngắt kết nối "${dev.deviceName}"? Thiết bị đó sẽ mất quyền xem và ghi ngay lập tức.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/v1/devices/${dev.id}/revoke`, { method: "POST" });
      if (dev.isCurrent) {
        clearSession(null);
      } else {
        await loadDevices();
      }
    } catch (err) {
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể ngắt kết nối.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeOthers() {
    if (!window.confirm("Ngắt kết nối tất cả các thiết bị khác ngay lập tức?")) return;
    setBusy(true);
    try {
      await apiFetch("/api/v1/devices/revoke-others", { method: "POST" });
      await loadDevices();
    } catch (err) {
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể ngắt các thiết bị khác.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRotateCode() {
    if (
      !window.confirm(
        "Tạo mã khôi phục mới? Mã cũ sẽ ngừng hoạt động ngay lập tức và mã mới chỉ hiển thị 1 lần."
      )
    ) {
      return;
    }
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await apiFetch<{ recoveryCode: string }>("/api/v1/recovery-code/rotate", {
        method: "POST",
        body: JSON.stringify({ revokeOtherDevices: revokeOthersOnRotate }),
      });
      setNewRecoveryCode(res.recoveryCode);
      await loadDevices();
    } catch (err) {
      setErrorBanner(err instanceof ClientApiError ? err.message : "Không thể tạo mã mới.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogoutCurrent() {
    if (!window.confirm("Đăng xuất thiết bị này? Bạn sẽ cần mã khôi phục để mở lại sổ.")) return;
    setBusy(true);
    try {
      await apiFetch("/api/v1/sessions/logout", { method: "POST" });
      clearSession(null);
    } finally {
      setBusy(false);
    }
  }

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-lg font-extrabold">Đang tải cài đặt thiết bị...</p>
        </IslandCard>
      </main>
    );
  }

  if (!me) {
    return <WelcomeScreen revokedNotice={revokedNotice} onAuthenticated={onAuthenticated} />;
  }

  const activeDevices = devices.filter((d) => !d.revokedAt);
  const revokedDevices = devices.filter((d) => Boolean(d.revokedAt));
  const otherActiveCount = activeDevices.filter((d) => !d.isCurrent).length;

  return (
    <IslandShell displayName={me.ledger.displayName}>
      <div className="space-y-4">
        {errorBanner ? (
          <IslandCard variant="honey" padding="sm">
            <p className="text-sm font-bold text-island-bark">{errorBanner}</p>
          </IslandCard>
        ) : null}

        <IslandCard padding="md">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-island-honey-soft-border bg-island-honey-soft text-island-honey-ink">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <h1 className="font-display text-xl font-extrabold text-island-bark">
                Mã khôi phục sổ
              </h1>
              <p className="mt-1 text-sm font-semibold text-island-bark-muted">
                Máy chủ chỉ lưu bản băm bảo mật nên không thể xem lại mã cũ. Nếu làm mất mã hoặc
                muốn đổi mã mới, hãy tạo lại bên dưới (mã cũ sẽ bị vô hiệu hóa ngay).
              </p>
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-[16px] border-2 border-island-border bg-island-sand/60 px-3.5 py-2.5 text-sm font-bold text-island-bark">
            <input
              type="checkbox"
              checked={revokeOthersOnRotate}
              onChange={(e) => setRevokeOthersOnRotate(e.target.checked)}
              className="h-4 w-4 accent-[#4E9F68]"
            />
            <span>Đồng thời ngắt kết nối tất cả các thiết bị khác khi đổi mã</span>
          </label>

          <div className="mt-3 flex flex-wrap gap-2.5">
            <IslandButton variant="honey" size="md" disabled={busy} onClick={handleRotateCode}>
              <RefreshCw className="h-4 w-4" />
              <span>Tạo mã khôi phục mới</span>
            </IslandButton>
            <IslandButton variant="sand" size="md" disabled={busy} onClick={handleLogoutCurrent}>
              <LogOut className="h-4 w-4" />
              <span>Thoát trên máy này</span>
            </IslandButton>
          </div>
        </IslandCard>

        <IslandCard padding="md">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold text-island-bark">
                Thiết bị đang truy cập ({activeDevices.length})
              </h2>
              <p className="text-xs font-semibold text-island-bark-muted">
                Khi ngắt một thiết bị, quyền đọc và ghi của thiết bị đó bị chặn ngay lập tức.
              </p>
            </div>
            {otherActiveCount > 0 ? (
              <IslandButton variant="coral" size="sm" disabled={busy} onClick={handleRevokeOthers}>
                <Unplug className="h-4 w-4" />
                <span>Ngắt {otherActiveCount} thiết bị khác</span>
              </IslandButton>
            ) : null}
          </div>

          <ul className="divide-y-2 divide-dashed divide-island-border/70">
            {activeDevices.map((dev) => (
              <li key={dev.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-island-sand text-island-bark">
                    <Laptop className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-island-bark">{dev.deviceName}</p>
                      {dev.isCurrent ? (
                        <span className="rounded-full bg-island-leaf-soft px-2 py-0.5 text-[11px] font-extrabold text-island-leaf">
                          Thiết bị này
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs font-semibold text-island-bark-muted">
                      Hoạt động gần nhất: {formatDateTimeVi(dev.lastSeenAt)}
                    </p>
                  </div>
                </div>

                {!dev.isCurrent ? (
                  <IslandButton
                    variant="coral"
                    size="sm"
                    disabled={busy}
                    onClick={() => handleRevokeDevice(dev)}
                  >
                    <Unplug className="h-3.5 w-3.5" />
                    <span>Ngắt kết nối</span>
                  </IslandButton>
                ) : null}
              </li>
            ))}
          </ul>

          {revokedDevices.length > 0 ? (
            <div className="mt-4 border-t-2 border-dashed border-island-border pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-island-bark-muted">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Thiết bị đã ngắt kết nối gần đây</span>
              </p>
              <ul className="space-y-1.5 text-xs font-semibold text-island-bark-muted">
                {revokedDevices.slice(0, 5).map((dev) => (
                  <li key={dev.id} className="flex items-center justify-between">
                    <span>{dev.deviceName}</span>
                    <span>Ngắt lúc {dev.revokedAt ? formatDateTimeVi(dev.revokedAt) : ""}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </IslandCard>

        <IslandCard variant="paper" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-island-bark">
                Linh vật Capa
              </h2>
              <p className="mt-0.5 text-sm font-semibold text-island-bark-muted">
                {capaVisible
                  ? "Đang hiển thị trên màn hình (chuột phải vào Capa để chỉnh cỡ hoặc ẩn)."
                  : "Đang ẩn để tiết kiệm không gian màn hình."}
              </p>
            </div>
            <IslandButton
              variant={capaVisible ? "sand" : "leaf"}
              size="sm"
              onClick={() => setCapaVisible(!capaVisible)}
            >
              {capaVisible ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  <span>Ẩn Capa</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  <span>Hiện Capa</span>
                </>
              )}
            </IslandButton>
          </div>
        </IslandCard>

        <ExportBackupCard />
      </div>

      {newRecoveryCode ? (
        <RecoveryCodeModal
          open={Boolean(newRecoveryCode)}
          recoveryCode={newRecoveryCode}
          mode="rotate"
          onConfirmSaved={() => setNewRecoveryCode(null)}
        />
      ) : null}
    </IslandShell>
  );
}

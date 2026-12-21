"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  CalendarDays,
  Download,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Laptop,
  LogOut,
  MousePointer2,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unplug,
  UserRound,
} from "lucide-react";
import { IslandShell } from "@/components/ui/island-shell";
import { IslandCard } from "@/components/ui/island-card";
import { IslandButton } from "@/components/ui/island-button";
import { WelcomeScreen } from "@/components/onboarding/welcome-screen";
import { ExportBackupCard } from "@/components/settings/export-backup-card";
import { FeedbackMegaphoneSvg } from "@/components/feedback/capa-feedback-art";
import {
  CapaTangerineMini,
  StarBadgeSvg,
  TangerineSvg,
} from "@/components/support/capa-support-art";
import { SupportModal } from "@/components/support/support-modal";
import { useIslandApp, useResource } from "@/components/providers/island-app-provider";
import {
  ANDROID_APK_FILENAME,
  ANDROID_APK_PATH,
  ANDROID_APK_VERSION,
  APP_VERSION,
} from "@/lib/app-version";
import { apiFetch } from "@/lib/client-api";
import {
  CAPA_CURSOR_PREVIEW_URL,
  CAPA_CURSOR_SIZES,
} from "@/lib/capa-cursor-art";
import { capaCursorEngine } from "@/lib/capa-cursor-engine";
import {
  CAPA_SIZE_LIMITS,
  CAPA_SIZE_STORAGE_KEY,
  clampPetSize,
} from "@/lib/capa-state";
import {
  formatApiErrorMessage,
  formatDateTimeLocale,
  formatWeekSpanLabel,
  getAppMessages,
  type Locale,
} from "@/lib/i18n";

interface DeviceItem {
  id: string;
  deviceName: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revokedAt: string | null;
  isCurrent: boolean;
}

function LanguageFlagIcon({ locale }: { locale: Locale }) {
  if (locale === "vi") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 32 24"
        className="h-[18px] w-6 shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="29"
          height="21"
          rx="7"
          fill="#E85046"
          stroke="#5B3E26"
          strokeWidth="2.2"
        />
        <path
          d="M5 5.5 C9 4, 15 4, 19 5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d="M16 6.2 L17.6 10.2 L21.9 10.5 L18.5 13.2 L19.6 17.4 L16 15.1 L12.4 17.4 L13.5 13.2 L10.1 10.5 L14.4 10.2 Z"
          fill="#FFE055"
          stroke="#C98614"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 24"
      className="h-[18px] w-6 shrink-0"
    >
      <defs>
        <clipPath id="en-chibi-flag-clip">
          <rect x="2.5" y="2.5" width="27" height="19" rx="6" />
        </clipPath>
      </defs>
      <g clipPath="url(#en-chibi-flag-clip)">
        <rect x="2" y="2" width="28" height="20" fill="#3B6CB7" />
        <path
          d="M2 2 L30 22 M30 2 L2 22"
          stroke="#FFFDF5"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <path
          d="M2 2 L30 22 M30 2 L2 22"
          stroke="#E85A5A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path d="M16 2 V22 M2 12 H30" stroke="#FFFDF5" strokeWidth="6.2" />
        <path d="M16 2 V22 M2 12 H30" stroke="#E85A5A" strokeWidth="3.2" />
        <path
          d="M6 5.5 C10 4.2, 16 4.2, 20 5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.42"
        />
      </g>
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="21"
        rx="7"
        fill="none"
        stroke="#5B3E26"
        strokeWidth="2.2"
      />
    </svg>
  );
}

export function DevicesAndRecoveryView({ embedded = false, active = true }: { embedded?: boolean; active?: boolean } = {}) {
  const {
    me,
    loadingMe,
    revokedNotice,
    onAuthenticated,
    clearSession,
    invalidatePrefix,
    capaVisible,
    setCapaVisible,
    locale,
    setLocale,
    weekStartDay,
    openProfileModal,
    openGuideModal,
    openFeedbackModal,
    theme,
    registerOpenModal,
  } = useIslandApp();

  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [isSupporter, setIsSupporter] = useState(false);

  useEffect(() => {
    if (!me?.ledger.id || !active) return;
    let cancelled = false;
    void apiFetch<{ isSupporter?: boolean }>("/api/v1/support/status")
      .then((res) => {
        if (!cancelled) setIsSupporter(Boolean(res?.isSupporter));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [me?.ledger.id, active]);

  const t = getAppMessages(locale).settings;
  const cursorState = useSyncExternalStore(
    capaCursorEngine.subscribe,
    capaCursorEngine.getSnapshot,
    capaCursorEngine.getServerSnapshot
  );
  const CAPA_PET_PRESET_SIZES = [88, 112, 148, 184] as const;
  const [petSize, setPetSize] = useState<number>(CAPA_SIZE_LIMITS.default);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CAPA_SIZE_STORAGE_KEY);
      if (saved !== null && saved.trim() !== "") {
        setPetSize(clampPetSize(saved));
      }
    } catch {
      // ignore storage errors
    }
    const onPetSize = (ev: Event) => {
      const next = clampPetSize((ev as CustomEvent<number>).detail);
      setPetSize(next);
    };
    window.addEventListener("capa:pet-size", onPetSize);
    return () => window.removeEventListener("capa:pet-size", onPetSize);
  }, []);

  function handleSelectPetSize(nextSize: number) {
    const clamped = clampPetSize(nextSize);
    setPetSize(clamped);
    try {
      window.localStorage.setItem(CAPA_SIZE_STORAGE_KEY, String(clamped));
      window.dispatchEvent(new CustomEvent("capa:pet-size", { detail: clamped }));
    } catch {
      // ignore storage errors
    }
  }

  const [busy, setBusy] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const devices = useResource<DeviceItem[]>("devices", active, (err) =>
    setErrorBanner(formatApiErrorMessage(err, locale, t.loadDevicesFailed))
  ) ?? [];
  useEffect(() => setErrorBanner(null), [active]);

  async function handleRevokeDevice(dev: DeviceItem) {
    if (!window.confirm(t.revokeConfirm(dev.deviceName))) {
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/v1/devices/${dev.id}/revoke`, { method: "POST" });
      if (dev.isCurrent) {
        clearSession(null);
      } else {
        invalidatePrefix("devices");
      }
    } catch (err) {
      setErrorBanner(formatApiErrorMessage(err, locale, t.revokeFailed));
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeOthers() {
    if (!window.confirm(t.revokeOthersConfirm)) return;
    setBusy(true);
    try {
      await apiFetch("/api/v1/devices/revoke-others", { method: "POST" });
      invalidatePrefix("devices");
    } catch (err) {
      setErrorBanner(formatApiErrorMessage(err, locale, t.revokeOthersFailed));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogoutCurrent() {
    if (!window.confirm(t.logoutConfirm)) return;
    setBusy(true);
    try {
      await apiFetch("/api/v1/sessions/logout", { method: "POST" });
      clearSession(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    if (!window.confirm(t.deleteAccountConfirm)) {
      return;
    }
    const typed = window.prompt(t.deleteAccountPrompt);
    const normalized = typed?.trim().toUpperCase();
    if (normalized !== "XOA" && normalized !== "DELETE") return;

    setBusy(true);
    setErrorBanner(null);
    try {
      await apiFetch("/api/v1/account", { method: "DELETE" });
      clearSession(null);
    } catch (err) {
      setErrorBanner(formatApiErrorMessage(err, locale, t.deleteAccountFailed));
    } finally {
      setBusy(false);
    }
  }

  if (loadingMe) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
        <IslandCard className="w-full text-center">
          <p className="font-display text-lg font-extrabold">{t.loading}</p>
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

  const languageOptions: ReadonlyArray<{ key: Locale; label: string }> = [
    { key: "vi", label: t.languageVi },
    { key: "en", label: t.languageEn },
  ];

  const content = (
    <>
      <div className="space-y-4">
        {errorBanner ? (
          <IslandCard variant="honey" padding="sm">
            <p className="text-sm font-bold text-island-bark">{errorBanner}</p>
          </IslandCard>
        ) : null}

        <IslandCard padding="md">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-island-leaf-soft-border bg-island-leaf-soft text-island-leaf">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-xl font-extrabold text-island-bark">
                {t.accountTitle}
              </h1>
              <p className="mt-0.5 text-sm font-bold text-island-bark">
                {me.ledger.displayName}
              </p>
              <p className="truncate text-xs font-semibold text-island-bark-muted">
                {me.ledger.email ?? t.noEmail}
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-island-leaf-soft-border bg-island-leaf-soft px-2.5 py-0.5 text-xs font-extrabold text-island-leaf-ink">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t.weekScheduleLabel}: {formatWeekSpanLabel(weekStartDay, locale)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <IslandButton
              variant="leaf"
              size="md"
              fullWidth
              disabled={busy}
              onClick={() => openProfileModal("profile")}
            >
              <Pencil className="h-4 w-4 shrink-0" />
              <span>{t.editProfileBtn}</span>
            </IslandButton>
            <IslandButton
              variant="honey"
              size="md"
              fullWidth
              disabled={busy}
              onClick={() => openProfileModal("password")}
            >
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>{t.changePasswordBtn}</span>
            </IslandButton>
            <IslandButton
              variant="sand"
              size="md"
              fullWidth
              disabled={busy}
              onClick={handleLogoutCurrent}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>{t.logoutBtn}</span>
            </IslandButton>
            <IslandButton
              variant="coral"
              size="md"
              fullWidth
              disabled={busy}
              onClick={handleDeleteAccount}
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>{t.deleteAccountBtn}</span>
            </IslandButton>
          </div>
        </IslandCard>

        {/* Language Preference Card (Settings only) */}
        <IslandCard variant="paper" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-island-border bg-island-sand text-island-bark">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-island-bark">
                  {t.languageTitle}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-island-bark-muted">
                  {t.languageDesc}
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label={t.languageTitle}
              className="grid grid-cols-2 gap-1.5 rounded-full border-2 border-island-border bg-island-sand p-1"
            >
              {languageOptions.map((opt) => {
                const active = locale === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLocale(opt.key)}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-2 rounded-full px-3.5 text-xs font-extrabold transition-colors ${
                      active
                        ? "border border-island-leaf-deep bg-island-leaf text-white shadow-[0_2px_0_var(--island-leaf-deep)]"
                        : "border border-transparent text-island-bark-muted hover:text-island-bark"
                    }`}
                  >
                    <LanguageFlagIcon locale={opt.key} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </IslandCard>

        <IslandCard padding="md">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold text-island-bark">
                {t.devicesTitle(activeDevices.length)}
              </h2>
              <p className="text-xs font-semibold text-island-bark-muted">{t.devicesDesc}</p>
            </div>
            {otherActiveCount > 0 ? (
              <IslandButton variant="coral" size="sm" disabled={busy} onClick={handleRevokeOthers}>
                <Unplug className="h-4 w-4" />
                <span>{t.revokeOthersBtn(otherActiveCount)}</span>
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
                          {t.thisDeviceBadge}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs font-semibold text-island-bark-muted">
                      {t.lastSeen(formatDateTimeLocale(dev.lastSeenAt, locale))}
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
                    <span>{t.disconnectBtn}</span>
                  </IslandButton>
                ) : null}
              </li>
            ))}
          </ul>

          {revokedDevices.length > 0 ? (
            <div className="mt-4 border-t-2 border-dashed border-island-border pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-island-bark-muted">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>{t.revokedRecentTitle}</span>
              </p>
              <ul className="space-y-1.5 text-xs font-semibold text-island-bark-muted">
                {revokedDevices.slice(0, 5).map((dev) => (
                  <li key={dev.id} className="flex items-center justify-between">
                    <span>{dev.deviceName}</span>
                    <span>
                      {dev.revokedAt ? t.revokedAt(formatDateTimeLocale(dev.revokedAt, locale)) : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </IslandCard>

        <div className={cursorState.supported ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : ""}>
          {/* Left: Capa Mascot */}
          <IslandCard variant="paper" padding="md" className="flex flex-col justify-between gap-3.5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-island-border bg-island-sand/70 text-island-bark">
                {capaVisible ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-extrabold leading-tight text-island-bark">
                  {t.capaTitle}
                </h2>
                <p className="mt-1 text-xs font-semibold leading-relaxed text-island-bark-muted">
                  {capaVisible ? t.capaVisibleDesc : t.capaHiddenDesc}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5 border-t border-island-border/60 pt-2.5">
                <span className="block text-[11px] font-extrabold text-island-bark-muted">
                  {t.capaSizeLabel}
                </span>
                <div
                  role="group"
                  aria-label={t.capaSizeLabel}
                  className={`grid grid-cols-4 gap-1 rounded-full border-2 border-island-border bg-island-sand p-1 transition-opacity ${
                    capaVisible ? "" : "opacity-55"
                  }`}
                >
                  {CAPA_PET_PRESET_SIZES.map((sz) => {
                    const active = petSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        disabled={!capaVisible}
                        aria-pressed={active}
                        onClick={() => handleSelectPetSize(sz)}
                        className={`min-h-[30px] cursor-pointer rounded-full px-1 py-0.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed ${
                          active
                            ? "bg-island-leaf text-white shadow-[0_2px_0_var(--island-leaf-deep)]"
                            : "text-island-bark-muted hover:text-island-bark"
                        }`}
                      >
                        {sz}px
                      </button>
                    );
                  })}
                </div>
              </div>

              <IslandButton
                variant={capaVisible ? "sand" : "leaf"}
                size="sm"
                fullWidth
                onClick={() => setCapaVisible(!capaVisible)}
              >
                {capaVisible ? (
                  <>
                    <EyeOff className="h-4 w-4 shrink-0" />
                    <span>{t.hideCapaBtn}</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4 shrink-0" />
                    <span>{t.showCapaBtn}</span>
                  </>
                )}
              </IslandButton>
            </div>
          </IslandCard>

          {/* Right: Capa Cursor V3 */}
          {cursorState.supported ? (
            <IslandCard variant="paper" padding="md" className="flex flex-col justify-between gap-3.5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-island-border bg-island-sand/70 p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={CAPA_CURSOR_PREVIEW_URL}
                    alt=""
                    aria-hidden="true"
                    className="h-7 w-7 object-contain"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-extrabold leading-tight text-island-bark">
                    {t.cursorTitle}
                  </h2>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-island-bark-muted">
                    {cursorState.enabled ? t.cursorEnabledDesc : t.cursorDisabledDesc}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5 border-t border-island-border/60 pt-2.5">
                  <span className="block text-[11px] font-extrabold text-island-bark-muted">
                    {t.cursorSizeLabel}
                  </span>
                  <div
                    role="group"
                    aria-label={t.cursorSizeLabel}
                    className={`grid grid-cols-4 gap-1 rounded-full border-2 border-island-border bg-island-sand p-1 transition-opacity ${
                      cursorState.enabled ? "" : "opacity-55"
                    }`}
                  >
                    {CAPA_CURSOR_SIZES.map((sz) => {
                      const active = cursorState.size === sz;
                      return (
                        <button
                          key={sz}
                          type="button"
                          disabled={!cursorState.enabled}
                          aria-pressed={active}
                          onClick={() => capaCursorEngine.setSize(sz)}
                          className={`min-h-[30px] cursor-pointer rounded-full px-1 py-0.5 text-xs font-extrabold transition-colors disabled:cursor-not-allowed ${
                            active
                              ? "bg-island-leaf text-white shadow-[0_2px_0_var(--island-leaf-deep)]"
                              : "text-island-bark-muted hover:text-island-bark"
                          }`}
                        >
                          {sz}px
                        </button>
                      );
                    })}
                  </div>
                </div>

                <IslandButton
                  variant={cursorState.enabled ? "sand" : "leaf"}
                  size="sm"
                  fullWidth
                  onClick={() => capaCursorEngine.setEnabled(!cursorState.enabled)}
                >
                  <MousePointer2 className="h-4 w-4 shrink-0" />
                  <span>
                    {cursorState.enabled ? t.cursorDisableBtn : t.cursorEnableBtn}
                  </span>
                </IslandButton>
              </div>
            </IslandCard>
          ) : null}
        </div>

        <ExportBackupCard />

        <IslandCard variant="paper" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-island-border bg-island-leaf-soft text-island-leaf">
                <Download className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold leading-tight text-island-bark">
                  {locale === "en" ? "Android App (APK)" : "Tải app Android (APK)"}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-island-bark-muted">
                  {locale === "en"
                    ? `Install Sổ Đảo Capa v${ANDROID_APK_VERSION} directly on your Android phone.`
                    : `Cài đặt trực tiếp Sổ Đảo Capa v${ANDROID_APK_VERSION} trên điện thoại Android.`}
                </p>
              </div>
            </div>
            <a
              href={ANDROID_APK_PATH}
              download={ANDROID_APK_FILENAME}
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-island-leaf-deep bg-island-leaf px-4 py-1.5 text-xs font-extrabold text-white shadow-[0_3px_0_var(--island-leaf-deep)] transition-all hover:brightness-105 active:translate-y-[1px]"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>
                {locale === "en"
                  ? `Download APK (v${ANDROID_APK_VERSION})`
                  : `Tải APK (v${ANDROID_APK_VERSION})`}
              </span>
            </a>
          </div>
        </IslandCard>

        <IslandCard variant="paper" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#462D20]/30 bg-[#FFF3CF] p-1 dark:border-island-border dark:bg-[#392E20]">
                <CapaTangerineMini className="h-8 w-8" />
              </span>
              <div>
                <h2 className="flex flex-wrap items-center gap-2 font-display text-base font-extrabold leading-tight text-island-bark">
                  <span>{locale === "en" ? "Support Capa Island" : "Nuôi đảo Capa"}</span>
                  {isSupporter ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#462D20] bg-[#FFE487] px-2 py-0.5 text-[11px] font-black text-[#462D20]">
                      <StarBadgeSvg className="h-3 w-3 shrink-0" />
                      <span>{locale === "en" ? "Island Supporter" : "Người nuôi đảo"}</span>
                    </span>
                  ) : null}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-island-bark-muted">
                  {locale === "en"
                    ? "Free & ad-free forever. Treat Capa to a tangerine to help keep the island running smoothly!"
                    : "App miễn phí & không quảng cáo. Mời Capa một quả quýt để tiếp sức giữ hòn đảo luôn hoạt động mượt mà nhé!"}
                </p>
              </div>
            </div>
            <IslandButton
              variant="honey"
              size="sm"
              onClick={() => setSupportModalOpen(true)}
            >
              <TangerineSvg className="h-4 w-4 shrink-0" />
              <span>{locale === "en" ? "Support Capa" : "Ủng hộ Capa"}</span>
            </IslandButton>
          </div>
        </IslandCard>

        <IslandCard variant="paper" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[#462D20]/30 bg-[#FFE487] p-1.5">
                <FeedbackMegaphoneSvg className="h-6 w-6" />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold leading-tight text-island-bark">
                  {locale === "en" ? "Feedback for Capa" : "Góp ý cho Capa"}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-island-bark-muted">
                  {locale === "en"
                    ? "Report an issue, check numbers, or suggest new ideas for the island."
                    : "Báo lỗi, kiểm tra số liệu hoặc gửi ý tưởng mới cho Sổ Đảo Capa."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {me.ledger.isAdmin ? (
                <Link
                  href="/admin/feedbacks"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border-2 border-island-border bg-island-sand px-3.5 py-1.5 text-xs font-extrabold text-island-bark transition-colors hover:brightness-95"
                >
                  <ShieldCheck className="h-4 w-4 text-island-leaf" />
                  <span>{locale === "en" ? "Manage feedback" : "Quản lý góp ý"}</span>
                </Link>
              ) : null}
              <IslandButton variant="honey" size="sm" onClick={openFeedbackModal}>
                <span>{locale === "en" ? "Send feedback" : "Gửi góp ý"}</span>
              </IslandButton>
            </div>
          </div>
        </IslandCard>

        <IslandCard variant="paper" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-island-border bg-island-sand/70 text-island-leaf">
                <BookOpen className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold leading-tight text-island-bark">
                  {locale === "en" ? "Quick Start Guide" : "Hướng dẫn sử dụng"}
                </h2>
                <p className="mt-0.5 text-xs font-semibold text-island-bark-muted">
                  {locale === "en"
                    ? "Revisit the 6-step Capa Island tour anytime."
                    : "Xem lại 6 bước hướng dẫn dùng Sổ Đảo Capa bất cứ lúc nào."}
                </p>
              </div>
            </div>
            <IslandButton variant="sand" size="sm" onClick={openGuideModal}>
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>{locale === "en" ? "Open guide" : "Xem lại hướng dẫn"}</span>
            </IslandButton>
          </div>
        </IslandCard>

        <p className="pt-1 text-center text-xs font-bold text-island-bark-muted/80">
          {locale === "en" ? `Capa Island Ledger • v${APP_VERSION}` : `Sổ Đảo Capa • Phiên bản ${APP_VERSION}`}
        </p>
      </div>

      <SupportModal
        open={supportModalOpen}
        locale={locale}
        dark={theme === "dark"}
        ledgerId={me.ledger.id}
        registerOpenModal={registerOpenModal}
        onConfirmed={() => setIsSupporter(true)}
        onClose={() => setSupportModalOpen(false)}
      />
    </>
  );
  return embedded ? content : <IslandShell displayName={me.ledger.displayName}>{content}</IslandShell>;
}

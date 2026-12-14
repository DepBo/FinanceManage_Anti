"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandInput } from "@/components/ui/island-input";
import { IslandButton } from "@/components/ui/island-button";
import { WeekStartDayPicker } from "@/components/profile/week-start-day-picker";
import { PasswordRulesChecklist } from "@/components/onboarding/password-rules-checklist";
import { useIslandApp, type SessionInfo } from "@/components/providers/island-app-provider";
import { apiFetch } from "@/lib/client-api";
import { DEFAULT_WEEK_START_DAY, type WeekStartDay } from "@/lib/dates";
import { formatApiErrorMessage, getAppMessages } from "@/lib/i18n";
import { evaluatePasswordStrength } from "@/lib/password-policy";

export type ProfileModalTab = "profile" | "password";

interface EditProfileModalProps {
  open: boolean;
  initialTab?: ProfileModalTab;
  onClose: () => void;
}

export function EditProfileModal({
  open,
  initialTab = "profile",
  onClose,
}: EditProfileModalProps) {
  const { me, locale, applyProfileUpdate, setCanChangePasswordCache } = useIslandApp();
  const t = getAppMessages(locale).profile;
  const uid = useId();
  const profileTabId = `${uid}-tab-profile`;
  const passwordTabId = `${uid}-tab-password`;
  const profilePanelId = `${uid}-panel-profile`;
  const passwordPanelId = `${uid}-panel-password`;

  const [tab, setTab] = useState<ProfileModalTab>(initialTab);
  const profileTabRef = useRef<HTMLButtonElement>(null);
  const passwordTabRef = useRef<HTMLButtonElement>(null);
  const openGenRef = useRef(0);

  // Profile fields
  const [displayName, setDisplayName] = useState(me?.ledger.displayName ?? "");
  const [weekStartDay, setWeekStartDay] = useState<WeekStartDay>(
    me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY
  );
  const [nameDirty, setNameDirty] = useState(false);
  const [weekStartDirty, setWeekStartDirty] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Password capability + fields
  const [canChangePassword, setCanChangePassword] = useState<boolean | null>(
    typeof me?.ledger.canChangePassword === "boolean" ? me.ledger.canChangePassword : null
  );
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [authCheckError, setAuthCheckError] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const isBusy = savingProfile || savingPassword;

  const handleSafeClose = useCallback(() => {
    if (isBusy) return;
    onClose();
  }, [isBusy, onClose]);

  const checkPasswordCapability = useCallback(() => {
    const gen = openGenRef.current;
    setCheckingAuth(true);
    setAuthCheckError(false);
    apiFetch<SessionInfo>("/api/v1/me")
      .then((res) => {
        if (openGenRef.current !== gen) return;
        const canChange = Boolean(res.ledger.canChangePassword);
        setCanChangePassword(canChange);
        // Merge ONLY canChangePassword so an in-flight/slow GET never clobbers displayName or weekStartDay
        setCanChangePasswordCache(canChange);
      })
      .catch(() => {
        if (openGenRef.current !== gen) return;
        setAuthCheckError(true);
      })
      .finally(() => {
        if (openGenRef.current === gen) {
          setCheckingAuth(false);
        }
      });
  }, [setCanChangePasswordCache]);

  // Reset form state on open and clear sensitive password fields on close
  useEffect(() => {
    openGenRef.current += 1;
    setCheckingAuth(false);
    if (!open) {
      setNameDirty(false);
      setWeekStartDirty(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setPasswordError(null);
      setPasswordSuccess(null);
      setProfileError(null);
      setProfileSuccess(null);
      return;
    }

    setTab(initialTab);
    setDisplayName(me?.ledger.displayName ?? "");
    setWeekStartDay(me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY);
    setNameDirty(false);
    setWeekStartDirty(false);
    setProfileError(null);
    setProfileSuccess(null);
    setPasswordError(null);
    setPasswordSuccess(null);
    setAuthCheckError(false);
    setCanChangePassword(
      typeof me?.ledger.canChangePassword === "boolean" ? me.ledger.canChangePassword : null
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab]);

  // Keep untouched fields synced if another tab updates the profile while this modal is open
  useEffect(() => {
    if (!open || !me) return;
    if (!nameDirty) setDisplayName(me.ledger.displayName);
    if (!weekStartDirty) {
      setWeekStartDay(me.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY);
    }
  }, [open, me, nameDirty, weekStartDirty]);

  // Lazy-fetch GET /api/v1/me ONLY when opening/switching to the Password tab and capability is unknown
  useEffect(() => {
    if (!open || tab !== "password") return;
    if (canChangePassword !== null || checkingAuth || authCheckError) return;
    checkPasswordCapability();
  }, [open, tab, canChangePassword, checkingAuth, authCheckError, checkPasswordCapability]);

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (isBusy) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const next: ProfileModalTab =
        e.key === "Home"
          ? "profile"
          : e.key === "End"
            ? "password"
            : tab === "profile"
              ? "password"
              : "profile";
      setTab(next);
      (next === "profile" ? profileTabRef : passwordTabRef).current?.focus();
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (isBusy) return;
    setProfileError(null);
    setProfileSuccess(null);

    const trimmed = displayName.trim();
    if (!trimmed) {
      setProfileError(t.missingNameError);
      return;
    }

    const prevName = me?.ledger.displayName ?? "";
    const prevWeekStartDay = me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY;
    const nameChanged = nameDirty && trimmed !== prevName;
    const weekStartChanged = weekStartDirty && prevWeekStartDay !== weekStartDay;

    if (!nameChanged && !weekStartChanged) {
      setNameDirty(false);
      setWeekStartDirty(false);
      setProfileSuccess(t.profileSavedMsg);
      return;
    }

    const payload: { displayName?: string; weekStartDay?: WeekStartDay } = {};
    if (nameChanged) payload.displayName = trimmed;
    if (weekStartChanged) payload.weekStartDay = weekStartDay;

    const gen = openGenRef.current;
    setSavingProfile(true);
    try {
      const updated = await apiFetch<SessionInfo>("/api/v1/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      applyProfileUpdate(updated, weekStartChanged);
      if (openGenRef.current === gen) {
        setNameDirty(false);
        setWeekStartDirty(false);
        setProfileSuccess(t.profileSavedMsg);
      }
    } catch (err) {
      if (openGenRef.current === gen) {
        setProfileError(formatApiErrorMessage(err, locale, t.profileSaveFailed));
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (isBusy) return;
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError(t.missingCurrentPasswordError);
      return;
    }
    const strength = evaluatePasswordStrength(newPassword, locale);
    if (!strength.valid) {
      setPasswordError(strength.errorMessage ?? t.passwordSaveFailed);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t.passwordMismatchError);
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError(t.passwordSameError);
      return;
    }

    const gen = openGenRef.current;
    setSavingPassword(true);
    try {
      await apiFetch<{ changed: boolean }>("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      if (openGenRef.current === gen) {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordSuccess(t.passwordSavedMsg);
      }
    } catch (err) {
      if (openGenRef.current === gen) {
        setPasswordError(formatApiErrorMessage(err, locale, t.passwordSaveFailed));
      }
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <IslandModal open={open} onClose={handleSafeClose} title={t.modalTitle}>
      {/* Segmented Tab Switcher */}
      <div
        role="tablist"
        aria-label={t.modalTitle}
        className="mb-4 grid grid-cols-2 gap-1.5 rounded-full border-2 border-island-border bg-island-sand p-1"
      >
        <button
          ref={profileTabRef}
          id={profileTabId}
          type="button"
          role="tab"
          aria-selected={tab === "profile"}
          aria-controls={profilePanelId}
          tabIndex={tab === "profile" ? 0 : -1}
          disabled={isBusy}
          onClick={() => setTab("profile")}
          onKeyDown={handleTabKeyDown}
          className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            tab === "profile"
              ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
              : "text-island-bark-muted hover:text-island-bark"
          }`}
        >
          <UserRound className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.tabProfile}</span>
        </button>

        <button
          ref={passwordTabRef}
          id={passwordTabId}
          type="button"
          role="tab"
          aria-selected={tab === "password"}
          aria-controls={passwordPanelId}
          tabIndex={tab === "password" ? 0 : -1}
          disabled={isBusy}
          onClick={() => setTab("password")}
          onKeyDown={handleTabKeyDown}
          className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-sm font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            tab === "password"
              ? "bg-island-card text-island-bark shadow-[0_2px_0_var(--island-border)]"
              : "text-island-bark-muted hover:text-island-bark"
          }`}
        >
          <KeyRound className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.tabPassword}</span>
        </button>
      </div>

      <div
        role="tabpanel"
        id={profilePanelId}
        aria-labelledby={profileTabId}
        hidden={tab !== "profile"}
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <IslandInput
            label={t.displayNameLabel}
            placeholder={t.displayNamePlaceholder}
            value={displayName}
            onChange={(e) => {
              const nextVal = e.target.value;
              setDisplayName(nextVal);
              setNameDirty(nextVal.trim() !== (me?.ledger.displayName ?? ""));
              if (profileError) setProfileError(null);
              if (profileSuccess) setProfileSuccess(null);
            }}
            maxLength={60}
            autoComplete="name"
            disabled={savingProfile}
            required
          />

          <div className="space-y-2">
            <WeekStartDayPicker
              value={weekStartDay}
              onChange={(day) => {
                setWeekStartDay(day);
                setWeekStartDirty(day !== (me?.ledger.weekStartDay ?? DEFAULT_WEEK_START_DAY));
                if (profileError) setProfileError(null);
                if (profileSuccess) setProfileSuccess(null);
              }}
              label={t.weekStartLabel}
              locale={locale}
              disabled={savingProfile}
            />
            <p className="text-xs font-semibold leading-relaxed text-island-bark-muted">
              {t.weekStartNote}
            </p>
          </div>

          {profileError ? (
            <div className="rounded-[14px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3.5 py-2.5 text-sm font-bold text-island-coral">
              {profileError}
            </div>
          ) : null}

          {profileSuccess ? (
            <div className="flex items-center gap-2 rounded-[14px] border-2 border-island-leaf-soft-border bg-island-leaf-soft px-3.5 py-2.5 text-sm font-bold text-island-leaf-ink">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          ) : null}

          <div className="pt-1">
            <IslandButton
              type="submit"
              variant="leaf"
              size="md"
              fullWidth
              disabled={savingProfile || displayName.trim().length === 0}
            >
              {savingProfile ? t.savingProfileBtn : t.saveProfileBtn}
            </IslandButton>
          </div>
        </form>
      </div>

      <div
        role="tabpanel"
        id={passwordPanelId}
        aria-labelledby={passwordTabId}
        hidden={tab !== "password"}
      >
        {checkingAuth ? (
            <div className="py-8 text-center text-sm font-bold text-island-bark-muted">
              {t.checkingAuth}
            </div>
          ) : authCheckError ? (
            <div className="space-y-3 rounded-[18px] border-2 border-island-border bg-island-sand/70 p-4 text-center">
              <p className="text-sm font-bold text-island-bark">{t.checkAuthFailed}</p>
              <IslandButton
                type="button"
                variant="sand"
                size="sm"
                onClick={checkPasswordCapability}
              >
                {t.retryBtn}
              </IslandButton>
            </div>
          ) : canChangePassword === false ? (
            <div className="rounded-[18px] border-2 border-island-border bg-island-sand/70 p-4 text-center">
              <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full border-2 border-island-leaf-soft-border bg-island-leaf-soft text-island-leaf">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <p className="font-display text-base font-extrabold text-island-bark">
                {t.googleOnlyTitle}
              </p>
              <p className="mt-1 text-sm font-semibold leading-relaxed text-island-bark-muted">
                {t.googleOnlyDesc}
              </p>
            </div>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-3.5">
              {/* Current Password */}
              <div className="relative">
                <IslandInput
                  label={t.currentPasswordLabel}
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(null);
                  }}
                  autoComplete="current-password"
                  className="pr-11"
                  disabled={savingPassword}
                  required
                />
                <button
                  type="button"
                  disabled={savingPassword}
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? t.hidePasswordAria : t.showPasswordAria}
                  className="absolute right-3 top-[34px] flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                >
                  {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* New Password + 1-row Strength Meter */}
              <div>
                <div className="relative">
                  <IslandInput
                    label={t.newPasswordLabel}
                    type={showNew ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                      if (passwordSuccess) setPasswordSuccess(null);
                    }}
                    autoComplete="new-password"
                    className="pr-11"
                    disabled={savingPassword}
                    required
                  />
                  <button
                    type="button"
                    disabled={savingPassword}
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? t.hidePasswordAria : t.showPasswordAria}
                    className="absolute right-3 top-[34px] flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <PasswordRulesChecklist password={newPassword} />
              </div>

              {/* Confirm New Password */}
              <div className="relative">
                <IslandInput
                  label={t.confirmPasswordLabel}
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (passwordSuccess) setPasswordSuccess(null);
                  }}
                  autoComplete="new-password"
                  className="pr-11"
                  disabled={savingPassword}
                  required
                />
                <button
                  type="button"
                  disabled={savingPassword}
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? t.hidePasswordAria : t.showPasswordAria}
                  className="absolute right-3 top-[34px] flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-island-bark-muted hover:bg-island-sand hover:text-island-bark"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {passwordError ? (
                <div className="rounded-[14px] border-2 border-island-coral-soft-border bg-island-coral-soft px-3.5 py-2.5 text-sm font-bold text-island-coral">
                  {passwordError}
                </div>
              ) : null}

              {passwordSuccess ? (
                <div className="flex items-center gap-2 rounded-[14px] border-2 border-island-leaf-soft-border bg-island-leaf-soft px-3.5 py-2.5 text-sm font-bold text-island-leaf-ink">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              ) : null}

              <div className="pt-1">
                <IslandButton
                  type="submit"
                  variant="honey"
                  size="md"
                  fullWidth
                  disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
                >
                  {savingPassword ? t.updatingPasswordBtn : t.updatePasswordBtn}
                </IslandButton>
              </div>
            </form>
          )}
      </div>
    </IslandModal>
  );
}

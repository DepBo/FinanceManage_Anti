"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/client-api";
import {
  CURRENT_ONBOARDING_GUIDE_VERSION,
  getGuideProgressStorageKey,
} from "@/components/onboarding/onboarding-steps";

export interface OnboardingLedgerState {
  id: string;
  needsOnboarding?: boolean;
  guideCompletedVersion?: number;
}

export function readSavedGuidePage(ledgerId: string, maxPages: number): number {
  try {
    const raw = window.localStorage.getItem(getGuideProgressStorageKey(ledgerId));
    const parsed = Number.parseInt(raw ?? "", 10);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < maxPages) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 0;
}

export function writeSavedGuidePage(ledgerId: string, page: number): void {
  try {
    window.localStorage.setItem(getGuideProgressStorageKey(ledgerId), String(page));
  } catch {
    // ignore storage errors
  }
}

export function clearSavedGuidePage(ledgerId: string): void {
  try {
    window.localStorage.removeItem(getGuideProgressStorageKey(ledgerId));
  } catch {
    // ignore storage errors
  }
}

export function shouldAutoShowGuide(ledger: OnboardingLedgerState | null | undefined): boolean {
  if (!ledger || ledger.needsOnboarding) return false;
  return (ledger.guideCompletedVersion ?? 0) < CURRENT_ONBOARDING_GUIDE_VERSION;
}

export function useOnboarding(params: {
  verified: boolean;
  loadingMe: boolean;
  authPage: boolean;
  ledger: OnboardingLedgerState | null;
  totalPages: number;
  onGuideCompletedLocally: (version: number) => void;
}) {
  const { verified, loadingMe, authPage, ledger, totalPages, onGuideCompletedLocally } = params;
  const ledgerId = ledger?.id ?? null;

  const [editingWelcomeFromGuide, setEditingWelcomeFromGuide] = useState(false);
  const [replayOpen, setReplayOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [dismissedLedgerId, setDismissedLedgerId] = useState<string | null>(null);

  const needsWelcome =
    verified &&
    !loadingMe &&
    !authPage &&
    Boolean(ledger?.needsOnboarding || editingWelcomeFromGuide);

  const autoGuideActive =
    verified &&
    !loadingMe &&
    !authPage &&
    !needsWelcome &&
    shouldAutoShowGuide(ledger) &&
    dismissedLedgerId !== ledgerId;

  const guideOpen = !needsWelcome && (autoGuideActive || replayOpen);
  const isReplay = replayOpen && !autoGuideActive;

  // Reset transient state when switching account / signing out
  useEffect(() => {
    setEditingWelcomeFromGuide(false);
    setReplayOpen(false);
    setDismissedLedgerId(null);
    if (ledgerId && shouldAutoShowGuide(ledger)) {
      setPage(readSavedGuidePage(ledgerId, totalPages));
    } else {
      setPage(0);
    }
    setDirection(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledgerId]);

  // Persist current page while auto-tour is open so closing mid-tour resumes cleanly
  useEffect(() => {
    if (autoGuideActive && ledgerId) {
      writeSavedGuidePage(ledgerId, page);
    }
  }, [autoGuideActive, ledgerId, page]);

  const goToPage = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(totalPages - 1, nextIndex));
      setPage((prev) => {
        if (clamped !== prev) {
          setDirection(clamped < prev ? -1 : 1);
        }
        return clamped;
      });
    },
    [totalPages]
  );

  const goNext = useCallback(() => {
    goToPage(page + 1);
  }, [goToPage, page]);

  const goBack = useCallback(() => {
    goToPage(page - 1);
  }, [goToPage, page]);

  const completeOrSkipGuide = useCallback(() => {
    setReplayOpen(false);
    if (!autoGuideActive || !ledgerId) return;
    setDismissedLedgerId(ledgerId);
    clearSavedGuidePage(ledgerId);
    onGuideCompletedLocally(CURRENT_ONBOARDING_GUIDE_VERSION);
    void apiFetch("/api/v1/me", {
      method: "PATCH",
      body: JSON.stringify({ guideCompletedVersion: CURRENT_ONBOARDING_GUIDE_VERSION }),
    }).catch(() => {
      // Optimistic completion already applied; if offline, server will catch up next time.
    });
  }, [autoGuideActive, ledgerId, onGuideCompletedLocally]);

  const openReplayGuide = useCallback(() => {
    setDirection(1);
    setPage(0);
    setReplayOpen(true);
  }, []);

  const reopenWelcomeFromGuide = useCallback(() => {
    setEditingWelcomeFromGuide(true);
  }, []);

  const finishWelcomeStep = useCallback(() => {
    setEditingWelcomeFromGuide(false);
    setDirection(1);
    setPage(0);
  }, []);

  return {
    needsWelcome,
    editingWelcomeFromGuide,
    guideOpen,
    isReplay,
    page,
    direction,
    goToPage,
    goNext,
    goBack,
    completeOrSkipGuide,
    openReplayGuide,
    reopenWelcomeFromGuide,
    finishWelcomeStep,
  };
}

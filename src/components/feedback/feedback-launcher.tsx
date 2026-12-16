"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { FeedbackMegaphoneSvg } from "@/components/feedback/capa-feedback-art";
import {
  createEmptyFeedbackDraft,
  FeedbackModal,
  type FeedbackSessionDraft,
} from "@/components/feedback/feedback-modal";
import type { Locale } from "@/lib/i18n";

export function FeedbackLauncher({
  open,
  onOpen,
  onClose,
  locale,
  dark,
  accountEmail,
  ledgerKey,
  registerOpenModal,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  locale: Locale;
  dark: boolean;
  accountEmail: string;
  ledgerKey: string;
  registerOpenModal: () => () => void;
}) {
  const pathname = usePathname();
  const draftRef = useRef<FeedbackSessionDraft>(
    createEmptyFeedbackDraft(accountEmail)
  );
  const prevLedgerKeyRef = useRef(ledgerKey);

  // Clear draft & revoke URLs when user signs out or switches accounts
  useEffect(() => {
    if (prevLedgerKeyRef.current !== ledgerKey) {
      prevLedgerKeyRef.current = ledgerKey;
      draftRef.current.photos.forEach((p) => URL.revokeObjectURL(p.url));
      draftRef.current = createEmptyFeedbackDraft(accountEmail);
    }
  }, [ledgerKey, accountEmail]);

  // Cleanup any remaining object URLs on unmount
  useEffect(() => {
    return () => {
      draftRef.current.photos.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, []);

  const hideFloatingBtn =
    open ||
    Boolean(pathname?.startsWith("/admin")) ||
    Boolean(pathname?.startsWith("/auth/"));

  return (
    <>
      {!hideFloatingBtn ? (
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-label={locale === "en" ? "Feedback for Capa" : "Góp ý cho Capa"}
          style={{
            bottom: "max(24px, env(safe-area-inset-bottom))",
          }}
          className={`fixed left-6 z-40 hidden aspect-square w-[60px] cursor-pointer place-content-center justify-items-center gap-0.5 rounded-full border-2 border-[#462D20] bg-[#FFE487] font-black leading-none text-[#462D20] shadow-[2px_3px_0_#462D20,inset_0_2.5px_0_#FFF7BD] transition-transform duration-200 hover:-translate-y-1 hover:-rotate-4 active:translate-y-0.5 md:grid ${
            locale === "en" ? "text-[8.5px]" : "text-[10.5px]"
          }`}
        >
          <FeedbackMegaphoneSvg className="h-[23px] w-[23px]" />
          <span>{locale === "en" ? "FEEDBACK" : "GÓP Ý"}</span>
        </button>
      ) : null}

      <FeedbackModal
        open={open}
        locale={locale}
        dark={dark}
        accountEmail={accountEmail}
        draftRef={draftRef}
        registerOpenModal={registerOpenModal}
        onClose={onClose}
      />
    </>
  );
}

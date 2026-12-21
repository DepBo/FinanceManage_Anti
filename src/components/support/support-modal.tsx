"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Loader2, RefreshCw, X } from "lucide-react";
import {
  CapaTangerineHeader,
  CapaTangerineThanks,
} from "@/components/support/capa-support-art";
import { apiFetch } from "@/lib/client-api";
import {
  buildVietQrPayload,
  deriveSupportMemo,
  formatSupportVnd,
  getSupportBankConfig,
  SUPPORT_DEFAULT_AMOUNT,
  SUPPORT_MAX_AMOUNT,
  SUPPORT_MIN_AMOUNT,
  SUPPORT_TIERS,
} from "@/lib/support";
import type { Locale } from "@/lib/i18n";

interface SupportStatusResponse {
  supportCode: string;
  memo: string;
  isSupporter: boolean;
  supporterSince: string | null;
  totalDonatedVnd: number;
  latestDonation: {
    id: string;
    amount: number;
    paidAt: string;
  } | null;
  webhookReady: boolean;
}

export function SupportModal({
  open,
  locale,
  dark,
  ledgerId,
  registerOpenModal,
  onConfirmed,
  onClose,
}: {
  open: boolean;
  locale: Locale;
  dark: boolean;
  ledgerId: string | null | undefined;
  registerOpenModal: () => () => void;
  onConfirmed?: () => void;
  onClose: () => void;
}) {
  const isEn = locale === "en";
  const bank = useMemo(() => getSupportBankConfig(), []);
  const memo = useMemo(() => deriveSupportMemo(ledgerId), [ledgerId]);

  const [rendered, setRendered] = useState(open);
  const [exiting, setExiting] = useState(false);
  const [amount, setAmount] = useState<number>(SUPPORT_DEFAULT_AMOUNT);
  const [customText, setCustomText] = useState<string>(formatSupportVnd(SUPPORT_DEFAULT_AMOUNT));
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedField, setCopiedField] = useState<"acc" | "memo" | null>(null);
  const [confirmedAmount, setConfirmedAmount] = useState<number | null>(null);
  const [checkingNow, setCheckingNow] = useState(false);

  const closeTimerRef = useRef<number | null>(null);
  const baselineRef = useRef<{ latestId: string | null; totalVnd: number } | null>(null);

  useEffect(() => {
    if (open) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setExiting(false);
      setRendered(true);
      setConfirmedAmount(null);
      baselineRef.current = null;
    } else if (rendered) {
      setExiting(true);
      closeTimerRef.current = window.setTimeout(() => {
        setRendered(false);
        setExiting(false);
        closeTimerRef.current = null;
      }, 190);
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open, rendered]);

  const pollStatus = useCallback(
    async (isManual = false) => {
      if (isManual) setCheckingNow(true);
      try {
        const data = await apiFetch<SupportStatusResponse>("/api/v1/support/status");
        const latestId = data.latestDonation?.id ?? null;
        if (baselineRef.current === null) {
          baselineRef.current = { latestId, totalVnd: data.totalDonatedVnd };
          if (data.isSupporter) onConfirmed?.();
          return;
        }
        const hasNewDonation =
          (latestId !== null && latestId !== baselineRef.current.latestId) ||
          data.totalDonatedVnd > baselineRef.current.totalVnd;
        if (hasNewDonation) {
          const received =
            data.latestDonation?.amount ??
            Math.max(0, data.totalDonatedVnd - baselineRef.current.totalVnd);
          baselineRef.current = { latestId, totalVnd: data.totalDonatedVnd };
          setConfirmedAmount(received > 0 ? received : amount);
          onConfirmed?.();
        }
      } catch {
        // Silent retry on next poll tick
      } finally {
        if (isManual) setCheckingNow(false);
      }
    },
    [amount, onConfirmed]
  );

  // Register support_code on open & poll automatically every 4s until confirmed or closed
  useEffect(() => {
    if (!open || confirmedAmount !== null) return;
    void pollStatus(false);
    const interval = window.setInterval(() => {
      void pollStatus(false);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [open, confirmedAmount, pollStatus]);

  // Lock body scroll & pause heavy Capa timers while open
  useEffect(() => {
    if (!rendered) return;
    const unregister = registerOpenModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      unregister();
    };
  }, [rendered, registerOpenModal]);

  const requestClose = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!rendered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rendered, requestClose]);

  const qrPayload = useMemo(
    () => buildVietQrPayload(amount, memo, bank),
    [amount, memo, bank]
  );

  // Generate crisp PNG VietQR locally (0ms network latency, works 100% offline, never blocked)
  useEffect(() => {
    if (!rendered) return;
    let active = true;
    void QRCode.toDataURL(qrPayload, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#221610", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        // Should never fail on valid EMVCo payload
      });
    return () => {
      active = false;
    };
  }, [rendered, qrPayload]);

  function handleSelectTier(tierAmount: number) {
    setAmount(tierAmount);
    setCustomText(formatSupportVnd(tierAmount));
  }

  function handleCustomInput(raw: string) {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setCustomText("");
      return;
    }
    const parsed = Math.min(SUPPORT_MAX_AMOUNT, parseInt(digits, 10));
    setCustomText(formatSupportVnd(parsed));
    if (parsed >= SUPPORT_MIN_AMOUNT) {
      setAmount(parsed);
    }
  }

  function handleCustomBlur() {
    const digits = customText.replace(/\D/g, "");
    const parsed = digits ? parseInt(digits, 10) : SUPPORT_DEFAULT_AMOUNT;
    const clamped = Math.max(SUPPORT_MIN_AMOUNT, Math.min(SUPPORT_MAX_AMOUNT, parsed));
    setAmount(clamped);
    setCustomText(formatSupportVnd(clamped));
  }

  async function handleCopy(field: "acc" | "memo", value: string) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback for restricted clipboard contexts
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedField(field);
    window.setTimeout(() => {
      setCopiedField((curr) => (curr === field ? null : curr));
    }, 1600);
  }

  function handleSaveQrImage() {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `Capa-VietQR-${amount}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  if (!rendered) return null;

  const submitted = confirmedAmount !== null;
  const formattedAmount = formatSupportVnd(amount);
  const formattedReceived = formatSupportVnd(confirmedAmount ?? amount);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={submitted ? "capa-support-thanks-title" : "capa-support-title"}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      className={`fixed inset-0 z-[55] flex items-center justify-center p-0 sm:p-4 ${
        exiting
          ? "motion-safe:animate-[capaFbFadeOut_190ms_ease-in_forwards]"
          : "motion-safe:animate-[capaFbFadeIn_220ms_ease-out]"
      }`}
      style={{
        backgroundColor: dark ? "rgba(10, 8, 6, 0.66)" : "rgba(17, 44, 49, 0.36)",
      }}
    >
      <div
        className={`relative flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden border-0 bg-[#FFFCF3] text-[#462D20] [contain:layout_paint] sm:h-auto sm:max-h-[92dvh] sm:max-w-[502px] sm:rounded-[28px] sm:border-[2.5px] sm:border-[#462D20] sm:shadow-[0_7px_0_#462D20,0_24px_60px_rgba(0,0,0,0.28)] dark:bg-[#2B241D] dark:text-[#F6EDE0] dark:sm:border-island-border dark:sm:shadow-[0_7px_0_var(--island-border),0_24px_60px_rgba(0,0,0,0.5)] ${
          exiting
            ? "motion-safe:animate-[capaFbSheetOut_190ms_ease-in_forwards]"
            : "motion-safe:animate-[capaFbSheetIn_290ms_cubic-bezier(0.2,0.8,0.24,1)]"
        }`}
      >
        {/* Fixed Header */}
        <div className="flex shrink-0 items-center gap-3.5 border-b-2 border-[#462D20] bg-[#FFF3CF] px-5 pb-3.5 pt-[max(14px,env(safe-area-inset-top))] sm:px-6 dark:border-island-border dark:bg-[#392E20]">
          <CapaTangerineHeader className="h-[58px] w-[62px] shrink-0 -rotate-3" />
          <div className="min-w-0 flex-1">
            <h2
              id="capa-support-title"
              className="font-display text-[21px] font-black leading-tight text-[#462D20] dark:text-[#F6EDE0]"
            >
              {isEn ? "Support Capa Island" : "Nuôi đảo Capa"}
            </h2>
            <p className="mt-0.5 text-[13px] font-bold text-[#7B5E4B] dark:text-[#C7B39C]">
              {isEn
                ? "Help keep the app free & ad-free!"
                : "Tiếp sức giữ app miễn phí & không quảng cáo!"}
            </p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={isEn ? "Close" : "Đóng"}
            className="grid h-[38px] w-[38px] shrink-0 cursor-pointer place-items-center rounded-full border-2 border-[#462D20] bg-[#FFFCF3] text-[#462D20] shadow-[0_2.5px_0_#462D20] transition-transform hover:scale-105 active:translate-y-[1.5px] active:shadow-none dark:border-island-border dark:bg-[#2B241D] dark:text-[#F6EDE0]"
          >
            <X className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3.5 overflow-y-auto px-6 py-7 text-center">
            <CapaTangerineThanks className="h-[112px] w-[132px]" />
            <h3
              id="capa-support-thanks-title"
              className="font-display text-2xl font-black text-[#462D20] dark:text-[#F6EDE0]"
            >
              {isEn ? "Thank you so much! 🍊💛" : "Cảm ơn bạn rất nhiều! 🍊💛"}
            </h3>
            <p className="max-w-[360px] text-sm font-bold leading-relaxed text-[#7B5E4B] dark:text-[#C7B39C]">
              {isEn ? (
                <>
                  Capa received your kind gift of{" "}
                  <strong className="text-[#462D20] dark:text-[#F6EDE0]">
                    {formattedReceived}đ
                  </strong>
                  ! Thanks to you, Capa Island stays smooth, cozy, and completely ad-free.
                </>
              ) : (
                <>
                  Capa đã nhận được tấm lòng{" "}
                  <strong className="text-[#462D20] dark:text-[#F6EDE0]">
                    {formattedReceived}đ
                  </strong>{" "}
                  của bạn! Nhờ có bạn mà hòn đảo Sổ Đảo Capa luôn xanh mát, mượt mà và hoàn toàn không
                  quảng cáo.
                </>
              )}
            </p>

            <div className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#3B8253] bg-[#EAF7EE] px-4 py-3 text-sm font-black text-[#2F6F45] dark:border-[#5BB877] dark:bg-[#5BB877]/15 dark:text-[#7CE09B]">
              <span>⭐</span>
              <span>
                {isEn
                  ? 'Island Supporter badge unlocked!'
                  : 'Đã ghi nhận huy hiệu “Người nuôi đảo”'}
              </span>
            </div>

            <button
              type="button"
              onClick={requestClose}
              className="mt-2 flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-[2.5px] border-[#462D20] bg-[#FFB449] text-[15px] font-black text-[#462D20] shadow-[0_4px_0_#462D20,inset_0_3px_0_#FFD480] transition-transform hover:-translate-y-0.5 hover:bg-[#FFA62E] active:translate-y-[2px]"
            >
              <span>🏝️</span>
              <span>{isEn ? "Back to Capa Island" : "Quay lại Sổ Đảo Capa"}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Scrollable Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              <div className="rounded-2xl border-[1.5px] border-dashed border-[#E5D7C0] bg-[#FFF7E4] px-3.5 py-3 text-[13px] font-bold leading-relaxed text-[#7B5E4B] dark:border-[#4A3B2D] dark:bg-[#332A21] dark:text-[#C7B39C]">
                {isEn ? (
                  <>
                    <strong className="font-black text-[#462D20] dark:text-[#F6EDE0]">
                      Capa Island Ledger
                    </strong>{" "}
                    is lovingly built and cared for by an indie creator. Every voluntary gift helps
                    cover monthly running costs and bring new features to you.
                  </>
                ) : (
                  <>
                    <strong className="font-black text-[#462D20] dark:text-[#F6EDE0]">
                      Sổ Đảo Capa
                    </strong>{" "}
                    được tạo nên và chăm chút bởi một cá nhân duy nhất. Mọi khoản ủng hộ tự nguyện
                    đều góp phần chi trả chi phí duy trì hằng tháng, giữ ứng dụng luôn ổn định và
                    làm thêm nhiều tính năng mới cho bạn.
                  </>
                )}
              </div>

              {/* Tier Selector */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-black text-[#462D20] dark:text-[#F6EDE0]">
                    {isEn ? "Pick a gift for Capa" : "Chọn phần quà cho Capa"}
                  </span>
                  <span className="text-[12px] font-bold text-[#7B5E4B] dark:text-[#C7B39C]">
                    {isEn ? "100% voluntary" : "100% tự nguyện"}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5" role="radiogroup">
                  {SUPPORT_TIERS.map((tier) => {
                    const selected = amount === tier.amount;
                    return (
                      <button
                        key={tier.amount}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleSelectTier(tier.amount)}
                        className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-[18px] px-2 pb-2.5 pt-3.5 text-center transition-all ${
                          selected
                            ? "border-[2.5px] border-[#3B8253] bg-[#EAF7EE] shadow-[0_3px_0_#3B8253] dark:border-[#5BB877] dark:bg-[#5BB877]/15 dark:shadow-[0_3px_0_#5BB877]"
                            : "border-2 border-[#E5D7C0] bg-white hover:-translate-y-0.5 hover:border-[#462D20] dark:border-[#4A3B2D] dark:bg-[#352C23] dark:hover:border-island-border"
                        }`}
                      >
                        {tier.popular ? (
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-[1.5px] border-[#462D20] bg-[#FFE487] px-2 py-0.5 text-[10px] font-black text-[#462D20]">
                            {isEn ? "Popular" : "Phổ biến"}
                          </span>
                        ) : null}
                        <span className="text-2xl leading-none">{tier.emoji}</span>
                        <span className="text-[12px] font-extrabold text-[#7B5E4B] dark:text-[#C7B39C]">
                          {isEn ? tier.labelEn : tier.labelVi}
                        </span>
                        <span
                          className={`text-[15px] font-black ${
                            selected
                              ? "text-[#2F6F45] dark:text-[#7CE09B]"
                              : "text-[#462D20] dark:text-[#F6EDE0]"
                          }`}
                        >
                          {formatSupportVnd(tier.amount)}đ
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Amount */}
              <div className="flex items-center gap-2.5 rounded-2xl border-2 border-[#E5D7C0] bg-white px-3.5 py-2 focus-within:border-[#3B8253] dark:border-[#4A3B2D] dark:bg-[#352C23] dark:focus-within:border-[#5BB877]">
                <label
                  htmlFor="capa-support-custom-amount"
                  className="shrink-0 text-[13px] font-extrabold text-[#7B5E4B] dark:text-[#C7B39C]"
                >
                  {isEn ? "Or enter custom amount" : "Hoặc nhập số tiền tùy tâm"}
                </label>
                <input
                  id="capa-support-custom-amount"
                  type="text"
                  inputMode="numeric"
                  value={customText}
                  onChange={(e) => handleCustomInput(e.target.value)}
                  onBlur={handleCustomBlur}
                  className="min-w-0 flex-1 bg-transparent text-right text-[15px] font-black text-[#462D20] outline-none dark:text-[#F6EDE0]"
                />
                <span className="text-sm font-black text-[#7B5E4B] dark:text-[#C7B39C]">đ</span>
              </div>

              {/* VietQR & Bank Details */}
              <div className="flex flex-wrap items-center gap-4 rounded-[22px] border-2 border-[#462D20] bg-white p-3.5 dark:border-island-border dark:bg-[#352C23]">
                <div className="mx-auto flex w-[156px] shrink-0 flex-col items-center rounded-2xl border-2 border-[#E5D7C0] bg-white p-2.5 text-[#462D20]">
                  <span className="mb-1.5 text-[10.5px] font-black text-[#166534]">
                    ⚡ VietQR 24/7
                  </span>
                  <div className="relative flex h-[132px] w-[132px] items-center justify-center overflow-hidden rounded-lg bg-white">
                    {qrDataUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={qrDataUrl}
                        alt={`VietQR ${bank.bankDisplayName} ${bank.accountNo}`}
                        className="h-[132px] w-[132px] object-contain"
                      />
                    ) : (
                      <div className="h-[120px] w-[120px] animate-pulse rounded-lg bg-[#FFF3CF]" />
                    )}
                  </div>
                  <div className="mt-1.5 w-full rounded-lg bg-[#FFF3CF] py-0.5 text-center text-[12px] font-black text-[#462D20]">
                    {formattedAmount}đ
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveQrImage}
                    className="mt-1.5 inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#462D20]/30 bg-[#FFFCF3] py-1 text-[11px] font-extrabold text-[#462D20] transition-colors hover:bg-[#FFF3CF]"
                  >
                    <Download className="h-3 w-3" />
                    <span>{isEn ? "Save QR" : "Lưu ảnh QR"}</span>
                  </button>
                </div>

                <div className="min-w-[205px] flex-1 space-y-2">
                  <div className="rounded-xl border border-[#E5D7C0] bg-[#FFF7E4] px-2.5 py-1.5 dark:border-[#4A3B2D] dark:bg-[#2B241D]">
                    <div className="text-[10.5px] font-extrabold text-[#7B5E4B] dark:text-[#C7B39C]">
                      {isEn ? "Bank / Wallet" : "Ngân hàng nhận"}
                    </div>
                    <div className="text-[13.5px] font-black text-[#462D20] dark:text-[#F6EDE0]">
                      {bank.bankDisplayName}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5D7C0] bg-[#FFF7E4] px-2.5 py-1.5 dark:border-[#4A3B2D] dark:bg-[#2B241D]">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-extrabold text-[#7B5E4B] dark:text-[#C7B39C]">
                        {isEn ? "Account Number" : "Số tài khoản"}
                      </div>
                      <div className="truncate text-[13.5px] font-black text-[#462D20] dark:text-[#F6EDE0]">
                        {bank.accountNoFormatted}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy("acc", bank.accountNo)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border-[1.5px] px-2.5 py-1 text-[11px] font-black transition-colors ${
                        copiedField === "acc"
                          ? "border-[#3B8253] bg-[#4E9F68] text-white"
                          : "border-[#462D20] bg-white text-[#462D20] hover:bg-[#FFF3CF] dark:border-island-border dark:bg-[#352C23] dark:text-[#F6EDE0]"
                      }`}
                    >
                      {copiedField === "acc" ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>
                        {copiedField === "acc"
                          ? isEn
                            ? "Copied"
                            : "Đã chép"
                          : isEn
                            ? "Copy"
                            : "Sao chép"}
                      </span>
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#E5D7C0] bg-[#FFF7E4] px-2.5 py-1.5 dark:border-[#4A3B2D] dark:bg-[#2B241D]">
                    <div className="text-[10.5px] font-extrabold text-[#7B5E4B] dark:text-[#C7B39C]">
                      {isEn ? "Account Holder" : "Chủ tài khoản"}
                    </div>
                    <div className="text-[13.5px] font-black text-[#462D20] dark:text-[#F6EDE0]">
                      {bank.accountName}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5D7C0] bg-[#FFF7E4] px-2.5 py-1.5 dark:border-[#4A3B2D] dark:bg-[#2B241D]">
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-extrabold text-[#7B5E4B] dark:text-[#C7B39C]">
                        {isEn ? "Transfer Note" : "Nội dung chuyển khoản"}
                      </div>
                      <div className="truncate text-[13.5px] font-black text-[#462D20] dark:text-[#F6EDE0]">
                        {memo}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy("memo", memo)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border-[1.5px] px-2.5 py-1 text-[11px] font-black transition-colors ${
                        copiedField === "memo"
                          ? "border-[#3B8253] bg-[#4E9F68] text-white"
                          : "border-[#462D20] bg-white text-[#462D20] hover:bg-[#FFF3CF] dark:border-island-border dark:bg-[#352C23] dark:text-[#F6EDE0]"
                      }`}
                    >
                      {copiedField === "memo" ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>
                        {copiedField === "memo"
                          ? isEn
                            ? "Copied"
                            : "Đã chép"
                          : isEn
                            ? "Copy"
                            : "Sao chép"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <p className="flex items-start gap-2 text-[12px] font-bold leading-relaxed text-[#7B5E4B] dark:text-[#C7B39C]">
                <span className="shrink-0">💡</span>
                <span>
                  {isEn ? (
                    <>
                      Scan with any banking app or e-wallet — please{" "}
                      <strong className="text-[#462D20] dark:text-[#F6EDE0]">
                        keep the exact transfer note
                      </strong>{" "}
                      so the system automatically confirms your gift within seconds!
                    </>
                  ) : (
                    <>
                      Mở app ngân hàng hoặc ví điện tử bất kỳ để quét mã — vui lòng{" "}
                      <strong className="text-[#462D20] dark:text-[#F6EDE0]">
                        giữ nguyên nội dung chuyển khoản
                      </strong>{" "}
                      để hệ thống tự động xác nhận trong vài giây nhé!
                    </>
                  )}
                </span>
              </p>
            </div>

            {/* Fixed Footer — Automatic Verification Status */}
            <div className="flex shrink-0 flex-col gap-2 border-t-2 border-[#E5D7C0] bg-[#FFFCF3] px-5 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 sm:px-6 dark:border-[#4A3B2D] dark:bg-[#2B241D]">
              <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#3B8253]/40 bg-[#EAF7EE] px-3.5 py-2.5 dark:border-[#5BB877]/40 dark:bg-[#5BB877]/15">
                <div className="flex min-w-0 items-center gap-2 text-[13px] font-extrabold text-[#2F6F45] dark:text-[#7CE09B]">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  <span className="truncate">
                    {isEn
                      ? "Waiting for automatic bank confirmation..."
                      : "Đang tự động chờ nhận chuyển khoản..."}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={checkingNow}
                  onClick={() => void pollStatus(true)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#3B8253] bg-white px-2.5 py-1 text-[11.5px] font-black text-[#2F6F45] transition-colors hover:bg-[#FFF3CF] disabled:opacity-60 dark:border-[#5BB877] dark:bg-[#2B241D] dark:text-[#7CE09B]"
                >
                  <RefreshCw className={`h-3 w-3 ${checkingNow ? "animate-spin" : ""}`} />
                  <span>{isEn ? "Check" : "Kiểm tra"}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={requestClose}
                className="cursor-pointer py-1 text-center text-[12.5px] font-extrabold text-[#7B5E4B] hover:text-[#462D20] hover:underline dark:text-[#C7B39C] dark:hover:text-[#F6EDE0]"
              >
                {isEn ? "Close & return to app" : "Đóng và tiếp tục dùng app"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

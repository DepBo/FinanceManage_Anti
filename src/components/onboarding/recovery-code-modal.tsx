"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, ShieldAlert } from "lucide-react";
import { IslandModal } from "@/components/ui/island-modal";
import { IslandButton } from "@/components/ui/island-button";

interface RecoveryCodeModalProps {
  open: boolean;
  recoveryCode: string;
  mode: "create" | "rotate";
  onConfirmSaved: () => void;
}

export function RecoveryCodeModal({
  open,
  recoveryCode,
  mode,
  onConfirmSaved,
}: RecoveryCodeModalProps) {
  const [copied, setCopied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(recoveryCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <IslandModal
      open={open}
      closable={false}
      title={mode === "create" ? "Lưu mã khôi phục sổ của bạn" : "Mã khôi phục mới đã sẵn sàng"}
      subtitle="Mã này chỉ hiển thị duy nhất một lần ngay lúc này."
    >
      <div className="space-y-4">
        <div className="rounded-[20px] border-2 border-[#F2D086] bg-[#FEF6DF] p-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B87D14]" />
            <p className="text-sm font-semibold leading-relaxed text-island-bark">
              Máy chủ chỉ lưu bản băm bảo mật nên <strong>không thể xem lại mã này</strong> sau khi
              bạn đóng cửa sổ. Hãy lưu lại để mở sổ trên điện thoại hoặc máy khác.
            </p>
          </div>
        </div>

        <div className="rounded-[20px] border-2 border-dashed border-island-border bg-island-sand p-4 text-center">
          <div className="mb-1.5 flex items-center justify-center gap-1.5 text-xs font-bold text-island-bark-muted">
            <KeyRound className="h-4 w-4" />
            <span>Mã khôi phục 16 ký tự</span>
          </div>
          <p
            data-testid="recovery-code-display"
            className="tabular-money select-all break-all text-xl font-extrabold tracking-wider text-island-bark sm:text-2xl"
          >
            {recoveryCode}
          </p>
          <div className="mt-3 flex justify-center">
            <IslandButton variant="sand" size="sm" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-island-leaf-deep" />
                  <span>Đã sao chép</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Sao chép mã</span>
                </>
              )}
            </IslandButton>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-[16px] border-2 border-island-border bg-island-card p-3.5">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[#4E9F68]"
          />
          <span className="text-sm font-bold text-island-bark">
            Tôi đã lưu mã khôi phục này ở nơi an toàn và hiểu hệ thống sẽ không hiển thị lại.
          </span>
        </label>

        <IslandButton
          variant="leaf"
          size="lg"
          fullWidth
          disabled={!confirmed}
          onClick={() => {
            setConfirmed(false);
            onConfirmSaved();
          }}
        >
          Vào sổ chi tiêu
        </IslandButton>
      </div>
    </IslandModal>
  );
}

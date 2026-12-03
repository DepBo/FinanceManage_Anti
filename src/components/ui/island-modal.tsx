"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { X } from "lucide-react";

interface IslandModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose?: () => void;
  closable?: boolean;
  children: ReactNode;
}

export function IslandModal({
  open,
  title,
  subtitle,
  onClose,
  closable = true,
  children,
}: IslandModalProps) {
  useEffect(() => {
    if (!open || !closable || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closable, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#4B382A]/45 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="island-modal-title"
      onClick={closable && onClose ? onClose : undefined}
    >
      <div
        className="w-full max-w-md rounded-[28px] border-2 border-island-border bg-island-card p-6 shadow-[0_8px_0_rgba(75,56,42,0.18)] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="island-modal-title"
              className="font-display text-2xl font-extrabold leading-tight text-island-bark"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-1 text-sm font-medium text-island-bark-muted">{subtitle}</p>
            ) : null}
          </div>
          {closable && onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark hover:bg-[#ECE0C4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}

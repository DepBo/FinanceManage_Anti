"use client";

import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useIslandApp } from "@/components/providers/island-app-provider";
import { getAppMessages } from "@/lib/i18n";

// Portals escape the hidden workspace panel in the DOM.
export const ModalPanelActive = createContext(true);

const openDialogs: HTMLElement[] = [];

function tabStops(dialog: HTMLElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]'
  )).filter((el) =>
    el.tabIndex >= 0 && !el.matches(":disabled") && !el.closest("[inert]") &&
    el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible"
  );
}

interface IslandModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  size?: "md" | "lg";
  onClose?: () => void;
  closable?: boolean;
  children: ReactNode;
}

export function IslandModal({
  open: requestedOpen,
  title,
  subtitle,
  size = "md",
  onClose,
  closable = true,
  children,
}: IslandModalProps) {
  const active = useContext(ModalPanelActive);
  const open = active && requestedOpen;
  const { registerOpenModal, locale } = useIslandApp();
  const t = getAppMessages(locale).common;
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    openDialogs.push(dialog);
    const stops = tabStops(dialog);
    (stops.find((el) => el.hasAttribute("data-modal-autofocus")) ?? stops[0] ?? dialog).focus();

    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.defaultPrevented || openDialogs.at(-1) !== dialog) return;
      const elements = tabStops(dialog);
      const first = elements[0] ?? dialog;
      const last = elements.at(-1) ?? dialog;
      const focused = document.activeElement;
      if (!elements.includes(focused as HTMLElement) || focused === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", trapTab);
    return () => {
      document.removeEventListener("keydown", trapTab);
      const wasTop = openDialogs.at(-1) === dialog;
      openDialogs.splice(openDialogs.indexOf(dialog), 1);
      if (wasTop && previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    return registerOpenModal();
  }, [open, registerOpenModal]);

  useEffect(() => {
    if (!open || !closable || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openDialogs.at(-1) === dialogRef.current) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closable, onClose]);

  if (!open || typeof document === "undefined") return null;

  const widthClass = size === "lg" ? "max-w-2xl" : "max-w-md";

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#231D17]/55 p-3 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      ref={dialogRef}
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={closable && onClose ? onClose : undefined}
    >
      <div
        className={`flex max-h-[min(88dvh,760px)] w-full ${widthClass} flex-col overflow-hidden rounded-[28px] border-2 border-island-border bg-island-card shadow-[0_8px_0_rgba(35,29,23,0.28)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6 sm:pt-6">
          <div>
            <h2
              id={titleId}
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
              aria-label={t.close}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-island-border bg-island-sand text-island-bark hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-island-leaf"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        <div className="island-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

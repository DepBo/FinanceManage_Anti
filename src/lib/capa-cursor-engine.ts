/**
 * Capa Cursor V3 — Imperative Zero-Re-Render Engine
 *
 * Key architectural guarantees:
 * 1. Native OS cursor pipeline via direct explicit-size SVG data URLs (0ms pointer latency, HiDPI sharp).
 * 2. Zero React re-renders during mouse movement, clicks, drag flips, or 48-frame loading animations.
 * 3. Localized 48-frame loading coin animation on a childless busy surface (avoids full-DOM style recalc).
 * 4. Mouse/trackpad only via `(any-hover: hover) and (any-pointer: fine)` + genuine PointerEvent modality.
 */

import {
  CAPA_COIN_CYCLE_MS,
  CAPA_COIN_STEPS,
  DEFAULT_CAPA_CURSOR_SIZE,
  getCapaLoadingCoinFrames,
  getCapaStaticCursors,
  normalizeCapaCursorSize,
  type CapaCursorSize,
} from "@/lib/capa-cursor-art";

export const CURSOR_ENABLED_STORAGE_KEY = "island_finance_cursor_enabled";
export const CURSOR_SIZE_STORAGE_KEY = "island_finance_cursor_size";

export interface CapaCursorSnapshot {
  enabled: boolean;
  size: CapaCursorSize;
  supported: boolean;
}

const SERVER_SNAPSHOT: CapaCursorSnapshot = {
  enabled: true,
  size: DEFAULT_CAPA_CURSOR_SIZE,
  supported: false,
};

function readStoredEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(CURSOR_ENABLED_STORAGE_KEY);
    if (raw === "false" || raw === "0") return false;
    if (raw === "true" || raw === "1") return true;
  } catch {
    // Ignore storage access errors
  }
  return true;
}

function readStoredSize(): CapaCursorSize {
  if (typeof window === "undefined") return DEFAULT_CAPA_CURSOR_SIZE;
  try {
    return normalizeCapaCursorSize(window.localStorage.getItem(CURSOR_SIZE_STORAGE_KEY));
  } catch {
    return DEFAULT_CAPA_CURSOR_SIZE;
  }
}

class CapaCursorEngine {
  private initialized = false;
  private refCount = 0;
  private enabled = true;
  private size: CapaCursorSize = DEFAULT_CAPA_CURSOR_SIZE;
  private supported = false;
  private mouseActive = true;
  private lastPointerType: string = "mouse";
  private snapshot: CapaCursorSnapshot = SERVER_SNAPSHOT;
  private listeners = new Set<() => void>();

  private fineMedia: MediaQueryList | null = null;
  private reducedMedia: MediaQueryList | null = null;

  // Localized busy surface & coin animation state
  private busyCount = 0;
  private busySurface: HTMLDivElement | null = null;
  private busyRafId: number | null = null;
  private busyStartTime = 0;
  private lastCoinFrame = -1;

  // Imperative drag state for future draggable controls (CapaCompanion uses its own CapaController)
  private dragPointerId: number | null = null;
  private dragCleanup: (() => void) | null = null;

  private boundOnMediaChange = () => this.handleMediaChange();
  private boundOnReducedChange = () => this.handleReducedMotionChange();
  private boundOnVisibilityChange = () => this.handleVisibilityChange();
  private boundOnStorage = (e: StorageEvent) => this.handleStorage(e);
  private boundOnPointerDown = (e: PointerEvent) => this.handlePointerModality(e);
  private boundOnPointerOver = (e: PointerEvent) => this.handlePointerModality(e);
  private boundOnClick = (e: MouseEvent) => this.handleClickSparkle(e);

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): CapaCursorSnapshot => {
    return this.snapshot;
  };

  public getServerSnapshot = (): CapaCursorSnapshot => {
    return SERVER_SNAPSHOT;
  };

  private emit(): void {
    this.snapshot = {
      enabled: this.enabled,
      size: this.size,
      supported: this.supported,
    };
    for (const listener of this.listeners) {
      listener();
    }
  }

  public init(): () => void {
    if (typeof window === "undefined") return () => {};
    this.refCount += 1;
    if (!this.initialized) {
      this.initialized = true;
      this.enabled = readStoredEnabled();
      this.size = readStoredSize();
      this.fineMedia = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
      this.reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.supported = this.fineMedia.matches;
      this.mouseActive = this.supported;

      this.fineMedia.addEventListener("change", this.boundOnMediaChange);
      this.reducedMedia.addEventListener("change", this.boundOnReducedChange);
      document.addEventListener("visibilitychange", this.boundOnVisibilityChange);
      window.addEventListener("storage", this.boundOnStorage);
      document.addEventListener("pointerdown", this.boundOnPointerDown, { passive: true, capture: true });
      document.addEventListener("pointerover", this.boundOnPointerOver, { passive: true, capture: true });
      document.addEventListener("click", this.boundOnClick, { passive: true });

      this.applyDomState();
      this.emit();
    }

    return () => {
      this.refCount = Math.max(0, this.refCount - 1);
      if (this.refCount === 0 && this.initialized) {
        this.destroy();
      }
    };
  }

  private destroy(): void {
    this.stopBusyLoop();
    this.removeBusySurface();
    this.endDrag();
    this.fineMedia?.removeEventListener("change", this.boundOnMediaChange);
    this.reducedMedia?.removeEventListener("change", this.boundOnReducedChange);
    document.removeEventListener("visibilitychange", this.boundOnVisibilityChange);
    window.removeEventListener("storage", this.boundOnStorage);
    document.removeEventListener("pointerdown", this.boundOnPointerDown, true);
    document.removeEventListener("pointerover", this.boundOnPointerOver, true);
    document.removeEventListener("click", this.boundOnClick);
    this.clearDomState();
    this.initialized = false;
  }

  public setEnabled(next: boolean): void {
    if (this.enabled === next) return;
    this.enabled = next;
    try {
      window.localStorage.setItem(CURSOR_ENABLED_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
    this.applyDomState();
    this.emit();
  }

  public setSize(next: CapaCursorSize): void {
    const valid = normalizeCapaCursorSize(next);
    if (this.size === valid) return;
    this.size = valid;
    try {
      window.localStorage.setItem(CURSOR_SIZE_STORAGE_KEY, String(valid));
    } catch {
      // Ignore storage errors
    }
    this.applyDomState();
    if (this.busyCount > 0 && this.busySurface) {
      this.lastCoinFrame = -1;
      this.updateBusySurfaceFrame(performance.now());
    }
    this.emit();
  }

  /**
   * Begins a genuinely blocking busy operation with a childless localized surface
   * so the 48-frame spinning coin animates without triggering full-DOM style recalc.
   */
  public beginBusy(): () => void {
    if (typeof window === "undefined") return () => {};
    let released = false;
    this.busyCount += 1;
    if (this.busyCount === 1) {
      this.startBusySurface();
    }
    return () => {
      if (released) return;
      released = true;
      this.endBusy();
    };
  }

  public endBusy(): void {
    if (this.busyCount <= 0) return;
    this.busyCount -= 1;
    if (this.busyCount === 0) {
      this.stopBusyLoop();
      this.removeBusySurface();
    }
  }

  /**
   * Imperative drag direction API for future draggable controls.
   * Attaches a passive pointermove listener ONLY while dragging.
   */
  public beginDrag(pointerId: number): () => void {
    if (typeof window === "undefined" || !this.isActive()) return () => {};
    this.endDrag();
    this.dragPointerId = pointerId;
    const root = document.documentElement;
    let leftward = false;
    root.setAttribute("data-capa-drag", "right");

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== this.dragPointerId) return;
      if (e.movementX && (e.movementX < 0) !== leftward) {
        leftward = e.movementX < 0;
        root.setAttribute("data-capa-drag", leftward ? "left" : "right");
      }
    };
    const onEnd = (e: PointerEvent) => {
      if (e.pointerId === this.dragPointerId) this.endDrag();
    };
    const onBlur = () => this.endDrag();

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onEnd, { passive: true });
    window.addEventListener("pointercancel", onEnd, { passive: true });
    window.addEventListener("blur", onBlur);

    this.dragCleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      window.removeEventListener("blur", onBlur);
      root.removeAttribute("data-capa-drag");
      this.dragPointerId = null;
      this.dragCleanup = null;
    };

    return () => this.endDrag();
  }

  public endDrag(): void {
    this.dragCleanup?.();
  }

  private isActive(): boolean {
    return this.initialized && this.supported && this.enabled && this.mouseActive;
  }

  private isReducedMotion(): boolean {
    return Boolean(this.reducedMedia?.matches);
  }

  private applyDomState(): void {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (!this.isActive()) {
      this.clearDomState();
      this.stopBusyLoop();
      if (this.busySurface) {
        this.busySurface.style.cursor = "wait";
      }
      return;
    }

    const set = getCapaStaticCursors(this.size);
    root.style.setProperty("--capa-c0", set.default);
    root.style.setProperty("--capa-c1", set.pointer);
    root.style.setProperty("--capa-c2", set.text);
    root.style.setProperty("--capa-c3", set.grab);
    root.style.setProperty("--capa-c4", set.grabbingRight);
    root.style.setProperty("--capa-c4-left", set.grabbingLeft);
    root.style.setProperty("--capa-c5", set.loadingFrame0);
    root.setAttribute("data-capa-cursor", "on");

    if (this.busyCount > 0 && this.busySurface) {
      this.startBusyLoop();
    }
  }

  private clearDomState(): void {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.removeAttribute("data-capa-cursor");
    root.removeAttribute("data-capa-drag");
    root.style.removeProperty("--capa-c0");
    root.style.removeProperty("--capa-c1");
    root.style.removeProperty("--capa-c2");
    root.style.removeProperty("--capa-c3");
    root.style.removeProperty("--capa-c4");
    root.style.removeProperty("--capa-c4-left");
    root.style.removeProperty("--capa-c5");
  }

  private handleMediaChange(): void {
    const nextSupported = Boolean(this.fineMedia?.matches);
    if (nextSupported === this.supported) return;
    this.supported = nextSupported;
    this.mouseActive = nextSupported;
    this.applyDomState();
    this.emit();
  }

  private handleReducedMotionChange(): void {
    if (this.busyCount <= 0 || !this.busySurface) return;
    if (this.isReducedMotion()) {
      this.stopBusyLoop();
      this.busySurface.style.cursor = this.isActive()
        ? getCapaStaticCursors(this.size).loadingFrame0
        : "wait";
    } else if (this.isActive()) {
      this.startBusyLoop();
    }
  }

  private handleVisibilityChange(): void {
    if (this.busyCount <= 0 || !this.busySurface) return;
    if (document.hidden) {
      this.stopBusyLoop();
    } else if (this.isActive() && !this.isReducedMotion()) {
      this.startBusyLoop();
    }
  }

  private handleStorage(e: StorageEvent): void {
    if (e.key === CURSOR_ENABLED_STORAGE_KEY) {
      const next = readStoredEnabled();
      if (next !== this.enabled) {
        this.enabled = next;
        this.applyDomState();
        this.emit();
      }
    } else if (e.key === CURSOR_SIZE_STORAGE_KEY) {
      const next = readStoredSize();
      if (next !== this.size) {
        this.size = next;
        this.applyDomState();
        this.emit();
      }
    }
  }

  private handlePointerModality(e: PointerEvent): void {
    this.lastPointerType = e.pointerType || "mouse";
    if (!this.supported) return;
    const isMouse = e.pointerType === "mouse";
    if (isMouse && !this.mouseActive) {
      this.mouseActive = true;
      this.applyDomState();
    } else if (!isMouse && this.mouseActive) {
      this.mouseActive = false;
      this.applyDomState();
    }
  }

  private handleClickSparkle(e: MouseEvent): void {
    if (
      !this.isActive() ||
      !e.detail ||
      this.lastPointerType !== "mouse" ||
      this.isReducedMotion()
    ) {
      return;
    }
    const target = e.target as Element | null;
    if (target?.closest(".capa-pet")) return;

    for (let j = 0; j < 4; j += 1) {
      const p = document.createElement("i");
      p.className = "capa-cursor-sparkle";
      p.setAttribute("aria-hidden", "true");
      p.textContent = "✦";
      p.style.left = `${e.clientX - 8}px`;
      p.style.top = `${e.clientY - 15}px`;
      document.body.append(p);
      const anim = p.animate(
        [
          { opacity: 1 },
          { transform: `rotate(${45 + j * 90}deg) translateY(-32px) scale(.3)`, opacity: 0 },
        ],
        350
      );
      anim.onfinish = () => p.remove();
      anim.oncancel = () => p.remove();
    }
  }

  private startBusySurface(): void {
    if (typeof document === "undefined") return;
    if (!this.busySurface) {
      const el = document.createElement("div");
      el.className = "capa-busy-surface";
      el.setAttribute("aria-hidden", "true");
      document.body.append(el);
      this.busySurface = el;
    }
    if (!this.isActive()) {
      this.busySurface.style.cursor = "wait";
      return;
    }
    if (this.isReducedMotion()) {
      this.busySurface.style.cursor = getCapaStaticCursors(this.size).loadingFrame0;
      return;
    }
    this.startBusyLoop();
  }

  private startBusyLoop(): void {
    if (this.busyRafId !== null || !this.busySurface || !this.isActive() || this.isReducedMotion()) {
      return;
    }
    this.busyStartTime = performance.now();
    this.lastCoinFrame = -1;
    const tick = (now: number) => {
      if (this.busyCount <= 0 || !this.busySurface || !this.isActive() || document.hidden || this.isReducedMotion()) {
        this.busyRafId = null;
        return;
      }
      this.updateBusySurfaceFrame(now);
      this.busyRafId = window.requestAnimationFrame(tick);
    };
    this.busyRafId = window.requestAnimationFrame(tick);
  }

  private updateBusySurfaceFrame(now: number): void {
    if (!this.busySurface) return;
    const frames = getCapaLoadingCoinFrames(this.size);
    const frame = Math.floor(((now - this.busyStartTime) * CAPA_COIN_STEPS) / CAPA_COIN_CYCLE_MS) % CAPA_COIN_STEPS;
    if (frame !== this.lastCoinFrame) {
      this.lastCoinFrame = frame;
      this.busySurface.style.cursor = frames[frame];
    }
  }

  private stopBusyLoop(): void {
    if (this.busyRafId !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(this.busyRafId);
      this.busyRafId = null;
    }
  }

  private removeBusySurface(): void {
    if (this.busySurface) {
      this.busySurface.remove();
      this.busySurface = null;
    }
    this.lastCoinFrame = -1;
  }
}

export const capaCursorEngine = new CapaCursorEngine();

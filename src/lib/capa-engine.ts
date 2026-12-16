import { getAppMessages, type Locale } from "@/lib/i18n";
import { CAPA_QUOTE_EVENT, type CapaEvent } from "@/lib/capa-events";
import { CapaSpeech } from "@/lib/capa-speech";
import type { CapaQuoteContext } from "@/lib/capa-quotes";
import {
  CAPA_WRITING_DELAYS,
  CAPA_WRITING_IDLE_DEBOUNCE_MS,
  CAPA_WRITING_ORDER,
  getWritingFrameTransform,
  isEditableTypingTarget,
} from "@/lib/capa-writing";
import {
  ATLAS_FRAMES,
  CAPA_SIZE_LIMITS,
  CAPA_SIZE_STORAGE_KEY,
  CAPA_STATE_LABELS,
  CAPA_STATE_POSES,
  HAPPY_BLINK_SEQUENCE,
  MILD_BLINK_SEQUENCE,
  WORRIED_BLINK_SEQUENCE,
  EMPTY_BLINK_SEQUENCE,
  JUMP_SEQUENCE,
  clamp,
  clampDragOffset,
  clampPetSize,
  computeBubblePosition,
  getCapaStateForPercent,
  type CapaMoodState,
  type CapaPoseId,
} from "@/lib/capa-state";

export interface CapaElements {
  anchor: HTMLElement;
  pet: HTMLButtonElement;
  sprite: HTMLElement;
  spriteFlip: HTMLElement;
  atlas96: HTMLImageElement;
  atlas288: HTMLImageElement;
  atlasWriting: HTMLImageElement;
  shadow: HTMLElement;
  hearts: HTMLElement;
  speech: HTMLElement;
  speechClose: HTMLButtonElement;
  contextMenu: HTMLElement;
  menuResizeBtn: HTMLButtonElement;
  menuHideBtn: HTMLButtonElement;
  sizeDialog: HTMLDialogElement;
  sizeRange: HTMLInputElement;
  sizeValue: HTMLOutputElement;
  sizeReset: HTMLButtonElement;
  sizeClose: HTMLButtonElement;
}

export interface CapaControllerOptions {
  elements: CapaElements;
  initialPercent: number;
  initialPaused: boolean;
  initialLocale?: Locale;
  onHide: () => void;
}

interface DragGesture {
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  startOffset: { x: number; y: number };
  viewport: { width: number; height: number };
  baseRect: { left: number; top: number; width: number; height: number };
  moved: boolean;
}

export class CapaController {
  private readonly el: CapaElements;
  private readonly onHide: () => void;
  private readonly motionQuery: MediaQueryList;
  private readonly cleanups: Array<() => void> = [];

  private ready = false;
  private paused = false;
  private locale: Locale = "vi";
  private baseState: CapaMoodState = "happy";
  private busy = false;
  private writing = false;
  private dragging = false;
  private hoverInside = false;
  private contextMenuOpen = false;
  private sizeDialogOpen = false;
  private sizeCloseSuppressionUntil = 0;
  private suppressClickUntil = 0;

  private actionVersion = 0;
  private loveVersion = 0;
  private idleTimer: number | null = null;
  private writingFrameTimer: number | null = null;
  private writingStopTimer: number | null = null;
  private writingStepIndex = 0;
  private jumpFallbackTimer: number | null = null;
  private heartTimer: number | null = null;
  private walkStopTimer: number | null = null;
  private posRaf = 0;

  private heartAnim: Animation | null = null;
  private readonly speech: CapaSpeech;
  private readonly message: HTMLElement;
  private speechAnim: Animation | null = null;
  private speechTimer: number | null = null;
  private speechRaf = 0;
  private bubbleSize: { width: number; height: number } | null = null;

  private gesture: DragGesture | null = null;
  private offset = { x: 0, y: 0 };
  private facing: "front" | "left" | "right" = "front";
  private walkStart = 0;
  private lastTouch: { time: number; x: number; y: number } | null = null;
  private lastTouchLove = -1000;
  private petSize: number = CAPA_SIZE_LIMITS.default;
  private activeSheet: "96" | "288" | null = null;
  private activePose: CapaPoseId | null = null;
  private destroyed = false;

  constructor(options: CapaControllerOptions) {
    this.el = options.elements;
    this.onHide = options.onHide;
    this.baseState = getCapaStateForPercent(options.initialPercent);
    this.paused = options.initialPaused;
    this.locale = options.initialLocale ?? "vi";
    this.message = this.el.speech.querySelector<HTMLElement>(".capa-speech-message")!;
    this.speech = new CapaSpeech(this.locale, text => this.showSpeechMessage(text), () => this.hideSpeechVisual());
    this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    this.loadStoredSize();
    this.applySizeStyles(this.petSize);
    this.bindEvents();
    this.bootstrapImages();
  }

  private reduced(): boolean {
    return this.motionQuery.matches;
  }

  private on<K extends keyof HTMLElementEventMap>(
    target: EventTarget,
    type: K | string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions
  ) {
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  private loadStoredSize() {
    try {
      const saved = window.localStorage.getItem(CAPA_SIZE_STORAGE_KEY);
      if (saved !== null && saved.trim() !== "") {
        this.petSize = clampPetSize(saved);
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveStoredSize(size: number) {
    try {
      window.localStorage.setItem(CAPA_SIZE_STORAGE_KEY, String(size));
      window.dispatchEvent(new CustomEvent("capa:pet-size", { detail: size }));
    } catch {
      // ignore storage errors
    }
  }

  private bootstrapImages() {
    const primarySheet =
      this.baseState === "happy" ? this.el.atlas96 : this.el.atlas288;
    const secondarySheet =
      this.baseState === "happy" ? this.el.atlas288 : this.el.atlas96;

    primarySheet
      .decode()
      .catch(() => undefined)
      .finally(() => {
        if (this.destroyed) return;
        this.ready = true;
        this.el.pet.disabled = false;
        this.el.pet.dataset.ready = "true";
        this.restoreIdle();

        // Decode secondary & writing sheets quietly during idle time
        const decodeSecondary = () => {
          if (!this.destroyed) {
            void secondarySheet.decode().catch(() => undefined);
            void this.el.atlasWriting.decode().catch(() => undefined);
          }
        };
        if (typeof window.requestIdleCallback === "function") {
          window.requestIdleCallback(decodeSecondary);
        } else {
          globalThis.setTimeout(decodeSecondary, 300);
        }
      });
  }

  private setFrame(pose: CapaPoseId, displayState: CapaMoodState) {
    if (this.activePose === pose && this.el.pet.dataset.displayState === displayState) {
      return;
    }
    const spec = ATLAS_FRAMES[pose];
    this.activePose = pose;

    if (this.activeSheet !== spec.sheet) {
      this.activeSheet = spec.sheet;
      this.el.atlasWriting.style.visibility = "hidden";
      this.el.atlas96.style.visibility =
        spec.sheet === "96" ? "visible" : "hidden";
      this.el.atlas288.style.visibility =
        spec.sheet === "288" ? "visible" : "hidden";
    }

    const targetImg =
      spec.sheet === "96" ? this.el.atlas96 : this.el.atlas288;
    const tx = -(spec.col * (100 / spec.cols));
    const ty = -(spec.row * (100 / spec.rows));
    targetImg.style.transform = `translate3d(${tx}%, ${ty}%, 0)`;

    this.el.pet.dataset.pose = pose;
    this.el.pet.dataset.displayState = displayState;
    const stateLabel =
      getAppMessages(this.locale).capa.stateLabels[displayState] ??
      CAPA_STATE_LABELS[displayState];
    this.el.atlas96.alt = `Capa ${stateLabel}`;
  }

  private setFacing(dir: "front" | "left" | "right") {
    if (this.facing === dir) return;
    this.facing = dir;
    this.el.pet.dataset.facing = dir;
    this.el.spriteFlip.style.transform =
      dir === "left" ? "scaleX(-1)" : "none";
  }

  private clearWritingTimers() {
    if (this.writingFrameTimer !== null) {
      window.clearTimeout(this.writingFrameTimer);
      this.writingFrameTimer = null;
    }
    if (this.writingStopTimer !== null) {
      window.clearTimeout(this.writingStopTimer);
      this.writingStopTimer = null;
    }
  }

  private stopWriting(restore = true) {
    this.clearWritingTimers();
    if (!this.writing) return;
    this.writing = false;
    this.el.atlasWriting.style.visibility = "hidden";
    this.activeSheet = null;
    this.activePose = null;
    if (restore && this.ready && !this.dragging && !this.destroyed) {
      this.restoreIdle();
    }
  }

  private runWritingStep() {
    if (!this.writing || this.destroyed || document.hidden) return;
    const frameIndex = CAPA_WRITING_ORDER[this.writingStepIndex];
    const delayMs = CAPA_WRITING_DELAYS[this.writingStepIndex];
    this.el.atlasWriting.style.transform = getWritingFrameTransform(frameIndex);
    this.writingStepIndex = (this.writingStepIndex + 1) % CAPA_WRITING_ORDER.length;
    this.writingFrameTimer = window.setTimeout(() => {
      this.runWritingStep();
    }, delayMs);
  }

  private notifyTyping() {
    if (
      !this.ready ||
      this.destroyed ||
      this.dragging ||
      this.contextMenuOpen ||
      this.sizeDialogOpen ||
      document.hidden
    ) {
      return;
    }

    if (this.writingStopTimer !== null) {
      window.clearTimeout(this.writingStopTimer);
    }
    this.writingStopTimer = window.setTimeout(() => {
      this.writingStopTimer = null;
      this.stopWriting(true);
    }, CAPA_WRITING_IDLE_DEBOUNCE_MS);

    if (this.writing) return;

    this.cancelJump();
    this.stopIdle();
    this.writing = true;
    this.syncSpeechForIdle();
    this.writingStepIndex = 0;
    this.el.pet.dataset.mode = "writing";
    this.setFacing("front");
    this.activeSheet = null;
    this.activePose = null;
    this.el.atlas96.style.visibility = "hidden";
    this.el.atlas288.style.visibility = "hidden";
    this.el.atlasWriting.style.visibility = "visible";

    if (this.reduced()) {
      this.el.atlasWriting.style.transform = getWritingFrameTransform(0);
      return;
    }
    this.runWritingStep();
  }

  private stopIdle() {
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  private scheduleBlink() {
    this.stopIdle();
    if (
      !this.ready ||
      document.hidden ||
      this.busy ||
      this.writing ||
      this.dragging ||
      this.sizeDialogOpen ||
      this.contextMenuOpen ||
      this.reduced()
    ) {
      return;
    }
    const delay =
      this.baseState === "happy" || this.baseState === "mild" ? 3200 : 3600;
    this.idleTimer = window.setTimeout(() => {
      if (this.busy || this.dragging || this.writing) return;
      this.runBlinkStep(0);
    }, delay);
  }

  private runBlinkStep(index: number) {
    if (this.busy || this.dragging || this.writing) {
      return;
    }
    const state = this.baseState;
    const sequence = state === "empty"
      ? EMPTY_BLINK_SEQUENCE
      : state === "worried"
      ? WORRIED_BLINK_SEQUENCE
      : state === "mild" ? MILD_BLINK_SEQUENCE : HAPPY_BLINK_SEQUENCE;
    if (index >= sequence.length) {
      this.setFrame(CAPA_STATE_POSES[state].normal, state);
      this.scheduleBlink();
      return;
    }
    const [pose, ms] = sequence[index];
    this.setFrame(pose, state);
    this.idleTimer = window.setTimeout(() => {
      this.runBlinkStep(index + 1);
    }, ms);
  }

  private syncSpeechForIdle() {
    this.speech.setActive(
      this.ready && !this.destroyed && !this.paused && !this.writing &&
      !this.dragging && !this.contextMenuOpen && !this.sizeDialogOpen && !document.hidden
    );
  }

  private hideSpeechVisual() {
    if (this.speechRaf) window.cancelAnimationFrame(this.speechRaf);
    if (this.speechTimer !== null) window.clearTimeout(this.speechTimer);
    this.speechRaf = 0;
    this.speechTimer = null;
    this.speechAnim?.cancel();
    this.speechAnim = null;
    this.bubbleSize = null;
    this.el.speech.hidden = true;
    this.message.textContent = "";
  }

  private placeBubble(
    pet: { left: number; top: number; width: number; height: number },
    viewport: { width: number; height: number },
    dx = 0, dy = 0,
  ) {
    if (!this.bubbleSize) return;
    // Anchor to the stable button, independent of the sprite's WAAPI jump.
    const pos = computeBubblePosition({
      left: pet.left + dx,
      top: pet.top + dy + pet.height * 0.10,
      width: pet.width,
      height: pet.height * 0.85,
    }, this.bubbleSize, viewport);
    const bubble = this.el.speech;
    bubble.style.transform = `translate3d(${pos.left}px, ${pos.top}px, 0)`;
    bubble.style.setProperty("--tail-x", `${pos.tailX}px`);
    bubble.dataset.side = pos.side;
  }

  private measureSpeech() {
    if (this.speechRaf || this.el.speech.hidden) return;
    this.speechRaf = window.requestAnimationFrame(() => {
      this.speechRaf = 0;
      const bubble = this.el.speech;
      this.bubbleSize = bubble.getBoundingClientRect();
      const g = this.gesture;
      if (g?.moved) {
        this.placeBubble(g.baseRect, g.viewport, this.offset.x, this.offset.y);
      } else {
        this.placeBubble(this.el.pet.getBoundingClientRect(), this.viewport());
      }
      bubble.style.visibility = "visible";
    });
  }

  public showSpeechMessage(text: string) {
    if (!this.ready || this.destroyed || this.paused || this.writing || document.hidden ||
        this.contextMenuOpen || this.sizeDialogOpen) return;
    const bubble = this.el.speech;
    if (!bubble.hidden && this.message.textContent === text) return;
    const entering = bubble.hidden;
    if (entering) bubble.style.visibility = "hidden";
    this.message.textContent = text;
    bubble.hidden = false;
    this.measureSpeech();
    this.speechAnim?.cancel();
    if (!this.reduced()) {
      this.speechAnim = bubble.animate([
        { opacity: entering ? 0 : 1 },
        { opacity: 1, offset: 0.03 },
        { opacity: 1, offset: 0.96 },
        { opacity: 0 },
      ], { duration: 6500 });
    }
    if (this.speechTimer !== null) window.clearTimeout(this.speechTimer);
    this.speechTimer = window.setTimeout(() => this.hideSpeechVisual(), 6500);
  }

  private viewport() {
    return {
      width: Math.min(window.innerWidth, document.documentElement.clientWidth || window.innerWidth),
      height: window.innerHeight,
    };
  }

  private restoreIdle() {
    this.busy = false;
    this.el.pet.dataset.mode = "idle";
    this.setFacing("front");
    const poses = CAPA_STATE_POSES[this.baseState];
    this.setFrame(poses.normal, this.baseState);
    this.scheduleBlink();
    this.syncSpeechForIdle();
  }

  private cancelJump() {
    this.actionVersion++;
    if (this.jumpFallbackTimer !== null) {
      window.clearTimeout(this.jumpFallbackTimer);
      this.jumpFallbackTimer = null;
    }
    this.el.sprite.getAnimations().forEach((a) => a.cancel());
    this.el.shadow.getAnimations().forEach((a) => a.cancel());
    this.el.atlas96.getAnimations().forEach((a) => a.cancel());
    this.busy = false;
  }

  private finishJump(version: number) {
    if (version !== this.actionVersion || this.dragging || this.destroyed) {
      return;
    }
    if (this.jumpFallbackTimer !== null) {
      window.clearTimeout(this.jumpFallbackTimer);
      this.jumpFallbackTimer = null;
    }
    this.restoreIdle();
  }

  private jump() {
    if (
      !this.ready ||
      this.busy ||
      this.writing ||
      this.dragging ||
      this.contextMenuOpen ||
      this.sizeDialogOpen ||
      performance.now() < this.sizeCloseSuppressionUntil ||
      performance.now() < this.suppressClickUntil
    ) {
      return;
    }

    this.cancelJump();
    this.stopIdle();
    this.busy = true;
    const version = this.actionVersion;
    this.el.pet.dataset.mode = "jumping";
    this.setFacing("front");

    if (this.reduced()) {
      this.setFrame("happy_blink", "happy");
      this.jumpFallbackTimer = window.setTimeout(
        () => this.finishJump(version),
        700
      );
      return;
    }

    // Ensure 96px sheet is visible during jump
    this.activeSheet = "96";
    this.activePose = null;
    this.el.atlas288.style.visibility = "hidden";
    this.el.atlas96.style.visibility = "visible";
    this.el.pet.dataset.displayState = "happy";

    const unit = 168 / 128;
    const total = JUMP_SEQUENCE.reduce((sum, s) => sum + s[2], 0);
    let elapsed = 0;

    const spriteKeys: Keyframe[] = [];
    const atlasKeys: Keyframe[] = [];

    for (const [rise, pose, ms] of JUMP_SEQUENCE) {
      const offset = elapsed / total;
      const spec = ATLAS_FRAMES[pose];
      const tx = -(spec.col * (100 / spec.cols));
      spriteKeys.push({
        transform: `translate3d(0, ${(-rise * unit).toFixed(2)}px, 0)`,
        offset,
        easing: "steps(1, end)",
      });
      atlasKeys.push({
        transform: `translate3d(${tx}%, 0, 0)`,
        offset,
        easing: "steps(1, end)",
      });
      elapsed += ms;
    }
    spriteKeys.push({ transform: "translate3d(0, 0, 0)", offset: 1 });
    atlasKeys.push({ transform: "translate3d(0%, 0, 0)", offset: 1 });

    const anim = this.el.sprite.animate(spriteKeys, {
      duration: total,
      fill: "none",
    });
    this.el.atlas96.animate(atlasKeys, { duration: total, fill: "none" });
    this.el.shadow.animate(
      [
        { transform: "scaleX(1)", opacity: 1 },
        { transform: "scaleX(.6)", opacity: 0.5, offset: 0.32 },
        { transform: "scaleX(1.1)", opacity: 1, offset: 0.7 },
        { transform: "scaleX(1)", opacity: 1 },
      ],
      { duration: total, fill: "none" }
    );

    anim.finished
      .then(() => this.finishJump(version))
      .catch(() => undefined);
  }

  private clearHearts() {
    this.loveVersion++;
    if (this.heartAnim) {
      this.heartAnim.cancel();
      this.heartAnim = null;
    }
    if (this.heartTimer !== null) {
      window.clearTimeout(this.heartTimer);
      this.heartTimer = null;
    }
    this.el.hearts.style.visibility = "hidden";
  }

  private love() {
    if (
      !this.ready ||
      this.dragging ||
      this.contextMenuOpen ||
      this.sizeDialogOpen ||
      performance.now() < this.suppressClickUntil
    ) {
      return;
    }
    this.clearHearts();
    const version = this.loveVersion;
    this.el.hearts.style.visibility = "visible";

    const done = () => {
      if (version !== this.loveVersion || this.destroyed) return;
      this.heartAnim = null;
      this.heartTimer = null;
      this.el.hearts.style.visibility = "hidden";
    };

    if (this.reduced()) {
      this.heartTimer = window.setTimeout(done, 1100);
      return;
    }

    this.heartAnim = this.el.hearts.animate(
      [
        { opacity: 0, transform: "translateY(3px) scale(.6)", offset: 0 },
        { opacity: 1, transform: "translateY(0) scale(1.08)", offset: 0.14 },
        { opacity: 1, transform: "translateY(-3px) scale(1)", offset: 0.28 },
        { opacity: 1, transform: "translateY(-8px) scale(1)", offset: 0.65 },
        { opacity: 0, transform: "translateY(-20px) scale(.95)", offset: 1 },
      ],
      { duration: 1350, easing: "ease-out", fill: "none" }
    );
    this.heartAnim.finished.then(done).catch(() => undefined);
  }

  private applyPosition = () => {
    this.posRaf = 0;
    this.el.anchor.style.setProperty("--drag-x", `${Math.round(this.offset.x)}px`);
    this.el.anchor.style.setProperty("--drag-y", `${Math.round(this.offset.y)}px`);
    const g = this.gesture;
    if (g?.moved && this.bubbleSize && !this.speechRaf) {
      this.placeBubble(g.baseRect, g.viewport, this.offset.x, this.offset.y);
    }
  };

  private schedulePosition() {
    if (!this.posRaf) {
      this.posRaf = window.requestAnimationFrame(this.applyPosition);
    }
  }

  private startDrag() {
    this.dragging = true;
    this.lastTouch = null;
    this.closeContextMenu();
    this.cancelJump();
    this.stopWriting(false);
    this.stopIdle();
    this.clearHearts();
    this.syncSpeechForIdle();
    this.speech.drag("drag_start");
    this.el.pet.dataset.mode = "dragging";
    this.el.pet.dataset.dragDir = this.facing === "left" ? "left" : "right";
    this.setFacing(this.facing === "left" ? "left" : "right");
    this.walkStart = performance.now();
    this.setFrame("walk_a", "happy");
  }

  private endDrag(dropped = false) {
    if (this.walkStopTimer !== null) {
      window.clearTimeout(this.walkStopTimer);
      this.walkStopTimer = null;
    }
    this.dragging = false;
    if (dropped) this.speech.drag("drag_drop");
    else this.hideSpeechVisual();
    delete this.el.pet.dataset.dragDir;
    if (this.posRaf) {
      window.cancelAnimationFrame(this.posRaf);
      this.applyPosition();
    }
    this.suppressClickUntil = performance.now() + 350;
    this.hoverInside = this.el.pet.matches(":hover");
    this.restoreIdle();
  }

  private openContextMenu(clientX: number, clientY: number) {
    if (!this.ready || this.sizeDialogOpen) return;
    this.contextMenuOpen = true;
    this.stopAll();
    this.hideSpeechVisual();

    const menu = this.el.contextMenu;
    menu.hidden = false;
    const rect = menu.getBoundingClientRect();
    const vw = Math.min(
      window.innerWidth,
      document.documentElement.clientWidth || window.innerWidth
    );
    const left = clamp(clientX, 12, vw - rect.width - 12);
    const top = clamp(clientY, 12, window.innerHeight - rect.height - 12);
    menu.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    this.el.menuResizeBtn.focus({ preventScroll: true });
  }

  private closeContextMenu() {
    if (!this.contextMenuOpen) return;
    this.contextMenuOpen = false;
    this.el.contextMenu.hidden = true;
    if (!this.sizeDialogOpen && this.ready) {
      this.restoreIdle();
    }
  }

  private applySizeStyles(size: number) {
    this.el.anchor.style.setProperty("--capa-scale", String(size / CAPA_SIZE_LIMITS.default));
    this.el.pet.dataset.petSize = String(size);
    this.el.sizeRange.value = String(size);
    this.el.sizeValue.value = `${size} px`;
    this.el.sizeValue.textContent = `${size} px`;
    const pct =
      ((size - CAPA_SIZE_LIMITS.min) /
        (CAPA_SIZE_LIMITS.max - CAPA_SIZE_LIMITS.min)) *
      100;
    this.el.sizeRange.style.setProperty("--range-fill", `${pct}%`);
    this.el.sizeReset.disabled = size === CAPA_SIZE_LIMITS.default;
  }

  private clampOffsetToViewport() {
    const r = this.el.pet.getBoundingClientRect();
    const baseRect = {
      left: r.left - this.offset.x,
      top: r.top - this.offset.y,
      width: r.width,
      height: r.height,
    };
    const vw = Math.min(
      window.innerWidth,
      document.documentElement.clientWidth || window.innerWidth
    );
    this.offset = clampDragOffset(this.offset, baseRect, {
      width: vw,
      height: window.innerHeight,
    });
    this.applyPosition();
  }

  private openSizeDialog() {
    if (!this.ready || this.el.sizeDialog.open) return;
    this.contextMenuOpen = false;
    this.el.contextMenu.hidden = true;
    this.sizeDialogOpen = true;
    this.lastTouch = null;
    this.stopAll();
    this.hideSpeechVisual();
    this.hoverInside = true;
    this.el.sizeDialog.showModal();
    this.el.sizeRange.focus({ preventScroll: true });
  }

  private setPetSize(rawValue: unknown, save: boolean) {
    const nextSize = clampPetSize(rawValue);
    this.petSize = nextSize;
    this.applySizeStyles(nextSize);
    if (save) {
      this.saveStoredSize(nextSize);
    }
  }

  private stopAll() {
    this.syncSpeechForIdle();
    const g = this.gesture;
    this.gesture = null;
    if (g && this.el.pet.hasPointerCapture(g.id)) {
      this.el.pet.releasePointerCapture(g.id);
    }
    this.cancelJump();
    this.stopWriting(false);
    this.stopIdle();
    this.clearHearts();
    if (this.dragging) {
      this.endDrag();
    } else if (this.ready) {
      this.restoreIdle();
    }
    if (document.hidden) {
      this.stopIdle();
    }
  }

  public setQuoteContext(context: CapaQuoteContext) {
    this.speech.setContext(context);
  }

  public setLocale(locale: Locale) {
    if (this.locale === locale) return;
    this.locale = locale;
    this.speech.setLocale(locale);
    const stateLabel =
      getAppMessages(this.locale).capa.stateLabels[this.baseState] ??
      CAPA_STATE_LABELS[this.baseState];
    this.el.atlas96.alt = `Capa ${stateLabel}`;
  }

  public setSpentPercent(percent: number) {
    const nextState = getCapaStateForPercent(percent);
    if (nextState === this.baseState) return;
    this.baseState = nextState;
    this.el.pet.dataset.baseState = nextState;
    if (this.ready && !this.dragging && !this.busy && !this.writing) {
      this.restoreIdle();
    }
  }

  public setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.closeContextMenu();
      if (this.gesture) this.stopAll();
    }
    this.syncSpeechForIdle();
  }

  private bindEvents() {
    const {
      pet,
      speechClose,
      contextMenu,
      menuResizeBtn,
      menuHideBtn,
      sizeDialog,
      sizeRange,
      sizeReset,
      sizeClose,
    } = this.el;

    this.on(window, CAPA_QUOTE_EVENT, (ev) => {
      this.speech.onEvent((ev as CustomEvent<CapaEvent>).detail);
    });
    for (const event of ["pointerdown", "pointermove", "keydown", "wheel", "scroll"]) {
      this.on(document, event, this.speech.activity, { capture: true, passive: true });
    }

    this.on(pet, "pointerdown", (ev) => {
      const e = ev as PointerEvent;
      if (e.button === 0) {
        // Prevent mouse/touch clicks from focusing the pet button (avoids yellow focus ring & keeps modal input focus)
        e.preventDefault();
      }
      if (
        !this.ready ||
        this.paused ||
        this.sizeDialogOpen ||
        e.button !== 0 ||
        this.gesture
      ) {
        return;
      }
      this.closeContextMenu();
      const r = pet.getBoundingClientRect();
      this.gesture = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        startOffset: { ...this.offset },
        viewport: this.viewport(),
        baseRect: {
          left: r.left - this.offset.x,
          top: r.top - this.offset.y,
          width: r.width,
          height: r.height,
        },
        moved: false,
      };
      pet.setPointerCapture(e.pointerId);
    });

    this.on(pet, "pointermove", (ev) => {
      const e = ev as PointerEvent;
      const g = this.gesture;
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!g.moved && Math.hypot(dx, dy) < 6) return;
      if (!g.moved) {
        g.moved = true;
        this.startDrag();
      }
      const horizontal = e.clientX - g.lastX;
      if (horizontal !== 0) {
        const nextDir = horizontal < 0 ? "left" : "right";
        if (this.el.pet.dataset.dragDir !== nextDir) {
          this.el.pet.dataset.dragDir = nextDir;
        }
      }
      if (Math.abs(horizontal) > 1) {
        this.setFacing(horizontal > 0 ? "right" : "left");
      }
      g.lastX = e.clientX;

      const next = clampDragOffset(
        { x: g.startOffset.x + dx, y: g.startOffset.y + dy },
        g.baseRect,
        g.viewport
      );
      if (next.x !== this.offset.x || next.y !== this.offset.y) {
        this.offset = next;
        this.schedulePosition();
        if (!this.reduced()) {
          const walkPose: CapaPoseId =
            Math.floor((performance.now() - this.walkStart) / 140) % 2
              ? "walk_b"
              : "walk_a";
          this.setFrame(walkPose, "happy");
          if (this.walkStopTimer !== null) {
            window.clearTimeout(this.walkStopTimer);
          }
          this.walkStopTimer = window.setTimeout(() => {
            if (this.dragging) this.setFrame("walk_a", "happy");
          }, 190);
        }
      }
      e.preventDefault();
    });

    const release = (ev: Event) => {
      const e = ev as PointerEvent;
      const g = this.gesture;
      if (!g || e.pointerId !== g.id) return;
      this.gesture = null;
      if (pet.hasPointerCapture(e.pointerId)) {
        pet.releasePointerCapture(e.pointerId);
      }
      if (g.moved) {
        this.endDrag(e.type === "pointerup");
        return;
      }
      if (
        e.type === "pointerup" &&
        e.pointerType === "touch" &&
        performance.now() >= this.suppressClickUntil
      ) {
        const now = performance.now();
        if (
          this.lastTouch &&
          now - this.lastTouch.time < 350 &&
          Math.hypot(
            e.clientX - this.lastTouch.x,
            e.clientY - this.lastTouch.y
          ) < 24
        ) {
          this.lastTouch = null;
          this.lastTouchLove = now;
          this.love();
        } else {
          this.lastTouch = { time: now, x: e.clientX, y: e.clientY };
        }
      }
    };

    this.on(pet, "pointerup", release);
    this.on(pet, "pointercancel", release);
    this.on(pet, "lostpointercapture", (ev) => {
      const e = ev as PointerEvent;
      if (this.gesture && this.gesture.id === e.pointerId) {
        const moved = this.gesture.moved;
        this.gesture = null;
        if (moved) this.endDrag();
      }
    });

    this.on(pet, "pointerenter", (ev) => {
      const e = ev as PointerEvent;
      if (e.pointerType !== "mouse") return;
      const entering = !this.hoverInside;
      this.hoverInside = true;
      if (entering && !this.gesture) this.jump();
    });
    this.on(pet, "pointerleave", (ev) => {
      const e = ev as PointerEvent;
      if (e.pointerType === "mouse") this.hoverInside = false;
    });

    const click = () => {
      const now = performance.now();
      if (this.paused || this.dragging || now < this.suppressClickUntil ||
          now < this.sizeCloseSuppressionUntil) return;
      if (this.writing) this.stopWriting();
      this.speech.click();
      this.jump();
    };
    this.on(pet, "click", (e) => {
      e.preventDefault();
      click();
    });
    this.on(pet, "dblclick", (e) => {
      e.preventDefault();
      if (performance.now() - this.lastTouchLove >= 500) this.love();
    });

    this.on(pet, "contextmenu", (ev) => {
      const e = ev as MouseEvent;
      e.preventDefault();
      this.openContextMenu(e.clientX, e.clientY);
    });

    this.on(pet, "keydown", (ev) => {
      const e = ev as KeyboardEvent;
      if (e.key === "Enter" && !e.repeat) {
        e.preventDefault();
        click();
        this.love();
      } else if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
        e.preventDefault();
        const r = pet.getBoundingClientRect();
        this.openContextMenu(r.left + r.width * 0.5, r.top + r.height * 0.5);
      }
    });

    this.on(menuResizeBtn, "click", () => this.openSizeDialog());
    this.on(menuHideBtn, "click", () => {
      this.closeContextMenu();
      this.onHide();
    });

    this.on(document, "input", (ev) => {
      if (isEditableTypingTarget(ev.target)) {
        this.notifyTyping();
      }
    }, { passive: true, capture: true });

    this.on(document, "pointerdown", (ev) => {
      if (!this.contextMenuOpen) return;
      const target = ev.target as Node | null;
      if (target && !contextMenu.contains(target)) {
        this.closeContextMenu();
      }
    });

    this.on(document, "keydown", (ev) => {
      const e = ev as KeyboardEvent;
      if (e.key !== "Escape") return;
      if (this.contextMenuOpen) {
        this.closeContextMenu();
        pet.focus({ preventScroll: true });
      } else if (!this.sizeDialogOpen && !this.el.speech.hidden) {
        this.speech.dismiss();
      }
    });

    this.on(speechClose, "click", () => this.speech.dismiss());

    this.on(window, "capa:pet-size", (ev) => {
      const next = clampPetSize((ev as CustomEvent<number>).detail);
      if (next !== this.petSize) {
        this.setPetSize(next, false);
      }
    });

    // Size dialog events (0 forced reflow on input, save localStorage only on change/close)
    this.on(sizeRange, "input", () => this.setPetSize(sizeRange.value, false));
    this.on(sizeRange, "change", () => this.setPetSize(sizeRange.value, true));
    this.on(sizeReset, "click", () => {
      this.setPetSize(CAPA_SIZE_LIMITS.default, true);
      sizeRange.focus({ preventScroll: true });
    });
    this.on(sizeClose, "click", () => sizeDialog.close());
    this.on(sizeDialog, "click", (ev) => {
      const e = ev as MouseEvent;
      if (e.target !== sizeDialog) return;
      const r = sizeDialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      ) {
        sizeDialog.close();
      }
    });
    this.on(sizeDialog, "close", () => {
      this.sizeDialogOpen = false;
      this.sizeCloseSuppressionUntil = performance.now() + 250;
      this.saveStoredSize(this.petSize);
      this.hoverInside = pet.matches(":hover");
      this.clampOffsetToViewport();
      this.restoreIdle();
    });

    this.on(document, "visibilitychange", () => {
      if (document.hidden) this.stopAll();
      else if (this.ready) this.restoreIdle();
    });
    this.on(window, "blur", () => {
      if (this.ready) this.stopAll();
    });
    this.on(window, "resize", () => {
      if (!this.ready) return;
      if (this.gesture) this.stopAll();
      this.closeContextMenu();
      this.clampOffsetToViewport();
      this.measureSpeech();
    });
    this.on(this.motionQuery, "change", () => {
      if (this.ready) this.stopAll();
    });
  }

  public destroy() {
    this.destroyed = true;
    this.speech.dismiss();
    this.stopIdle();
    this.clearWritingTimers();
    this.writing = false;
    this.cancelJump();
    this.clearHearts();
    if (this.walkStopTimer !== null) {
      window.clearTimeout(this.walkStopTimer);
      this.walkStopTimer = null;
    }
    if (this.posRaf) {
      window.cancelAnimationFrame(this.posRaf);
      this.posRaf = 0;
    }
    for (const fn of this.cleanups) fn();
    this.cleanups.length = 0;
  }
}

export const CAPA_WRITING_SHEET_SRC = "/capa/capa-writing-sheet-288.webp";
export const CAPA_WRITING_COLS = 3;
export const CAPA_WRITING_ROWS = 2;

/** Approved 18-step writing rhythm (2440 ms loop) from capa-writing-v5-approved */
export const CAPA_WRITING_ORDER = [
  0, 1, 2, 3, 2, 1,
  0, 1, 2, 3, 2, 1,
  0, 1, 2, 3, 4, 5,
] as const;

export const CAPA_WRITING_DELAYS = [
  150, 120, 120, 150, 120, 120,
  150, 120, 120, 150, 120, 120,
  150, 120, 120, 150, 160, 180,
] as const;

/** Debounce window after the last keystroke before Capa stops writing */
export const CAPA_WRITING_IDLE_DEBOUNCE_MS = 750;

const TYPABLE_INPUT_TYPES = new Set([
  "",
  "text",
  "search",
  "email",
  "number",
  "tel",
  "url",
  "password",
]);

/**
 * Returns true only for text/numeric typing controls (never sliders, checkboxes,
 * radio buttons, or Capa's own size dialog).
 */
export function isEditableTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as HTMLElement;
  const tag = typeof el.tagName === "string" ? el.tagName.toUpperCase() : "";
  if (tag === "TEXTAREA") {
    return !(el as HTMLTextAreaElement).readOnly && !(el as HTMLTextAreaElement).disabled;
  }
  if (tag === "INPUT") {
    const input = el as HTMLInputElement;
    if (input.readOnly || input.disabled) return false;
    const type = (input.type || "text").toLowerCase();
    return TYPABLE_INPUT_TYPES.has(type);
  }
  return Boolean(el.isContentEditable);
}

/** Computes GPU-composited translate3d percentages for a frame index (0..5) on the 3x2 sheet */
export function getWritingFrameTransform(frameIndex: number): string {
  const safeIdx = Math.max(0, Math.min(CAPA_WRITING_COLS * CAPA_WRITING_ROWS - 1, frameIndex));
  const col = safeIdx % CAPA_WRITING_COLS;
  const row = Math.floor(safeIdx / CAPA_WRITING_COLS);
  const tx = -(col * (100 / CAPA_WRITING_COLS));
  const ty = -(row * (100 / CAPA_WRITING_ROWS));
  return `translate3d(${tx}%, ${ty}%, 0)`;
}

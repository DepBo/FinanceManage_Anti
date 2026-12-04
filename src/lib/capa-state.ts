export type CapaMoodState = "happy" | "mild" | "worried" | "empty";

export type CapaPoseId =
  | "happy_normal"
  | "happy_blink"
  | "happy_three_quarter"
  | "happy_half"
  | "happy_crouch"
  | "happy_tuck"
  | "walk_a"
  | "walk_b"
  | "mild_normal"
  | "mild_blink"
  | "mild_three_quarter"
  | "mild_half"
  | "worried_normal"
  | "worried_blink"
  | "worried_three_quarter"
  | "worried_half"
  | "empty_normal"
  | "empty_three_quarter"
  | "empty_half"
  | "empty_blink";

export interface AtlasFrameSpec {
  sheet: "96" | "288";
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export const ATLAS_FRAMES: Record<CapaPoseId, AtlasFrameSpec> = {
  happy_normal: { sheet: "96", col: 0, row: 0, cols: 8, rows: 1 },
  happy_blink: { sheet: "96", col: 1, row: 0, cols: 8, rows: 1 },
  happy_crouch: { sheet: "96", col: 2, row: 0, cols: 8, rows: 1 },
  happy_tuck: { sheet: "96", col: 3, row: 0, cols: 8, rows: 1 },
  walk_a: { sheet: "96", col: 4, row: 0, cols: 8, rows: 1 },
  walk_b: { sheet: "96", col: 5, row: 0, cols: 8, rows: 1 },
  happy_three_quarter: { sheet: "96", col: 6, row: 0, cols: 8, rows: 1 },
  happy_half: { sheet: "96", col: 7, row: 0, cols: 8, rows: 1 },
  mild_normal: { sheet: "288", col: 0, row: 0, cols: 3, rows: 4 },
  mild_blink: { sheet: "288", col: 1, row: 0, cols: 3, rows: 4 },
  mild_three_quarter: { sheet: "288", col: 0, row: 2, cols: 3, rows: 4 },
  mild_half: { sheet: "288", col: 1, row: 2, cols: 3, rows: 4 },
  worried_normal: { sheet: "288", col: 2, row: 0, cols: 3, rows: 4 },
  worried_blink: { sheet: "288", col: 0, row: 1, cols: 3, rows: 4 },
  worried_three_quarter: { sheet: "288", col: 2, row: 2, cols: 3, rows: 4 },
  worried_half: { sheet: "288", col: 0, row: 3, cols: 3, rows: 4 },
  empty_normal: { sheet: "288", col: 1, row: 1, cols: 3, rows: 4 },
  empty_three_quarter: { sheet: "288", col: 1, row: 3, cols: 3, rows: 4 },
  empty_half: { sheet: "288", col: 2, row: 3, cols: 3, rows: 4 },
  empty_blink: { sheet: "288", col: 2, row: 1, cols: 3, rows: 4 },
};

// Smooth 4-stage eased blink for happy (0-25%): gentle close, warm hold, slower ease-out open (~470ms total)
export const HAPPY_BLINK_SEQUENCE: ReadonlyArray<
  readonly [pose: CapaPoseId, ms: number]
> = [
  ["happy_three_quarter", 65],
  ["happy_half", 70],
  ["happy_blink", 160],
  ["happy_half", 80],
  ["happy_three_quarter", 95],
];

export const MILD_BLINK_SEQUENCE: ReadonlyArray<readonly [pose: CapaPoseId, ms: number]> = [
  ["mild_three_quarter", 65],
  ["mild_half", 70],
  ["mild_blink", 160],
  ["mild_half", 80],
  ["mild_three_quarter", 95],
];

export const WORRIED_BLINK_SEQUENCE: ReadonlyArray<readonly [pose: CapaPoseId, ms: number]> = [
  ["worried_three_quarter", 65],
  ["worried_half", 70],
  ["worried_blink", 160],
  ["worried_half", 80],
  ["worried_three_quarter", 95],
];

export const EMPTY_BLINK_SEQUENCE: ReadonlyArray<readonly [pose: CapaPoseId, ms: number]> = [
  ["empty_three_quarter", 65],
  ["empty_half", 70],
  ["empty_blink", 160],
  ["empty_half", 80],
  ["empty_three_quarter", 95],
];

export const CAPA_STATE_LABELS: Record<CapaMoodState, string> = {
  happy: "Vui vẻ",
  mild: "Vui nhẹ",
  worried: "Lo lắng",
  empty: "Ví gần cạn",
};

export const CAPA_STATE_POSES: Record<
  CapaMoodState,
  { normal: CapaPoseId; blink: CapaPoseId }
> = {
  happy: { normal: "happy_normal", blink: "happy_blink" },
  mild: { normal: "mild_normal", blink: "mild_blink" },
  worried: { normal: "worried_normal", blink: "worried_blink" },
  empty: { normal: "empty_normal", blink: "empty_blink" },
};

// Exact jump choreography from capa-four-states-speech-bubble-v5.html
export const JUMP_SEQUENCE: ReadonlyArray<
  readonly [rise: number, pose: CapaPoseId, ms: number]
> = [
  [-1, "happy_crouch", 100],
  [0, "happy_crouch", 50],
  [3, "happy_normal", 50],
  [7, "happy_tuck", 70],
  [12, "happy_tuck", 140],
  [11, "happy_tuck", 100],
  [7, "happy_tuck", 80],
  [3, "happy_blink", 60],
  [0, "happy_blink", 50],
  [-1, "happy_crouch", 100],
  [0, "happy_crouch", 60],
  [1, "happy_normal", 80],
  [0, "happy_normal", 140],
];

export const CAPA_SIZE_LIMITS = {
  min: 80,
  max: 224,
  default: 112,
} as const;

export const CAPA_SIZE_STORAGE_KEY = "so-dao-capa-pet-size-v1";
export const CAPA_VISIBLE_STORAGE_KEY = "so-dao-capa-pet-visible-v1";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function getCapaStateForPercent(percent: number): CapaMoodState {
  if (!Number.isFinite(percent) || percent <= 25) return "happy";
  if (percent <= 75) return "mild";
  if (percent <= 95) return "worried";
  return "empty";
}

export function clampPetSize(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return CAPA_SIZE_LIMITS.default;
  return clamp(
    Math.round(numeric),
    CAPA_SIZE_LIMITS.min,
    CAPA_SIZE_LIMITS.max
  );
}

export function clampDragOffset(
  offset: { x: number; y: number },
  baseRect: { left: number; top: number; width: number; height: number },
  viewport: { width: number; height: number },
  margin: number = 8
): { x: number; y: number } {
  return {
    x: clamp(
      offset.x,
      margin - baseRect.left,
      viewport.width - baseRect.width - margin - baseRect.left
    ),
    y: clamp(
      offset.y,
      margin - baseRect.top,
      viewport.height - baseRect.height - margin - baseRect.top
    ),
  };
}

export function computeBubblePosition(
  characterRect: { left: number; top: number; width: number; height: number },
  bubbleSize: { width: number; height: number },
  viewport: { width: number; height: number },
  margin: number = 12
): { left: number; top: number; tailX: number; side: "above" | "below" } {
  const anchorX = characterRect.left + characterRect.width * 0.5;
  const headY = characterRect.top + characterRect.height * 0.035;
  const left = clamp(
    anchorX - bubbleSize.width * 0.5,
    margin,
    viewport.width - bubbleSize.width - margin
  );
  let top = headY - bubbleSize.height - 15;
  let side: "above" | "below" = "above";
  if (top < margin) {
    side = "below";
    top = characterRect.top + characterRect.height + 14;
  }
  top = clamp(top, margin, viewport.height - bubbleSize.height - margin);
  const tailX = clamp(anchorX - left, 24, bubbleSize.width - 24);
  return {
    left: Math.round(left),
    top: Math.round(top),
    tailX: Math.round(tailX),
    side,
  };
}

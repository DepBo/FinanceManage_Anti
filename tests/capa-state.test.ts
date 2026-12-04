import { describe, expect, it } from "vitest";
import {
  CAPA_SIZE_LIMITS,
  clampDragOffset,
  clampPetSize,
  computeBubblePosition,
  getCapaStateForPercent,
} from "@/lib/capa-state";

describe("capa-state pure helpers", () => {
  it("maps spent percentages to the 4 exact Capa mood thresholds", () => {
    expect(getCapaStateForPercent(-10)).toBe("happy");
    expect(getCapaStateForPercent(0)).toBe("happy");
    expect(getCapaStateForPercent(25)).toBe("happy");
    expect(getCapaStateForPercent(26)).toBe("mild");
    expect(getCapaStateForPercent(75)).toBe("mild");
    expect(getCapaStateForPercent(76)).toBe("worried");
    expect(getCapaStateForPercent(95)).toBe("worried");
    expect(getCapaStateForPercent(96)).toBe("empty");
    expect(getCapaStateForPercent(100)).toBe("empty");
    expect(getCapaStateForPercent(145)).toBe("empty");
    expect(getCapaStateForPercent(Number.NaN)).toBe("happy");
  });

  it("clamps pet size to integer range 80..224 with default 112", () => {
    expect(CAPA_SIZE_LIMITS).toEqual({ min: 80, max: 224, default: 112 });
    expect(clampPetSize(undefined)).toBe(112);
    expect(clampPetSize(Number.NaN)).toBe(112);
    expect(clampPetSize(40)).toBe(80);
    expect(clampPetSize(112.4)).toBe(112);
    expect(clampPetSize(112.6)).toBe(113);
    expect(clampPetSize(300)).toBe(224);
  });

  it("clamps drag offset safely inside viewport margins for any pet size", () => {
    const base = { left: 1000, top: 600, width: 192, height: 192 };
    const viewport = { width: 1280, height: 800 };

    // Pushing far right clamps to viewport.width - width - 8
    const rightClamped = clampDragOffset({ x: 500, y: 0 }, base, viewport);
    expect(base.left + rightClamped.x).toBe(1280 - 192 - 8);

    // Pushing far left clamps to 8
    const leftClamped = clampDragOffset({ x: -1500, y: 0 }, base, viewport);
    expect(base.left + leftClamped.x).toBe(8);

    // Pushing far top clamps to 8
    const topClamped = clampDragOffset({ x: 0, y: -900 }, base, viewport);
    expect(base.top + topClamped.y).toBe(8);

    // Pushing far bottom clamps to viewport.height - height - 8
    const botClamped = clampDragOffset({ x: 0, y: 500 }, base, viewport);
    expect(base.top + botClamped.y).toBe(800 - 192 - 8);
  });

  it("positions speech bubble above Capa and flips below when near top viewport edge", () => {
    const viewport = { width: 412, height: 915 };
    const bubble = { width: 260, height: 84 };

    // Normal mid-screen position -> above
    const above = computeBubblePosition(
      { left: 150, top: 400, width: 112, height: 112 },
      bubble,
      viewport
    );
    expect(above.side).toBe("above");
    expect(above.top).toBeLessThan(400);
    expect(above.left).toBeGreaterThanOrEqual(12);
    expect(above.left + bubble.width).toBeLessThanOrEqual(viewport.width - 12);
    expect(above.tailX).toBeGreaterThanOrEqual(24);
    expect(above.tailX).toBeLessThanOrEqual(bubble.width - 24);

    // Near top edge -> flips below
    const below = computeBubblePosition(
      { left: 280, top: 20, width: 112, height: 112 },
      bubble,
      viewport
    );
    expect(below.side).toBe("below");
    expect(below.top).toBeGreaterThan(20 + 112);
    expect(below.left + bubble.width).toBeLessThanOrEqual(viewport.width - 12);
  });
});

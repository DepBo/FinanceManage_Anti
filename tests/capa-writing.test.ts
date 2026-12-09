import { describe, expect, it } from "vitest";
import {
  CAPA_WRITING_DELAYS,
  CAPA_WRITING_ORDER,
  getWritingFrameTransform,
  isEditableTypingTarget,
} from "@/lib/capa-writing";

describe("capa-writing helpers", () => {
  it("keeps order and delay arrays aligned with valid 3x2 frame indices", () => {
    expect(CAPA_WRITING_ORDER.length).toBe(18);
    expect(CAPA_WRITING_DELAYS.length).toBe(CAPA_WRITING_ORDER.length);
    for (const idx of CAPA_WRITING_ORDER) {
      expect(idx).toBeGreaterThanOrEqual(0);
      expect(idx).toBeLessThanOrEqual(5);
    }
  });

  it("computes accurate GPU translate3d offsets for all 6 frames", () => {
    expect(getWritingFrameTransform(0)).toBe("translate3d(0%, 0%, 0)");
    expect(getWritingFrameTransform(1)).toBe(`translate3d(${-(100 / 3)}%, 0%, 0)`);
    expect(getWritingFrameTransform(2)).toBe(`translate3d(${-(200 / 3)}%, 0%, 0)`);
    expect(getWritingFrameTransform(3)).toBe("translate3d(0%, -50%, 0)");
    expect(getWritingFrameTransform(5)).toBe(`translate3d(${-(200 / 3)}%, -50%, 0)`);
  });

  it("detects only typable text/number inputs and ignores sliders/checkboxes/disabled", () => {
    expect(isEditableTypingTarget({ tagName: "INPUT", type: "text" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTypingTarget({ tagName: "INPUT", type: "search" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTypingTarget({ tagName: "INPUT", type: "number" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTypingTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTypingTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);

    expect(isEditableTypingTarget({ tagName: "INPUT", type: "range" } as unknown as EventTarget)).toBe(false);
    expect(isEditableTypingTarget({ tagName: "INPUT", type: "checkbox" } as unknown as EventTarget)).toBe(false);
    expect(isEditableTypingTarget({ tagName: "INPUT", type: "text", disabled: true } as unknown as EventTarget)).toBe(false);
    expect(isEditableTypingTarget({ tagName: "INPUT", type: "text", readOnly: true } as unknown as EventTarget)).toBe(false);
    expect(isEditableTypingTarget({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
    expect(isEditableTypingTarget(null)).toBe(false);
  });
});

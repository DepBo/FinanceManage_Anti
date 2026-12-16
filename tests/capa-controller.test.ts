import { afterEach, expect, it, vi } from "vitest";
import { CapaController, type CapaElements } from "@/lib/capa-engine";
import { emitCapaEvent } from "@/lib/capa-events";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Exercise the actual event listeners with reduced motion and count layout reads.
async function mount() {
  vi.useFakeTimers();
  const rect = vi.fn(() => ({ left: 300, top: 400, width: 168, height: 168 }));
  const message = { textContent: "" };
  const doc = Object.assign(new EventTarget(), {
    hidden: false, documentElement: { clientWidth: 800 },
  });
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    innerWidth: 800, innerHeight: 600,
    setTimeout, clearTimeout, cancelAnimationFrame: clearTimeout,
    requestAnimationFrame: (fn: () => void) => setTimeout(fn, 16),
    requestIdleCallback: (fn: () => void) => fn(),
    matchMedia: () => Object.assign(new EventTarget(), { matches: true }),
  }));
  const element = () => Object.assign(new EventTarget(), {
    hidden: true, dataset: {}, style: { setProperty: vi.fn() },
    getBoundingClientRect: rect, querySelector: () => message,
    decode: async () => {}, getAnimations: () => [], matches: () => false,
    setPointerCapture: vi.fn(), hasPointerCapture: () => false,
  });
  const elements = Object.fromEntries([
    "anchor", "pet", "sprite", "spriteFlip", "atlas96", "atlas288", "atlasWriting",
    "shadow", "hearts", "speech", "speechClose", "contextMenu", "menuResizeBtn", "menuHideBtn",
    "sizeDialog", "sizeRange", "sizeValue", "sizeReset", "sizeClose",
  ].map(name => [name, element()])) as unknown as CapaElements;
  const controller = new CapaController({
    elements, initialPercent: 0, initialPaused: false, onHide: vi.fn(),
  });
  await vi.advanceTimersByTimeAsync(0);
  return { controller, elements, doc, message, rect };
}

it("updates during a jump, auto-hides and cleans up listeners and timers", async () => {
  const { controller, elements: { pet, speech, speechClose }, doc, message } = await mount();
  for (let i = 0; i < 6; i++) pet.dispatchEvent(new Event("click"));
  expect(pet.dataset.mode).toBe("jumping");
  expect(message.textContent).toContain("lì xì 5k");
  vi.advanceTimersByTime(6499);
  expect(speech.hidden).toBe(false);
  vi.advanceTimersByTime(1);
  expect(speech.hidden).toBe(true);
  controller.setPaused(true);
  emitCapaEvent({ trigger: "theme_dark" });
  expect(speech.hidden).toBe(true);
  controller.setPaused(false);
  expect(message.textContent).toBe("Đến giờ ngắm sao rồi.");
  speechClose.dispatchEvent(new Event("click"));
  expect(vi.getTimerCount()).toBe(0);
  pet.dispatchEvent(new Event("click"));
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(speech.hidden).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  expect(vi.getTimerCount()).toBe(1);
  controller.destroy();
  emitCapaEvent({ trigger: "theme_light" });
  expect(vi.getTimerCount()).toBe(0);
  expect(message.textContent).toBe("");
});

it("positions drag speech without remeasuring on pointer frames or counting the release as a click", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0.1);
  const { controller, elements: { pet, speech }, message, rect } = await mount();
  const pointer = (type: string, x: number) => pet.dispatchEvent(Object.assign(new Event(type), {
    button: 0, pointerId: 1, pointerType: "mouse", clientX: x, clientY: 400,
  }));
  pointer("pointerdown", 300);
  pointer("pointermove", 320);
  vi.advanceTimersByTime(16);
  expect(message.textContent).toContain("thả mình xuống");
  const first = speech.style.transform;
  rect.mockClear();
  for (let x = 330; x <= 500; x += 10) {
    pointer("pointermove", x);
    vi.advanceTimersByTime(16);
  }
  expect(speech.style.transform).not.toBe(first);
  expect(rect).not.toHaveBeenCalled();
  pointer("pointerup", 500);
  pet.dispatchEvent(new Event("click"));
  // Release keeps current drag speech (no click trigger & cooldown suppresses immediate drag_drop spam)
  expect(message.textContent).toContain("thả mình xuống");
  vi.advanceTimersByTime(16);
  controller.destroy();
  expect(vi.getTimerCount()).toBe(0);
});

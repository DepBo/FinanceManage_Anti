import { describe, expect, it } from "vitest";
import {
  buildOnboardingSlides,
  CURRENT_ONBOARDING_GUIDE_VERSION,
  getRotatedWeekShortLabels,
  getWeekEndDay,
} from "@/components/onboarding/onboarding-steps";
import { shouldAutoShowGuide } from "@/components/onboarding/use-onboarding";

describe("Capa Onboarding V1 steps & state logic", () => {
  it("builds 6 personalized VI slides reflecting name and custom weekStartDay", () => {
    const slides = buildOnboardingSlides({
      displayName: "Minh",
      weekStartDay: 3, // Wednesday -> Tuesday
      locale: "vi",
      platform: "web",
    });

    expect(slides).toHaveLength(6);
    expect(slides[0].title).toContain("Minh");
    expect(slides[4].title).toContain("Thứ Tư");
    expect(slides[4].title).toContain("Thứ Ba");
    expect(slides[5].title).toContain("Minh");
    expect(slides[5].description).toContain("chuột Capa");
    expect(new Set(slides.map((s) => s.tintLight)).size).toBe(6);
    expect(new Set(slides.map((s) => s.tintDark)).size).toBe(6);
  });

  it("builds 6 personalized EN slides and adapts mobile copy", () => {
    const slides = buildOnboardingSlides({
      displayName: "An",
      weekStartDay: 7, // Sunday -> Saturday
      locale: "en",
      platform: "mobile",
    });

    expect(slides).toHaveLength(6);
    expect(slides[0].title).toContain("An");
    expect(slides[4].title).toContain("Sunday");
    expect(slides[4].title).toContain("Saturday");
    expect(slides[5].description).not.toContain("custom cursor");
  });

  it("rotates 7-day chart labels accurately for every weekStartDay", () => {
    expect(getWeekEndDay(1)).toBe(7);
    expect(getWeekEndDay(4)).toBe(3);
    expect(getRotatedWeekShortLabels(1, "vi")).toEqual(["T2", "T3", "T4", "T5", "T6", "T7", "CN"]);
    expect(getRotatedWeekShortLabels(7, "vi")).toEqual(["CN", "T2", "T3", "T4", "T5", "T6", "T7"]);
    expect(getRotatedWeekShortLabels(3, "en")).toEqual(["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"]);
  });

  it("gates automatic tutorial strictly for newly onboarded users below current version", () => {
    expect(shouldAutoShowGuide(null)).toBe(false);
    expect(
      shouldAutoShowGuide({
        id: "l1",
        needsOnboarding: true,
        guideCompletedVersion: 0,
      })
    ).toBe(false);
    expect(
      shouldAutoShowGuide({
        id: "l2",
        needsOnboarding: false,
        guideCompletedVersion: 0,
      })
    ).toBe(true);
    expect(
      shouldAutoShowGuide({
        id: "l3",
        needsOnboarding: false,
        guideCompletedVersion: CURRENT_ONBOARDING_GUIDE_VERSION,
      })
    ).toBe(false);
  });
});

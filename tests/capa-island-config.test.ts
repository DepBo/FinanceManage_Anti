import { describe, expect, it } from "vitest";
import {
  BACKDROP_SEED,
  buildCapaFaces,
  buildDizzyHaloMarkup,
  CAPA_BLUSH_OPACITY,
  getCapaDialogues,
  getTimeGreeting,
} from "@/components/capa-island/capa-island-config";

describe("capa-island-config", () => {
  it("builds all 10 poses with scoped SVG def references", () => {
    const faces = buildCapaFaces("r1_");
    expect(faces).toHaveLength(10);
    expect(CAPA_BLUSH_OPACITY).toHaveLength(10);
    expect(faces[3][0]).toContain('href="#r1_heart"');
    expect(faces[5][3]).toBeTruthy();
  });

  it("switches dizzy halo between animated SMIL and static reduced-motion", () => {
    const animated = buildDizzyHaloMarkup("r2_", false);
    expect(animated).toContain("<animateMotion");
    expect(animated).toContain('href="#r2_gold"');
    expect(animated).toContain('href="#r2_star"');

    const reduced = buildDizzyHaloMarkup("r2_", true);
    expect(reduced).not.toContain("<animateMotion");
    expect(reduced).not.toContain("<animateTransform");
  });

  it("generates deterministic backdrop seed with 49 stars, 44 ripples and 16 shines", () => {
    expect(BACKDROP_SEED.stars).toHaveLength(49);
    expect(BACKDROP_SEED.ripples).toHaveLength(44);
    expect(BACKDROP_SEED.shines).toHaveLength(16);
  });

  it("provides bilingual VI/EN dialogues and time-of-day greetings", () => {
    const vi = getCapaDialogues("vi", 9);
    const en = getCapaDialogues("en", 21);
    expect(vi.poseLines).toHaveLength(10);
    expect(en.poseLines).toHaveLength(10);
    expect(getTimeGreeting("vi", 8)).toContain("sáng");
    expect(getTimeGreeting("en", 20)).toContain("evening");
  });
});

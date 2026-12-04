import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ATLAS_FRAMES } from "@/lib/capa-state";
import sharp from "sharp";

describe("Capa atlas cache consistency", () => {
  it("packs all eight happy/walking cells at 288px without changing their map", async () => {
    const image = await sharp(resolve("public/capa/capa-sheet-96.webp")).metadata();
    expect(image.width).toBe(8 * 288);
    expect(image.height).toBe(288);
  });

  it("versions immutable image URLs by their actual content", async () => {
    const { CAPA_ATLAS_SOURCES } = await import("@/lib/capa-atlas.generated");
    for (const sheet of ["96", "288"] as const) {
      const file = `capa-sheet-${sheet}.webp`;
      const bytes = readFileSync(resolve("public/capa", file));
      const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
      expect(CAPA_ATLAS_SOURCES[sheet]).toBe(`/capa/${file}?v=${hash}`);
    }
  });

  it("fits every frame into a full-size atlas cell, including both expanded blink sequences", async () => {
    for (const sheet of ["96", "288"] as const) {
      const image = await sharp(resolve(`public/capa/capa-sheet-${sheet}.webp`)).metadata();
      for (const frame of Object.values(ATLAS_FRAMES).filter(f => f.sheet === sheet)) {
        expect(image.width).toBe(frame.cols * 288);
        expect(image.height).toBe(frame.rows * 288);
      }
    }
    const css = readFileSync(resolve("src/components/capa/capa-companion.css"), "utf8");
    expect(css).toMatch(/\.capa-atlas-288\s*\{[^}]*height:\s*400%/);
  });

  it("keeps the clipping width consistent with the frame map", () => {
    const css = readFileSync(resolve("src/components/capa/capa-companion.css"), "utf8");
    for (const sheet of ["96", "288"] as const) {
      const frames = Object.values(ATLAS_FRAMES).filter((f) => f.sheet === sheet);
      const { cols, rows } = frames[0];
      for (const frame of frames) {
        expect(frame.cols).toBe(cols);
        expect(frame.rows).toBe(rows);
        expect(frame.col).toBeLessThan(cols);
        expect(frame.row).toBeLessThan(rows);
      }
      expect(css).toMatch(new RegExp(`\\.capa-atlas-${sheet}\\s*\\{[^}]*width:\\s*${cols * 100}%`));
    }
  });
});

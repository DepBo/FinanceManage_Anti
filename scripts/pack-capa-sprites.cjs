/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const DEFAULT_SRC =
  "C:/Users/Acer/.codex/visualizations/2026/12/03/01a23a37-c517-7583-a596-7bf5378266d6/capybara-pixel-preview";
const srcDir = process.env.CAPA_SRC_DIR || DEFAULT_SRC;
const outDir = path.resolve(__dirname, "../public/capa");

const FRAMES_96 = [
  "capybara-happy-blink-transition-v2-open.png",
  "capybara-happy-blink-transition-v2-closed.png",
  "capybara-happy-user-design-v3-crouch.png",
  "capybara-happy-tuck-outward-fuller-v2-96.png",
  "pixel-walk-a-96.png",
  "pixel-walk-b-96.png",
  "capybara-happy-blink-transition-v2-threeQuarter.png",
  "capybara-happy-blink-transition-v2-half.png",
];

const FRAMES_288 = [
  "capybara-mild-26-75-aligned-eyes-v4-normal.png",
  "capybara-mild-26-75-aligned-eyes-v4-blink.png",
  "capybara-worried-76-95-shine-v1-normal.png",
  "capybara-worried-76-95-shine-v1-blink.png",
  "capybara-almost-empty-96-100-shine-v1-normal.png",
  "capybara-almost-empty-96-100-shine-v1-blink.png",
];

async function main() {
  fs.mkdirSync(outDir, { recursive: true });

  const comp96 = FRAMES_96.map((file, i) => ({
    input: path.join(srcDir, file),
    left: i * 96,
    top: 0,
  }));
  const sheet96Path = path.join(outDir, "capa-sheet-96.webp");
  const info96 = await sharp({
    create: {
      width: 96 * FRAMES_96.length,
      height: 96,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(comp96)
    .webp({ lossless: true, effort: 6 })
    .toFile(sheet96Path);

  const comp288 = FRAMES_288.map((file, i) => ({
    input: path.join(srcDir, file),
    left: (i % 3) * 288,
    top: Math.floor(i / 3) * 288,
  }));
  const sheet288Path = path.join(outDir, "capa-sheet-288.webp");
  const info288 = await sharp({
    create: {
      width: 288 * 3,
      height: 288 * 2,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(comp288)
    .webp({ lossless: true, effort: 6 })
    .toFile(sheet288Path);

  console.log(
    `Packed lossless WebP sheets: capa-sheet-96.webp (${(info96.size / 1024).toFixed(1)} KB), capa-sheet-288.webp (${(info288.size / 1024).toFixed(1)} KB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

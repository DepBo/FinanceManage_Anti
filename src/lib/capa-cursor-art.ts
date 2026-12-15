/**
 * Capa Cursor V3 — Exact SVG artwork & HiDPI explicit-size CSS cursor builders.
 * Ported verbatim from CapaCursorV3/icons.js (do NOT redesign or substitute hand icons).
 */

export const CAPA_CURSOR_SIZES = [24, 32, 40, 48] as const;
export type CapaCursorSize = (typeof CAPA_CURSOR_SIZES)[number];
export const DEFAULT_CAPA_CURSOR_SIZE: CapaCursorSize = 32;
export const CAPA_COIN_STEPS = 48;
export const CAPA_COIN_CYCLE_MS = 1800;

export function normalizeCapaCursorSize(value: unknown): CapaCursorSize {
  const num = typeof value === "number" ? value : Number(value);
  return (CAPA_CURSOR_SIZES as readonly number[]).includes(num)
    ? (num as CapaCursorSize)
    : DEFAULT_CAPA_CURSOR_SIZE;
}

const ink = "#4b291e";
const leaf = "#94ce65";

const path = (d: string, fill = "none", stroke = ink, w = 3.5) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;

const oval = (x: number, y: number, a: number, b: number, f: string, sw = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke="${ink}" stroke-width="${sw}"/>`;

const group = (t: string, s: string) => `<g transform="${t}">${s}</g>`;

const star = (x: number, y: number, s: number, c = "#fff8d6") =>
  group(
    `translate(${x} ${y}) scale(${s})`,
    path("M0 -9 Q1 -2 8 0 Q1 2 0 9 Q-1 2 -8 0 Q-1 -2 0 -9Z", c, "none")
  );

const sprout =
  path("M0 0 Q-13 0 -13 -11 Q-3 -12 0 -4 Q2 -15 15 -14 Q14 0 0 0Z", leaf, ink, 3) +
  path("M0 -1 L0 4", "none", ink, 3);

const face =
  oval(13, 23, 7, 7, "#de8048", 3.8) +
  oval(51, 23, 7, 7, "#de8048", 3.8) +
  path("M5 42 Q6 17 32 17 Q58 17 59 42 Q60 57 32 57 Q4 57 5 42Z", "url(#fur)", ink, 3.8) +
  oval(32, 44, 12, 9, "#e38950") +
  oval(15, 42, 4, 2.5, "#ff8062") +
  oval(49, 42, 4, 2.5, "#ff8062") +
  oval(18, 36, 2.6, 3.4, ink) +
  oval(46, 36, 2.6, 3.4, ink) +
  path("M29 40 L32 42 L35 40 M32 42 V45 Q28 50 26 46 M32 45 Q36 50 38 46", "none", ink, 2.8) +
  group("translate(32 17) scale(.94)", sprout);

const arrow =
  path("M5 4 L46 28 Q49 31 45 32 L30 34 L19 49 Q16 53 15 48Z", "#fff8db", ink, 4) +
  path("M12 18 L19 41 L25 33Z", "#f4cc89", "none") +
  group("translate(22 21) scale(.67)", face);

const beam =
  path(
    "M19 9 Q19 6 23 6 H41 Q45 6 45 10 Q45 14 41 14 H36 V50 H41 Q45 50 45 54 Q45 58 41 58 H23 Q19 58 19 54 Q19 50 23 50 H28 V14 H23 Q19 14 19 9Z",
    "#ffe7b0",
    ink,
    3.5
  ) +
  path("M32 17 V46", "none", "#efa463", 2.6) +
  group("translate(37 13) scale(.78) rotate(10)", sprout);

const happy = face.replace(
  oval(18, 36, 2.6, 3.4, ink) + oval(46, 36, 2.6, 3.4, ink),
  path("M13.5 37 Q18 30 22.5 37 M41.5 37 Q46 30 50.5 37", "none", ink, 3.6)
);

const point =
  arrow.replace("#fff8db", "#ffcf39").replace("#f4cc89", "#ff9826").replace(face, happy) +
  path("M25 10 L28 4 M34 16 L42 10 M42 23 L51 21", "none", ink, 3.9) +
  path("M11 12 L19 17", "none", "#fff7bd", 2.6);

const ends = path("M13 22 L3 33 L13 44 Z M51 22 L61 33 L51 44 Z", "#91d7a5", ink, 3.2);
const grab = ends + group("translate(12.2 10) scale(.62)", face);

const moving = group("translate(35 31) rotate(10) scale(.75) translate(-32 -33)", happy);
const fistRight =
  path("M4 23 H11 M3 32 H9 M6 41 H12", "none", ink, 3.6) +
  moving +
  path("M22 54 H50 V49 L60 55 L50 61 V56 H22Z", "#ffbe39", ink, 2.8);
const fistLeft = group("translate(64 0) scale(-1 1)", fistRight);

function coinContent(t = 0): string {
  const angle = (2 * Math.PI * t) / CAPA_COIN_STEPS;
  const co = Math.cos(angle);
  const d = 4.4 * Math.sin(angle) * Math.sign(co);
  const r = 21 * Math.abs(co);
  const edge = 32 + Math.abs(d);
  const left = 32 - Math.abs(d);
  const cx = 32 - d;
  const rim = `M${left} 10 H${edge} a${Math.max(0.001, r)} 22 0 0 1 0 44 H${left} a${Math.max(0.001, r)} 22 0 0 1 0 -44 Z`;
  let result = path(rim, "#f39a1e", ink, 3.6);
  if (Math.abs(d) > 1.4) {
    for (const y of [16, 23, 32, 41, 48]) {
      const sx = 32 + Math.sign(d) * r * Math.sqrt(1 - ((y - 32) / 22) ** 2);
      const w = Math.abs(d) - 1.2;
      result += path(`M${sx - w} ${y}h${2 * w}`, "none", "#af5417", 1.55);
    }
  }
  if (r > 0.05) {
    result += oval(cx, 32, r, 22, "#ffd64a");
    result += group(
      `translate(${cx} 32) scale(${r / 21} 1)`,
      oval(0, 0, 16, 16.6, "#ffae17") +
        path("M-14 -12 Q-6 -21 5 -18", "none", "#fff6bb", 2.6) +
        star(0, 0, 1.39)
    );
    result += oval(cx, 32, r, 22, "none", Math.min(2.6, r * 0.62));
  }
  result += path(rim, "none", ink, 3.5);
  return (
    result +
    group(
      "translate(53 11) scale(.82)",
      path("M0 -10 Q2 -2 9 0 Q2 2 0 10 Q-2 2 -9 0 Q-2 -2 0 -10Z", "#ffdf63", ink, 2.9)
    ) +
    star(10, 51, 0.82, "#ffb426")
  );
}

function wrapSvg(content: string, size: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="fur" x2="0" y2="1"><stop stop-color="#ffc17e"/><stop offset=".68" stop-color="#ffa568"/><stop offset="1" stop-color="#e98448"/></linearGradient></defs>${content}</svg>`;
}

function toDataUrl(content: string, size: number): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(wrapSvg(content, size))}`;
}

function buildCursorValue(
  content: string,
  size: CapaCursorSize,
  hotX: number,
  hotY: number,
  fallback: "default" | "text" | "wait"
): string {
  const hx = Math.round((hotX * size) / 64);
  const hy = Math.round((hotY * size) / 64);
  return `url("${toDataUrl(content, size)}") ${hx} ${hy}, ${fallback}`;
}

export interface CapaStaticCursorSet {
  default: string;
  pointer: string;
  text: string;
  grab: string;
  grabbingRight: string;
  grabbingLeft: string;
  loadingFrame0: string;
}

const staticCache = new Map<CapaCursorSize, CapaStaticCursorSet>();
const coinCache = new Map<CapaCursorSize, readonly string[]>();

/** Preview icon data URL (default Capa arrow) for Settings UI */
export const CAPA_CURSOR_PREVIEW_URL = toDataUrl(arrow, 64);

/**
 * Returns direct explicit-size SVG CSS cursor values for all static & directional states.
 * Uses non-hand native fallbacks (`default`, `text`, `wait`) so a native hand never flashes.
 */
export function getCapaStaticCursors(size: CapaCursorSize): CapaStaticCursorSet {
  const cached = staticCache.get(size);
  if (cached) return cached;

  const set: CapaStaticCursorSet = {
    default: buildCursorValue(arrow, size, 5, 4, "default"),
    pointer: buildCursorValue(point, size, 5, 4, "default"),
    text: buildCursorValue(beam, size, 32, 32, "text"),
    grab: buildCursorValue(grab, size, 32, 32, "default"),
    grabbingRight: buildCursorValue(fistRight, size, 32, 32, "default"),
    grabbingLeft: buildCursorValue(fistLeft, size, 32, 32, "default"),
    loadingFrame0: buildCursorValue(coinContent(0), size, 32, 32, "wait"),
  };
  staticCache.set(size, set);
  return set;
}

/**
 * Lazily builds & caches all 48 spinning coin cursor frames for the requested size.
 */
export function getCapaLoadingCoinFrames(size: CapaCursorSize): readonly string[] {
  const cached = coinCache.get(size);
  if (cached) return cached;

  const frames = Array.from({ length: CAPA_COIN_STEPS }, (_, idx) =>
    buildCursorValue(coinContent(idx), size, 32, 32, "wait")
  );
  coinCache.set(size, frames);
  return frames;
}

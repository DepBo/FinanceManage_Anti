# Capa Cursor V3 — Specification & Integration Plan

> Official custom cursor specification for **Sổ Đảo Capa** (`D:\FinanceManageAnti`), finalized from **Capa Cursor V3** (`C:\Users\Acer\Downloads\CapaCursorV3`, demo `C:\Users\Acer\Downloads\Capa-Cursor-v3.html`).
> **Status:** Approved design — documented for future integration. Do **not** redesign, substitute icons, or use any hand cursor.

---

## 1. Visual Design & 6 Cursor States (Source of Truth)

All cursor artwork is defined in `C:\Users\Acer\Downloads\CapaCursorV3\icons.js` (`viewBox="0 0 64 64"`, `stroke-linecap="round"`, `stroke-linejoin="round"`):

- **Palette:** `ink = #4b291e`, `peach = #ffa862`, `honey = #ffd79c`, `leaf = #94ce65`, fur gradient `#ffc17e → #ffa568 → #e98448`.
- **Default Size:** `32px` (selectable options: `24px`, `32px`, `40px`, `48px`).

| # | State | CSS Var | Hotspot `(64×64 base)` | Native Fallback | Visual Description |
|---|-------|---------|------------------------|-----------------|--------------------|
| 1 | **Default** | `--c0` | `(5, 4)` | `default` | Cream arrow (`#fff8db`, shadow `#f4cc89`) + Capa face (`scale(.67)`). |
| 2 | **Pointer** | `--c1` | `(5, 4)` | `pointer` | Honey-gold arrow (`#ffcf39`, shadow `#ff9826`) + smiling Capa + 3 accent rays. **Never use a hand icon.** |
| 3 | **Text** | `--c2` | `(32, 32)` | `text` | Warm cream I-beam (`#ffe7b0`, center `#efa463`) + green sprout at top-right. |
| 4 | **Grab** | `--c3` | `(32, 32)` | `grab` | Capa face flanked by two mint-green arrows (`#91d7a5`). |
| 5 | **Grabbing** | `--c4` | `(32, 32)` | `grabbing` | Happy tilted Capa gliding with 3 speed lines + golden directional arrow (`#ffbe39`). Includes mirrored `reverse` variant (`scale(-1, 1)`) swapped dynamically based on horizontal drag direction (`movementX < 0`). |
| 6 | **Loading** | `--c5` | `(32, 32)` | `wait` | 48-frame 3D spinning gold coin (`1800ms` loop via `requestAnimationFrame`) with rim ridges & sparkle stars. |

### Click Sparkle Effect
- On pointer click (`e.detail > 0`, when enabled and `prefers-reduced-motion` is not `reduce`), spawn 4 `✦` particles (`#ffce49`, `text-shadow: 0 1px 2px #78452a`) animating outward at `45° + j * 90°`, `translateY(-32px) scale(.3)` over `350ms` via Web Animations API (`el.animate(...)`), removed on finish.

---

## 2. Integration Architecture for `D:\FinanceManageAnti`

1. **Pure Asset & Engine Module (`src/lib/capa-cursor.ts` + `src/components/capa/capa-cursor-controller.tsx`):**
   - Port exact SVG builders from `icons.js` (zero redesign) and canvas rasterizer (`imageSmoothingQuality = "high"`, hotspot scaled by `Math.round(n * size / 64)`).
   - **Mouse-only gating:** Activate only when `window.matchMedia("(hover: hover) and (pointer: fine)")` matches; skip completely on touch-only devices.
   - **Zero React re-renders:** Apply `--capa-c0`..`--capa-c5`, drag direction (`leftward`), busy state, and loading coin `rAF` ticks imperatively on `document.documentElement` / `document.body` outside React render cycles.
   - **Lazy Loading frames:** Rasterize the 6 primary/directional frames immediately (`idle`), and lazily decode/rasterize the 48 coin frames only when a busy/loading state is triggered (cached per `size`).
   - **Accessibility:** Respect `prefers-reduced-motion: reduce` (disable click sparkles and freeze coin at frame `0`).

2. **Global CSS Rules (`src/app/globals.css`):**
   - Scope custom cursor rules under `@media (hover: hover) and (pointer: fine)` and `[data-capa-cursor="on"]`:
     - Base `body` → `var(--capa-c0, auto)`
     - Interactive (`a, button, [role="button"], select, summary, label[for], [data-cursor="pointer"]` excluding `:disabled`) → `var(--capa-c1, pointer)`
     - Text inputs (`input, textarea, [contenteditable="true"]` excluding checkbox/radio/range/button/submit) → `var(--capa-c2, text)`
     - Draggable targets (`[data-cursor="grab"]`) → `var(--capa-c3, grab)`
     - Active drag (`[data-capa-drag="true"]`, `[data-capa-drag="true"] *`) → `var(--capa-c4, grabbing) !important`
     - Loading/busy (`[data-capa-busy="true"]`, `[data-capa-busy="true"] *`, `[aria-busy="true"]`) → `var(--capa-c5, wait) !important`
   - Compatible with both `"Đảo sáng"` (light) and `"Đảo Đêm"` (`[data-theme="dark"]`).

3. **Settings & Persistence:**
   - Persist in `localStorage`:
     - `island_finance_cursor_enabled` (boolean, default `true` on pointer-fine devices)
     - `island_finance_cursor_size` (`24 | 32 | 40 | 48`, default `32`)
   - Expose **Bật/tắt Chuột Capa** + **Kích thước (24 / 32 / 40 / 48 px)** in Settings (`src/components/settings/devices-and-recovery-view.tsx`) with bilingual VI/EN labels in `src/lib/i18n.ts`.
   - Do **not** import any demo studio UI (header, gallery tiles, or test playground) into the production app.

# Island diorama V2 — 2026-12-04

Draft artwork rebuilt with the built-in image generation/editing tool.
Not integrated into the web app. The four original JPGs remain unchanged;
`originals-sha256.json` records their checksums and these were verified after export.

## Files and state mapping

- `island-00-25-bloom-v2.png` — 0–25%, healthy daytime.
- `island-76-95-sunset-v2.png` — 76–95%, subdued sunset.
- `island-96-100-rain-v2.png` — 96–100%, rainy overcast afternoon.
- `island-night-v2.png` — separate night theme, not a fourth spending threshold.
- 26–75% is intentionally not created yet.
- Matching `.webp` exports use quality 90. PNGs retain the full generated artwork.
- `island-v2-overview.png` is the four-image comparison sheet.
- `asset-info.json` records dimensions and WebP sizes.

## Design and prompt set

Use case: style-transfer and lighting/weather edits. The daytime original was
the first reference; the new daytime painting was then the sole layout reference
for all three other variants.

Day prompt: rebuild the cozy islet as restrained hand-painted gouache and colored
pencil, believable cottage construction, natural irregular shoreline at water
level rather than a floating sliced pedestal, visible branching, sparse uneven
flower patches, sensible stepping stones and dock posts, directional late-morning
light, physically consistent quiet water. Preserve the cream cottage, terracotta
roof, fruit trees left, blossom tree right and lower-left landing. Avoid repeated
flower symbols, excessive petals, glow, plastic rendering or added characters.

Shared variant prompt: edit the exact new daytime island, preserving the camera,
island footprint, cottage door/windows/roof/chimney, trees and branches, dock,
path stones, rocks and planters. Keep the same painterly finish and framing.
These are matched illustrations, not pixel-identical animation layers.

Sunset: muted amber light from upper left, dusty peach/mauve sky, sage foliage,
cool shadows, fewer blossoms, restrained window and lantern glow; retain material
colors instead of applying a strong orange wash.

Rain: slate blue-gray layered clouds, diffuse light, wet dark roof/wood/stones,
fine sparse directional rain and small water ripples. Preserve tree structures,
remove smoke, keep subtle warm shelter light. No lightning or storm spectacle.

Night: quiet indigo evening, soft moonlight from upper left, a small crescent and
few stars, restrained warm window/lantern glow, broken water reflections. Retain
readable cool foliage and house; avoid large glowing moon, decorative butterflies
or broad glitter effects.

Native generated dimensions: 1672×941 for every image. Original JPG dimensions
are not overwritten or rescaled. No application code, runtime state mapping or
server process was changed for this artwork draft.

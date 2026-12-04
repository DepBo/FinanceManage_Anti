# Worried Capa — round eyes

Original 288×288 worried artwork with round eyes. Only rectangles
(84,72,25,24) and (159,74,25,25) are replaced on the open-eye frame.
Every pixel outside the eye rectangles is unchanged on the open-eye frame.
The blink now has three-quarter, half and closed poses. Each is built on the
open-eye body, changing only eye boxes (90,75,17,17) and (166,78,17,17).
The pose durations are 65/70/160/80/95ms, then normal, with a 3600ms idle pause.
Silhouette, palette, outer border and interaction behavior remain unchanged.

Built-in image generation prompt: replace the narrow eyes with modest round
dark-brown pixel eyes matching Mild, one equal upper-left white glint each;
preserve worried eyebrows, sad mouth, sweat drop and the rest of the sprite.
Eye patches from `exec-838ae7ad-e340-4a59-ae6e-bdd77347bf1b.png` were composited
onto the original sprite. Repack via `node scripts/pack-capa-sprites.cjs`.

Animation eye artwork used the built-in image tool, reference
`exec-9ce4c4c4-f3d8-4a33-8d9f-651f58ae1744.png`. Prompt: three aligned sprites
with three-quarter, half and fully closed eyes, neutral closed eyelids and clipped
eye highlights; preserve worried eyebrows, downturned mouth, sweat drop and body.
Only the eye glyphs were retained and aligned to the original round-eye centers.
The shared 288px atlas has four rows; CSS and all frame metadata must match.

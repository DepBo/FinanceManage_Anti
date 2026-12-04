# Almost-empty Capa — round eyes and blink

Four 288×288 poses: normal, three-quarter, half and blink. The original body,
drooping ear, flower, anxious eyebrows, trembling mouth, open purse/coin, scarf,
palette, outer border and cheek highlights are unchanged. Only eye boxes
(77,94,17,20) and (146,93,17,20) are replaced, including removal of the old
eye pixels immediately beneath the new glyph. Both eyes share the same glyph
and upper-left white glint; eyelid frames align to the same eye centers.

Timings: 65/70/160/80/95ms through three-quarter, half, closed, half,
three-quarter, then normal; idle pause 3600ms. The final two spare cells of the
existing four-row 288px atlas are used. Repack with
`node scripts/pack-capa-sprites.cjs` to generate a content-versioned asset URL.

Artwork edited with the built-in image tool. Prompt: four aligned versions of
the original almost-empty sprite with round open, three-quarter, half and neutral
closed eyes matching Worried; clip glints inside eyelids and preserve all other
features. Eye glyphs from `exec-ea8b92f8-949d-4d63-9b7d-0a73a7697c0b.png`
were aligned and composited onto the original body.

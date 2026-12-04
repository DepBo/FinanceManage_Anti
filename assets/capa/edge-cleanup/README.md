# Capa matte fringe cleanup — 2026-12-04

The coordinate masks record only the corrected outer-border pixels. RGB values
are restored from the nearest existing dark brown pixel in the original source,
not from a global replacement color. The same mask is applied to all four eye
poses of each model. Empty's gap mask removes 39 leftover background pixels
between the raised paw and neck. Other alpha values and canvas dimensions are
unchanged. Eyes, cheeks, sweat drop, body interior and purse pixels are unchanged.

Per pose: Mild 380 RGB corrections, Worried 331, Empty 390 RGB corrections
plus 39 cleared pixels. Happy and walking frames already passed the edge audit
and were left unchanged. The checked masks allow the edit to be reviewed without
rerunning a broad automatic white-removal filter.

Built-in image editing produced cleanup reference
`exec-9aebf7b5-cbf3-4f0a-a83f-563105565937.png`. Prompt: remove pale outer matte
halos from three existing sprites, restore the local dark brown outline, preserve
interior highlights, proportions, framing and expressions, transparent background.
The reference redraw was not substituted wholesale: the original artwork was
retained, with selective mask corrections to preserve the approved pixels.

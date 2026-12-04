# Mild Capa — round eyes

`round-eyes-normal.png` is the original 288×288 mild sprite with only two eye
rectangles replaced: (101,71,24,25) and (174,73,25,26). Every pixel outside
these rectangles is unchanged. The animation now uses four unique eye poses:
normal, three-quarter, half and blink. Intermediate and closed-eye artwork is
aligned to the open-eye centers; every pixel outside the two 17×17 eye boxes
(107,75) and (181,78) is identical to the open-eye frame.

Blink timing is 65/70/160/80/95ms through three-quarter, half, closed, half,
three-quarter, followed by normal. Idle pause is 3200ms. The 288px atlas now
has four rows after the Worried animation update; CSS and frame metadata must
match that geometry.

Eye artwork was edited with the built-in image generation tool, then composited
onto the original sprite. Prompt: replace the two narrow vertical eyes with
modest round dark-brown pixel eyes matching Happy, with one upper-left white
glint in each; preserve the original mild sprite's closed U smile, eyebrows,
cheek glints, palette, border, body and framing. Reference output:
`exec-570a8496-fe27-4754-8194-b62bad1f951b.png`.

Animation reference: `exec-512be3be-0874-4967-9c79-acef114c877b.png`, edited with
the built-in image tool. Prompt: three aligned sprites showing three-quarter,
half and fully closed eyes; keep the original body and face, and clip white
glints within the eyelids. Only the eye glyphs were used on the original body.

Repack with `node scripts/pack-capa-sprites.cjs`; this also versions the atlas URL.

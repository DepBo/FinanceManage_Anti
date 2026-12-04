# Mild Capa — round eyes

`round-eyes-normal.png` is the original 288×288 mild sprite with only two eye
rectangles replaced: (101,71,24,25) and (174,73,25,26). Every pixel outside
these rectangles is unchanged. `round-eyes-blink.png` retains the approved
closed-eye frame. Expressions, outer border, body size and timings are unchanged.

Eye artwork was edited with the built-in image generation tool, then composited
onto the original sprite. Prompt: replace the two narrow vertical eyes with
modest round dark-brown pixel eyes matching Happy, with one upper-left white
glint in each; preserve the original mild sprite's closed U smile, eyebrows,
cheek glints, palette, border, body and framing. Reference output:
`exec-570a8496-fe27-4754-8194-b62bad1f951b.png`.

Repack with `node scripts/pack-capa-sprites.cjs`; this also versions the atlas URL.

# Happy Capa artwork

Six transparent 288×288 frames harmonized with the existing mild, worried,
and almost-empty artwork. The first four frames share the same body pixels;
only the eye area changes. Rendered CSS dimensions and interaction timings
remain unchanged.

Run `node scripts/pack-capa-sprites.cjs` to rebuild the lossless atlas and
its content-versioned URL. The historical `capa-sheet-96.webp` filename and
`96` frame-group key are retained for compatibility; its cells are now 288px.
The two approved walking poses are enlarged with nearest-neighbor sampling.

Frame order in the eight-column atlas: open, closed, crouch, tuck, walk A,
walk B, three-quarter, half.

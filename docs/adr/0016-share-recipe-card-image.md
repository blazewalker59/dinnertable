# ADR-0016: Share a recipe as an image, made in the browser

**Status:** Accepted (2026-12-18)

## Context
Members want to send a recipe to a friend who isn't in the family and won't
sign in: one tap, then paste or pick Messages. Recipes are private
(ADR-0001, ADR-0014), so a public recipe link is out. A picture of the
recipe needs no account and no link.

## Decision
- **Share** on the recipe page makes a card image: title, attribution and
  servings, ingredients, numbered steps, notes, the first photo as a header
  (else a floral header) and the dinnertable wordmark, in the app's palette
  and fonts (ADR-0011).
- **Made in the browser with Canvas 2D**, no new dependencies.
  `share-card-layout.ts` is a pure layout (text measurer in, drawing ops
  out, unit-tested); `share-card-render.ts` waits for the web fonts and
  draws it at 2x (1080px wide) as a PNG. Height grows with the recipe;
  long ingredient lists of short lines go two-up. The scale only drops
  below 2x past the ~16M-pixel canvas limit iOS enforces (a ~7,400px-tall
  card).
- **Phones** (coarse pointer + `navigator.canShare({files})`) open the
  native share sheet with the PNG file. iOS only allows that inside the
  tap, and rendering takes longer than the gesture lasts, so the card is
  pre-rendered when the page goes idle and the tap shares the finished
  file. Tapped too soon, the browser refuses; the app says the card is
  ready and to tap again. Closing the sheet is silent.
- **Computers** copy the PNG (`ClipboardItem` given the *promise* of the
  blob, so `clipboard.write()` starts inside the click), with a Download
  link in the toast. No image clipboard, or a refusal: it downloads.

## Alternatives rejected
- **Render in the Worker** (Satori + resvg WASM, or Browser Rendering):
  megabytes of WASM or a paid product for something the browser already
  does. And the share sheet would still need the file inside the tap.
- **DOM-to-image** (html-to-image, `foreignObject`): unreliable web fonts
  and images in Safari, the main target.
- **A public, unguessable link**: the recipe would leave the login. Not
  what the family wants.

## Consequences
- Nothing new on the server; the photo comes from the authenticated,
  same-origin `/img` route, so the canvas isn't tainted.
- Phones fetch the first photo's `full` rendition on recipe pages that have
  one (cached `immutable` after that) to pre-render the card.
- The image is a snapshot: later edits don't change a card already sent.
- `node scripts/share-card-samples.mjs [dir]` renders the test fixtures in
  Chrome to eyeball layout changes.

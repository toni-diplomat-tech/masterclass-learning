# Hand-drawn accessible SVG charts

Research for issue #78 (part of the Host redesign map, #76). Question: can we hand-draw the charts the
redesign needs, accessibly and responsively, without a chart library (ADR 0004)? The charts are answer
progress rings, a grid of Participant tiles coloured by state, stacked Correct / Incorrect / Timed out
bars per Question, and a Participant × Workshop heatmap.

Researched 2026-12-02 against W3C (WCAG 2.2 Understanding, WAI tutorials, WAI-ARIA 1.2, Graphics-ARIA,
CSS Color Adjustment), MDN, and established accessibility practitioners. Contrast ratios below are
computed from `frontend/styles/_palette.scss` with the same formula as `styles/palette.test.ts`.

## Answer

**Yes, and none of the four needs a library.** All four are fixed-shape displays of small, known data:
no axes, scales, ticks, zoom, pan or tooltips, which is where chart libraries earn their weight. Two
of them are better drawn in plain HTML than in SVG:

| Chart | Draw it as | Accessible as |
|---|---|---|
| Answer progress ring | SVG `<circle>` with `pathLength="100"` and a dash, `aria-hidden` | the visible HTML number next to or inside it ("18 / 24 answered"), optionally a `progressbar`/`meter` wrapper like `SegmentedProgress` |
| Participant tile grid | HTML `<ul>` of tiles on CSS grid | each `<li>` has the Nickname plus the state as text (visible icon + visually hidden word) |
| Stacked Correct / Incorrect / Timed out bar | SVG `<rect>`s in a `viewBox` (or `<meter>`s), `aria-hidden` | visible counts per segment, and the same numbers in a table on the page |
| Participant × Workshop heatmap | an HTML `<table>` (the existing `DataTable`) with tinted cells | the table itself; every cell carries its value as text |

The rule that makes this work: **the text carries the data, the graphic only reinforces it.** When the
labels and values are visible text, WCAG treats the graphic as not required for understanding, so the
hardest requirements (1.4.11 3:1 graphics contrast, colour-blind-proof fills) stop binding the drawing
and only bind the text, which our palette test already guards.

## Findings

### 1. Text alternatives: short name plus the data as text

- W3C's complex-images tutorial asks for two things for a chart: a short description that identifies
  it, and a long description that gives "a textual representation of the essential information
  conveyed by the image". It recommends making the long description **visible to everyone**, and shows
  a `<figure role="group">` whose `<figcaption>` can hold headings, paragraphs and **a data table**.
  `aria-describedby` only suits plain text, because the referenced element "is treated as one
  continuous paragraph" and loses table structure.
  ([WAI Images tutorial, Complex images](https://www.w3.org/WAI/tutorials/images/complex/))
- Chartability lists "No table" and "Content is only visual" among its 14 **critical** heuristics,
  next to "No title, summary, or caption" and "Data density is inappropriate".
  ([Chartability POUR-CAF](https://chartability.github.io/POUR-CAF/))

For us: each chart sits in a `<figure>` with a short caption, and the numbers it draws are also on the
page as text (counts on the bars, a number in the ring, the heatmap is itself a table). No hidden
duplicate table is needed when the visible one exists.

### 2. Roles on SVG: `role="img"` or `aria-hidden`, nothing richer

- Meaningful inline SVG: `role="img"` plus an accessible name (`<title>` or `aria-label`), and
  `focusable="false"`. `<title>` "will properly announce" in all tested pairings but shows a native
  tooltip; `aria-label` avoids the tooltip. Decorative SVG: `aria-hidden="true" focusable="false"`,
  always, because some screen readers otherwise announce an unnamed group.
  ([Scott O'Hara, Contextually marking up accessible images and SVGs](https://www.scottohara.me/blog/2019/05/22/contextual-images-svgs-and-a11y.html))
- `img` is "a container for a collection of elements that form an image" with **Children
  Presentational: True**: anything inside an `role="img"` SVG (text, titles on bars) is flattened away.
  `meter` also makes its descendants presentational.
  ([WAI-ARIA 1.2, img](https://www.w3.org/TR/wai-aria-1.2/#img);
  [MDN, meter role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/meter_role))
- Graphics-ARIA 1.0 (a W3C Recommendation, 2018) adds `graphics-document`, `graphics-object` and
  `graphics-symbol` for structured graphics, and itself advises fallback roles (`document`, `group`,
  `img`) for user agents that lack them.
  ([Graphics-ARIA 1.0](https://www.w3.org/TR/graphics-aria-1.0/))
- Putting ARIA table roles on SVG `<g>` elements can expose a chart as a table, but its author
  reported NVDA "struggles" with it in Chrome, Firefox and IE, JAWS only partly in Firefox, and
  recommended a parallel graphical and tabular view.
  ([Léonie Watson, Accessible SVG line graphs, 2017](https://tink.uk/accessible-svg-line-graphs/))

For us: draw the SVG `aria-hidden` and put the words in HTML next to it. That is the pattern
`SegmentedProgress` already follows (spans inside a `progressbar` with a label), and it sidesteps
every SVG/AT support gap above. Use `progressbar` for answers coming in during a Question (a task that
completes) and `meter` for a fixed proportion such as "72% Correct"; MDN says not to use `meter` for
progress, and to prefer native `<meter>` where it fits.

### 3. Colour alone is not enough, and our palette makes that concrete

- SC 1.4.1 (Level A): "Color is not used as the only visual means of conveying information." A
  lightness difference of at least 3:1 counts as an extra cue, but if meaning depends on perceiving a
  specific hue (green good, red bad) another indicator is still required. Techniques for colour inside
  an image: G111 (colour **and pattern**) and G14 (the same information in text).
  ([Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html))
- SC 1.4.11: "parts of graphics required to understand the content" need 3:1 against adjacent colours.
  A chart whose values and labels are shown as text does not rely on the graphic, so it is exempt; so
  is one whose information is given elsewhere (a table or long description). Heat maps are named
  among presentations where the colours are essential, but low contrast chosen as styling does not
  qualify.
  ([Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html))
- Practitioner guidance: use "different patterns or shapes in addition to color, and labeling the
  data", label in context rather than in a far legend, don't hide labels on small screens, don't rely
  on hover, and test with colour-blindness simulators.
  ([Sarah L. Fossheim, An intro to designing accessible data visualizations, 2020](https://fossheim.io/writing/posts/accessible-dataviz-design/))

Measured on today's tokens (contrast ratio, `surface-1` is the card a chart sits on):

| Pair | Dark | Light |
|---|---|---|
| `correct` vs `surface-1` | 10.45 | 5.43 |
| `primary` vs `surface-1` | 3.73 | 5.92 |
| `wrong` vs `surface-1` | **2.08** | 5.20 |
| `surface-3` (empty track) vs `surface-1` | **1.28** | **1.37** |
| `correct` vs `wrong` | 5.03 | **1.04** |
| `correct` vs `primary` | **2.80** | **1.09** |
| `primary` vs `wrong` | **1.80** | **1.14** |

What this means:

- **In Light, green, red and grey have almost the same lightness (1.04 to 1.14:1).** They differ only
  by hue, so to someone with red-green colour blindness or achromatopsia the Correct, Incorrect and
  "selected" fills look alike. Lightness cannot be the second cue in Light; shape and text must be.
- **Incorrect and Timed out share one token (`wrong`)**, by design ("muted grey, never red"). A stacked
  bar that must tell them apart needs a second encoding for Timed out anyway: a hatch pattern (SVG
  `<pattern>` or `repeating-linear-gradient` in HTML), an outline-only segment, or a new token.
- **Dark `wrong` on a card is 2.08:1**, under 3:1. A grey segment's edge is not perceivable enough on
  its own; it is fine once its count is printed on it (exempt under 1.4.11).
- **The empty track (`surface-3`) is 1.28 to 1.37:1** in both themes, so a ring's or bar's "remaining"
  part is barely visible. Acceptable only while the number is shown as text (as the phone's
  "n/N" does for `SegmentedProgress`); otherwise give the track a `border-strong` outline.
- A gap of the card colour between segments gives each segment a hard edge without new tokens.

So: the `--color-*` tokens can carry the **colour** of every encoding, but not the encoding on their
own. Every state needs a non-colour twin: ✓ / ✗ / a clock glyph for Correct / Incorrect / Timed out,
a dashed outline or "–" (`MISSING`) for Not attended, the existing lock icon for "answered", a star or
the Perfect score pill for Perfect score. If the redesign adds chart tokens (e.g. a Timed out fill or
heatmap steps), add them to `_palette.scss` and extend `palette.test.ts` with 3:1 checks against
`surface-1` so a palette change cannot silently break them.

### 4. Forced colours (Windows High Contrast) treat HTML and SVG differently

- In forced colours mode `background-color`, `color`, `border-color`, `fill`, `stroke` and others are
  replaced by system colours at paint time.
  ([MDN, forced-colors](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors))
- But the UA stylesheet gives `svg|svg { forced-color-adjust: preserve-parent-color; }`, so SVG keeps
  its authored colours ("defaulting SVGs to preserving their exact colors", because forced colours
  "can't generally be usefully applied to illustrations"); `currentColor` follows the forced text
  colour.
  ([CSS Color Adjustment 1](https://www.w3.org/TR/css-color-adjust-1/))

For us: an HTML tile or heatmap cell coloured only by `background-color` **loses its state entirely**
in forced colours (every tile becomes `Canvas`). The glyph and text twin from finding 3 survives, which
is another reason to require it. SVG rings and bars keep their colours; check them once in forced
colours anyway, and draw the ring's track with `currentColor` if it should follow the user's palette.

### 5. Scaling from phone to 4K projector

- Draw geometry in a `viewBox` with `width: 100%` and let it scale; nothing needs measuring at
  runtime, so the charts render in Server Components with no `ResizeObserver`.
- **Keep labels and numbers out of the SVG.** Text inside a `viewBox` scales with the drawing, so the
  same label is tiny on a phone and huge on a wall, and ignores our type tokens. Put the numbers in
  HTML around or over the SVG, sized with the existing tokens (`$font-size-*` on the phone,
  `$projector-size-*` `clamp()` sizes on the projector surface via `@include on-projector`).
- Stretching a bar with `preserveAspectRatio="none"` also stretches its strokes; use
  `vector-effect: non-scaling-stroke` (Baseline, widely available since July 2020).
  ([MDN, vector-effect](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/vector-effect))
- For the ring, `pathLength="100"` on the `<circle>` makes `stroke-dasharray` work in percent
  regardless of radius ("`stroke-dasharray` … will assume the start of the path being 0 and the end
  point the value defined in the `pathLength` attribute"); rotate −90° so it starts at 12 o'clock.
  ([MDN, pathLength](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/pathLength))
  Not verified here: `stroke-dashoffset` scaling with `pathLength` in every engine; check in Safari.
- Reflow (SC 1.4.10) requires no two-dimensional scrolling at 320 CSS px, **except** "parts of the
  content which require two-dimensional layout", naming data tables and diagrams.
  ([Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)) So the heatmap may
  scroll sideways on a phone, which `DataTable` already does; a sticky Nickname column would help.
  The tile grid and stacked bars should reflow (CSS grid `auto-fill`/`minmax`, one bar per row).
- Projector: tile and heatmap density is the real limit, not resolution. Chartability's "Data density
  is inappropriate" and "Space does not handle extremes" apply: decide the cap (Nicknames cut off with
  the `truncate` mixin, tiles shrinking to a minimum, then wrapping or summarising) for the largest
  expected room, and test 1 and many Participants.

### 6. Live updates

- `aria-live="polite"` is for updates "not so rapid as to be annoying"; `assertive` interrupts and
  should be used sparingly. `role="timer"` is `aria-live="off"` by default.
  ([MDN, ARIA live regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions))

For us: do **not** make the ring or tile grid a live region that speaks on every Answer (a room of
Participants answering inside 10 s floods a screen reader). Keep the charts silent and, if anything,
announce one summary at a milestone ("All 24 answered", "Revealed: 18 Correct"). Tracking is
read-only on the Host side, so nothing here needs to be focusable.

## Where hand-drawing would be a trap

1. **Text inside the SVG.** It scales with the `viewBox` and leaves the type system; keep all text in
   HTML (finding 5).
2. **Rich semantics inside SVG.** `role="img"` flattens children; ARIA tables on SVG are unreliable in
   NVDA/JAWS. Don't try to make the heatmap an SVG; make it a `<table>` (finding 2).
3. **Hover tooltips and clickable shapes.** Hover fails on touch and keyboard (Chartability
   "Interaction modality only has one input type", Fossheim "avoid relying on hover"). Any drill-down
   (a Participant, a Session, a Question) should be a real link or button in HTML, not an `onClick` on
   a `<rect>`.
4. **Colour-only states**, especially in Light, where green, red and grey are equally light, and in
   forced colours, where HTML backgrounds vanish (findings 3 and 4).
5. **Data-driven geometry vs ADR 0004's "no inline `style` objects".** A bar's width or a ring's dash
   comes from data. Setting it as an SVG attribute (`width="…"`, `stroke-dasharray="…"`) or as a
   native `<meter value>` / `<progress value>` is not a `style` object, so SVG is the ADR-friendly way
   to draw proportions; a `<div>` bar would need inline `style` or a pile of generated classes.
6. **Per-Answer live announcements** (finding 6).
7. **Animation.** Ring fills and bar growth belong behind the `motion` mixin; the global
   reduced-motion rule already zeroes durations.
8. **Scope creep toward a library's job.** If a later screen wants axes with ticks, time series,
   zoom, brushing or positioned tooltips, that is when hand-drawing stops paying; none of the four
   charts here does.

## What the frontend already has

- `components/segmented-progress.tsx`: the accessibility pattern to copy, a `progressbar` with
  `aria-label`, min / max / now, and purely visual children with `data-done` driving colour (no
  inline style). A Question's answer progress could even reuse it, or follow it with an SVG ring.
- `components/countdown.tsx`: a CSS ring (a bordered pill), not SVG, so it cannot show a partial arc.
  Its sizes (`$countdown-size`, `$countdown-ring`, `$projector-size-countdown`) are a ready size scale
  for an answer ring beside it. Note it is `aria-live="polite"` and changes every second; worth
  checking with a screen reader before copying that onto a chart.
- `components/data-table.tsx`: the heatmap's base (scrolls sideways on a phone, header `scope`s,
  tabular figures, "–" for missing values). It would need a cell tint per state and a glyph.
- `components/pill.tsx` (Perfect score as a `success` pill), `option-tile.tsx` (✓ badge on Correct,
  lock icon on a locked Answer): existing non-colour glyphs to reuse in tiles and cells.
- `styles/_mixins.scss`: `visually-hidden` for the spoken state words, `on-projector` for projector
  sizes, `motion` for animation, `truncate` for Nicknames.
- `styles/palette.test.ts`: the place to add 3:1 graphics checks for any new chart tokens.

## Open questions for the redesign

- Should Timed out get its own token or stay `wrong` plus a hatch? (A hatch keeps the "never red"
  rule and needs no new colour.)
- Heatmap scale: discrete steps (Not attended / some Correct / all Correct = Perfect score) read and
  label far better than a continuous gradient; which steps does the Results view (#81) need?
- Largest expected room size, to set the tile grid's and heatmap's density limits on the projector.

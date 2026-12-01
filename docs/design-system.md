# Frontend design system

The look of every screen except `/health`: Apple calm (system font, whitespace, soft corners, frosted glass) and Spotify punch (dark-first, heavy headings, big pill buttons, raised cards), in Mr. Robot colours. The stack decision is [ADR 0004](adr/0004-scss-tokens-and-hand-rolled-components.md); this page is the spec. The code in `frontend/styles/` and `frontend/components/` is the source of truth for exact values.

## Palette

Semantic tokens, emitted as `--color-<name>` (`styles/_palette.scss`). `styles/palette.test.ts` checks AA contrast for every text/surface pair.

| Token | Dark | Light | Use |
|---|---|---|---|
| `bg` | `#0b0b0d` | `#f3f2ee` | page |
| `surface-1/2/3` | `#151518` / `#1f1f23` / `#2a2a2f` | `#ffffff` / `#e9e8e3` / `#dddcd6` | cards, chips and hovers, pressed |
| `text` / `text-muted` | `#f2f1ec` / `#a3a3a8` | `#121214` / `#5a5a61` | copy |
| `border` / `border-strong` | `#34343a` / `#6b6b73` | `#cfcec8` / `#85848c` | dividers / inputs (3:1) |
| `primary` / `on-primary` / `primary-text` | `#e0161e` / white / `#ff5c61` | `#c8101a` / white / `#b00e17` | main action, selection, links, rank 1 |
| `correct` / `on-correct` / `correct-text` | `#33e070` / `#04140a` / `#4ee887` | `#0e7a3c` / white / `#0b6a33` | Correct, Perfect score, success |
| `wrong` / `on-wrong` / `wrong-text` | `#4a4a52` / `#f2f1ec` / `#9a9aa2` | `#6c6c74` / white / `#5a5a61` | Incorrect and Timed out: muted grey, never red |
| `focus` | `#ff5c61` | `#c8101a` | keyboard focus ring |
| `glass`, `scrim`, `qr-bg` | | | frosted surfaces, the dim behind a ConfirmAction sheet, the QR code's white backing |

## Tokens and layout (`styles/`)

- `_tokens.scss`: 4px spacing grid (`$space-1`…`$space-8`), radii (`sm` 8px, `md` 14px, `lg` 20px, `pill`), rem type scale, fluid `projector-size-*` sizes (`clamp()` on the viewport width), breakpoints `md` 40rem and `lg` 64rem, widths (phone 28rem, text 42rem, page 64rem, projector 96rem; sidebar, panel, field and number-input widths inside a screen), the console bar clearance, 48px tap target, 2.75rem control height (inputs, selects, medium buttons), motion durations and easing.
- `_mixins.scss`: `up($bp)`, `focus-ring`, `frosted`, `surface($level)`, `mono`, `motion` (only without reduced motion), `visually-hidden`.
- `_design.scss` forwards both; modules start with `@use "design" as *;`. `_palette.scss` is only used by `app/globals.scss`.
- `app/globals.scss`: theme emission (light on `:root`, dark under the System media query and `[data-theme="dark"]`), reset, base typography, native inputs, selects and tables, and a global reduced-motion kill switch.

## Type

The system sans stack for text. Headings are black weight with tight tracking. JetBrains Mono (`next/font`, `--font-mono`) with tabular figures for Join codes, countdowns, scores, ranks and the wordmark.

## Primitives (`components/`)

- **Button**: pill, `primary` (red fill) / `secondary` (surface) / `danger` (red outline, filled on hover) / `ghost`; `md` / `lg`; `block`; `loading` shows a spinner and disables it. `buttonClass()` styles a link as a button.
- **Card**: raised surface with a shadow; `glass` gives the frosted surface (the start-Session panel).
- **Notice**: status or alert text with a coloured left edge (`info` grey / `success` green / `error` red / `primary` red, for the one thing to act on next).
- **ConnectionStatus**: a live screen's link to live updates, as a `role="status"`; nothing while live. "Connecting to live updates…", "Reconnecting… your Answer is safe", or "Lost connection to live updates." with a Reload button. It stays hidden for its first second (a CSS `animation-delay`, kept under reduced motion), so short drops never flash. `banner` is the projector's prominent bar at the top; `quiet` is the phone's muted line, which turns into an `error` Notice once lost.
- **ConfirmAction**: a destructive Host action (Close Masterclass, Delete Masterclass) behind a `danger` button that asks first in a frosted sheet: a native modal `<dialog>` in the top layer (so it escapes scrolling tables) over `scrim`, with a plain dim as fallback where `::backdrop` can't read custom properties. It states the question and what can't be undone; Cancel has focus and Esc cancels; a backdrop click does nothing (clicker misfires on a projector). It runs the bound server action with a pending confirm button, shows a refusal inside the sheet through FormFeedback and stays open, closes once done, and returns focus to the trigger. Never `window.confirm`.
- **FormFeedback**: what every form says after its action, from one `ActionState` (`idle` / `done` / `refused` / `failed`); the rules are the pure `feedbackNotices()` in `lib/form-feedback.ts`. Refused problems are an `error` alert listing one problem per line, with an optional lead line (import: nothing was changed); a failure is an `error` alert; a described outcome is an inline `success` status (create, import). Nothing while idle, or when the page itself shows the change (open, close, delete) or the form redirects (join, login). No toasts.
- **Field**: a label above its control, then an optional hint and error, tied together with `useId` (`aria-describedby`, `aria-invalid`); the control is a render prop that spreads the wiring. `stacked` for ordinary fields; `hero` for the big mono Join code.
- **Countdown**: a running Question's whole seconds in a mono ring, as an `aria-live` line; `large` on the projector. It only shows a `CountdownState` (`running` / `hurry` / `timeUp`) from the pure `countdownState()` in `lib/countdown.ts`, worked out on the server's clock: the live Masterclass module corrects the device's clock by its offset from the `serverNow` the server sends with each Question, Reveal and current state. It hurries (red ring and text, a pulse behind the `motion` mixin) for the last third of the time limit, at most 5 s (`hurrySecondsFor()`: 3 s of a 10 s Question, 5 s of 15 or 20 s), and shows a muted "Time's up" at the deadline, when the phone's tiles lock too. The lock is only a convenience: the server decides whether an Answer was in time.
- **OptionTile / OptionTiles**: a letter badge plus the option text; `idle` / `selected` (red edge and badge) / `correct` (green edge, ✓ badge, small pop) / `wrong` (muted). One column on the phone, two on the projector.
- **Leaderboard**: rows with a mono rank and points; rank 1 has a red edge, ranks 2 and 3 a raised surface; `highlight` outlines one Participant in green; rows rise in one after another.
- **Page / Stack / Chips / Eyebrow / PageHeader**: the `<main>` width per screen, vertical rhythm, the meta chips (Workshop · Question n of m · Difficulty), small uppercase labels, and a page's `<h1>` with an optional Eyebrow above it (back office, Results, Recap; the projector, play and login screens keep their own shapes).
- **DataTable**: every data table, from `rows`, `rowKey` and `columns` (`header`, `cell`, `kind` `text` / `number` / `code`, `rowHeader`, `srOnlyHeader`). It owns the unpadded card that scrolls sideways on a phone, header `scope`s, right-aligned tabular figures, mono Join codes, "–" for a missing value (`MISSING` in `lib/format.ts`) and the empty state: with no rows it shows `empty` as an EmptyState, never an empty table. `footer` is one row of cells (the Difficulty mix Total). Define `columns` outside render.
- **Pill / MasterclassStatus**: a small uppercase rounded label: `neutral` (surface), `success` (green fill), `muted` (grey outline, no fill), `primary` (red fill). MasterclassStatus takes its tone from the pure `statusTone()` in `lib/masterclass-status.ts` (Draft neutral, Open green, Closed muted outline) and reads out the full term ("Masterclass Closed") as its `aria-label`. Also the HOST badge and the Recap's Perfect score.
- **EmptyState / Hint**: muted text, never a `.muted` class of a screen's own. EmptyState is what a list or table says when it has nothing to show, at the size around it; Hint is a small line that explains or guides.
- **Wordmark**: the `>masterclass.quiz▌` mono wordmark (red blinking cursor) as a home link; `large` on the Host login.
- **AppHeader / ThemeToggle**: a sticky frosted bar with the Wordmark and the System / Dark / Light segmented control (icons only on phones, labels from `md` up). Only the Participant screens and the projector wear it; the Host screens have their own chrome (see Screens).

## Screens

- **Participant phone** (`phone` width, one column, thumb-first): the join screen has a big mono Join code field in a card and a full-width Join button. On play, the Nickname is the hero; waiting shows breathing red dots. A live Question shows its chips, then the Countdown ring (red and pulsing while it hurries), then the Question, then full-width tiles; "Answer locked" sits under them. On reveal, a result banner (green Correct, grey Incorrect or Timed out) sits above the tiles with counts. The Session score is a card with mono points and the rank. The Recap link is a full-width button. A quiet ConnectionStatus sits at the bottom while connecting or reconnecting; tiles not yet answered are disabled until live again, and an Answer already locked stays shown.
- **Recap** (`text` width): a card per Workshop; a PageHeader; each Workshop as `01 Title`; Perfect score is a `success` Pill; each missed Question is a sunken block with "Your Answer" in grey and "Correct" in green.
- **Host projector** (`projector` width, fluid sizes): the Join invitation puts the address and a giant mono Join code beside the QR code on a white card (stacked on narrow screens), with a large Participant count. The start-Session panel (a frosted `<section>`, not a modal: it stays beside the QR code between Sessions) lists the Course's Workshops as Notices with an Eyebrow step label (done on a green edge, the Next Workshop in bold on a red edge, locked ones on a grey edge) above the Difficulty mix for the Next Workshop, a DataTable with a Total footer. A mix that can't start says why under its Total, as passive text tied to the inputs, and Start stays disabled; only a server refusal is an alert. Close Masterclass is a ConfirmAction at the bottom. A live Question uses two columns of tiles, a big countdown and a big mono answer count. On reveal, the correct tile turns green and the others go muted, then the leaderboard follows. A ConnectionStatus banner tops the screen whenever it is not live. The projector follows the Host's theme toggle (no forced theme); Dark is recommended on a projector.
- **Host console: back office and Results** (`app/host/(console)/`, `wide` width): a layout of its own, never the Participant header. A sidebar from `lg` up (a sticky frosted top bar below that) holds the Wordmark with a red HOST badge, links to the Masterclasses and Courses sections, the theme toggle and Log out. A PageHeader on each page (Results puts the Course title and the MasterclassStatus pill in its Eyebrow; the sidebar is the way back, so no back link). Cards for the forms (fields side by side from `md`), and every table a DataTable: Masterclasses (an empty list says "No Masterclasses yet. Create one above."), a Course's Workshops, a Session's Questions and the Participants. Workshops read `01 Title` everywhere (`workshopLabel()` in `lib/format.ts`), here and on the projector; a percentage with nothing to count is "–" (`formatPercent()`).
- **Host login**: a full screen of its own, a brand panel (large Wordmark, "Run the room." pitch, faint terminal grid with a red glow) beside a centred login card from `lg` up, stacked on a phone; the theme toggle sits in the corner and a link sends Participants to the join screen.

## Motion

Short and subtle (120 to 360 ms, one easing): button and tile press scale, correct-tile pop on reveal, result banner pop, the Countdown pulse while it hurries, leaderboard rows rising in sequence, waiting dots, the cursor blink. All of it sits behind `prefers-reduced-motion: no-preference`, and a global rule zeroes durations under `reduce`. Leaderboard reordering is not animated (rows re-render on each update).

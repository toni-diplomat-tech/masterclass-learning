# Cloudflare dashboard design language

Research for issue #77, feeding the Host back office redesign (#76). The question: which layout and visual patterns make the Cloudflare dashboard feel like a professional back office, and which of them map onto our tokens and primitives (ADR 0004, `docs/design-system.md`)? This note records facts and the gap. It does not design our screens.

Researched 2026-12-02.

## Sources and how far to trust them

- **Kumo** (`github.com/cloudflare/kumo`, docs at kumo-ui.com) is Cloudflare's open-source React component library (Base UI + Tailwind v4, MIT). Read at commit `6b9c344992d8` (2026-12-01); latest release `@cloudflare/kumo@2.19.1` (2026-11-24). Cloudflare ties it to the dashboard itself: its chart colour page says "Semantic and categorical color tokens for Cloudflare dashboard charts" [K-chart], its design skill is "Cloudflare product design guidance" [K-skill], and the blog redesign used "patterns established by the Kumo design system" for "visual and structural consistency between the Cloudflare homepage, dashboard, and marketing sites" [B-emdash]. Kumo source is the closest primary source for exact values; the production dashboard's own code is private.
- **Cloudflare blog and developer changelog** for what the live dashboard does (navigation, dark mode, appearance setting).
- Not used: third-party "Cloudflare design.md" write-ups (shadcn.io, webdesignhot, opendesigner and similar). They disagree with each other and with Kumo source.
- Not verified: live screenshots of dash.cloudflare.com (it needs a login). Where a fact comes only from Kumo, it is a Kumo fact, not proof that every dashboard page does the same.

Source keys are listed at the end.

## Findings

### Sidebar and account/zone navigation

- **Two levels, one sidebar.** The dashboard has an account level and a zone (domain) level; Kumo's Sidebar ships "Sliding views" that animate the sidebar between an "Account" nav and a "Zone" nav (`SidebarSlidingViewsDemo`, "Sidebar with animated sliding views between Account and Zone navigation") [K-sidebar-demo]. Sites are switched with "the site switcher from the sidebar navigation" or a "starred" filter on Home; up to 10 starred sites per account [B-star].
- **Account switcher sits at the top of the sidebar.** Zero Trust (2023): "Accounts are viewed and switched from the top of the sidebar", plus a one-click link back to the main dashboard and help links (Community, docs, support) at the top of the nav [B-zt-nav]. 2026 changelog: "Create Account" sits "in the account switcher (top left)", and the Accounts list and switcher group Organizations [CL-fund]. Kumo's demo has a full `AccountSwitcher` (name + icon in a dropdown) and a `CompactAccountSwitcher` (initials avatar, name "one tap away") [K-sidebar-demo].
- **Structure** [K-sidebar-docs, K-sidebar]: `Header` and `Footer` pinned above and below a scrolling area; `Group` + `GroupLabel` sections (demo labels: Overview, Platform, Build, Details); `MenuButton` with a leading icon; collapsible sub-menus; `MenuBadge` (e.g. "Beta"); `Sidebar.Loading` skeleton rows while routes and permissions resolve.
- **Size and density** [K-sidebar]: expanded width `16.25rem` (260px); icon-only rail `57px`; resizable variant 180-400px. A menu row is `min-h-8.5` (34px), `px-3`, 14px medium text, `rounded-lg`; small rows 28px.
- **Active state is neutral, not brand.** Active and hover both use `--sidebar-active-bg: var(--color-kumo-tint)` (a light grey fill); text stays `text-kumo-default`. A parent whose child is active drops its own fill [K-sidebar].
- **Collapse modes** [K-sidebar, K-sidebar-docs]: `collapsible: "icon" | "offcanvas" | "none"` (default `icon`); `tooltip` shows labels when collapsed; `peekable` expands temporarily on hover/focus; 250 ms with `cubic-bezier(0.77, 0, 0.175, 1)`, respecting reduced motion. Keyboard shortcuts exist to toggle the sidebar and expand/collapse all menus [CL-shortcuts, via search; not opened].
- **Labels name tasks, not products.** The Cloudflare One nav rework (2025-11-17) "removed product names from many top-level items so labels describe tasks", moved settings "closer to the tools they affect", and made search match old and new names [CL-one-nav]. Its top-level items include Overview, Insights (all analytics/logs consolidated), Networks, Team & Resources; Tunnels became a tab under Networks > Connectors [CL-one-nav].

### Page headers

Kumo's `PageHeader` block [K-pageheader]:

- Stack of up to three bands: a **breadcrumbs row** with a bottom border; a **title + description** (`h1` `text-3xl font-semibold`, description `text-base text-kumo-subtle`, `max-w-prose`); a **tabs row** with a bottom border and page **actions on the right** (`children` render in the tabs row, right-aligned).
- Spacing variants `compact` / `base` / `relaxed` (gap 4 / 8 / 16px).
- Docs title: "A composite component that combines breadcrumbs and tabs for page navigation."

### Tabs

Kumo `Tabs` [K-tabs, K-tabs-docs]:

- Two looks: `segmented` (default; "Pill-shaped indicator on a filled track", 36px tall) and `underline` (a 2px `bg-kumo-brand` bar under the text, 30px tall). `sm` is 26px "to match Input size=sm", for toolbars and filter rows.
- Animated active indicator; tabs "automatically scroll horizontally when there are many items", and overflowing segmented tabs get scroll buttons at the clipped edge.
- In the live dashboard, sections use tabs inside a page (e.g. Networks > Connectors > Tunnels tab) [CL-one-nav]; product pages have Analytics / Logs / Playground views [CL-fund].

### Cards and stat tiles

- **LayerCard** [K-layercard]: plain surface card is `rounded-lg` (8px), `bg-kumo-base`, `shadow-xs`, `ring ring-kumo-line`. The "layered" form is an `elevated` outer shell holding a `Secondary` header strip (16px padding, medium weight, `text-kumo-subtle`) above a `Primary` inner card (`bg-kumo-base`, `ring-kumo-fill`). Docs: "A card component with a layered visual effect, perfect for navigation or feature highlights."
- **Design rules** [K-tips]: never stack LayerCards; put the section heading *outside* the card ("Recent requests" heading, then the card); never combine a border with a drop shadow (use a transparent `ring` instead); radii must be concentric when 8px or less apart (outer = inner + padding); vertical padding slightly smaller than horizontal (`px-5 py-4`); related text closer together than the content it belongs to (title/description `gap-1.5`, then `gap-6` to the button).
- **Stat tiles: no dedicated component.** Kumo has `Meter` (label `text-xs text-kumo-subtle` above a value `text-sm font-medium tabular-nums` and a bar) [K-meter] and a chart card pattern in its docs (title, `text-sm` subtle description, link button, then the chart in a `bg-kumo-base` well under a hairline border) [K-chartcard]. Numbers use tabular figures.
- **Grid** [K-grid]: named responsive layouts, all one column on a phone: `2up`, `2fr/1fr` and `1fr/2fr` (main + side), `3up`, `4up`, and a `6up` that starts at 2 across and grows to 6 on XL (a fit for small stat tiles). Gaps: 0, 12px, responsive 8/24/32px, 32px.
- The dashboard puts usage widgets in a **side column** of product overview pages (spend, billing cycle, "Create budget alert") [CL-fund, 2026-06-04].

### Tables

- Zero Trust adopted "the same table UI used by other Cloudflare products, since tables are a common way to present large amounts of data" [B-zt-nav].
- Kumo `Table` [K-table]: cells `p-3` (12px); header cells 14px semibold, `bg-kumo-base`, bottom border `kumo-fill`; `compact` header (`text-xs`, `bg-kumo-elevated`, `py-2`); `sticky` header row; sticky left/right columns with "a gradient fade on the inner edge so the sticky boundary isn't a hard clip"; a `selected` row tint; `auto` or `fixed` layout.
- Kumo also ships `Pagination`, `Breadcrumbs`, `ClipboardText` and `InlineCopyText` for IDs, and `ResourceList` and `DeleteResource` blocks [K-tree].

### Density and typography

- **14px content, 16px+ only for headings**: "All content text — body, buttons, data, other interactables — must be 14px in size. 16px and above are restricted to headings and subheadings." [K-tips]. Type scale: xs 12px, sm 13px, base 14px (line-height 1.5), lg 16px [K-config].
- **Weights**: "Never use `font-bold`. Use `font-semibold` for headings and `font-medium` for bold inline text." [K-tips].
- **Case and tracking**: "Always sentence case headings. Never capitalize or uppercase headings"; "Never change the font's tracking" [K-tips]. (The docs site itself sets `letter-spacing: -0.01em` globally [K-global].)
- **Typeface**: the Kumo docs use Inter with stylistic sets `cv02 cv03 cv04` [K-global]; the library itself does not fix a family. Inline mono text at about 0.9em [K-tips].
- **Controls**: default tabs and controls are 36px (`h-9`), small 26px [K-tabs]; sidebar rows 34px [K-sidebar].
- **Hover is instant**: "Never transition colors for hover states ... Transitions on fast interactions make the UI feel sluggish." [K-tips]. Sticky bars get a bottom border to separate them from content [K-tips].

### Colour, light and dark

- **Mostly neutral greys; colour carries meaning only.** Kumo's semantic surfaces are all neutral: `canvas` (page, 98.75% L light / 10% dark), `elevated`, `recessed`, `base` (white / 17%), `tint` (hover and active fill), `control`, `fill`, `line` (10% black alpha in light) and `hairline` [K-config]. Lint blocks raw colours and `dark:` variants; "dark mode automatic via `light-dark()` in CSS custom properties", switched by `data-mode="light"|"dark"` [K-agents].
- **Two brand colours with separate jobs**: the action fill `kumo-brand` is **blue** (`oklch(0.5772 0.2324 260)`, hover blue-700); brand **orange** `#f6821f` is a text colour only [K-config]. 2021 post: "blue for calls to action" [B-dark].
- **Status set**: info (blue), success (emerald), warning (orange/amber), danger (red), each as a strong colour, a text colour and a translucent `*-tint` background for banners and badges [K-config].
- **Charts have their own palettes** [K-chart, K-color]: semantic (Attention `#FC574A`, Warning `#F8A054`, Success `#00A63E`, Neutral, Disabled, Skeleton), "intentionally adjust[ed] ... to be less visually aggressive than badges"; a categorical palette cut from 16 to 5 tokens ("cycle those tokens with modulo"), CVD-tested; a 5-step sequential blue for density.
- **Dark mode** (2021) [B-dark]: built by reversing the luminosity scale and keeping hue and saturation, so brand and meaning survive. Pure black was "too intense and harsh"; they moved to an off-black grey (`#1D1D1D`). Text pairs meet 4.5:1 and every interactive state at least AA. Nav app icons are outlined in dark mode, filled when selected. Stated goal: "the overall aesthetic of dark mode to be subtle".
- **Theme choice**: Profile > Settings > Dashboard appearance offers Dark, Light or "Use system setting" [D-appearance]. Zero Trust follows the account choice (2025-04-30) [CL-zt-dark].

### Empty states

Kumo `Empty` [K-empty]: a bordered box (`rounded-xl`, `border-kumo-fill`, `bg-kumo-control`), centred: a 48px icon, a title, a description (balanced, max width), an optional copyable command line (`$ npm install …`) and optional action buttons. Sizes `sm` / `base` / `lg` (padding 24×32, 40×64, 48×80). Docs: "A component to display when there's no content or data to show, with optional command line and actions." New Organizations also get a dismissable onboarding checklist [CL-fund].

### Small screens

- Below **768px** the sidebar "renders as a mobile dialog sheet instead of the desktop aside rail"; `fullScreenOnMobile` makes the sheet full width [K-sidebar].
- Tabs scroll sideways rather than wrap [K-tabs-docs]; Grid layouts drop to one column [K-grid]; tables scroll with sticky columns [K-table].
- The 2018 zone overview was "redesigned from top to bottom for responsiveness across various devices and screen widths" [B-2018].

## Translation to our tokens and primitives

Our back office today (`app/host/(console)/console.module.scss`, `docs/design-system.md`): a 15rem sidebar from `lg` (64rem) up, a frosted top bar with a sideways-scrolling nav below it; active link = `surface-2` fill plus `primary-text` colour; PageHeader = Eyebrow + `h1`; Card = `surface(1)` (border, `radius-lg` 20px) plus `$shadow-raised`; DataTable with 8×12px cells and muted 14px headers; EmptyState = muted text.

### Already translates

| Cloudflare pattern | Ours |
|---|---|
| Semantic, theme-switched colour tokens; no raw colours | `--color-*` from `_palette.scss` (ADR 0004) |
| Dark / Light / System choice | ThemeToggle, `mq_theme` cookie, `data-theme` |
| Neutral surface ladder (base / tint / recessed) | `bg`, `surface-1/2/3` |
| `line` vs stronger control border | `border` / `border-strong` |
| Off-black dark base, AA contrast checked | `#0b0b0d`, `palette.test.ts` (ours is darker than Cloudflare's chosen `#1D1D1D`) |
| Sidebar with pinned footer; neutral fill for active | console sidebar grid (brand / nav / footer); active uses `surface-2` (but also recolours text red) |
| PageHeader title | `PageHeader` + `Eyebrow` |
| Table with right-aligned tabular numbers, sideways scroll | `DataTable` |
| Status label | `Pill` / `MasterclassStatus` |
| Danger action behind a confirm | `ConfirmAction` |
| Tabular figures for numbers | `mono` mixin |
| Reduced motion respected | `motion` mixin, global kill switch |

### Conflicts with our current look

These are differences to decide on in the redesign, not recommendations: our 16px base text and black-weight, tight-tracked headings (Kumo: 14px content, semibold, no tracking changes); uppercase Eyebrows, Pills and table-header letter-spacing (Kumo: sentence case, never uppercase headings); a red brand doing action, selection and links (Kumo splits action-blue from brand-orange and keeps selection neutral); card border plus shadow (Kumo: ring, never border with shadow); 20px card radius and pill buttons (Kumo: 8px cards); colour transitions on hover (Kumo: instant); 44px controls (Kumo: 36px on desktop).

### Missing tokens

- **Dense type scale for the console**: a 12px step (`$font-size-xs` is 13px) and a semibold weight (`$font-weight-semibold: 600`; we have 400/500/700/800).
- **Status colours beyond correct/wrong/primary**: `warning` and `info` (with `*-text`), and translucent **tint** backgrounds (`success-tint`, `warning-tint`, `danger-tint`, `info-tint`) for banners and badges.
- **`hairline`** (a fainter divider than `border`) and possibly an `elevated` vs `recessed` pair if a layered card is wanted.
- **Chart / data-vis colours** for visual-over-text tracking: a small categorical set (Kumo uses 5), semantic chart colours softer than status colours, and a sequential ramp. Each would need both themes and `palette.test.ts` coverage.
- **Console control height** (36px) and **sidebar row height** (34px), **collapsed sidebar width** (57px rail) and a **sidebar breakpoint** (Kumo 768px; ours switches at `lg` 1024px).
- **Smaller card radius** (8px) and a **ring-style border** mixin if the console goes flatter.

### Missing primitives

- **Tabs** (link-based, `aria-current`), segmented and/or underline, scrolling sideways on overflow; our only segmented control is inside ThemeToggle. Needed for Overview / Live / Results.
- **PageHeader slots**: description, a tabs band and right-aligned actions; optionally breadcrumbs (today the design system says the sidebar is the way back).
- **Sidebar parts**: nav item with icon, group label, badge, collapsed icon rail with tooltips, and a mobile sheet (could reuse the native `<dialog>` approach of ConfirmAction).
- **Icon set**: there is no icon primitive; icons are inline only in OptionTile and ThemeToggle. A sidebar, empty states and stat tiles all assume icons.
- **Stat tile** (label, big tabular value, optional delta or meter) and a **Meter / bar**; `SegmentedProgress` covers only steps.
- **Responsive grid** with named layouts (2-up, main + side, 3/4/6-up tiles).
- **Card with a header row** (title and actions outside or atop the card), per the "heading outside the card" rule.
- **Rich EmptyState**: icon, title, description, action; ours is text only.
- **Banner** with tinted background (our Notice is a coloured left edge).
- **DataTable additions**: sticky header, sticky first column, compact density, selected row.
- **Skeleton / loading rows** (Kumo `SkeletonLine`, `Sidebar.Loading`).
- Charts (if tracking goes beyond tiles and bars): Kumo uses ECharts; any choice here touches ADR 0004 ("Sass is the only dependency we wanted to add").

## Sources

- [K-agents] Kumo `AGENTS.md`: https://github.com/cloudflare/kumo/blob/6b9c344992d8/AGENTS.md
- [K-config] Kumo theme config (all semantic colours and type scale): https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/scripts/theme-generator/config.ts
- [K-tips] Kumo design rules (source of the "Design skill" page, https://kumo-ui.com/skill): https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/components/skill/design-tips.tsx
- [K-skill] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/pages/skill.astro
- [K-sidebar] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/sidebar/sidebar.tsx
- [K-sidebar-docs] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/pages/components/sidebar.astro
- [K-sidebar-demo] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/components/demos/SidebarDemo.tsx
- [K-pageheader] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/blocks/page-header/page-header.tsx
- [K-tabs] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/tabs/tabs.tsx
- [K-tabs-docs] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/pages/components/tabs.mdx
- [K-table] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/table/table.tsx
- [K-layercard] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/layer-card/layer-card.tsx
- [K-empty] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/empty/empty.tsx
- [K-meter] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/meter/meter.tsx
- [K-grid] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/grid/grid.tsx
- [K-chart] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/pages/charts/colors.mdx
- [K-color] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo/src/components/chart/Color.ts
- [K-chartcard] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/components/demos/Chart/ChartCard.astro
- [K-global] https://github.com/cloudflare/kumo/blob/6b9c344992d8/packages/kumo-docs-astro/src/styles/global.css
- [K-tree] Kumo components and blocks: https://github.com/cloudflare/kumo/tree/6b9c344992d8/packages/kumo/src
- [B-dark] "Dark mode for the Cloudflare dashboard" (2021-09-29): https://blog.cloudflare.com/dark-mode/
- [B-zt-nav] "New Zero Trust navigation coming soon" (2023-03-07): https://blog.cloudflare.com/zero-trust-navigation/
- [B-star] "Star your favorite websites in the dashboard" (2023-08-24): https://blog.cloudflare.com/star-your-favorite-websites-in-the-dashboard/
- [B-2018] "A new look on your Cloudflare dashboard" (2018-12-11): https://blog.cloudflare.com/a-new-look-on-your-cloudflare-dashboard
- [B-emdash] "The Cloudflare Blog – Brought to you by EmDash" (2026-08-24): https://blog.cloudflare.com/cloudflare-blog-uses-emdash/
- [CL-one-nav] "New Cloudflare One navigation and product experience" (2025-11-17): https://developers.cloudflare.com/changelog/post/new-cloudflare-one-navigation-and-product-experience/
- [CL-fund] Fundamentals changelog (2026 entries: account switcher, product sidebars, onboarding checklist): https://developers.cloudflare.com/changelog/product/fundamentals/
- [CL-shortcuts] Keyboard shortcuts for the dashboard (seen only as a search result, not opened): https://community.cloudflare.com/t/cloudflare-fundamentals-keyboard-shortcuts-for-the-cloudflare-dashboard/925078
- [CL-zt-dark] "Dark mode for Zero Trust dashboard" (2025-04-30): https://developers.cloudflare.com/changelog/2025-04-30-zero-trust-dashboard-dark-mode/
- [D-appearance] Dashboard appearance: https://developers.cloudflare.com/fundamentals/user-profiles/customize-account/

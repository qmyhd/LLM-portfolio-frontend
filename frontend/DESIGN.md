# LLM Journal design system

A private trading journal with live numbers in it. One idea per area, numbers first, colour only where it means something. The sky behind a page says which part of the site you are in.

Tokens live in `src/app/globals.css` and reach components through `tailwind.config.ts`. Change a value there and nowhere else. No hex in components.

## Colour

| Token (`--c-…`) | Value | Classes | Means |
|---|---|---|---|
| ink | #F5F7FF | `text-foreground` | values, titles, body |
| muted | #C2CDF2 | `text-foreground-muted` | labels, secondary copy |
| subtle | #AFBDEA | `text-foreground-subtle` | axes, placeholders |
| up / down | #5DF2B0 / #FF9DB0 | `text-up` `bg-down` (older: `profit`, `loss`) | direction, always with a sign or arrow |
| amber | #FFCF66 | `text-amber` (older: `status-warning`) | section headings, "watch this" |
| cyan | #6FE7FF | `text-cyan` (older: `primary`) | tickers, links, the selected control |
| note | #E7B0FF | `text-note` | notes |
| level | #9DB4FF | `text-level` | a price level that is neither target nor stop; mixed; buys |
| on-bright | #07204A | `text-on-bright` | text on any bright fill |
| panel | #060B26 at 66% | `card`, `bg-background-secondary` | data surfaces, inputs |
| overlay | solid, per sky | `bg-overlay` | anything that floats: sheet, menu, tooltip |
| line / edge | white 17% / 12% | `border-line` `border-edge` | dividers / card edges |

Zero is muted, not green. Unknown or hidden is a dash, never 0. A holding with no market price says "Price pending".

Stock Tailwind hues (`purple-400`, `green-500`…) are mapped onto these tokens so older markup stays in the palette. Do not use them in new code.

### Skies

One fixed layer behind the page (`.page-sky`), chosen by `skyFor()` in `src/lib/nav.ts`:

- **sky** #21569E to #0D306F: home, portfolio
- **dusk** #4A5FC4 to #272B74: ideas, videos, stock
- **night** #443784 to #1C1B5A: timeline, story, profiles, credibility, settings, sign-in

### Contrast

Text is at least 4.5:1 on the lightest stop it can sit on. Straight on the page, some tokens fail that (muted on dusk is 3.6:1), so `globals.css` lightens them there and restores the exact values inside `.card`, `.surface`, `dialog` and panel-coloured elements. A new kind of surface needs the class `surface`. Never put panel tokens on the page by hand.

## Type

- **Geist** for words, **Geist Mono** (`font-mono`, tabular) for every number and ticker, **Newsreader** (`font-serif`, `.headline`) for the one-sentence page headline and quoted notes only. All self-hosted.
- Sentence case everywhere. No all-capitals labels. Nothing under 11 px (`text-2xs`).
- Sizes in use: headline 31 (25 on phones), lead number 46, card number 25, heading 15, body 15/14, detail 13, axis 11.

## Shape and space

Radius 16 for cards (`rounded-card`), 10 for controls (`rounded-control`), 7 for chips (`rounded-chip`). Content column 1180 px. Cards pad 18 (16 on phones), gaps are 16 to 20. Hierarchy comes from type and space first, borders second. Only floating things have a shadow (`shadow-float`).

Headlines and quoted notes sit on the open page. Data sits in cards. Do not nest cards; divide with `border-line`.

## Motion

One curve, `--ease` = cubic-bezier(.32,.72,0,1). Press 120 ms, state 200, sheets 350, chart draw 500.

- Animate `transform` and `opacity` only. Hover colours switch at once, with no fade. No `transition-all`, no `transition-colors`.
- Motion answers the person: presses dip, the pill slides, sheets follow the finger, changed numbers roll. Nothing animates because it arrived.
- Blur on the sticky header only.
- Reduced motion turns everything off globally. An element whose fade should survive carries `data-fade`.

## Loading

Cached data paints at once. Skeletons are the exact size of what replaces them and stay invisible for 150 ms. No page spinners. Every section has its own loading, empty and error state; one failure never takes the page down.

## Components

| Need | Use |
|---|---|
| Page column, page title | `Page`, `PageHeader` (`components/layout/Page`) |
| Data container, its title row | `Card`, `SectionHeading` (`ui/Card`) |
| Summary number | `StatCard` (`ui/Card`) |
| Bright label, one per row | `Tag`, `DirectionTag` (`ui/Chip`) |
| Quiet detail, on/off filter | `Chip`, `FilterChip` (`ui/Chip`) |
| One of a few; sibling pages | `SegmentedControl`, `SegmentedLinks` (`ui/SegmentedControl`) |
| How full; parts of a whole; place on a scale | `Meter`, `SplitMeter`, `ScaleMeter` (`ui/Meter`) |
| Percent change | `Change` (`ui/Change`) |
| Number that updates live | `RollingNumber` (`ui/RollingNumber`) |
| Drawer on desktop, bottom sheet on phones | `Sheet` (`ui/Sheet`) |
| Small list under a button | `Menu` (`ui/Menu`) |
| Link inside the app; ticker | `AppLink`, `TickerLink` |
| Going to a page from code | `useNavigate` (`layout/PageTransition`) |
| Waiting, nothing there, failed | `Skeleton`, `EmptyState`, `LoadError` |
| Section below the first screen | `WhenNear` around a `next/dynamic` component |
| One line over time | `CurveChart` (`components/charts`) |
| Canvas chart colours | `token()`, `chartBase()` (`lib/theme`) |

Buttons are classes: `btn-primary`, `btn-secondary`, `btn-ghost`, `icon-btn`. Text fields: `input`.

## Charts

Horizontal grid only. Up and down in their tokens, price line or last point marked, moving averages cyan (fast) and amber (slow), levels dashed and labelled. Axis labels 11 px mono on the right. Every chart has a one-sentence `aria-label`.

## Phones

Bottom tab bar with safe-area inset. Touch targets 44 px (38 inside a segmented control). Nothing scrolls sideways at 375 px except the ticker strip and a table inside its own card. Drawers become sheets.

## Privacy

Guests and family see percentages only. `null` from the server means hidden: print nothing or a dash, never compute a stand-in.

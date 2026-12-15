---
version: 0.1-draft
name: LLM-portfolio
description: A private trading-research dashboard. Dark, quiet, number-first. Reads like a terminal, edited like a journal. Default is Direction A (Refined Terminal); B, C and D are theme overrides of the same tokens (see /lab).
colors:
  bg: "#0b0d10"
  panel: "#12151a"
  panel-raised: "#181c22"
  line: "#232932"
  line-hover: "#363d49"
  ink: "#e7e9ee"
  ink-muted: "#9aa3b2"
  ink-faint: "#636d7e"
  accent: "#7c8cff"
  accent-strong: "#5865f2"
  gain: "#34c58a"
  loss: "#f0616d"
  caution: "#f2b33d"
  chart-sma-fast: "#7c8cff"
  chart-sma-slow: "#f2b33d"
  chart-volume-up: "rgba(52,197,138,.28)"
  chart-volume-down: "rgba(240,97,109,.28)"
  note: "#F4B740"
  level: "#A7B1FF"
typography:
  display: { fontFamily: "Inter", fontSize: "44px", fontWeight: 700, lineHeight: 1, letterSpacing: "-0.02em" }
  title: { fontFamily: "Inter", fontSize: "28px", fontWeight: 700, lineHeight: 1.15, letterSpacing: "-0.02em" }
  heading: { fontFamily: "Inter", fontSize: "16px", fontWeight: 600, lineHeight: 1.3 }
  body: { fontFamily: "Inter", fontSize: "14px", fontWeight: 400, lineHeight: 1.45 }
  label-caps: { fontFamily: "Inter", fontSize: "11px", fontWeight: 600, lineHeight: 1.2, letterSpacing: "0.08em", textTransform: "uppercase" }
  number-lg: { fontFamily: "JetBrains Mono", fontSize: "24px", fontWeight: 600, lineHeight: 1.1, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" }
  number-md: { fontFamily: "JetBrains Mono", fontSize: "14px", fontWeight: 500, fontVariantNumeric: "tabular-nums" }
  axis: { fontFamily: "JetBrains Mono", fontSize: "11px", fontWeight: 400 }
rounded: { none: 0, sm: 6px, md: 10px, pill: 999px }
spacing: { xxs: 4px, xs: 8px, sm: 12px, md: 16px, lg: 24px, section: 32px }
components:
  card: { backgroundColor: "{colors.panel}", textColor: "{colors.ink}", rounded: "{rounded.md}", padding: "{spacing.md}" }
  stat-tile: { backgroundColor: "{colors.panel}", typography: "{typography.number-lg}", rounded: "{rounded.md}", padding: "{spacing.md}" }
  chip-gain: { textColor: "{colors.gain}", rounded: "{rounded.pill}", typography: "{typography.number-md}" }
  chip-loss: { textColor: "{colors.loss}", rounded: "{rounded.pill}", typography: "{typography.number-md}" }
  segmented-control: { backgroundColor: "{colors.panel-raised}", rounded: "{rounded.sm}", textColor: "{colors.ink-muted}" }
  table-row: { backgroundColor: "{colors.panel}", textColor: "{colors.ink}", padding: "{spacing.xs}" }
---

# LLM-portfolio design system

## Overview
A research notebook that happens to have a live chart in it. The user reads dozens of numbers a session, so the system optimises for scan speed: monospace tabular figures for every number, one accent colour, hairlines instead of shadows, and colour reserved for meaning (gain, loss, caution). Everything else is greys. Guests and family see percentages only; layouts must hold up when dollar figures are hidden.

Four directions are prototyped at `/lab` (owner-only) with the same three screens. This file documents Direction A, the base. Each other direction is a variable override (see "Themes").

## Colors
### Surfaces
- **bg** `{colors.bg}`: page. Near-black with a blue cast; not pure black so charts can use true black for nothing.
- **panel** `{colors.panel}`: cards, tables, chart frames.
- **panel-raised** `{colors.panel-raised}`: hover rows, selected segments, popovers.
- **line** `{colors.line}`: every border and divider. 1px. Never a shadow for separation.

### Text
- **ink** `{colors.ink}` for values and titles, **ink-muted** for labels and secondary copy (AA on panel), **ink-faint** only for decoration and axis ticks, never for information the user needs.

### Meaning
- **gain** `{colors.gain}` / **loss** `{colors.loss}` / **caution** `{colors.caution}` / neutral = ink-muted.
- Rule: gain and loss are never colour alone. Always pair with a glyph (▲ ▼ •) or a sign. About 8% of men misread red/green.
- Zero or missing is neutral, not green. Unknown is an em dash, not 0.
- Gain/loss only describe direction of a number. Do not reuse green for "success" buttons or red for "delete" outside destructive confirmations.

### Brand
- **accent** `{colors.accent}` is focus rings, selected states, links and the single highlighted stat tile. `accent-strong` (current Discord blurple) remains for filled buttons.

### Trade-story hues (kept as-is, they already work)
`note` amber for the author's note, `level` periwinkle for target and stop levels, buy teal and sell coral inside the story chart only.

## Typography
Two families. **Inter** for words, **JetBrains Mono** for every figure, ticker and timestamp.

| Style | Use |
|---|---|
| display 44/1 | ticker on a trade story |
| title 28 | stock name |
| heading 16 | panel titles in prose layouts |
| body 14/1.45 | copy |
| label-caps 11, +0.08em | stat labels, panel headers |
| number-lg 24 | stat tiles |
| number-md 14 | table cells, chips |
| axis 11 | chart ticks. Floor is 11px, never smaller |

Principles: `font-variant-numeric: tabular-nums` on every number; sign characters use the true minus (U+2212); percentages one decimal in lists, two in detail views; tickers uppercase mono with +0.02em tracking.

## Layout
- Spacing scale 4/8/12/16/24/32. Cards pad 16; dense tables pad 8 vertical.
- Page max width 1180, 20px gutters; below 900px every grid collapses to one column and the 4-up stat row to 2-up.
- Stat row first, then chart + table pair (60/40), then feed. Stock page: chart (fluid) + 340px indicator rail.
- Density is a mode, not a mood: **comfortable** (A) and **dense** (C) share tokens; dense drops padding to 8, type to 12, row height to 24.

## Elevation & Depth
Flat. Depth = border + one step of surface lightness. Shadows only for floating layers (drawer, popover, tooltip). Glass blur is reserved for the Altitude theme.

## Shapes
Radius 10 on cards, 6 on controls, pill on chips only. Charts have square frames inside rounded cards.

## Charts
- Gain candles filled gain, loss candles filled loss; wicks 1px same colour. Volume bars at 28% opacity under the price, never above 20% of plot height.
- Grid: dotted `line`, horizontal only. No vertical grid.
- Moving averages 1.6px: fast = accent, slow = caution, third = gain. Always labelled in a legend row using the same colour.
- Last price: filled `ink` tag on the axis, text `bg`.
- Levels (target/stop/entry): dashed 1.2px, label above the line inside the plot, colour by meaning (target gain, stop loss, other level).
- Markers: buy = filled gain circle below the bar, note = caution dot above, hit = gain circle with label. Keyboard-focusable markers get a 2px accent ring.
- Area charts (equity): line 2px, fill gradient of the line colour 38% to 0%.
- Axis labels 11px mono, right side. Chart type and colours must survive grayscale: pair colour with line style or glyph.
- Never animate chart data on load beyond a 180ms fade.

## Components
- **Stat tile**: label-caps, number-lg, one-line caption in ink-faint. One tile per row may be "hero" (accent border).
- **Table**: header label-caps ink-faint, row hover panel-raised, 1px dividers, numbers right-aligned.
- **Chip**: 11px mono, 1px currentColor border, transparent fill. Sentiment chips: bullish gain, bearish loss, neutral caution.
- **Segmented control**: selected = panel-raised + 2px accent underline; `aria-pressed`.
- **Claim row** (trade story): ✓ filled gain circle for hit, hollow circle for open, loss circle for missed.
- **Indicator row** (stock rail): label left in ink-muted, value right in mono, tone by meaning, trailing flag glyph (▲ ! •).
- **Sample/empty banner**: dashed line, 11px mono, centred.

## Motion
180ms ease-out for fades and border colour; 200ms for drawers. No parallax, no looping animation outside loaders. `prefers-reduced-motion` collapses everything to ~0.

## Themes (overrides, same token names)
| | bg | panel | accent | gain | loss | fonts |
|---|---|---|---|---|---|---|
| A Refined Terminal (default) | #0b0d10 | #12151a | #7c8cff | #34c58a | #f0616d | Inter / JetBrains Mono |
| B Altitude | ladder #21569E #174A8D #123E82 #0D306F | rgba(8,16,48,.58) glass | #9db4ff | #5DF2B0 | #FF8AA1 | Geist / Geist Mono |
| C Pro Terminal | #000000 | #080b11 | #4f7cff | #19e0a0 | #ff4d6a | IBM Plex Mono only |
| D Ledger (light) | #f4efe6 | #fbf8f2 | #c8501e | #1f7a4d | #b3382c | Newsreader / Inter / IBM Plex Mono |

Altitude: each page owns a four-stop vertical gradient (dashboard Kármán, stock Stratosphere, trade story Pleiades). Panels are dark glass so text stays AA regardless of the sky behind it. A left rail prints the four stops as mono hex meta.

## Do's and Don'ts
Do:
- Use `{colors.*}` tokens through CSS variables; never inline hex in components.
- Put a glyph next to every gain/loss colour.
- Right-align and tabular-align numbers.
- Keep the same chart colours on every screen.

Don't:
- Don't use shadows to separate cards on dark themes.
- Don't use green or red for anything that is not a direction of change.
- Don't set text below 11px, including chart labels.
- Don't show dollar amounts to guest or family views; percentages only.
- Don't add a second accent hue.

## Responsive
Breakpoints 700 / 900. At 900 the indicator rail drops under the chart; at 700 the table hides secondary columns (names), ideas stack. Touch targets at least 36px tall on mobile.

## Iteration guide
1. Change a token here first, then in `src/components/lab/lab.css`, then the app (via the theme flag).
2. New components reference tokens, not hex.
3. Check every new view in grayscale and at 360px.

## Known gaps
App currently uses `#3ba55d` and `#ed4245` for gain/loss (tailwind `profit`/`loss`), separate trade-story hues, and several Tailwind default hues for badges (purple, cyan, orange). Migration to these tokens is proposed, not done. See `.superpowers/swarm/2026-12-14/ui-lab/REPORT.md`.

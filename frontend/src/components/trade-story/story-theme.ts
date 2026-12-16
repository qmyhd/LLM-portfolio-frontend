/**
 * Trade-story palette for SVG drawing. Each entry reads a token from
 * globals.css; the `story` colour group in tailwind.config.ts reads the same
 * ones. These are CSS values: fine in SVG attributes, not for canvas.
 */
export const STORY = {
  /** halo around markers and the text inside filled ones */
  bg: "rgb(var(--c-on-bright))",
  panel: "rgb(var(--c-panel) / .66)",
  panel2: "rgb(255 255 255 / .08)",
  rule: "rgb(255 255 255 / .17)",
  rule2: "rgb(255 255 255 / .12)",
  ink: "rgb(var(--c-ink))",
  muted: "rgb(var(--c-muted))",
  /** the muted gap connector, axis labels */
  faint: "rgb(var(--c-subtle))",
  price: "rgb(var(--c-ink))",
  note: "rgb(var(--c-note))",
  buy: "rgb(var(--c-up))",
  sell: "rgb(var(--c-down))",
  level: "rgb(var(--c-level))",
  tip: "rgb(var(--c-overlay))",
} as const;

/** SVG font sizes (px). Every chart label stays at 11 or more. */
export const CHART_FONT = { axis: 11.5, label: 11.5, gap: 11, callout: 12.5 } as const;

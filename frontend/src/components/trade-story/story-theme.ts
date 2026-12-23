/**
 * Trade-story palette (exact hex from the design's Global Constraints, plus
 * the mockup's neutral greys). The same values are in tailwind.config.ts as
 * the `story` colour group; SVG drawing reads them from here.
 */
export const STORY = {
  bg: "#0E1421",
  panel: "#141B2B",
  panel2: "#1A2336",
  rule: "#26314A",
  rule2: "#1F2940",
  ink: "#ECE7DB",
  muted: "#8F99AE",
  /** the muted gap connector, axis labels (4.5:1 on the panel colours) */
  faint: "#818BA5",
  price: "#ECE7DB",
  note: "#F4B740",
  buy: "#46C7AE",
  sell: "#EE7B63",
  level: "#A7B1FF",
  tip: "#0A0F19",
} as const;

/** SVG font sizes (px). Every chart label stays at 11 or more. */
export const CHART_FONT = { axis: 11.5, label: 11.5, gap: 11, callout: 12.5 } as const;

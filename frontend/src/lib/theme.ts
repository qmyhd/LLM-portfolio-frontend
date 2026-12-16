/**
 * Colour tokens for code that cannot use a CSS class: canvas charts and
 * libraries that parse colours themselves. The values live in globals.css;
 * this only reads them. Anything that renders HTML or SVG should use a
 * Tailwind class (`text-up`, `stroke-up`) instead.
 */

export type TokenName =
  | 'ink' | 'muted' | 'subtle' | 'on-bright'
  | 'up' | 'down' | 'amber' | 'cyan' | 'note' | 'level'
  | 'panel' | 'overlay';

/** "93 242 176" + 0.3 -> "rgba(93, 242, 176, 0.3)" (the form lightweight-charts parses). */
export function rgba(triplet: string, alpha = 1): string {
  const [r, g, b] = triplet.trim().split(/[\s,]+/).map(Number);
  return [r, g, b].every(Number.isFinite) ? `rgba(${r}, ${g}, ${b}, ${alpha})` : 'rgba(255, 255, 255, 1)';
}

/** A token's current value. Call it in an effect or handler, never during render. `el` picks the surface it sits on. */
export function token(name: TokenName, alpha = 1, el: Element = document.documentElement): string {
  return rgba(getComputedStyle(el).getPropertyValue(`--c-${name}`), alpha);
}

/** Shared options for every lightweight-charts canvas. */
export function chartBase(el: Element) {
  return {
    text: token('subtle', 1, el),
    grid: 'rgba(255, 255, 255, 0.1)',
    edge: 'rgba(255, 255, 255, 0.17)',
    font: getComputedStyle(document.documentElement).getPropertyValue('--font-geist-mono').trim() || 'monospace',
  };
}

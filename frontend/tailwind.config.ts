import type { Config } from 'tailwindcss';

/** A token from globals.css, with Tailwind's alpha (`bg-profit/20`). */
const c = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;
/** A token that is see-through by default; `/50` halves it. */
const veil = (rgb: string, alpha: number) => `rgb(${rgb} / calc(${alpha} * <alpha-value>))`;
const white = (alpha: number) => veil('255 255 255', alpha);

/** Older pages use Tailwind's stock hues for badges. Each one lands on a token
 *  here so those pages stay in the palette. New code names the token. */
const hue = (name: string) => ({ 200: c(name), 300: c(name), 400: c(name), 500: c(name), 600: c(name), 900: c(name) });

const config: Config = {
  content: [
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.ts',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ---- Tokens by name (use these in new code) ----
        up: c('up'),
        down: c('down'),
        amber: { DEFAULT: c('amber'), ...hue('amber') },
        cyan: { DEFAULT: c('cyan'), ...hue('cyan') },
        note: c('note'),
        level: c('level'),
        'on-bright': c('on-bright'),
        edge: white(0.12),
        line: white(0.17),
        overlay: c('overlay'),

        // ---- Semantic names ----
        background: {
          DEFAULT: c('base'),
          secondary: veil('var(--c-panel)', 0.66), // panel: cards, inputs
          tertiary: white(0.07), // a step up inside a panel
          elevated: c('overlay'), // solid: anything that floats over content
          hover: white(0.1),
        },
        foreground: {
          DEFAULT: c('ink'),
          muted: c('muted'),
          subtle: c('subtle'),
        },
        profit: { DEFAULT: c('up'), light: c('up'), muted: veil('var(--c-up)', 0.2) },
        loss: { DEFAULT: c('down'), light: c('down'), muted: veil('var(--c-down)', 0.2) },
        primary: { DEFAULT: c('cyan'), hover: 'rgb(155 239 255 / <alpha-value>)', muted: veil('var(--c-cyan)', 0.2) },
        chart: { up: c('up'), down: c('down'), grid: white(0.13), volume: c('level') },
        sentiment: { bullish: c('up'), bearish: c('down'), neutral: c('amber') },
        status: { info: c('cyan'), warning: c('amber'), error: c('down'), success: c('up') },
        border: { DEFAULT: white(0.17), hover: white(0.32) },
        // Trade story (SVG drawing reads the same tokens in story-theme.ts)
        story: {
          bg: c('on-bright'),
          panel: veil('var(--c-panel)', 0.66),
          panel2: white(0.08),
          rule: white(0.17),
          rule2: white(0.12),
          ink: c('ink'),
          muted: c('muted'),
          faint: c('subtle'),
          note: c('note'),
          buy: c('up'),
          sell: c('down'),
          level: c('level'),
          tip: c('overlay'),
        },

        // ---- Stock hues, mapped ----
        green: hue('up'),
        emerald: hue('up'),
        teal: hue('up'),
        red: hue('down'),
        yellow: hue('amber'),
        orange: hue('amber'),
        blue: hue('cyan'),
        sky: hue('cyan'),
        indigo: hue('level'),
        violet: hue('note'),
        purple: hue('note'),
        pink: hue('note'),
        gray: hue('subtle'),
        zinc: hue('subtle'),
      },
      fontFamily: {
        sans: ['var(--font-geist-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'ui-monospace', 'Menlo', 'monospace'],
        serif: ['var(--font-newsreader)', 'Georgia', 'serif'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }], // 11px, the smallest size in the app
      },
      borderRadius: {
        card: '16px',
        control: '10px',
        chip: '7px',
        // older names land on the same three sizes
        md: '10px',
        lg: '10px',
        xl: '16px',
        '2xl': '16px',
      },
      boxShadow: {
        // Only things that float have a shadow.
        float: '0 16px 48px -8px rgb(2 4 18 / 0.6)',
        card: 'none',
      },
      transitionTimingFunction: { DEFAULT: 'var(--ease)' },
      transitionDuration: { DEFAULT: '120ms', press: '120ms', state: '200ms', sheet: '350ms' },
      animation: {
        // Hand-made loading blocks get the same 150 ms of patience as .skeleton
        pulse: 'appear 200ms 150ms backwards, breathe 2s 350ms ease-in-out infinite',
        'pulse-slow': 'breathe 3s ease-in-out infinite',
        'fade-in': 'appear 200ms var(--ease)',
        'slide-up': 'appear 200ms var(--ease)',
      },
    },
  },
  plugins: [],
};

export default config;

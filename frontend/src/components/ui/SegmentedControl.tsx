'use client';

import { clsx } from 'clsx';
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { AppLink } from './AppLink';

interface Segment {
  label: ReactNode;
  /** Spoken name when the label is abbreviated. */
  title?: string;
}

const TRACK = 'relative isolate grid auto-cols-fr grid-flow-col rounded-control bg-background-secondary p-[3px]';
const item = (on: boolean, size: 'sm' | 'md') =>
  clsx(
    'relative z-10 flex items-center justify-center whitespace-nowrap rounded-chip px-2.5 font-medium',
    size === 'sm' ? 'min-h-[26px] text-xs max-md:min-h-[38px]' : 'min-h-[32px] text-[13px] max-md:min-h-[38px]',
    on ? 'text-on-bright' : 'text-foreground-muted hover:text-foreground',
  );

/** Equal columns let the pill slide with a transform alone: no measuring, and it is in the right place on the server. */
function Pill({ index, count }: { index: number; count: number }) {
  if (index < 0) return null;
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-[3px] left-[3px] rounded-chip bg-cyan transition-transform duration-state"
      style={{ width: `calc((100% - 6px) / ${count})`, transform: `translateX(${index * 100}%)` }}
    />
  );
}

interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly (Segment & { value: T })[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  /** Numbers and ranges read better in the mono face. */
  mono?: boolean;
  className?: string;
}

/** Pick exactly one of a few. Arrow keys move the choice. */
export function SegmentedControl<T extends string>({ label, options, value, onChange, size = 'sm', mono, className }: SegmentedControlProps<T>) {
  const box = useRef<HTMLDivElement>(null);
  const index = options.findIndex((o) => o.value === value);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (Math.max(index, 0) + step + options.length) % options.length;
    onChange(options[next].value);
    box.current?.querySelectorAll<HTMLElement>('[role=radio]')[next]?.focus();
  };

  return (
    <div ref={box} role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className={clsx(TRACK, mono && 'font-mono', className)}>
      <Pill index={index} count={options.length} />
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={i === index}
          aria-label={o.title}
          title={o.title}
          tabIndex={i === Math.max(index, 0) ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={item(i === index, size)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The same control for moving between sibling pages. */
export function SegmentedLinks({ label, links, current, className }: { label: string; links: (Segment & { href: string })[]; current: number; className?: string }) {
  return (
    <nav aria-label={label} className={clsx(TRACK, className)}>
      <Pill index={current} count={links.length} />
      {links.map((l, i) => (
        <AppLink key={l.href} href={l.href} aria-current={i === current ? 'page' : undefined} className={clsx('press', item(i === current, 'md'))}>
          {l.label}
        </AppLink>
      ))}
    </nav>
  );
}

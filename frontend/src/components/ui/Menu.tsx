'use client';

import { clsx } from 'clsx';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

interface MenuProps {
  /** Spoken name of the button. */
  label: string;
  button: ReactNode;
  buttonClassName?: string;
  align?: 'left' | 'right';
  className?: string;
  /** Links and buttons. Gets `close`, for items that stay on the page. */
  children: (close: () => void) => ReactNode;
}

/**
 * A small panel under a button. Arrow keys move, Escape and an outside press
 * close it, and focus goes back to the button. For forms and long content use
 * <Sheet>.
 */
export function Menu({ label, button, buttonClassName, align = 'right', className, children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    // On the document, because Safari does not focus a button when it is clicked.
    const keys = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', keys);
    };
  }, [open]);

  const items = () => [...(box.current?.querySelectorAll<HTMLElement>('[data-menu] a, [data-menu] button') ?? [])];
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
  };

  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={onKeyDown}
      onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget)) setOpen(false); }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className={buttonClassName}
      >
        {button}
      </button>
      {open && (
        <div
          id={id}
          data-menu
          data-fade
          className={clsx(
            'surface pop-in absolute top-full z-50 mt-2 min-w-[200px] rounded-card border border-edge bg-overlay p-1.5 shadow-float',
            align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export const menuItem = 'press flex min-h-[40px] w-full items-center gap-2.5 rounded-control px-3 text-left text-sm text-foreground-muted hover:bg-background-hover hover:text-foreground';

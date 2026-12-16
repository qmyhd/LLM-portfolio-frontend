'use client';

import { useEffect, useRef, useState } from 'react';

let locks = 0;
function lockScroll(): () => void {
  const { style } = document.documentElement;
  if (locks++ === 0) {
    // Keep the scrollbar's space, so the page does not shift sideways.
    if (window.innerWidth > document.documentElement.clientWidth) style.scrollbarGutter = 'stable';
    style.overflow = 'hidden';
  }
  return () => {
    if (--locks === 0) style.overflow = style.scrollbarGutter = '';
  };
}

/**
 * Runs a native <dialog> with enter and exit transitions.
 *
 * The browser supplies the hard parts: the rest of the page goes inert, focus
 * is kept inside, and it returns to the opener on close. This hook adds
 * `data-state` ("open" / "closed") for CSS to animate, keeps the dialog
 * mounted until the exit has finished, and stops the page behind scrolling.
 * Opening again halfway through closing simply reverses the transition.
 *
 * @param exitMs how long the exit transition runs
 */
export function useModal(open: boolean, onClose: () => void, exitMs = 350) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);
  const close = useRef(onClose);
  close.current = onClose;
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !mounted) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      // Start focus on the panel, not on an input: that would raise a phone's keyboard.
      const first = dialog.querySelector<HTMLElement>('[data-autofocus]') ?? dialog.querySelector<HTMLElement>('[data-panel]');
      first?.focus({ preventScroll: true });
      void dialog.offsetHeight; // commit the closed position, so the next line animates
      dialog.dataset.state = 'open';
      return lockScroll();
    }
    dialog.dataset.state = 'closed';
    const timer = setTimeout(() => {
      dialog.close();
      setMounted(false);
    }, exitMs);
    return () => clearTimeout(timer);
  }, [open, mounted, exitMs]);

  return {
    mounted,
    /** Spread on the <dialog>. */
    dialogProps: {
      ref,
      'data-state': 'closed' as const,
      // Escape asks; the owner decides (unsaved changes, say).
      onCancel: (e: React.SyntheticEvent) => {
        e.preventDefault();
        close.current();
      },
      // The browser may close it outright on a second Escape: keep the owner in step.
      onClose: () => {
        if (open) close.current();
      },
    },
  };
}

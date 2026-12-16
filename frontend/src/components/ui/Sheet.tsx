'use client';

import { useId, useRef, type PointerEvent, type ReactNode } from 'react';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { useModal } from '@/hooks/useModal';
import { shouldDismiss } from '@/lib/drag';

interface SheetProps {
  open: boolean;
  /** Asked to close: Escape, the scrim, the cross, or a throw. Leave `open` true to refuse (unsaved changes); the sheet springs back. */
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** Stays in view under the scrolling body: save and cancel. */
  footer?: ReactNode;
  /** Desktop width in px. */
  width?: number;
}

/**
 * A panel from the right on desktop and a bottom sheet on phones, where it
 * follows the finger and can be thrown closed. Load what goes inside it with
 * next/dynamic, so it costs nothing until it opens.
 */
export function Sheet({ open, onClose, title, children, footer, width = 480 }: SheetProps) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; y: number; moved: boolean; last: number; at: number; v: number } | null>(null);
  const { mounted, dialogProps } = useModal(open, onClose);
  if (!mounted) return null;

  const place = (dy: number) => {
    const p = panel.current;
    if (!p || !scrim.current) return;
    p.style.transition = scrim.current.style.transition = 'none';
    p.style.transform = `translateY(${dy > 0 ? dy : dy / 8}px)`; // pulls up only a little
    scrim.current.style.opacity = String(Math.max(0, 1 - dy / p.offsetHeight));
  };
  const letGo = () => {
    for (const el of [panel.current, scrim.current]) el?.removeAttribute('style');
    panel.current?.style.setProperty('--sheet-w', `${width}px`);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (window.matchMedia('(min-width: 768px)').matches || (e.target as Element).closest('button, a, input')) return;
    drag.current = { id: e.pointerId, y: e.clientY, moved: false, last: e.clientY, at: e.timeStamp, v: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dt = e.timeStamp - d.at;
    if (dt > 0) d.v = (e.clientY - d.last) / dt;
    d.last = e.clientY;
    d.at = e.timeStamp;
    if (!d.moved && Math.abs(e.clientY - d.y) < 4) return;
    d.moved = true;
    place(e.clientY - d.y);
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    const resting = e.timeStamp - d.at > 80; // held still before letting go: no throw
    letGo();
    if (shouldDismiss(e.clientY - d.y, resting ? 0 : d.v, panel.current?.offsetHeight ?? 0)) onClose();
  };

  return (
    <dialog {...dialogProps} aria-labelledby={titleId} className="sheet">
      <div ref={scrim} data-fade className="sheet-scrim" onClick={onClose} />
      <div ref={panel} data-panel data-fade tabIndex={-1} className="sheet-panel" style={{ ['--sheet-w' as string]: `${width}px` }}>
        <div
          className="flex shrink-0 select-none flex-col border-b border-edge px-5 pb-3 pt-2 max-md:touch-none md:pt-4"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; letGo(); }}
        >
          <span aria-hidden="true" className="sheet-grip mx-auto mb-2 h-1 w-9 rounded-full bg-white/30" />
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="min-w-0 truncate text-[17px] font-semibold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2 max-md:h-11 max-md:w-11">
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-edge px-5 py-3">{footer}</div>}
      </div>
    </dialog>
  );
}

'use client';

/**
 * The side panel: the selected note verbatim, what it was read as, a verdict
 * per claim, and chips for the other notes within 30 days of the trade.
 * The owner also gets the claim editor.
 */

import type { ReactNode } from 'react';
import type { StoryClaim, StoryNote, StoryTrade } from '@/types/api';
import { etLabel, etMonthDay, money, pct, refPhrase } from '@/lib/trade-story/copy';
import { nearbyNotes } from '@/lib/trade-story/geometry';
import { ClaimEditor } from './ClaimEditor';

export const NO_NOTE_COPY =
  'No note before this trade. Click any amber dot on the chart to read it and see how it played out.';

export function relayedChip(isOwner: boolean): string {
  return isOwner
    ? "Passing on someone else's view, not scored as your call"
    : "Passing on someone else's view, not scored as his call";
}

function Mark({ verdict }: { verdict: string }) {
  const [cls, glyph, label] =
    verdict === 'right'
      ? ['bg-[rgba(70,199,174,.18)] text-story-buy', '✓', 'Right']
      : verdict === 'wrong'
        ? ['bg-[rgba(238,123,99,.18)] text-story-sell', '✗', 'Wrong']
        : verdict === 'pending'
          ? ['bg-[rgba(143,153,174,.18)] text-story-muted', '…', 'Not scored yet']
          : ['bg-[rgba(143,153,174,.18)] text-story-muted', '–', 'Not scored either way'];
  return (
    <span
      role="img"
      aria-label={label}
      className={`mt-px grid h-[18px] w-[18px] flex-none place-items-center rounded-full text-[11px] font-bold ${cls}`}
    >
      {glyph}
    </span>
  );
}

function ClaimResult({ claim }: { claim: StoryClaim }) {
  const showWins = claim.kind === 'direction' && claim.checkpoints.length > 0;
  return (
    <div className="mb-3">
      <div className="mb-1.5 text-[13.5px]">{claim.label}</div>
      {showWins && (
        <div className="grid grid-cols-4 gap-1.5">
          {claim.checkpoints.map((w) => (
            <div key={w.label} className="rounded-[10px] bg-story-panel2 px-2 py-1.5">
              <div className="text-[11.5px] text-story-muted">{w.label}</div>
              <div
                className={`text-[14.5px] font-semibold tabular-nums ${
                  w.ret == null ? 'text-story-faint' : w.ret >= 0 ? 'text-story-buy' : 'text-story-sell'
                }`}
              >
                {w.ret == null ? w.why ?? 'n/a' : pct(w.ret)}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-1.5 flex items-start gap-2 text-[13.5px]">
        <Mark verdict={claim.verdict} />
        <span>{claim.line}</span>
      </div>
    </div>
  );
}

export interface NotePanelProps {
  symbol: string;
  note: StoryNote | null;
  notes: StoryNote[];
  trade: StoryTrade;
  isOwner: boolean;
  onSelectNote: (id: string) => void;
  onClaimsSaved: () => void;
}

export function NotePanel({ symbol, note, notes, trade, isOwner, onSelectNote, onClaimsSaved }: NotePanelProps) {
  if (!note) {
    return <div className="text-sm text-story-muted">{NO_NOTE_COPY}</div>;
  }
  const near = nearbyNotes(notes, trade.executedAt, note.id);
  const long = note.text.length > 160;

  return (
    <>
      <div className="flex justify-between gap-2 text-[13px] text-story-muted">
        <span>{etLabel(note.postedAt)}</span>
        <span className="truncate">{note.channel}</span>
      </div>

      <p
        className={`m-0 whitespace-pre-wrap break-words font-medium tracking-[-.005em] text-story-ink ${
          long ? 'text-[16.5px] leading-[1.45]' : 'text-[18px] leading-[1.45]'
        }`}
      >
        <span className="text-story-note">{'“'}</span>
        {note.text}
        <span className="text-story-note">{'”'}</span>
      </p>

      <div className="text-[13px] text-story-muted">
        Read as
        <br />
        {!note.self ? (
          <Chip>{relayedChip(isOwner)}</Chip>
        ) : note.claims.length === 0 ? (
          <Chip>Nothing scoreable in this note</Chip>
        ) : (
          note.claims.map((c) => <Chip key={c.id}>{c.label}</Chip>)
        )}
      </div>

      {note.self && note.claims.length > 0 && (
        <div className="border-t border-story-rule pt-3">
          <h4 className="mb-2 mt-0 text-[13.5px] font-semibold">
            How it played out{' '}
            <span className="font-normal text-story-muted">
              {note.refClose != null
                ? `from ${money(note.refClose)}, ${refPhrase(isOwner)}`
                : 'no close before it was posted to score it from'}
            </span>
          </h4>
          {note.claims.map((c) => (
            <ClaimResult key={c.id} claim={c} />
          ))}
        </div>
      )}

      {isOwner && note.self && (
        <ClaimEditor symbol={symbol} note={note} onSaved={onClaimsSaved} />
      )}

      {near.length > 0 && (
        <div className="border-t border-story-rule pt-3">
          <h4 className="mb-2 mt-0 text-[13.5px] font-semibold">Other notes within 30 days of this trade</h4>
          <div className="flex flex-wrap gap-2">
            {near.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSelectNote(n.id)}
                className="rounded-full border border-story-rule px-3 py-1.5 text-[13px] text-story-muted hover:text-story-ink"
              >
                {etMonthDay(n.postedAt)}
                {n.self ? '' : ' (relayed)'}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="mr-1.5 mt-1 inline-block rounded-full border border-story-rule px-[9px] py-px text-[12.5px] text-story-ink">
      {children}
    </span>
  );
}

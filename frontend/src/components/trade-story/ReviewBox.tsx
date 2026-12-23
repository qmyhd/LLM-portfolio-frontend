'use client';

/**
 * Owner-only review of one trade: fixed tags plus free text, saved with
 * PUT /api/trade-reviews/{orderId}. Saved reviews become the training set.
 */

import { useEffect, useState } from 'react';
import { NOTES_MAX, REVIEW_TAGS, type ReviewTag, type TradeReview } from '@/types/api';
import { saveErrorText } from '@/lib/trade-story/save-error';

export function ReviewBox({
  orderId,
  review,
  onSaved,
}: {
  orderId: string;
  review: TradeReview | undefined;
  onSaved: () => void;
}) {
  const [tags, setTags] = useState<ReviewTag[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Load the saved review when the trade changes or a newer copy arrives. Keyed on
  // updatedAt, not the object: SWR hands back a new object after every save, which
  // would clear the "Saved" message the moment it appears.
  const savedAt = review?.updatedAt ?? null;
  useEffect(() => {
    setTags((review?.tags ?? []).filter((t): t is ReviewTag => (REVIEW_TAGS as readonly string[]).includes(t)));
    setNotes(review?.notes ?? '');
    setMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- review is read only when orderId or savedAt changes
  }, [orderId, savedAt]);

  const toggle = (t: ReviewTag) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/trade-reviews/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        // keep the fixed order whatever order they were clicked in
        body: JSON.stringify({ tags: REVIEW_TAGS.filter((t) => tags.includes(t)), notes: notes.trim() || null }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMsg({ ok: false, text: saveErrorText(err, 'Could not save the review') });
        return;
      }
      setMsg({ ok: true, text: 'Saved' });
      onSaved();
    } catch {
      setMsg({ ok: false, text: 'Could not reach the server' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-story-rule2 bg-story-panel px-[18px] py-4">
      <h4 className="mb-2 mt-0 text-[13.5px] font-semibold">Your review</h4>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Review tags">
        {REVIEW_TAGS.map((t) => {
          const on = tags.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(t)}
              className={`rounded-full border px-3 py-1.5 text-[13px] ${
                on ? 'border-story-note bg-[rgba(244,183,64,.12)] text-story-ink' : 'border-story-rule text-story-muted'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>
      <textarea
        aria-label="Review notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={NOTES_MAX}
        placeholder="What were you thinking? What would you do differently?"
        className="mt-2.5 min-h-[70px] w-full resize-y rounded-[10px] border border-story-rule bg-story-panel2 p-2.5 text-sm text-story-ink"
      />
      <div className="mt-2.5 flex items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="rounded-[10px] bg-story-ink px-3.5 py-2 font-semibold text-story-bg disabled:opacity-50"
        >
          Save review
        </button>
        {msg && (
          <span role={msg.ok ? 'status' : 'alert'} className={`text-[13px] ${msg.ok ? 'text-story-muted' : 'text-story-sell'}`}>
            {msg.text}
          </span>
        )}
      </div>
      <div className="mt-2.5 text-xs text-story-faint">
        Saved reviews become the training set: each one is a decision, the note behind it, how it played out, and your verdict.
      </div>
    </div>
  );
}

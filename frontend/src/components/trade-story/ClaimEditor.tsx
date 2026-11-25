'use client';

/**
 * Owner-only claim editor for one note: change a claim's kind or numbers,
 * delete it, or add one. Saving replaces the parser's claims for this note
 * (PUT /api/trade-calls/{messageId}/{symbol}); "Revert to parser" drops the
 * owner's edit (DELETE). Both refresh the story afterwards.
 */

import { useState } from 'react';
import { MAX_CLAIMS, type ClaimIn, type ClaimKind, type StoryNote } from '@/types/api';
import { KINDS, KIND_LABEL, canAddClaim, draftToClaim, toDrafts, type Draft } from '@/lib/trade-story/claims';
import { saveErrorText } from '@/lib/trade-story/save-error';

const input =
  'min-w-0 rounded-lg border border-story-rule bg-story-panel2 px-2 py-1.5 text-[13px] text-story-ink';

export function ClaimEditor({
  symbol,
  note,
  onSaved,
  sample = false,
}: {
  symbol: string;
  note: StoryNote;
  onSaved: () => void;
  /** dev fixture on screen: saving and reverting are switched off */
  sample?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>(() => toDrafts(note));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const path = `/api/trade-calls/${encodeURIComponent(note.id)}/${encodeURIComponent(symbol)}`;

  const start = () => {
    setDrafts(toDrafts(note));
    setMsg(null);
    setOpen(true);
  };
  const patch = (k: number, p: Partial<Draft>) => setDrafts((ds) => ds.map((d, i) => (i === k ? { ...d, ...p } : d)));

  async function send(method: 'PUT' | 'DELETE') {
    if (sample) return;
    let body: string | undefined;
    if (method === 'PUT') {
      const claims: ClaimIn[] = [];
      for (const d of drafts) {
        const c = draftToClaim(d);
        if (typeof c === 'string') {
          setMsg(c);
          return;
        }
        claims.push(c);
      }
      body = JSON.stringify({ claims });
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMsg(saveErrorText(err, 'Could not save'));
        return;
      }
      onSaved();
      setOpen(false);
    } catch {
      setMsg('Could not reach the server');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div>
        <button type="button" onClick={start} className="text-[13px] text-story-muted underline-offset-2 hover:text-story-ink hover:underline">
          Edit claims
        </button>
      </div>
    );
  }

  return (
    <div className="border-t border-story-rule pt-3">
      <h4 className="mb-2 mt-0 text-[13.5px] font-semibold">Edit claims</h4>
      <div className="flex flex-col gap-3">
        {drafts.map((d, k) => (
          <fieldset key={k} className="m-0 flex flex-col gap-1.5 rounded-[10px] border border-story-rule2 p-2">
            <legend className="sr-only">Claim {k + 1}</legend>
            <div className="flex gap-1.5">
              <select
                aria-label="Kind"
                className={`${input} flex-1`}
                value={d.kind}
                onChange={(e) => patch(k, { kind: e.target.value as ClaimKind })}
              >
                {KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {KIND_LABEL[kind]}
                  </option>
                ))}
              </select>
              {d.kind === 'direction' ? (
                <select aria-label="Direction" className={`${input} flex-1`} value={d.dir} onChange={(e) => patch(k, { dir: e.target.value as Draft['dir'] })}>
                  <option value="1">Up</option>
                  <option value="-1">Down</option>
                </select>
              ) : d.kind === 'target' || d.kind === 'stop' ? (
                <input aria-label="Price" inputMode="decimal" placeholder="Price" className={`${input} w-24`} value={d.value} onChange={(e) => patch(k, { value: e.target.value })} />
              ) : (
                <>
                  <input aria-label="Low" inputMode="decimal" placeholder="Low" className={`${input} w-20`} value={d.low} onChange={(e) => patch(k, { low: e.target.value })} />
                  <input aria-label="High" inputMode="decimal" placeholder="High" className={`${input} w-20`} value={d.high} onChange={(e) => patch(k, { high: e.target.value })} />
                </>
              )}
            </div>
            <div className="flex gap-1.5">
              <input aria-label="Label" placeholder="Label" maxLength={200} className={`${input} flex-1`} value={d.label} onChange={(e) => patch(k, { label: e.target.value })} />
              <button
                type="button"
                onClick={() => setDrafts((ds) => ds.filter((_, i) => i !== k))}
                className="rounded-lg border border-story-rule px-2 text-[13px] text-story-muted hover:text-story-sell"
                aria-label={`Delete claim ${k + 1}`}
              >
                Delete
              </button>
            </div>
          </fieldset>
        ))}
        <button
          type="button"
          disabled={!canAddClaim(drafts.length)}
          onClick={() => setDrafts((ds) => (canAddClaim(ds.length) ? [...ds, { kind: 'target', dir: '1', low: '', high: '', value: '', label: '' }] : ds))}
          className="self-start text-[13px] text-story-muted hover:text-story-ink disabled:opacity-50 disabled:hover:text-story-muted"
        >
          {canAddClaim(drafts.length) ? '+ Add a claim' : `${MAX_CLAIMS} claims at most`}
        </button>
      </div>
      {sample && <div className="mt-2 text-[13px] text-story-muted">Sample data: saving is off</div>}
      {msg && <div role="alert" className="mt-2 text-[13px] text-story-sell">{msg}</div>}
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button type="button" disabled={busy || sample} onClick={() => send('PUT')} className="rounded-[10px] bg-story-ink px-3.5 py-2 text-[13.5px] font-semibold text-story-bg disabled:opacity-50">
          Save claims
        </button>
        <button type="button" disabled={busy || sample} onClick={() => send('DELETE')} className="rounded-[10px] border border-story-rule px-3.5 py-2 text-[13.5px] text-story-muted disabled:opacity-50">
          Revert to parser
        </button>
        <button type="button" disabled={busy} onClick={() => setOpen(false)} className="px-2 text-[13.5px] text-story-muted">
          Cancel
        </button>
      </div>
    </div>
  );
}

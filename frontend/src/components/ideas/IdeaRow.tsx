'use client';

import { clsx } from 'clsx';
import { Chip, DirectionTag, type Tone } from '@/components/ui/Chip';
import { TickerLink } from '@/components/ui/TickerLink';
import { labelText, type FeedItem } from '@/lib/feed';
import { formatExactDateTime, formatRelativeTime } from '@/lib/format';
import { levelText, levelTone } from '@/lib/levels';

const ACTION: Record<string, Tone> = { buy: 'up', add: 'up', sell: 'down', trim: 'down', short: 'down', watch: 'amber', hold: 'quiet' };

interface IdeaRowProps {
  item: FeedItem;
  /** Adds the action, topics, channel and how the idea was read. Off on the dashboard. */
  detail?: boolean;
}

/** One idea: ticker, direction, the words, and its parsed price levels as chips. The row opens the stock. */
export function IdeaRow({ item, detail }: IdeaRowProps) {
  const parsed = item.source === 'parsed';
  const levels = (item.levels ?? []).slice(0, 4);
  const others = item.tickers.filter((t) => t !== item.ticker).slice(0, 3);
  const action = item.action && item.action !== 'none' ? item.action.toLowerCase() : null;
  const hasChips = levels.length > 0 || (detail && (action !== null || item.labels.length > 0));
  const score = !parsed && item.sentimentScore != null && Math.abs(item.sentimentScore) > 0.05 ? item.sentimentScore : null;

  const body = (
    <>
      <span className="font-mono text-sm font-semibold text-cyan">{item.ticker ?? ''}</span>
      <DirectionTag direction={item.direction} className="justify-self-start" />
      <span className="text-right text-[13px] text-foreground-muted max-sm:ml-auto sm:order-4" title={formatExactDateTime(item.createdAt)}>
        {item.author}, {formatRelativeTime(item.createdAt)}
      </span>
      <span className="min-w-0 max-sm:w-full sm:order-3">
        <span className={clsx('mr-2.5 text-[15px] leading-relaxed [overflow-wrap:anywhere]', !parsed && 'whitespace-pre-wrap text-foreground/90', detail && 'line-clamp-4')}>
          {item.ideaText}
        </span>
        {hasChips && (
          <span className={clsx('flex-wrap gap-1.5 align-middle', detail ? 'mt-2 flex' : 'inline-flex max-sm:mt-1.5 max-sm:flex')}>
            {detail && action && <Chip tone={ACTION[action] ?? 'quiet'}>{labelText(action)}</Chip>}
            {levels.map((l, i) => <Chip key={i} tone={levelTone(l.kind)}>{levelText(l)}</Chip>)}
            {detail && (item.labels ?? []).slice(0, 3).map((l) => <Chip key={l}>{labelText(l)}</Chip>)}
          </span>
        )}
        {detail && (
          <span className="mt-2 block text-[13px] text-foreground-muted">
            {others.length > 0 && <>Also {others.join(', ')}. </>}
            #{item.channel}, {parsed ? 'parsed' : 'raw message'}
            {parsed && item.confidence != null && `, ${Math.round(item.confidence * 100)}% sure`}
            {score !== null && (
              <>, tone <span className={clsx('font-mono', score > 0.2 ? 'text-up' : score < -0.2 && 'text-down')}>{score > 0 ? '+' : '−'}{Math.abs(score).toFixed(2)}</span></>
            )}
          </span>
        )}
      </span>
    </>
  );

  const cls = '-mx-2 flex flex-wrap items-baseline gap-x-3 gap-y-1.5 rounded-control px-2 py-3.5 sm:grid sm:grid-cols-[56px_78px_minmax(0,1fr)_auto] sm:gap-x-4';
  return (
    <li className="border-t border-line first:border-t-0">
      {item.ticker ? <TickerLink symbol={item.ticker} className={clsx(cls, 'hover:bg-white/[0.05]')}>{body}</TickerLink> : <div className={cls}>{body}</div>}
    </li>
  );
}

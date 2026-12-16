import type { IdeaLevel } from '@/lib/levels';

/** GET /api/sentiment/feed: parsed ideas and raw Discord messages, newest first. */
export interface FeedItem {
  id: string;
  source: 'parsed' | 'raw' | string;
  messageId: string;
  ticker: string | null;
  tickers: string[];
  direction: 'bullish' | 'bearish' | 'neutral' | 'mixed' | string;
  ideaText: string;
  author: string;
  channel: string;
  channelType: string | null;
  createdAt: string | null;
  labels: string[];
  confidence: number | null;
  sentimentScore: number | null;
  action: string | null;
  instrument: string | null;
  levels: IdeaLevel[];
}

export interface FeedResponse {
  items: FeedItem[];
  trendingTickers: string[];
  parsedCount: number;
  rawCount: number;
}

/** "TECHNICAL_ANALYSIS" -> "Technical analysis" */
export function labelText(label: string): string {
  const s = label.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

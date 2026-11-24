export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import type { TradeStory, ApiError } from '@/types/api';
import { backendFetch, requireRole, seg } from '@/lib/api-client';
import { forwardBucket } from '@/lib/bucket';
import { normalizeTicker } from '@/lib/ticker';

interface RouteParams {
  params: Promise<{ ticker: string }>;
}

// GET /api/stocks/[ticker]/story -> backend GET /stocks/{ticker}/story
// The backend removes dollars and share counts for non-owners.
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await requireRole('guest');

    const { ticker } = await params;
    const symbol = normalizeTicker(ticker);

    // Dev only: ?fixture=rklb serves a stored payload, redacted for anyone but
    // the owner. The literal NODE_ENV check lets the production build drop the
    // fixture module and its JSON entirely. The role check above still applies.
    const fixture =
      process.env.NODE_ENV !== 'production'
        ? await (await import('@/lib/trade-story/fixture')).fixtureFor(
            process.env.NODE_ENV ?? '',
            request.nextUrl.searchParams,
            session.user.role === 'owner',
          )
        : null;
    if (fixture && fixture.symbol === symbol) return NextResponse.json(fixture);

    const qs = new URLSearchParams();
    forwardBucket(request, qs);
    const query = qs.toString();

    const response = await backendFetch(
      `/stocks/${seg(symbol)}/story${query ? `?${query}` : ''}`,
      { cache: 'no-store' }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error(`Trade story for ${symbol} API error:`, response.status);
      return NextResponse.json(
        { error: errorData.detail || 'Failed to fetch trade story' } as ApiError,
        { status: response.status }
      );
    }

    const data: TradeStory = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Trade story fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to backend API' } as ApiError,
      { status: 502 }
    );
  }
}

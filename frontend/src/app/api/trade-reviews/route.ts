export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import type { TradeReview, ApiError } from '@/types/api';
import { backendFetch, requireRole } from '@/lib/api-client';
import { normalizeTicker } from '@/lib/ticker';

// GET /api/trade-reviews?symbol=X -> backend GET /trade-reviews?symbol=X (owner only)
export async function GET(request: NextRequest) {
  try {
    await requireRole('owner');

    const symbol = normalizeTicker(new URL(request.url).searchParams.get('symbol') ?? '');
    if (!symbol) {
      return NextResponse.json({ error: 'symbol is required' } as ApiError, { status: 400 });
    }

    const qs = new URLSearchParams({ symbol });
    const response = await backendFetch(`/trade-reviews?${qs.toString()}`, { cache: 'no-store' });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.detail || 'Failed to fetch trade reviews' } as ApiError,
        { status: response.status },
      );
    }
    const data: TradeReview[] = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: 'Failed to connect to backend' } as ApiError, { status: 502 });
  }
}

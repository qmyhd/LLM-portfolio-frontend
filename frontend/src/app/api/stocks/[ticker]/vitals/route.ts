export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import type { ApiError } from '@/types/api';
import type { Vitals } from '@/lib/vitals/types';
import { backendFetch, requireRole, seg } from '@/lib/api-client';
import { normalizeTicker } from '@/lib/ticker';

interface RouteParams {
  params: Promise<{ ticker: string }>;
}

// GET /api/stocks/[ticker]/vitals -> backend GET /stocks/{ticker}/vitals (public market numbers)
export async function GET(_request: Request, { params }: RouteParams) {
  try {
    await requireRole('guest');
    const { ticker } = await params;
    const symbol = normalizeTicker(ticker);
    const response = await backendFetch(`/stocks/${seg(symbol)}/vitals`, { cache: 'no-store' });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: errorData.detail || 'Failed to fetch vitals' } as ApiError,
        { status: response.status }
      );
    }
    const data: Vitals = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Vitals fetch error:', error);
    return NextResponse.json({ error: 'Failed to connect to backend API' } as ApiError, { status: 502 });
  }
}

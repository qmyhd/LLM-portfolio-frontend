export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import type { TradeReview, ApiError } from '@/types/api';
import { backendFetch, requireRole, seg } from '@/lib/api-client';

interface RouteParams {
  params: Promise<{ orderId: string }>;
}

// PUT /api/trade-reviews/{orderId} -> backend PUT /trade-reviews/{order_id} (owner only)
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    await requireRole('owner');
    const { orderId } = await params;
    const body = await request.json();
    const response = await backendFetch(`/trade-reviews/${seg(orderId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.detail || 'Failed to save trade review' } as ApiError,
        { status: response.status },
      );
    }
    const data: TradeReview = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: 'Failed to connect to backend' } as ApiError, { status: 502 });
  }
}

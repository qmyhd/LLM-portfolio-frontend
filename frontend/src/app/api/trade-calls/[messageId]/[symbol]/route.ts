export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import type { ClaimsSaved, ApiError } from '@/types/api';
import { backendFetch, requireRole, seg } from '@/lib/api-client';
import { normalizeTicker } from '@/lib/ticker';

interface RouteParams {
  params: Promise<{ messageId: string; symbol: string }>;
}

// PUT /api/trade-calls/{messageId}/{symbol} -> backend PUT /trade-calls/{message_id}/{symbol}
// Replaces every claim on one note for one symbol (owner only).
export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    await requireRole('owner');
    const { messageId, symbol } = await params;
    const body = await request.json();
    const response = await backendFetch(
      `/trade-calls/${seg(messageId)}/${seg(normalizeTicker(symbol))}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.detail || 'Failed to save claims' } as ApiError,
        { status: response.status },
      );
    }
    const data: ClaimsSaved = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: 'Failed to connect to backend' } as ApiError, { status: 502 });
  }
}

// DELETE /api/trade-calls/{messageId}/{symbol} -> backend DELETE (owner only)
// Drops the owner's edit; the parser's claims come back.
export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    await requireRole('owner');
    const { messageId, symbol } = await params;
    const response = await backendFetch(
      `/trade-calls/${seg(messageId)}/${seg(normalizeTicker(symbol))}`,
      { method: 'DELETE' },
    );
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.detail || 'Failed to reset claims' } as ApiError,
        { status: response.status },
      );
    }
    const data: ClaimsSaved = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: 'Failed to connect to backend' } as ApiError, { status: 502 });
  }
}

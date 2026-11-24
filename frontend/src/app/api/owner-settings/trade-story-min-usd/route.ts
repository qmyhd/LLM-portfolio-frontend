export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import type { MinUsd, ApiError } from '@/types/api';
import { backendFetch, requireRole } from '@/lib/api-client';

// GET /api/owner-settings/trade-story-min-usd -> backend GET (owner only)
export async function GET() {
  try {
    await requireRole('owner');
    const response = await backendFetch('/owner-settings/trade-story-min-usd', { cache: 'no-store' });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.detail || 'Failed to fetch story threshold' } as ApiError,
        { status: response.status },
      );
    }
    const data: MinUsd = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: 'Failed to connect to backend' } as ApiError, { status: 502 });
  }
}

// PUT /api/owner-settings/trade-story-min-usd -> backend PUT (owner only)
export async function PUT(request: NextRequest) {
  try {
    await requireRole('owner');
    const body = await request.json();
    const response = await backendFetch('/owner-settings/trade-story-min-usd', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.detail || 'Failed to save story threshold' } as ApiError,
        { status: response.status },
      );
    }
    const data: MinUsd = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    return NextResponse.json({ error: 'Failed to connect to backend' } as ApiError, { status: 502 });
  }
}

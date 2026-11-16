export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import type { PortfolioResponse, ApiError } from '@/types/api';
import { backendFetch, requireRole } from '@/lib/api-client';
import { forwardBucket } from '@/lib/bucket';
import { hasRole } from '@/lib/roles';

// GET /api/portfolio - Get portfolio summary and positions
export async function GET(request: NextRequest) {
  try {
    // Verify user is authenticated; the role is the one confirmed with the backend
    const session = await requireRole('guest');
    const isOwner = hasRole(session.user.role, 'owner');

    // Forward supported query params to backend. recon and account_id reveal
    // balances and per-account weights, so only the owner may send them.
    const params = new URLSearchParams();
    if (isOwner && request.nextUrl.searchParams.get('recon') === '1') params.set('recon', '1');
    const assetClass = request.nextUrl.searchParams.get('asset_class');
    if (assetClass) params.set('asset_class', assetClass);
    const accountId = request.nextUrl.searchParams.get('account_id');
    if (isOwner && accountId) params.set('account_id', accountId);
    forwardBucket(request, params);
    const qs = params.toString();
    const backendPath = qs ? `/portfolio?${qs}` : '/portfolio';

    const response = await backendFetch(backendPath, {
      cache: 'no-store',
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('Portfolio API error:', response.status, errorData);
      return NextResponse.json(
        { error: errorData.detail || 'Failed to fetch portfolio data' } as ApiError,
        { status: response.status }
      );
    }

    const data: PortfolioResponse = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    // Check if it's an auth error (Response object thrown by requireRole)
    if (error instanceof Response) {
      return error;
    }
    console.error('Portfolio fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to backend API' } as ApiError,
      { status: 502 }
    );
  }
}

// POST /api/portfolio/sync - Trigger data sync
export async function POST(request: NextRequest) {
  try {
    // Verify user is authenticated
    await requireRole('owner');

    const body = await request.json().catch(() => ({}));

    const response = await backendFetch('/portfolio/sync', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: errorData.detail || 'Failed to trigger sync' } as ApiError,
        { status: response.status }
      );
    }

    const result = await response.json();
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Response) {
      return error;
    }
    console.error('Portfolio sync error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to backend API' } as ApiError,
      { status: 502 }
    );
  }
}

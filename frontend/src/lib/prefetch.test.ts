import { describe, expect, it } from 'vitest';
import { decide } from './middleware-rules';
import { mayPrefetch, stockKeys } from './prefetch';

describe('stock prefetch', () => {
  it('uses the stock hook key, with the bucket when there is one', () => {
    expect(stockKeys('$rklb', null)).toEqual(['/api/stocks/RKLB']);
    expect(stockKeys('RKLB', 'swing')).toEqual(['/api/stocks/RKLB?bucket=swing']);
    expect(stockKeys('', null)).toEqual([]);
  });
  it('only asks for what a guest may read', () => {
    for (const key of stockKeys('RKLB', 'swing')) {
      const d = decide({ pathname: key.split('?')[0], method: 'GET', signedIn: true, hasUserId: true, role: 'guest' });
      expect(d.action).toBe('next');
    }
  });
  it('waits for a role', () => {
    expect(mayPrefetch(undefined)).toBe(false);
    expect(mayPrefetch('pending')).toBe(false);
    expect(mayPrefetch('guest')).toBe(true);
    expect(mayPrefetch('owner')).toBe(true);
  });
});

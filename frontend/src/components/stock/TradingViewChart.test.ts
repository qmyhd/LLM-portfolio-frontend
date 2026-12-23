import { describe, expect, it } from 'vitest';
import { formatSymbol } from './TradingViewChart';

describe('formatSymbol', () => {
  it('charts the coins, not the companies that share their tickers', () => {
    expect(formatSymbol('btc')).toBe('CRYPTO:BTCUSD');
    expect(formatSymbol('LTC')).toBe('COINBASE:LTCUSD');
    expect(formatSymbol('UNI')).toBe('COINBASE:UNIUSD');
    expect(formatSymbol('HYPE')).toBe('KUCOIN:HYPEUSDT');
  });
  it('leaves stocks and backend symbols alone', () => {
    expect(formatSymbol('AAPL')).toBe('AAPL');
    expect(formatSymbol('LTC', 'NYSE:LTC')).toBe('NYSE:LTC');
  });
});

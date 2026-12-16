import { describe, expect, it } from 'vitest';
import { parseFavorites, toggled } from './favorites';

describe('favorites', () => {
  it('reads the stored list and survives junk', () => {
    expect(parseFavorites('["RKLB","NVDA","RKLB"]')).toEqual(['RKLB', 'NVDA']);
    for (const bad of [null, '', '{', '"x"', '{"a":1}']) expect(parseFavorites(bad)).toEqual([]);
    expect(parseFavorites('[1,"A",null]')).toEqual(['A']);
  });
  it('adds and removes', () => {
    expect(toggled(['A'], 'B')).toEqual(['A', 'B']);
    expect(toggled(['A', 'B'], 'A')).toEqual(['B']);
  });
});

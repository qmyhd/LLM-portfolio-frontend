import { describe, expect, it } from 'vitest';
import { levelText, levelTone } from './levels';

describe('idea levels', () => {
  it.each([
    [{ kind: 'entry', value: 24 }, 'Entry $24'],
    [{ kind: 'support', value: 22.4 }, 'Support $22.40'],
    [{ kind: 'stop', value: 170, qualifier: 'near' }, 'Stop near $170'],
    [{ kind: 'target', value: null, low: 36, high: 40 }, 'Target $36 to $40'],
    [{ kind: 'target', value: null, low: 36 }, 'Target $36 or more'],
    [{ kind: 'resistance', value: null, high: 40 }, 'Resistance $40 or less'],
    [{ kind: null, value: 5 }, 'Level $5'],
    [{ kind: 'entry', value: null }, 'Entry'],
  ])('%j', (level, text) => expect(levelText(level)).toBe(text));
  it('colours by meaning', () => {
    expect(['entry', 'target', 'stop', 'support', 'resistance', 'odd', null].map(levelTone)).toEqual(['cyan', 'up', 'down', 'amber', 'amber', 'quiet', 'quiet']);
  });
});

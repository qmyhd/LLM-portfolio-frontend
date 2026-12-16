import { describe, expect, it } from 'vitest';
import { shouldDismiss } from './drag';

describe('shouldDismiss', () => {
  it('closes on a throw, even a short one', () => expect(shouldDismiss(30, 0.9, 600)).toBe(true));
  it('closes when dragged past 40%', () => expect(shouldDismiss(300, 0, 600)).toBe(true));
  it('springs back from a small slow drag', () => expect(shouldDismiss(120, 0.1, 600)).toBe(false));
  it('a flick back up keeps it open', () => expect(shouldDismiss(400, -0.9, 600)).toBe(false));
  it('an upward pull never closes', () => expect(shouldDismiss(-40, 2, 600)).toBe(false));
});

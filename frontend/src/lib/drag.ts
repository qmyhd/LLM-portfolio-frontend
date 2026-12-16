/** px per ms. A flick is faster than this; a slow drag is not. */
const THROW = 0.5;

/**
 * Whether a sheet let go of at `dy` (px down from rest) with velocity `v`
 * (px/ms, down is positive) should close. A throw wins in either direction:
 * flicking back up keeps it open however far down it is.
 */
export function shouldDismiss(dy: number, v: number, height: number): boolean {
  if (dy <= 0) return false;
  if (v > THROW) return true;
  if (v < -THROW) return false;
  return dy > height * 0.4;
}

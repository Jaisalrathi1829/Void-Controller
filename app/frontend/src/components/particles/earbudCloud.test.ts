import { describe, expect, it } from 'vitest';
import { EARTIPS, earbudCloud } from './earbudCloud';
import { headphoneCloud } from './headphoneCloud';

describe('the earbuds as points', () => {
  it('places every point, the same way each time, and keeps them', () => {
    const a = earbudCloud(2000);
    expect(a.count).toBe(2000);
    expect(a.base).toHaveLength(6000);
    expect(a.loose).toHaveLength(6000);
    expect(a.seeds).toHaveLength(8000);
    expect([...a.base, ...a.loose, ...a.seeds].every(Number.isFinite)).toBe(true);
    expect([...a.part].every((p) => p >= 0 && p <= 6)).toBe(true);
    expect(earbudCloud(2000)).toBe(a);
    // Its own shape, not the headphones under another name.
    expect(a).not.toBe(headphoneCloud(2000));
  });

  it('is a pair, side by side, each about the size of the scene it came from', () => {
    const { base } = earbudCloud(4000);
    let left = 0, right = 0;
    for (let i = 0; i < base.length; i += 3) {
      const [x, y, z] = [base[i]!, base[i + 1]!, base[i + 2]!];
      expect(Math.abs(x)).toBeLessThan(1.45);
      expect(y).toBeGreaterThan(-0.8);
      expect(y).toBeLessThan(0.9);
      expect(Math.abs(z)).toBeLessThan(0.65);
      if (x < 0) left++;
      else right++;
    }
    // Each sample lands on one bud or the other, about evenly.
    expect(Math.abs(left - right) / 4000).toBeLessThan(0.06);
  });

  it('sends its sound from the tips, which face each other', () => {
    const [l, r] = EARTIPS;
    expect(l[0]).toBeLessThan(0);
    expect(r[0]).toBeGreaterThan(0);
    expect(l[0]).toBeCloseTo(-r[0], 6);
    // Nearer the middle than the outer plates.
    expect(Math.abs(l[0])).toBeLessThan(0.5);
    // The left one sits higher, as in the pictures.
    expect(l[1]).toBeGreaterThan(r[1]);
  });
});

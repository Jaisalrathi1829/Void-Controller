import { describe, expect, it } from 'vitest';
import { headphoneCloud, modeTint } from './headphoneCloud';

describe('the headphones as points', () => {
  it('places every point, the same way each time, and keeps them', () => {
    const a = headphoneCloud(2000);
    expect(a.count).toBe(2000);
    expect(a.base).toHaveLength(6000);
    expect(a.loose).toHaveLength(6000);
    expect(a.seeds).toHaveLength(8000);
    expect([...a.base].every(Number.isFinite)).toBe(true);
    expect([...a.part].every((p) => p >= 0 && p <= 6)).toBe(true);
    // Made once: asked again, the same arrays come back.
    expect(headphoneCloud(2000)).toBe(a);
  });

  it('stays the shape and size of the headphones', () => {
    const { base } = headphoneCloud(2000);
    for (let i = 0; i < base.length; i += 3) {
      expect(Math.abs(base[i]!)).toBeLessThan(1.1);
      expect(base[i + 1]!).toBeGreaterThan(-1.25);
      expect(base[i + 1]!).toBeLessThan(1.3);
    }
  });
});

describe('the colour of the noise mode', () => {
  const warm = (c: number[]) => c[0]! > c[2]!;
  const cool = (c: number[]) => c[2]! > c[0]!;

  it('is cool for keeping the world out, warm for letting it in', () => {
    expect(cool(modeTint({ name: 'Quiet', preset: true }))).toBe(true);
    expect(warm(modeTint({ name: 'Aware', preset: true }))).toBe(true);
    expect(cool(modeTint({ name: 'High', preset: true }))).toBe(true);
    expect(warm(modeTint({ name: 'Off', preset: true }))).toBe(true);
    expect(cool(modeTint({ noise: 'quiet' }))).toBe(true);
  });

  it('puts a custom mode between the two by its level, and full with wind block', () => {
    const low = modeTint({ name: 'Commute', preset: false, level: 0 });
    const high = modeTint({ name: 'Commute', preset: false, level: 10 });
    const mid = modeTint({ name: 'Commute', preset: false, level: 5 });
    expect(warm(low)).toBe(true);
    expect(cool(high)).toBe(true);
    expect(mid[0]).toBeLessThan(low[0]);
    expect(mid[0]).toBeGreaterThan(high[0]);
    expect(modeTint({ name: 'Commute', preset: false, level: 0, windBlock: true })).toEqual(high);
  });

  it('is the plain ice blue when nothing is known', () => {
    expect(modeTint({})).toEqual(modeTint({ name: 'Quiet' }));
  });
});

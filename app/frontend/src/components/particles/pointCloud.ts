/*
 * What the headphones and the earbuds share: a seeded random source, and
 * the sampling that turns a list of parts into points, each with a place in
 * the shape, a place to drift to when the shape lets go, and its seeds.
 */

export interface PointCloud {
  count: number;
  /** Where each point sits in the shape. */
  base: Float32Array;
  /** Where it drifts to when the shape lets go. */
  loose: Float32Array;
  /** Four per point: two seeds, its delay in letting go, its brightness. */
  seeds: Float32Array;
  /** Which part it belongs to, 0..6, for its shade. */
  part: Float32Array;
}

/** A point on a part: position, outward normal, part (0..6), brightness. */
export type Sample = [number, number, number, number, number, number, number, number];

/** A part of the shape: its share of the points, and a sampler that may refuse. */
export type Part = [number, () => Sample | null];

export type Xyz = [number, number, number];

export interface Rng {
  /** Uniform in [0, 1). */
  rnd: () => number;
  /** Standard normal. */
  gau: () => number;
}

/** The scenes' own generator, so the same seed gives the same cloud. */
export function rng(seed: number): Rng {
  let sd = seed;
  const rnd = () => {
    sd = (sd + 0x6d2b79f5) | 0;
    let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gau = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2831853 * rnd());
  return { rnd, gau };
}

export const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const nrm = (x: number, y: number, z: number): Xyz => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/** Shares out N points between the parts, in order, and gives each its loose place and seeds. */
export function gather(N: number, parts: Part[], { rnd, gau }: Rng): PointCloud {
  const base = new Float32Array(N * 3), loose = new Float32Array(N * 3), seeds = new Float32Array(N * 4), part = new Float32Array(N);
  const tot = parts.reduce((a, p) => a + p[0], 0);
  let n = 0, cum = 0;
  for (const [w, f] of parts) {
    cum += w;
    const end = Math.min(N, Math.round((N * cum) / tot));
    while (n < end) {
      const p = f();
      if (!p) continue;
      const [x, y, z, nx, ny, nz, pt, br] = p;
      base.set([x, y, z], n * 3);
      part[n] = pt;
      const far = rnd() < 0.05, [cx, cy, cz] = nrm(x, y - 0.08, z);
      const [ox, oy, oz] = nrm(nx * 0.55 + cx * 0.45 + gau() * 0.35, ny * 0.55 + cy * 0.45 + gau() * 0.35, nz * 0.55 + cz * 0.45 + gau() * 0.35);
      const dd = far ? 0.45 + 0.55 * rnd() : 0.06 + 0.3 * Math.pow(rnd(), 1.8);
      loose.set([x + ox * dd, y + oy * dd, z + oz * dd], n * 3);
      seeds.set([rnd(), rnd(), 0.4 * (1 - sm(-1.15, 1.3, y)) + 0.6 * rnd(), br], n * 4);
      n++;
    }
  }
  return { count: N, base, loose, seeds, part };
}

/** Made once per point count and kept: a screen that shows it again reuses it. */
export function keptBy(sample: (N: number) => PointCloud): (N: number) => PointCloud {
  const made = new Map<number, PointCloud>();
  return (N) => {
    const kept = made.get(N);
    if (kept) return kept;
    const cloud = sample(N);
    made.set(N, cloud);
    return cloud;
  };
}

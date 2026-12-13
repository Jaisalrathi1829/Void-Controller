/*
 * A pair of earbuds as a cloud of points, carried over from the owner's
 * "Particle earbuds" scene (D:\PROJECTS\Particle Effect\earbuds.html): the
 * shape read from product photos — a rounded-square outer plate on a thick
 * slab, a body tapering towards the ear, a fin on top, the swell that sits
 * in the ear, an angled nozzle and a bell-shaped tip. One bud is sampled and
 * mirrored into a facing pair, one a little higher, as in product shots.
 * No name or logo on it.
 *
 * Made once per point count and kept, like the headphones.
 */

import { gather, keptBy, nrm, rng, type Part, type PointCloud, type Sample, type Xyz } from "./pointCloud";

const PA = 0.55, PB = 0.48, PN = 3.2, SEP = 1.38, OY = 0.2, OZ = 0.14;
const ND = nrm(1, -0.32, 0);
const TIP0: Xyz = [0.6 + ND[0] * 0.1, -0.14 + ND[1] * 0.1, 0];
/** Length of the tip along the nozzle. */
const TL = 0.46;

/** One bud, built facing right, placed as the left (-1) or right (1) of the pair. */
const toWorld = (p: Sample, s: number): Sample => [
  s * (SEP - p[0]),
  p[1] + (s < 0 ? OY : -OY),
  p[2] + (s < 0 ? -OZ : OZ),
  -s * p[3],
  p[4],
  p[5],
  p[6],
  p[7],
];

const tipEnd = (s: number): Xyz => {
  const w = toWorld([TIP0[0] + ND[0] * TL, TIP0[1] + ND[1] * TL, 0, 0, 0, 0, 0, 0], s);
  return [w[0], w[1], w[2]];
};

/** Where the rings of sound start: the opening of each tip. */
export const EARTIPS: [Xyz, Xyz] = [tipEnd(-1), tipEnd(1)];

export const earbudCloud = keptBy(sample);

function sample(N: number): PointCloud {
  const r = rng(20261207), { rnd, gau } = r;
  const pw = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  // A superellipse in the y-z plane, with its outward normal.
  const se = (p: number, a: number, b: number, n: number): [number, number, number, number] => {
    const y = a * pw(Math.sin(p), 2 / n), z = b * pw(Math.cos(p), 2 / n);
    const [ny, nz] = nrm(pw(y / a, n - 1) / a, pw(z / b, n - 1) / b, 0);
    return [y, z, ny, nz];
  };
  // A point round the nozzle's axis: u along it, radius r, angle a (a little flattened in z).
  const axisPt = (u: number, rad: number, a: number): [number, number, number, number, number, number] => {
    const c = Math.cos(a), s = Math.sin(a), px = -ND[1], py = ND[0];
    return [TIP0[0] + ND[0] * u + px * rad * c, TIP0[1] + ND[1] * u + py * rad * c, rad * 0.92 * s, px * c, py * c, s];
  };

  const LOCAL: Part[] = [
    [0.15, () => { // outer plate, gently domed, with a bright rim
      const q = Math.sqrt(rnd()), [y, z] = se(rnd() * 6.2832, PA, PB, PN);
      return [-0.045 * (1 - q * q), y * q * 0.96, z * q * 0.96, -1, 0, 0, 4, 0.78 + 0.45 * Math.exp(-(((q - 0.955) / 0.012) ** 2))];
    }],
    [0.14, () => { // thick slab behind the plate, rounded front edge, seam at the back
      const h = rnd(), k = 0.96 + 0.04 * Math.sin((Math.min(h / 0.2, 1) * Math.PI) / 2), [y, z, ny, nz] = se(rnd() * 6.2832, PA, PB, PN);
      return [h * 0.34, y * k, z * k, 0, ny, nz, 4, 0.68 + 0.5 * Math.exp(-(((h - 0.985) / 0.01) ** 2))];
    }],
    [0.15, () => { // inner body tapering and dropping towards the nozzle
      const t = rnd(), k = 1 - 0.38 * Math.pow(t, 1.3), [y, z, ny, nz] = se(rnd() * 6.2832, PA * k, PB * k, 2.6);
      return [0.34 + t * 0.28, y - 0.13 * t, z, 0.3, ny, nz, 0, 0.66];
    }],
    [0.04, () => { // inner face of the body round the nozzle
      const q = Math.sqrt(rnd()), [y, z] = se(rnd() * 6.2832, PA * 0.62, PB * 0.62, 2.6);
      return [0.62, y * q - 0.13, z * q, 1, 0, 0, 0, 0.55];
    }],
    [0.04, () => { // the swell that sits in the ear, upper inner side
      const [a, b, c] = nrm(gau(), gau(), gau());
      if (a < 0.1 || b < -0.2) return null;
      return [0.5 + a * 0.15, 0.1 + b * 0.24, c * 0.3, a, b, c, 0, 0.62];
    }],
    [0.05, () => { // fin rising from the top
      const u = rnd(), q = rnd() * 6.2832;
      const wx = 0.045 * Math.sqrt(Math.max(0, 1 - u ** 4)) + 0.008, wz = 0.13 * Math.sqrt(Math.max(0, 1 - u ** 3)) + 0.015;
      const xc = 0.44 + 0.05 * u, yl = 0.4 + 0.26 * u;
      return [xc + wx * Math.cos(q), yl, wz * Math.sin(q), Math.cos(q), u > 0.9 ? 1 : 0, Math.sin(q), 3, 0.85 + 0.3 * Math.exp(-(((u - 0.97) / 0.03) ** 2))];
    }],
    [0.025, () => [...axisPt(-0.1 + rnd() * 0.12, 0.1, rnd() * 6.2832), 6, 0.6]], // nozzle
    [0.22, () => { // domed tip
      const t = rnd();
      const rad = t < 0.2 ? 0.27 + (0.03 * t) / 0.2 : Math.max(0.055, 0.3 * Math.sqrt(Math.max(0, 1 - ((t - 0.2) / 0.82) ** 2)));
      return [...axisPt(t * TL, rad, rnd() * 6.2832), 5, 0.6 + 0.3 * Math.exp(-((t / 0.03) ** 2))];
    }],
    [0.015, () => { // rounded lip round the tip's opening
      const v = rnd(), rad = 0.055 + v * 0.03, bulge = -0.012 * v;
      const p = axisPt(TL * 0.985 + bulge, rad, rnd() * 6.2832);
      return [p[0], p[1], p[2], ND[0], ND[1], 0, 5, 0.62 + 0.55 * Math.exp(-((v / 0.06) ** 2))];
    }],
    [0.012, () => [...axisPt(TL - 0.1 * rnd(), 0.052, rnd() * 6.2832), 6, 0.35]], // inside the sound opening
    [0.006, () => { // microphone ports on top of the slab
      const i = (rnd() * 2) | 0, j = (rnd() * 2) | 0, a = rnd() * 6.2832, q = 0.012 * Math.sqrt(rnd());
      return [0.1 + i * 0.07 + q * Math.cos(a), PA - 0.002, (j - 0.5) * 0.09 + q * Math.sin(a), 0, 1, 0, 2, 1.3];
    }],
  ];
  // Each sample lands on one bud or the other.
  const PARTS: Part[] = LOCAL.map(([w, f]) => [
    w,
    () => {
      const p = f();
      return p ? toWorld(p, rnd() < 0.5 ? -1 : 1) : null;
    },
  ]);
  return gather(N, PARTS, r);
}

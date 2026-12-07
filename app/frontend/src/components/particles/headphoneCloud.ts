/*
 * Over-ear headphones as a cloud of points, carried over from the owner's
 * "Particle headphones 2" scene (D:\PROJECTS\Particle Effect\headphone2.html):
 * proportions from the product photos and the published 184 x 152 x 76 mm,
 * sampled part by part. No name or logo on it.
 *
 * Made once per point count and kept: the same seed always gives the same
 * cloud, so a screen that shows it again reuses it rather than sampling again.
 */

export interface HeadphoneCloud {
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

/** The centre of the ear cups, for the rings of sound. */
export const CUP_Y = -0.56;

const made = new Map<number, HeadphoneCloud>();

export function headphoneCloud(N: number): HeadphoneCloud {
  const kept = made.get(N);
  if (kept) return kept;
  const cloud = sample(N);
  made.set(N, cloud);
  return cloud;
}

type P = [number, number, number, number, number, number, number, number] | null;

function sample(N: number): HeadphoneCloud {
  let sd = 20261207;
  const rnd = () => {
    sd = (sd + 0x6d2b79f5) | 0;
    let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gau = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2831853 * rnd());
  const sm = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const nrm = (x: number, y: number, z: number): [number, number, number] => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  const side = () => (rnd() < 0.5 ? -1 : 1);
  const CY = 0.15, RX = 0.88, RY = 1.04, YC = CUP_Y, CA = 0.57, CB = 0.45, P0 = 0.52, P1 = 3.67;
  // cross-section of a flat band: rounded rectangle, W wide along z, T thick along the band's normal
  type T5 = [number, number, number, number, number];
  const rrect = (W: number, T: number): T5 => {
    const r = T / 2, fl = W - T, u = rnd() * (2 * fl + 2 * Math.PI * r);
    if (u < fl) return [-fl / 2 + u, r, 0, 1, 0];
    if (u < 2 * fl) return [-fl / 2 + u - fl, -r, 0, -1, 0];
    const a = (u - 2 * fl) / r, s = a < Math.PI ? 1 : -1, g = (a < Math.PI ? a : a - Math.PI) - Math.PI / 2;
    return [s * (fl / 2 + r * Math.cos(g)), r * Math.sin(g), s * Math.cos(g), Math.sin(g), 1];
  };
  const arc = (th: number): [number, number, number, number] => {
    const c = Math.cos(th), s = Math.sin(th), [nx, ny] = nrm(c / RX, s / RY, 0);
    return [RX * c, CY + RY * s, nx, ny];
  };
  const bandPt = (th: number, W: number, T: number, off: number, part: number, br: number): P => {
    const [px, py, nx, ny] = arc(th), [z, d, nz, nd, edge] = rrect(W, T);
    return [px + nx * (d + off), py + ny * (d + off), z, nx * nd, ny * nd, nz, part, br + 0.25 * edge];
  };
  const armTh = (a: number, b: number) => {
    const t = a + rnd() * (b - a);
    return rnd() < 0.5 ? t : Math.PI - t;
  };
  // cup shell: q = 0 at the rim by the cushion, q = pi/2 where it meets the flat outer plate
  const shellX = (q: number) => 0.74 + 0.22 * Math.sin(q), shellK = (q: number) => 0.8 + 0.2 * Math.cos(q);
  const cupPt = (s: number, k: number, p: number, x: number): [number, number, number] => [
    s * x,
    YC + CA * k * Math.sin(p),
    CB * k * Math.cos(p),
  ];
  // the yoke is a crescent hood over the top and rear rim; its inner edge sits at radius 1 - w(p)
  const hoodW = (p: number) => (p < P0 || p > P1 ? 0 : 0.27 * (0.42 + 0.58 * Math.sin((Math.PI * (p - P0)) / (P1 - P0))));

  const PARTS: [number, () => P][] = [
    [0.11, () => bandPt(0.78 + rnd() * (Math.PI - 1.56), 0.34, 0.035, 0.035, 0, 0.8)], // headband outer shell
    [0.12, () => { // padded underside with stitched seams
      const th = 0.8 + rnd() * (Math.PI - 1.6), [px, py, nx, ny] = arc(th), p = rnd() * 6.2832;
      const z = 0.15 * Math.cos(p), d = 0.04 * Math.sin(p) - 0.025, [a, b] = nrm(Math.cos(p) / 0.15, Math.sin(p) / 0.04, 0);
      return [px + nx * d, py + ny * d, z, nx * b, ny * b, a, 1, 0.6 + 0.45 * Math.exp(-(((Math.abs(z) - 0.12) / 0.0035) ** 2))];
    }],
    [0.012, () => { // end caps with a screw
      const th = armTh(0.71, 0.78), p = bandPt(th, 0.35, 0.1, 0, 2, 0.85)!;
      const scr = Math.exp(-((p[2] / 0.02) ** 2) - (((Math.min(th, Math.PI - th) - 0.745) / 0.012) ** 2));
      p[7] += scr * (p[3] * Math.cos(th) + p[4] * Math.sin(th) > 0.5 ? 1.2 : 0);
      return p;
    }],
    [0.012, () => { // metal sliders
      const p = bandPt(armTh(0.62, 0.71), 0.25, 0.03, 0, 2, 0.95)!;
      p[7] += 0.5 * Math.exp(-((p[2] / 0.008) ** 2));
      return p;
    }],
    [0.07, () => bandPt(armTh(-0.07, 0.62), 0.3, 0.05, 0, 3, 0.78)], // arms
    [0.01, () => { // fold hinges above the cups
      const s = side(), a = rnd() * 6.2832;
      return [s * RX + 0.04 * Math.cos(a), 0.04 + 0.04 * Math.sin(a), (rnd() - 0.5) * 0.2, s * Math.cos(a), Math.sin(a), 0, 2, 1.05];
    }],
    [0.1, () => { // crescent hood over the top and rear of each cup
      const s = side(), p = P0 + rnd() * (P1 - P0), k0 = 1.03 - hoodW(p), k = k0 + rnd() * (1.03 - k0);
      const x = k < 0.8 ? 0.99 : shellX(Math.acos(Math.min(1, (k - 0.8) / 0.2))) + 0.03;
      const [ny, nz] = nrm(Math.sin(p) / CA, Math.cos(p) / CB, 0);
      const lip = Math.exp(-(((k - k0) / 0.012) ** 2)) + 0.6 * Math.exp(-(((p - P0) / 0.03) ** 2));
      return [...cupPt(s, k, p, x), s * (k < 0.8 ? 1 : 0.6), ny * 0.8, nz * 0.8, 3, 0.82 + 0.55 * lip];
    }],
    [0.12, () => { // flat outer plate with a bevelled edge, hidden where the hood covers it
      const s = side(), k = 0.8 * Math.sqrt(rnd()), p = rnd() * 6.2832;
      if (k > 1.03 - hoodW(p) - 0.01) return null;
      return [...cupPt(s, k, p, 0.965 + 0.012 * (1 - (k / 0.8) ** 2)), s, 0, 0, 4, 0.72 + 0.5 * Math.exp(-(((k - 0.78) / 0.007) ** 2))];
    }],
    [0.12, () => { // rounded cup shell
      const s = side(), q = (rnd() * Math.PI) / 2, p = rnd() * 6.2832, k = shellK(q);
      if (k > 1.03 - hoodW(p) - 0.005) return null;
      const [ny, nz] = nrm(Math.sin(p) / CA, Math.cos(p) / CB, 0);
      return [...cupPt(s, k, p, shellX(q)), s * Math.sin(q), ny * Math.cos(q), nz * Math.cos(q), 4, 0.64 + 0.15 * Math.sin(q)];
    }],
    [0.012, () => { // raised button strip below the end of the hood
      const s = side(), p = 3.8 + rnd() * 0.5, q = 0.25 + rnd() * 0.5, k = shellK(q) + 0.02;
      const btn = Math.exp(-(((Math.abs(p - 4.05) - 0.12) / 0.05) ** 2) - (((q - 0.5) / 0.1) ** 2));
      const [ny, nz] = nrm(Math.sin(p) / CA, Math.cos(p) / CB, 0);
      return [...cupPt(s, k, p, shellX(q) + 0.012), 0, ny, nz, 2, 0.75 + 0.7 * btn];
    }],
    [0.006, () => { // microphone grilles and status light on each outer plate
      const s = side(), g = rnd();
      if (g < 0.1) {
        const a = rnd() * 6.2832, r = 0.009 * Math.sqrt(rnd());
        return [s * 0.979, YC + 0.05 + r * Math.sin(a), 0.27 + r * Math.cos(a), s, 0, 0, 2, 1.4];
      }
      const i = (rnd() * 6) | 0, j = (rnd() * 3) | 0, a = rnd() * 6.2832, r = 0.0045 * Math.sqrt(rnd()), z0 = g < 0.55 ? 0.2 : -0.2;
      return [s * 0.979, YC + 0.18 + (j - 1) * 0.02 + r * Math.sin(a), z0 + (i - 2.5) * 0.02 + r * Math.cos(a), s, 0, 0, 2, 1.25];
    }],
    [0.012, () => { // seam where the cushion meets the shell
      const s = side(), p = rnd() * 6.2832;
      return [s * (0.742 + gau() * 0.002), YC + (CA - 0.005) * Math.sin(p), (CB - 0.005) * Math.cos(p), 0, Math.sin(p), Math.cos(p), 2, 0.95];
    }],
    [0.008, () => { // stitched lip around the cushion opening
      const s = side(), p = rnd() * 6.2832, r = 0.085 * Math.cos(1.25);
      return [s * (0.62 - 0.12 * Math.sin(1.25)), YC + (CA - 0.07 + r) * Math.sin(p), (CB - 0.07 + r) * Math.cos(p), -s, 0, 0, 2, 0.9];
    }],
    [0.22, () => { // thick pillow ear cushions
      const s = side(), p = rnd() * 6.2832, w = rnd() * 6.2832;
      if (rnd() > 0.55 + 0.45 * Math.sqrt(Math.abs(Math.sin(p * 64 + Math.sin(w) * 3)))) return null;
      const ry = Math.sin(p), rz = Math.cos(p), r = 0.085 * Math.cos(w);
      return [s * (0.62 - 0.12 * Math.sin(w)), YC + (CA - 0.07 + r) * ry, (CB - 0.07 + r) * rz, -s * Math.sin(w), ry * Math.cos(w), rz * Math.cos(w), 5, 0.62];
    }],
    [0.04, () => { // fabric scrim over the driver
      const s = side(), r = Math.sqrt(rnd()), p = rnd() * 6.2832;
      return [s * 0.7, YC + (CA - 0.17) * r * Math.sin(p), (CB - 0.17) * r * Math.cos(p), -s, 0, 0, 6, 0.3 + 0.3 * Math.exp(-(((r - 0.5) / 0.02) ** 2))];
    }],
  ];

  const base = new Float32Array(N * 3), loose = new Float32Array(N * 3), seeds = new Float32Array(N * 4), part = new Float32Array(N);
  const tot = PARTS.reduce((a, p) => a + p[0], 0);
  let n = 0, cum = 0;
  for (const [w, f] of PARTS) {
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

/* ---- colour by noise mode ---- */

export type Rgb = [number, number, number];

const ICE: Rgb = [0.48, 0.7, 1.0];
const AMBER: Rgb = [1.0, 0.56, 0.24];
const VIOLET: Rgb = [0.7, 0.5, 1.0];
const MINT: Rgb = [0.42, 0.95, 0.8];

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * The glow's colour for the mode the headphones are in: cool for keeping the
 * world out, warm for letting it in. A custom mode sits between the two by
 * its own level of cancellation (wind block runs it full). Nothing known:
 * the plain ice blue.
 */
export function modeTint(mode: {
  name?: string | null;
  preset?: boolean;
  noise?: "quiet" | "aware" | "custom" | null;
  level?: number | null;
  windBlock?: boolean | null;
}): Rgb {
  const name = mode.name?.trim().toLowerCase() ?? "";
  if (name === "quiet" || name === "high" || name === "wind") return ICE;
  if (name === "aware" || name === "off") return AMBER;
  if (name === "immersion") return VIOLET;
  if (name === "low") return MINT;
  if (mode.noise === "quiet") return ICE;
  if (mode.noise === "aware") return AMBER;
  if (mode.noise === "custom" || (name && mode.preset === false)) {
    if (mode.windBlock) return ICE;
    if (mode.level != null) return mix(AMBER, ICE, Math.min(1, Math.max(0, mode.level / 10)));
    return VIOLET;
  }
  return ICE;
}

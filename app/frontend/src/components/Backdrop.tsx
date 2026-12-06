import { cn } from "./ui/utils";

/*
 * Behind every page: a field of facets in the icon's manner, fading out
 * from two corners. Still — drawn once when the window opens and never
 * again — so it costs nothing after the first frame.
 *
 * The fade is in each facet's own opacity, worked out here, rather than a
 * mask over the field: a mask is drawn through an extra buffer the size of
 * what it covers, held in graphics memory for as long as it is on screen.
 */

type Tri = { d: string; fill: number; line: number };

/** The same "random" field every time. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const COLS = 8;
const ROWS = 5;
const CELL = 90;
const W = COLS * CELL;
const H = ROWS * CELL;

/** How much a point is lit: full at the top-right corner, gone by the far side. */
function nearness(x: number, y: number): number {
  const d = Math.hypot(W - x, y) / Math.hypot(W, H);
  const t = Math.max(0, 1 - d / 0.95);
  return t * t * (3 - 2 * t); // smooth
}

function mesh(seed: number): Tri[] {
  const rnd = seeded(seed);
  const pts: [number, number][][] = [];
  for (let r = 0; r <= ROWS; r++) {
    const row: [number, number][] = [];
    for (let c = 0; c <= COLS; c++) {
      const edge = r === 0 || c === 0 || r === ROWS || c === COLS;
      const j = edge ? 0 : CELL * 0.34;
      row.push([c * CELL + (rnd() - 0.5) * 2 * j, r * CELL + (rnd() - 0.5) * 2 * j]);
    }
    pts.push(row);
  }
  const tris: Tri[] = [];
  const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = pts[r]![c]!;
      const b = pts[r]![c + 1]!;
      const d = pts[r + 1]![c]!;
      const e = pts[r + 1]![c + 1]!;
      const flip = (r + c) % 2 === 0;
      const t1 = flip ? [a, b, e] : [a, b, d];
      const t2 = flip ? [a, e, d] : [b, e, d];
      for (const t of [t1, t2]) {
        const cx = (t[0]![0] + t[1]![0] + t[2]![0]) / 3;
        const cy = (t[0]![1] + t[1]![1] + t[2]![1]) / 3;
        const lit = nearness(cx, cy);
        const shade = 0.25 + rnd() * 0.95;
        if (lit < 0.02) continue;
        tris.push({
          d: `M${f(t[0]!)}L${f(t[1]!)}L${f(t[2]!)}Z`,
          fill: +(shade * lit).toFixed(3),
          line: +lit.toFixed(3),
        });
      }
    }
  }
  return tris;
}

const FIELD = mesh(7);

/** The field, strongest at its top-right corner and fading away from it. */
function Field({ className }: { className: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={cn("pointer-events-none absolute", className)}
    >
      <g stroke="var(--facet-line)" strokeWidth="1">
        {FIELD.map((t, i) => (
          <path key={i} d={t.d} fill="var(--facet)" fillOpacity={t.fill} strokeOpacity={t.line} />
        ))}
      </g>
    </svg>
  );
}

export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <Field className="-right-12 -top-10 h-[22rem] w-[36rem] max-md:h-[14rem] max-md:w-[22rem]" />
    </div>
  );
}

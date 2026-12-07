import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { cn } from "./ui/utils";
import type { CloudState } from "./particles/ParticleHeadphones";
import type { Rgb } from "./particles/headphoneCloud";

// The headphones in points of light, loaded the first time they are shown:
// the drawing library stays out of the start-up.
const ParticleHeadphones = lazy(() => import("./particles/ParticleHeadphones"));

/** Whether this window can draw with the graphics card at all. */
const canDrawPoints = typeof window !== "undefined" && typeof window.WebGL2RenderingContext === "function";

export type { CloudState };

/*
 * The device, drawn locally, in the icon's manner: low-poly — navy facets,
 * each a shade lit from the top left, traced in thin silver lines.
 *
 * Drawn here rather than loaded: this application makes no network requests,
 * and the CSP allows no remote image. It is a generic over-ear headphone and
 * a generic pair of earbuds, deliberately not any one manufacturer's product.
 */

type Pt = [number, number];
interface Facet {
  points: Pt[];
  /** 1 (darkest) to 4 (lightest): which of the `--lp-*` shades. */
  shade: 1 | 2 | 3 | 4;
}

const LIGHT = (225 * Math.PI) / 180; // from the top left, in SVG's turning

/** A shade for a facet facing `angle`, by how squarely it faces the light. */
function shadeFor(angle: number, lift = 0): Facet["shade"] {
  const lit = (Math.cos(angle - LIGHT) + 1) / 2 + lift; // 0 dark .. 1 lit
  return lit > 0.78 ? 4 : lit > 0.5 ? 3 : lit > 0.24 ? 2 : 1;
}

/** An ellipse as a fan of triangles about its centre, each shaded by the way it faces. */
function fan(cx: number, cy: number, rx: number, ry: number, n: number, lift = 0, turn = 0): Facet[] {
  const out: Facet[] = [];
  const vertex = (i: number): Pt => {
    const a = turn + (i / n) * Math.PI * 2;
    // A little unevenness, the same every time, so it reads as cut rather
    // than as a regular polygon.
    const j = 1 + 0.05 * Math.sin(i * 2.7 + cx);
    return [cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j];
  };
  for (let i = 0; i < n; i++) {
    const mid = turn + ((i + 0.5) / n) * Math.PI * 2;
    out.push({ points: [[cx, cy], vertex(i), vertex(i + 1)], shade: shadeFor(mid, lift) });
  }
  return out;
}

/** The headband: an arch of facets, two triangles to each step. */
function band(cx: number, cy: number, outer: number, inner: number, steps: number): Facet[] {
  const out: Facet[] = [];
  const at = (r: number, a: number): Pt => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  for (let i = 0; i < steps; i++) {
    const a0 = Math.PI + (i / steps) * Math.PI;
    const a1 = Math.PI + ((i + 1) / steps) * Math.PI;
    const top = 1 - Math.abs((a0 + a1) / 2 - 1.5 * Math.PI) / (Math.PI / 2); // 1 at the top
    const o0 = at(outer, a0);
    const o1 = at(outer, a1);
    const i0 = at(inner, a0);
    const i1 = at(inner, a1);
    out.push({ points: [o0, o1, i0], shade: top > 0.55 ? 4 : top > 0.25 ? 3 : 2 });
    out.push({ points: [o1, i1, i0], shade: top > 0.55 ? 3 : 2 });
  }
  return out;
}

function headphoneFacets(): Facet[] {
  const cx = 100;
  const cy = 102;
  const facets: Facet[] = [...band(cx, cy, 58, 47, 9)];
  // The band coming down into each cup.
  for (const [x0, x1] of [
    [42, 53],
    [147, 158],
  ] as const) {
    facets.push({ points: [[x0, cy], [x1, cy], [x0, cy + 12]], shade: 2 });
    facets.push({ points: [[x1, cy], [x1, cy + 12], [x0, cy + 12]], shade: 1 });
  }
  // The cups, and the cushion inside each.
  for (const [x, inward] of [
    [48, 1],
    [152, -1],
  ] as const) {
    facets.push(...fan(x, 140, 17, 29, 10, 0.05, 0.3));
    facets.push(...fan(x + inward * 3, 141, 8.5, 19, 7, -0.35, 0.1));
  }
  return facets;
}

function earbudFacets(): Facet[] {
  const facets: Facet[] = [];
  // Each bud: a wing at its outer top, its body, the ear tip set into the
  // body's inner top, and the dark of the speaker in the middle.
  for (const side of [-1, 1] as const) {
    const x = 100 + side * 36;
    facets.push(...fan(x + side * 22, 92, 10, 7, 6, 0.1, 0.6));
    facets.push(...fan(x, 118, 28, 34, 12, 0.05, 0.2));
    facets.push(...fan(x - side * 17, 92, 13, 10, 8, 0.15, 0.3));
    facets.push(...fan(x - side * 3, 124, 12, 15, 7, -0.4, 0.5));
  }
  return facets;
}

function LowPoly({ facets, label, active }: { facets: Facet[]; label: string; active: boolean }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={cn("size-full transition-opacity duration-700", !active && "opacity-55")}
      role="img"
      aria-label={label}
    >
      <g stroke="var(--lp-edge)" strokeWidth="0.7" strokeLinejoin="round">
        {facets.map((f, i) => (
          <polygon
            key={i}
            points={f.points.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
            fill={`var(--lp-${f.shade})`}
          />
        ))}
      </g>
    </svg>
  );
}

const HEADPHONES = headphoneFacets();
const EARBUDS = earbudFacets();

/** Headphones or earbuds, whichever the device is. */
export function DeviceMark({
  kind = "headphones",
  active = true,
}: {
  kind?: "headphones" | "earbuds";
  active?: boolean;
}) {
  return kind === "earbuds" ? (
    <LowPoly facets={EARBUDS} label="Earbuds" active={active} />
  ) : (
    <LowPoly facets={HEADPHONES} label="Over-ear headphones" active={active} />
  );
}

/** The arc of light that travels round: nothing, then silver, then white. */
const ARC =
  "conic-gradient(from 0deg, transparent 0deg, transparent 250deg, rgba(150,172,210,0.35) 315deg, rgba(222,232,248,0.9) 352deg, #ffffff 358deg, transparent 360deg)";

/** Cuts a conic gradient down to a band at its rim, `width` pixels wide. */
function rim(width: number, soft = false): CSSProperties {
  const ring = soft
    ? `radial-gradient(farthest-side, transparent calc(100% - ${width}px), rgba(0,0,0,0.55) calc(100% - ${width / 2}px), transparent 100%)`
    : `radial-gradient(farthest-side, transparent calc(100% - ${width + 1}px), #000 calc(100% - ${width}px))`;
  return { WebkitMask: ring, mask: ring };
}

/** A dial of ticks round the picture, every fifth one longer. Drawn once. */
function Dial({ size }: { size: number }) {
  const ticks = useMemo(
    () =>
      Array.from({ length: 72 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        const long = i % 6 === 0;
        const r0 = long ? 44.2 : 45.4;
        return {
          x1: 50 + Math.cos(a) * r0,
          y1: 50 + Math.sin(a) * r0,
          x2: 50 + Math.cos(a) * 47,
          y2: 50 + Math.sin(a) * 47,
          long,
        };
      }),
    [],
  );
  return (
    <svg
      className="dv-layer dv-spin-back dv-desktop absolute"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden
    >
      {ticks.map((t, i) => (
        <line
          key={i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke="var(--primary)"
          strokeOpacity={t.long ? 0.42 : 0.18}
          strokeWidth={t.long ? 0.5 : 0.35}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/**
 * DeviceVisual — the device, with light moving round it.
 *
 * Everything that moves does so by turning, sliding, scaling or fading a
 * layer that is otherwise left alone: CSS keyframes on `transform` and
 * `opacity` (styles.css), which the compositor runs without redrawing and
 * without waiting on script. No animated filters, no blending, nothing that
 * needs trimming: every layer is already the shape it should be.
 */
export function DeviceVisual({
  size = 320,
  active = true,
  kind = "headphones",
  state,
  tint,
  interactive = false,
  className,
}: {
  size?: number;
  active?: boolean;
  /** What is drawn in the middle. */
  kind?: "headphones" | "earbuds";
  /**
   * For headphones drawn in points: held together, breathing while a
   * connection is made, or drifted apart. By default, from `active`.
   */
  state?: CloudState;
  /** Their colour, from the noise mode (`modeTint`). Ice blue by default. */
  tint?: Rgb;
  /** Drag to turn them, tap for a ripple. */
  interactive?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (kind === "headphones" && canDrawPoints && !failed) {
    return (
      <div className={cn("relative flex items-center justify-center", className)} style={{ width: size, height: size }}>
        <Suspense fallback={null}>
          <ParticleHeadphones
            size={size}
            state={state ?? (active ? "connected" : "disconnected")}
            tint={tint ?? ICE}
            interactive={interactive}
            onFail={() => setFailed(true)}
          />
        </Suspense>
      </div>
    );
  }
  return <OrbitVisual size={size} active={active} kind={kind} className={className} />;
}

const ICE: Rgb = [0.48, 0.7, 1.0];

/** The drawn device inside its turning rings: earbuds, or where points cannot be drawn. */
function OrbitVisual({
  size,
  active,
  kind,
  className,
}: {
  size: number;
  active: boolean;
  kind: "headphones" | "earbuds";
  className?: string;
}) {
  const ring = size * 0.78; // picture diameter
  const orbit = ring * 1.14;

  // Scrolled out of sight, its movement stops: nobody is looking, and a
  // phone would otherwise go on drawing it at full rate.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const watch = new IntersectionObserver(([entry]) => {
      if (entry) el.toggleAttribute("data-offscreen", !entry.isIntersecting);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  return (
    <div
      ref={root}
      className={cn("dv relative flex items-center justify-center", className)}
      style={{ width: size, height: size }}
    >
      {/* moonlight behind it, breathing — a gradient already soft, so no blur */}
      <div
        className={cn("dv-layer absolute rounded-full", active ? "dv-breathe" : "opacity-[0.06]")}
        style={{
          width: size * 1.08,
          height: size * 1.08,
          background:
            "radial-gradient(circle, color-mix(in oklch, var(--chart-4) 55%, transparent) 0%, color-mix(in oklch, var(--chart-4) 18%, transparent) 40%, transparent 68%)",
        }}
      />

      {/* a dial of ticks, turning slowly the other way */}
      {active && <Dial size={size * 0.98} />}

      {/* the sweep of light round the rim: one layer turning, its two bands
          drawn into it once */}
      {active && (
        <div
          className="dv-layer dv-spin absolute"
          style={{ width: orbit + 18, height: orbit + 18, animationDuration: "9s" }}
        >
          <div className="absolute inset-0 rounded-full" style={{ background: ARC, ...rim(20, true) }} />
          <div className="absolute rounded-full" style={{ inset: 9, background: ARC, ...rim(5) }} />
        </div>
      )}

      {/* sound going out, two rings half a cycle apart */}
      {active &&
        [0, 1].map((i) => (
          <span
            key={i}
            className="dv-layer dv-ripple dv-desktop absolute rounded-full border border-primary/30"
            style={{ width: ring * 1.04, height: ring * 1.04, animationDelay: `${-i * 3}s` }}
          />
        ))}

      {/* the ember: a warm bead circling, the one warm thing on the page */}
      {active && (
        <div
          className="dv-layer dv-spin absolute"
          style={{ width: orbit, height: orbit, animationDuration: "14s" }}
        >
          <span
            className="dv-layer dv-pulse absolute left-1/2 top-0 -ml-[5px] -mt-[5px] size-2.5 rounded-full"
            style={{
              background: "var(--ember)",
              boxShadow: "0 0 10px 3px color-mix(in oklch, var(--ember) 70%, transparent), 0 0 3px 1px #fff",
            }}
          />
        </div>
      )}

      {/* the picture, floating. Nothing inside reaches past its edge. */}
      <div
        className={cn(
          "dv-layer relative rounded-full border border-[var(--edge-light)] shadow-[var(--shadow-lg)]",
          active && "dv-float",
        )}
        style={{ width: ring, height: ring }}
      >
        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-surface-2 via-card to-card" />
        {/* a faint second ring inside, like a lens */}
        <div className="absolute inset-[7%] rounded-full border border-[var(--facet-line)]" />
        <div className="absolute inset-0 p-[15%]">
          <DeviceMark kind={kind} active={active} />
        </div>
        {/* light catching the rim as it turns */}
        {active && (
          <div
            className="dv-layer dv-spin pointer-events-none absolute inset-0 rounded-full"
            style={{
              animationDuration: "11s",
              background:
                "conic-gradient(from 0deg, transparent 0deg, transparent 290deg, rgba(255,255,255,0.04) 318deg, rgba(255,255,255,0.2) 348deg, rgba(255,255,255,0.04) 357deg, transparent 360deg)",
              WebkitMask: "radial-gradient(circle, transparent 22%, #000 80%)",
              mask: "radial-gradient(circle, transparent 22%, #000 80%)",
            }}
          />
        )}
      </div>

      {/* contact shadow beneath — a gradient rather than a blur */}
      <div
        className={cn("dv-layer absolute rounded-full", active ? "dv-shadow" : "opacity-30")}
        style={{
          width: size * 0.44,
          height: size * 0.07,
          bottom: size * 0.05,
          background:
            "radial-gradient(closest-side, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.2) 45%, transparent 100%)",
        }}
      />
    </div>
  );
}

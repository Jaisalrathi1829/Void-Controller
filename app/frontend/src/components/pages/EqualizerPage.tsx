import { Check, Cpu } from "lucide-react";
import {
  Panel,
  Range,
  SectionLabel,
} from "../primitives";
import { useApp, type EqValues } from "../../store";
import { cn } from "../ui/utils";

const presets: { name: string; eq: EqValues }[] = [
  { name: "Flat", eq: { bass: 0, mid: 0, treble: 0 } },
  { name: "Music", eq: { bass: 4, mid: 0, treble: 2 } },
  { name: "Bass Boost", eq: { bass: 8, mid: -1, treble: 0 } },
  { name: "Podcast", eq: { bass: -3, mid: 5, treble: 1 } },
  { name: "Gaming", eq: { bass: 6, mid: -2, treble: 4 } },
];

const W = 600;
const H = 140;
const PAD = 14;

/** A smooth line through the points (Catmull-Rom, as cubic Béziers). */
function smooth(pts: [number, number][]): string {
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

const yFor = (v: number) => PAD + ((10 - v) / 20) * (H - PAD * 2);

/**
 * The equalizer's shape: the three bands the headphones report, joined by a
 * smooth line, with nothing between them made up — the line is only a way
 * of drawing three numbers. When a band changes the line glides to its new
 * shape (the path itself is transitioned, in CSS).
 */
function EqCurve({ eq }: { eq: EqValues }) {
  const bands: { key: keyof EqValues; x: number; label: string }[] = [
    { key: "bass", x: 0.17, label: "Bass" },
    { key: "mid", x: 0.5, label: "Mid" },
    { key: "treble", x: 0.83, label: "Treble" },
  ];
  const pts: [number, number][] = [
    [0, yFor(eq.bass)],
    ...bands.map((b) => [b.x * W, yFor(eq[b.key])] as [number, number]),
    [W, yFor(eq.treble)],
  ];
  const line = smooth(pts);
  const area = `${line}L${W},${H}L0,${H}Z`;
  const glide = (d: string) =>
    ({ d: `path("${d}")`, transition: "d 0.5s var(--ease-out)" }) as React.CSSProperties;

  return (
    <div className="relative mb-6 overflow-hidden rounded-xl border border-border bg-surface-2/60" data-testid="eq-curve">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-32 w-full" aria-hidden>
        <defs>
          <linearGradient id="eq-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-4)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* the level line, and the quarters above and below it */}
        {[-5, 0, 5].map((v) => (
          <line
            key={v}
            x1="0"
            x2={W}
            y1={yFor(v)}
            y2={yFor(v)}
            stroke="var(--facet-line)"
            strokeWidth={v === 0 ? 1.5 : 1}
            strokeDasharray={v === 0 ? undefined : "4 6"}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={area} fill="url(#eq-area)" style={glide(area)} />
        <path
          d={line}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={glide(line)}
        />
      </svg>
      {/* a bead on each band, sliding up and down to its value */}
      {bands.map((b) => (
        <div
          key={b.key}
          className="pointer-events-none absolute inset-y-0 w-0"
          style={{ left: `${b.x * 100}%` }}
        >
          <span
            className="absolute left-0 top-0 block size-3 rounded-full border-2 border-primary bg-card shadow-[var(--shadow-sm)] transition-transform duration-500 ease-[var(--ease-out)]"
            style={{ transform: `translate(-50%, -50%) translateY(${(yFor(eq[b.key]) / H) * 128}px)` }}
          />
          <span
            aria-hidden
            data-text={b.label}
            className="data-text absolute bottom-1.5 left-0 -translate-x-1/2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
          />
        </div>
      ))}
    </div>
  );
}

function EqControls({ value, onChange, disabled }: { value: EqValues; onChange: (e: EqValues) => void; disabled?: boolean }) {
  const fmt = (v: number) => (v > 0 ? `+${v}` : `${v}`);
  return (
    <div className="stagger space-y-5">
      {(["bass", "mid", "treble"] as const).map((band) => (
        <div key={band} className="fade-up">
          <Range
            label={band.charAt(0).toUpperCase() + band.slice(1)}
            value={value[band]}
            min={-10}
            max={10}
            leftLabel="−10"
            rightLabel="+10"
            displayValue={fmt(value[band])}
            disabled={disabled}
            onChange={(v) => onChange({ ...value, [band]: v })}
          />
        </div>
      ))}
    </div>
  );
}

function matchesPreset(eq: EqValues, p: EqValues) {
  return eq.bass === p.bass && eq.mid === p.mid && eq.treble === p.treble;
}

export function EqualizerPage() {
  const { hardwareEq, setHardwareEq, capabilities, snapshot, busy } = useApp();
  const hwDisabled = capabilities.eq === "unknown" || capabilities.eq === "unsupported";
  const hwApplying = busy === "setEqualizer";
  // Why the capability is in its current state, in the backend's own words.
  const hwEvidence = snapshot?.capabilities.equalizer.evidence;

  // One panel: the headphones' own equalizer. There used to be a second
  // beside it, a "software EQ" for a Windows audio pipeline that was never
  // built; its sliders moved and changed nothing, and it has been taken out.
  return (
    <div className="mx-auto max-w-3xl">
      {/* Hardware EQ */}
      <Panel className="p-6">
        <div className="mb-1 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu className="size-4 text-primary" aria-hidden />
            <SectionLabel>Equalizer</SectionLabel>
          </div>
        </div>
        <p className="mb-5 text-sm text-muted-foreground">
          Set on the headphones themselves, so it stays with them whatever they play from.
        </p>
        <EqCurve eq={hardwareEq} />
        <EqControls value={hardwareEq} onChange={setHardwareEq} disabled={hwDisabled || hwApplying} />
        {hwDisabled && (
          <p className="mt-4 text-xs text-muted-foreground" data-testid="eq-unavailable">
            {hwEvidence ?? "Hardware EQ is not fully verified on this device. Changes may not apply."}
          </p>
        )}
        <div className="stagger mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
          {presets.map((p) => {
            const active = matchesPreset(hardwareEq, p.eq);
            return (
              <button
                key={p.name}
                disabled={hwDisabled || hwApplying}
                onClick={() => setHardwareEq(p.eq)}
                aria-pressed={active}
                className={cn(
                  "press fade-up inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40",
                  active
                    ? "border-primary/40 bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary/25 hover:bg-accent hover:text-foreground",
                )}
              >
                {active && <Check key="on" className="pop-in size-3" />}
                {p.name}
              </button>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

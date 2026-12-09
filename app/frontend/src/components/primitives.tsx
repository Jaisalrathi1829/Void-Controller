import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { BatteryWarning, Bluetooth, Loader2, Zap } from "lucide-react";
import { useSlidingIndicator } from "./motion";
import { cn } from "./ui/utils";
import { hostPlatform } from "@/services/ipc";
import { type ConnectionState } from "../store";

/* ---------------------------------------------------------------
 * AnimatedNumber — counts to its value
 *
 * React renders the value itself; a change is then counted toward it by
 * writing the digits into that same text node on each animation frame, so
 * nothing re-renders while it counts and React's node stays React's. The
 * first value appears as itself: only a change is counted.
 * --------------------------------------------------------------- */
export function AnimatedNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useLayoutEffect(() => {
    const node = ref.current?.firstChild;
    const from = shown.current;
    shown.current = value;
    if (!(node instanceof Text) || from === value) return;
    const still =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || typeof requestAnimationFrame !== "function") return;
    const write = (v: number) => {
      node.nodeValue = `${v}${suffix}`;
    };
    write(from);
    const start = performance.now();
    const duration = 650;
    let frame = 0;
    let last = from;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - t, 3)));
      if (v !== last) {
        last = v;
        write(v);
      }
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      write(value);
    };
  }, [value, suffix]);

  return (
    <span ref={ref} className="tabular-nums">
      {`${value}${suffix}`}
    </span>
  );
}

/* ---------------------------------------------------------------
 * Panel — the surface everything sits on
 *
 * Arrives, and lifts under the pointer, by CSS (`.panel`, `.panel-enter`):
 * a panel that waited on script to become visible would be a page left
 * blank whenever script is busy.
 * --------------------------------------------------------------- */
export function Panel({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "panel panel-enter rounded-xl border border-border bg-card shadow-[var(--shadow-sm)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/** A section's name: small capitals, led by a facet. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      <svg aria-hidden viewBox="0 0 8 8" className="size-2 shrink-0 text-primary/70">
        <path d="M4 0 8 4 4 8 0 4Z" fill="currentColor" />
      </svg>
      {children}
    </div>
  );
}

/* Colours for a status, with a light background. */
const toneStyles: Record<string, string> = {
  success: "bg-success-subtle text-success",
  info: "bg-info-subtle text-info",
  neutral: "bg-muted text-muted-foreground",
  warning: "bg-warning-subtle text-warning",
  muted: "bg-muted/60 text-muted-foreground/70",
};

/* ---------------------------------------------------------------
 * ConnectionBadge
 * --------------------------------------------------------------- */
const connMeta: Record<
  ConnectionState,
  { label: string; tone: string; pulse?: boolean }
> = {
  connected: { label: "Connected", tone: "success" },
  disconnected: { label: "Disconnected", tone: "neutral" },
  connecting: { label: "Connecting", tone: "info", pulse: true },
  discovering: { label: "Discovering", tone: "info", pulse: true },
  reconnecting: { label: "Reconnecting", tone: "warning", pulse: true },
  error: { label: "Error", tone: "muted" },
  "bluetooth-disabled": { label: "Bluetooth Off", tone: "warning" },
  "device-unavailable": { label: "Unavailable", tone: "warning" },
  simulated: { label: "Simulated", tone: "warning" },
};

const dotColor: Record<string, string> = {
  success: "bg-success text-success",
  info: "bg-info text-info",
  neutral: "bg-muted-foreground text-muted-foreground",
  warning: "bg-warning text-warning",
  muted: "bg-error text-error",
};

export function ConnectionBadge({ state, className }: { state: ConnectionState; className?: string }) {
  const m = connMeta[state];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium",
        toneStyles[m.tone],
        className,
      )}
    >
      {/* A state in motion pulses; one arrived at pings once and rests. */}
      <span
        key={state}
        className={cn(
          "relative inline-flex size-1.5 rounded-full",
          dotColor[m.tone],
          m.pulse ? "pulse-grow" : state === "connected" && "ping-once",
        )}
      />
      <span key={`l-${state}`} className="fade-in">
        {m.label}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------
 * BatteryIndicator
 * --------------------------------------------------------------- */

/** A battery drawn with its level: the fill is scaled to it, and glides. */
function BatteryGlyph({ level, tone, charging, large }: { level: number; tone: string; charging?: boolean; large?: boolean }) {
  const w = large ? 26 : 20;
  const h = large ? 13 : 10;
  return (
    <span
      aria-hidden
      className={cn("relative inline-flex shrink-0 items-center", charging && "pulse-grow-slight")}
      style={{ width: w + 3, height: h }}
    >
      <span
        className="absolute inset-y-0 left-0 rounded-[3px] border border-current opacity-70"
        style={{ width: w }}
      />
      <span
        className="absolute right-0 top-1/2 -translate-y-1/2 rounded-r-sm bg-current opacity-70"
        style={{ width: 2, height: h * 0.45 }}
      />
      <span className="absolute inset-y-[2px] left-[2px] overflow-hidden rounded-[1.5px]" style={{ width: w - 4 }}>
        <span
          className={cn("battery-fill block h-full w-full", tone)}
          style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, level / 100))})` }}
        />
      </span>
      {charging && (
        <Zap
          className="absolute left-1/2 top-1/2 size-[10px] -translate-x-1/2 -translate-y-1/2 fill-current text-card"
          strokeWidth={0}
        />
      )}
    </span>
  );
}

export function BatteryIndicator({
  level,
  charging,
  showLabel = true,
  size = "sm",
}: {
  /** `null` means the device has not reported a level — not zero. */
  level: number | null;
  charging?: boolean;
  showLabel?: boolean;
  size?: "sm" | "lg";
}) {
  // A missing reading is rendered as missing. Showing 0% would be a factual
  // claim about the battery that we have no basis for.
  if (level === null) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-muted-foreground"
        title={
          hostPlatform() === "android"
            ? "The headphones have not reported a battery level."
            : "This device has not reported a battery level to Windows."
        }
      >
        <BatteryWarning className={size === "lg" ? "size-5" : "size-4"} />
        {showLabel && (
          <span className={size === "lg" ? "text-base" : "text-sm"}>No reading</span>
        )}
      </span>
    );
  }

  const tone = level <= 10 ? "error" : level <= 20 ? "warning" : "success";
  const colorClass =
    tone === "error" ? "text-error" : tone === "warning" ? "text-warning" : "text-success";
  const fill = tone === "error" ? "bg-error" : tone === "warning" ? "bg-warning" : "bg-success";
  return (
    <span className={cn("inline-flex items-center gap-1.5", colorClass, size === "lg" && "gap-2")}>
      <span className={cn("inline-flex", !charging && level <= 20 && "pulse-fade")}>
        <BatteryGlyph level={level} tone={fill} charging={charging} large={size === "lg"} />
      </span>
      {showLabel && (
        <span className={cn(size === "lg" ? "text-base font-medium" : "text-sm")}>
          <AnimatedNumber value={level} suffix="%" />
        </span>
      )}
    </span>
  );
}

/**
 * Each battery of a device with several — earbuds and their case — as the
 * device reported them. Nothing when there are none.
 */
export function BatteryParts({
  parts,
  className,
}: {
  parts: { name: string; percent: number }[];
  className?: string;
}) {
  if (parts.length === 0) return null;
  return (
    <ul
      className={cn("stagger flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm", className)}
      aria-label="Battery of each part"
      data-testid="battery-parts"
    >
      {parts.map((p) => (
        <li key={p.name} className="fade-up inline-flex items-center gap-1.5">
          <span className="text-muted-foreground">{p.name}</span>
          <span className="tabular-nums font-medium">{p.percent}%</span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------
 * SegmentedControl — the chosen option's pill slides to it
 * --------------------------------------------------------------- */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled,
  className,
}: {
  options: {
    value: T;
    label: string;
    icon?: ReactNode;
    /**
     * Disables this option alone. It can still be shown as the active one —
     * the device may report a state the application cannot request.
     */
    disabled?: boolean;
    /** Why the option is disabled; shown as a tooltip. */
    hint?: string;
  }[];
  /**
   * `null` means the device has not told us which option is active, so none
   * is shown as selected. Defaulting to the first option would assert a
   * device state we have not observed.
   */
  value: T | null;
  onChange: (v: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const pill = useSlidingIndicator(list, value);
  return (
    <div
      ref={list}
      role="tablist"
      aria-disabled={disabled}
      className={cn(
        "relative inline-flex items-center gap-1 rounded-xl border border-border bg-surface-2 p-1",
        disabled && "opacity-50",
        className,
      )}
    >
      {/* the chosen option's pill, sliding to it */}
      {pill.shown && (
        <span
          aria-hidden
          data-ready={pill.ready || undefined}
          className="slide-indicator rounded-lg bg-primary shadow-[var(--shadow-sm)]"
          style={pill.style}
        />
      )}
      {options.map((o) => {
        const active = o.value === value;
        const off = disabled || !!o.disabled;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            data-active={active || undefined}
            disabled={off}
            title={o.disabled ? o.hint : undefined}
            onClick={() => !off && onChange(o.value)}
            className={cn(
              "press relative inline-flex items-center justify-center gap-2 rounded-lg px-4 py-1.5 text-sm outline-none transition-colors duration-200",
              "focus-visible:ring-2 focus-visible:ring-ring",
              active ? "text-primary-foreground" : "text-muted-foreground",
              !off && !active && "hover:text-foreground",
              !off && "cursor-pointer",
              // Dim a single disabled option only when the whole control is
              // not already dimmed.
              o.disabled && !disabled && "cursor-not-allowed opacity-45",
            )}
          >
            <span className="relative inline-flex items-center gap-2">
              {o.icon && <span className="seg-ico">{o.icon}</span>}
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------
 * Range — a slider
 *
 * The fill is scaled and the thumb slid to the value, by transform, so that
 * following a drag costs a frame nothing. While held it follows at once and
 * shows its value above the thumb; let go, it glides to what the device
 * reports.
 * --------------------------------------------------------------- */
export function Range({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  disabled,
  suffix,
  displayValue,
  leftLabel,
  rightLabel,
  continuous = false,
}: {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  suffix?: string;
  displayValue?: string;
  leftLabel?: string;
  rightLabel?: string;
  /**
   * Fire `onChange` on every intermediate value instead of on release.
   *
   * Off by default. These sliders are bound to hardware commands: the slider
   * tracks the drag locally and commits once, when the user lets go.
   */
  continuous?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  const [dragging, setDragging] = useState(false);

  // The device remains the source of truth: whenever it reports a new value
  // and the user is not mid-drag, the slider snaps to what the device says.
  useEffect(() => {
    if (!dragging) setDraft(value);
  }, [value, dragging]);

  const shown = dragging ? draft : value;

  // Letting go can arrive more than once — as a pointer event and again as
  // a touch event on a phone. These sliders drive hardware commands, and a
  // command must go out once, so the same value is not committed twice in
  // quick succession.
  const lastCommit = useRef<{ value: number; at: number } | null>(null);

  const commit = (v: number) => {
    setDragging(false);
    if (v === value) return;
    const last = lastCommit.current;
    const now = Date.now();
    if (last && last.value === v && now - last.at < 800) return;
    lastCommit.current = { value: v, at: now };
    onChange(v);
  };

  const fraction = Math.min(1, Math.max(0, (shown - min) / (max - min)));
  const valueText = dragging ? `${draft}${suffix ?? ""}` : (displayValue ?? `${value}${suffix ?? ""}`);
  return (
    <div className={cn("range w-full", disabled && "opacity-50")} data-dragging={dragging || undefined}>
      {label && (
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm text-foreground">{label}</span>
          {/* Settles in when the value changes from elsewhere; not on every
              step of a drag. */}
          <span
            key={dragging ? "drag" : valueText}
            className={cn("text-sm tabular-nums text-muted-foreground", !dragging && "tick")}
          >
            {valueText}
          </span>
        </div>
      )}
      <div className="flex items-center gap-3">
        {leftLabel && <span className="w-8 text-right text-xs tabular-nums text-muted-foreground">{leftLabel}</span>}
        <div className="range-track relative h-5 min-w-0 flex-1">
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-surface-2 ring-1 ring-inset ring-border">
            <div
              className="range-fill h-full w-full rounded-full bg-primary"
              style={{ transform: `scaleX(${fraction})` }}
            />
          </div>
          <input
            type="range"
            aria-label={label}
            min={min}
            max={max}
            step={step}
            value={shown}
            disabled={disabled}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (continuous) {
                onChange(v);
                return;
              }
              setDragging(true);
              setDraft(v);
            }}
            onPointerUp={(e) => !continuous && commit(Number((e.target as HTMLInputElement).value))}
            // A finger: some browsers end a drag on a slider with a touch
            // event and no pointer-up at all.
            onTouchEnd={(e) => !continuous && commit(Number((e.target as HTMLInputElement).value))}
            onKeyUp={(e) => !continuous && commit(Number((e.target as HTMLInputElement).value))}
            onBlur={(e) => !continuous && dragging && commit(Number(e.target.value))}
            className="absolute inset-0 z-10 h-full w-full cursor-pointer touch-none appearance-none bg-transparent opacity-0 outline-none disabled:cursor-not-allowed
              [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:size-5"
          />
          <div className="range-thumb-track" style={{ "--f": fraction } as React.CSSProperties}>
            <span className="range-halo" />
            <span className="range-thumb" />
            <span aria-hidden className="range-bubble data-text" data-text={valueText} />
          </div>
        </div>
        {rightLabel && <span className="w-8 text-xs tabular-nums text-muted-foreground">{rightLabel}</span>}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------
 * Toggle switch — the thumb springs across, and stretches when pressed
 * --------------------------------------------------------------- */
/**
 * A text box. One look for every one in the app: rounded like the cards,
 * a soft ring when it has the focus, amber when what is in it will not do.
 */
export function TextField({
  className,
  invalid,
  ref,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; ref?: Ref<HTMLInputElement> }) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      {...props}
      className={cn(
        "h-10 w-full min-w-0 rounded-xl border border-border bg-card px-3.5 text-sm text-foreground outline-none",
        "transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/70",
        "hover:border-primary/25 focus:border-ring/60 focus:ring-4 focus:ring-ring/15",
        "aria-[invalid=true]:border-warning/70 aria-[invalid=true]:focus:ring-warning/15 disabled:opacity-60",
        className,
      )}
    />
  );
}

export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (b: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "switch outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <span className="switch-thumb" />
    </button>
  );
}

/* ---------------------------------------------------------------
 * Button
 * --------------------------------------------------------------- */
export function Button({
  variant = "primary",
  size = "md",
  loading,
  icon,
  iconAnim = "tilt",
  className,
  children,
  ...props
}: {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
  /** How the icon moves when the button is hovered. */
  iconAnim?: "tilt" | "spin" | "nudge" | "rise";
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const variants: Record<string, string> = {
    primary:
      "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(0,0,0,0.25)] hover:bg-primary/90",
    secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
    ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
    danger: "bg-error text-white hover:bg-error/90",
    outline: "border border-border bg-card/40 text-foreground hover:border-primary/30 hover:bg-accent",
  };
  return (
    <button
      className={cn(
        "btn group inline-flex items-center justify-center gap-2 rounded-lg font-medium outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-sm" : "h-9 px-4 text-sm",
        variants[variant],
        className,
      )}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        icon && (
          <span className="btn-ico" data-anim={iconAnim}>
            {icon}
          </span>
        )
      )}
      {children}
    </button>
  );
}

export function BtIcon({ className }: { className?: string }) {
  return <Bluetooth className={className} />;
}

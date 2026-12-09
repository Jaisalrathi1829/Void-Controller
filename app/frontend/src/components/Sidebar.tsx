import {
  ArrowLeftRight,
  LayoutDashboard,
  Settings,
  SlidersHorizontal,
  Speaker,
  Volume2,
  Waves,
} from "lucide-react";
import { useRef } from "react";
import { cn } from "./ui/utils";
import { useSlidingIndicator } from "./motion";
import { BatteryIndicator, ConnectionBadge } from "./primitives";
import { shownPages, useApp } from "../store";
import type { PageId } from "../pages";
import wolfLogo from "@/assets/wolf-logo.png";
import { appVersion } from "@/version";

const nav: { id: PageId; label: string; short: string; icon: React.ElementType }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "device", label: "Device", short: "Device", icon: Speaker },
  { id: "noise", label: "Noise Control", short: "Noise", icon: Waves },
  { id: "equalizer", label: "Equalizer", short: "EQ", icon: SlidersHorizontal },
  { id: "profiles", label: "Profiles", short: "Profiles", icon: Volume2 },
  { id: "settings", label: "Settings", short: "Settings", icon: Settings },
];

/** The wolf, on its own tile. It tips its head back under the pointer. */
export function WolfMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "wolf-tile flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-black/5 shadow-[var(--shadow-md)]",
        className,
      )}
    >
      <img src={wolfLogo} alt="VOID logo" className="wolf size-full object-cover" draggable={false} />
    </div>
  );
}

/** Void's version, as stamped at build time, beside its name. */
export function AppVersion() {
  return (
    <span
      className="whitespace-nowrap rounded-md border border-border px-1.5 py-px text-[10px] font-medium tabular-nums text-muted-foreground"
      data-testid="app-version"
    >
      v{appVersion}
    </span>
  );
}

/**
 * The same destinations as the sidebar, along the bottom edge. Shown only
 * where the window is too narrow for a sidebar — a phone.
 */
export function BottomNav({
  page,
  onNavigate,
}: {
  page: PageId;
  onNavigate: (p: PageId) => void;
}) {
  const { capabilities } = useApp();
  const shown = shownPages(capabilities);
  const bar = useRef<HTMLElement>(null);
  const pill = useSlidingIndicator(bar, page);
  return (
    <nav
      ref={bar}
      aria-label="Sections"
      className="relative flex shrink-0 border-t border-sidebar-border bg-sidebar px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {/* the pill behind the chosen icon, sliding to it */}
      {pill.box && (
        <span
          aria-hidden
          data-ready={pill.ready || undefined}
          className="slide-indicator rounded-full bg-sidebar-accent ring-1 ring-sidebar-border"
          style={{
            transform: `translate3d(${pill.box.x + pill.box.w / 2 - 24}px, ${pill.box.y + 8}px, 0)`,
            width: 48,
            height: 28,
          }}
        />
      )}
      {nav.filter((item) => shown.has(item.id)).map((item) => {
        const active = page === item.id;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            data-active={active || undefined}
            className={cn(
              "tab-item relative flex min-w-0 flex-1 flex-col items-center gap-1 px-0.5 pb-2 pt-2 text-[10px] leading-none outline-none transition-colors duration-200",
              "focus-visible:ring-2 focus-visible:ring-sidebar-ring",
              active ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <span className="relative flex h-7 w-12 items-center justify-center">
              <span className="tab-ico relative">
                <Icon className="size-[18px]" />
              </span>
            </span>
            <span className={cn("max-w-full truncate", active && "font-semibold")}>{item.short}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function Sidebar({
  page,
  onNavigate,
}: {
  page: PageId;
  onNavigate: (p: PageId) => void;
}) {
  const { connection, battery, charging, capabilities, changeDevice, model, deviceName } = useApp();
  const shown = nav.filter((item) => shownPages(capabilities).has(item.id));
  const list = useRef<HTMLUListElement>(null);
  const mark = useSlidingIndicator(list, page);

  return (
    <aside className="relative hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      {/* brand */}
      <div className="flex items-center gap-3 px-5 py-5">
        <WolfMark className="size-12" />
        <div className="leading-tight">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-semibold tracking-[0.28em]">VOID</span>
            <AppVersion />
          </div>
          <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Control Center</div>
        </div>
      </div>

      {/* nav */}
      <nav className="flex-1 px-3 py-2">
        <ul ref={list} className="stagger relative space-y-0.5">
          {/* the chosen row's background, with its bar at the edge, sliding
              from the last one chosen */}
          {mark.shown && (
            <span
              aria-hidden
              data-ready={mark.ready || undefined}
              className="slide-indicator rounded-lg bg-sidebar-accent ring-1 ring-sidebar-border"
              style={mark.style}
            >
              <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary" />
            </span>
          )}
          {shown.map((item) => {
            const active = page === item.id;
            const Icon = item.icon;
            return (
              <li key={item.id} className="fade-up">
                <button
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? "page" : undefined}
                  data-active={active || undefined}
                  className={cn(
                    "nav-item press-soft group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm outline-none transition-colors duration-200",
                    "focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                    active
                      ? "text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                  )}
                >
                  <span className="nav-ico relative">
                    <Icon className="size-4" />
                  </span>
                  <span className="relative">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* status footer */}
      <div className="panel-enter m-3 space-y-3 rounded-xl border border-sidebar-border bg-card/70 p-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{deviceName}</div>
          {model && <div className="truncate text-xs text-muted-foreground">{model.name}</div>}
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Connection</span>
          <ConnectionBadge state={connection} />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Battery</span>
          <BatteryIndicator level={battery} charging={charging} />
        </div>
        <button
          onClick={changeDevice}
          className="press group flex w-full items-center justify-center gap-2 rounded-lg border border-sidebar-border px-2 py-1.5 text-xs text-muted-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <ArrowLeftRight className="size-3.5 transition-transform duration-500 group-hover:rotate-180" />
          Change device
        </button>
      </div>
    </aside>
  );
}

import { ChevronRight, Plus, Wind } from "lucide-react";
import { useMemo, useState } from "react";
import { DeviceVisual, type CloudState } from "../DeviceVisual";
import { modeTint } from "../particles/headphoneCloud";
import { NoiseModePicker } from "../NoiseModes";
import { NowPlayingCard, PlayingElsewhereCard } from "../nowplaying/NowPlayingCard";
import { useNowPlaying } from "../nowplaying/useNowPlaying";
import {
  BatteryIndicator,
  BatteryParts,
  Button,
  Panel,
  Range,
  SectionLabel,
} from "../primitives";
import { useApp, isShown, isUnavailable, shownPages } from "../../store";
import { hostPlatform } from "@/services/ipc";

export function DashboardPage({ onNavigate }: { onNavigate: (p: any) => void }) {
  const {
    deviceName,
    connection,
    battery,
    charging,
    batteryParts,
    model,
    kind,
    capabilities,
    volume,
    setVolume,
    volumeKnown,
    audioEndpointName,
    connectedTo,
    hardwareEq,
    setHardwareEq,
    profiles,
    applyProfile,
    noise,
    noiseModes,
    ancLevel,
    windBlock,
  } = useApp();

  // The headphones' picture says how they are connected, and is coloured by
  // the noise mode they are in.
  const cloudState: CloudState =
    connection === "connected" || connection === "simulated"
      ? "connected"
      : connection === "connecting" || connection === "reconnecting"
        ? "searching"
        : "disconnected";
  const activeMode = noiseModes?.find((m) => m.active) ?? null;
  const modeName = activeMode?.name;
  const modePreset = activeMode?.preset;
  const tint = useMemo(
    () => modeTint({ name: modeName, preset: modePreset, noise, level: ancLevel, windBlock }),
    [modeName, modePreset, noise, ancLevel, windBlock],
  );

  const onPhone = hostPlatform() === "android";
  // The profile last applied from here: its tile glows once.
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  // What is playing: on this computer, and through the headphones from
  // whichever device they play from. A phone's own media is not read; on a
  // phone only the headphones' reading is shown, and only when there is one.
  const { shown, control: mediaControl, controlElsewhere, passing } = useNowPlaying();
  const noiseDisabled = isUnavailable(capabilities.noiseControl);
  // Only what this device has is on the dashboard.
  const noiseShown = isShown(capabilities.noiseControl);
  const eqShown = isShown(capabilities.eq);
  const profilesShown = shownPages(capabilities).has("profiles");

  return (
    <div className="stagger grid grid-cols-1 gap-5 xl:grid-cols-3">
      {/* Hero device panel */}
      <Panel className="relative flex flex-col overflow-hidden xl:col-span-2">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--chart-4)_14%,transparent),transparent_60%)]" />
        <div className="relative flex flex-1 flex-col items-center gap-2 px-5 pb-2 pt-6 sm:px-8 sm:pt-8">
          {/* The connection is said once: in the sidebar on a computer, the
              top bar on a phone. */}
          <h2 className="fade-up text-center text-xl">{deviceName}</h2>
          {model && (
            <p className="text-sm text-muted-foreground" data-testid="model-name">
              {model.name}
            </p>
          )}
          {connectedTo && (
            <p className="text-sm text-muted-foreground">
              Connected to <span className="font-medium text-foreground">{connectedTo}</span>
            </p>
          )}
          <BatteryIndicator level={battery} charging={charging} size="lg" />
          <BatteryParts parts={batteryParts} />
          <div className="dv-enter flex flex-1 items-center">
            <DeviceVisual
              size={onPhone ? 230 : 320}
              kind={kind}
              active={connection === "connected" || connection === "simulated"}
              state={cloudState}
              tint={tint}
              interactive
            />
          </div>
        </div>

        {/* Noise + volume inline */}
        <div
          className={`grid grid-cols-1 gap-px bg-border ${noiseShown ? "sm:grid-cols-2" : ""}`}
        >
          {noiseShown && (
            <div className="bg-card p-6">
              <div className="mb-3">
                <SectionLabel>Noise Control</SectionLabel>
              </div>
              <NoiseModePicker customHint="Custom modes cannot be set from here yet." />
              {noiseDisabled && (
                <p className="mt-2 text-xs text-muted-foreground">Not yet verified on your headphones.</p>
              )}
            </div>
          )}
          <div className="bg-card p-6">
            <div className="mb-3">
              <SectionLabel>{onPhone ? "Phone volume" : "Volume"}</SectionLabel>
            </div>
            <Range
              value={volume}
              onChange={setVolume}
              suffix="%"
              label={audioEndpointName ?? "Output"}
              disabled={!volumeKnown}
            />
            {/* The phone's media volume moves in steps, and it is the
                phone's: what the headphones play at while they are its
                media output. */}
            {!volumeKnown && (
              <p className="mt-2 text-xs text-muted-foreground">
                {onPhone ? "Couldn't read the phone's volume." : "No audio output found."}
              </p>
            )}
          </div>
        </div>
      </Panel>

      {/* Right column */}
      <div className="stagger flex flex-col gap-5">
        {shown?.kind === "elsewhere" ? (
          <PlayingElsewhereCard hp={shown.hp} busy={passing} onControl={(c) => void controlElsewhere(c)} />
        ) : shown?.kind === "local" ? (
          <NowPlayingCard np={shown.np} onControl={(a) => void mediaControl(a)} />
        ) : (
          !onPhone && <NowPlayingCard np={null} onControl={(a) => void mediaControl(a)} />
        )}
        {eqShown && (
        <Panel className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <SectionLabel>Equalizer</SectionLabel>
          </div>
          <div className="space-y-4">
            <Range label="Bass" value={hardwareEq.bass} min={-10} max={10} leftLabel="−10" rightLabel="+10"
              displayValue={hardwareEq.bass > 0 ? `+${hardwareEq.bass}` : `${hardwareEq.bass}`}
              onChange={(v) => setHardwareEq({ ...hardwareEq, bass: v })} />
            <Range label="Mid" value={hardwareEq.mid} min={-10} max={10} leftLabel="−10" rightLabel="+10"
              displayValue={hardwareEq.mid > 0 ? `+${hardwareEq.mid}` : `${hardwareEq.mid}`}
              onChange={(v) => setHardwareEq({ ...hardwareEq, mid: v })} />
            <Range label="Treble" value={hardwareEq.treble} min={-10} max={10} leftLabel="−10" rightLabel="+10"
              displayValue={hardwareEq.treble > 0 ? `+${hardwareEq.treble}` : `${hardwareEq.treble}`}
              onChange={(v) => setHardwareEq({ ...hardwareEq, treble: v })} />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-4 w-full"
            iconAnim="nudge"
            onClick={() => onNavigate("equalizer")}
          >
            Open Equalizer
            <ChevronRight className="chev size-4" />
          </Button>
        </Panel>
        )}

        {profilesShown && (
        <Panel className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <SectionLabel>Quick Profiles</SectionLabel>
            <button
              className="group inline-flex items-center gap-0.5 text-xs text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onNavigate("profiles")}
            >
              Manage <ChevronRight className="chev size-3.5" />
            </button>
          </div>
          {profiles.length === 0 && (
            <button
              onClick={() => onNavigate("profiles")}
              className="press group flex w-full items-center justify-between rounded-xl border border-dashed border-border px-4 py-3 text-left text-sm text-muted-foreground outline-none transition-colors hover:border-primary/30 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              Save your mode and EQ as a profile
              <Plus className="size-4 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:rotate-90" />
            </button>
          )}
          <div className="stagger grid grid-cols-3 gap-2">
            {profiles.slice(0, 3).map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setFlash((f) => ({ id: p.id, n: (f?.n ?? 0) + 1 }));
                  void applyProfile(p);
                }}
                className="tile fade-up group relative flex flex-col items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-2 py-3 text-sm outline-none hover:border-primary/30 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex size-8 items-center justify-center rounded-lg bg-card text-primary ring-1 ring-border transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-110">
                  <Wind className="size-4" />
                </span>
                <span className="max-w-full truncate">{p.name}</span>
                {flash?.id === p.id && <span key={flash.n} aria-hidden className="flash-ring" />}
              </button>
            ))}
          </div>
        </Panel>
        )}
      </div>
    </div>
  );
}

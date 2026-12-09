import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bluetooth,
  ChevronRight,
  Loader2,
  RefreshCw,
  ShieldQuestion,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { DeviceMark, DeviceVisual } from "./DeviceVisual";
import { Button } from "./primitives";
import { cn } from "./ui/utils";
import { useApp } from "../store";
import * as ipc from "@/services/ipc";
import { supportNote, type DeviceCategory, type PairedBose } from "@/types/device";
import { Backdrop } from "./Backdrop";
import { AppVersion, WolfMark } from "./Sidebar";

/** How long the device that was found is shown before it opens. */
export const FOUND_PAUSE_MS = 900;

/**
 * The shortest the found device is shown for, from the moment it is
 * recognized to the home screen: time for the scattered headphones to come
 * together and be seen whole (the owner asked for 3-4 seconds, 2026-12-08).
 * The connection opens meanwhile; only the move to the home screen waits.
 */
export const FOUND_HOLD_MS = 3500;

/** The shortest a search is shown for: long enough to see the scattered
 *  headphones stirring, not merely a flash. */
const SEARCH_AT_LEAST_MS = 1800;

const KIND_KEY = "void.kind";

const KINDS: { kind: DeviceCategory; label: string; examples: string }[] = [
  {
    kind: "headphones",
    label: "Headphones",
    examples: "QuietComfort, QuietComfort Ultra, QuietComfort 45, 700",
  },
  {
    kind: "earbuds",
    label: "Earbuds",
    examples: "QuietComfort Earbuds, QuietComfort Ultra Earbuds, Ultra Open",
  },
];

const noun = (kind: DeviceCategory) => (kind === "earbuds" ? "earbuds" : "headphones");

function lastKind(): DeviceCategory | null {
  try {
    const raw = localStorage.getItem(KIND_KEY);
    return raw === "headphones" || raw === "earbuds" ? raw : null;
  } catch {
    return null;
  }
}

function rememberKind(kind: DeviceCategory) {
  try {
    localStorage.setItem(KIND_KEY, kind);
  } catch {
    /* only a convenience */
  }
}

async function openBluetoothSettings() {
  try {
    await ipc.openBluetoothSettings();
  } catch (e) {
    toast.error("Could not open Bluetooth settings.", { description: ipc.toIpcError(e).message });
  }
}

/** What the search found, sorted into what the screen says about it. */
interface Found {
  /** Connected, and of the kind asked for. */
  connected: PairedBose[];
  /** Of the kind asked for, paired, not connected. */
  paired: PairedBose[];
  /** Connected Bose devices whose model Void does not know. */
  unknown: PairedBose[];
  /** Connected, and of the other kind. */
  otherKind: PairedBose[];
}

function sort(devices: PairedBose[], kind: DeviceCategory): Found {
  const mine = devices.filter((d) => d.model?.category === kind);
  return {
    connected: mine.filter((d) => d.connected),
    paired: mine.filter((d) => !d.connected),
    unknown: devices.filter((d) => !d.model && d.connected),
    otherKind: devices.filter((d) => d.model && d.model.category !== kind && d.connected),
  };
}

/**
 * The chooser's page. The glows are behind it and do not scroll; each step
 * is a scroller of its own, so a new step starts at its top.
 */
function Screen({ step, children }: { step: string; children: React.ReactNode }) {
  return (
    <div className="relative h-dvh w-full overflow-hidden bg-background text-foreground">
      <Backdrop />
      <div key={step} className="page-enter absolute inset-0 overflow-auto">
        <div className="relative mx-auto flex min-h-full w-full max-w-xl flex-col px-4 py-8 md:py-12">
          {children}
        </div>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <WolfMark className="size-11" />
      <div className="flex items-baseline gap-2">
        <span className="text-lg font-semibold tracking-[0.28em]">VOID</span>
        <AppVersion />
      </div>
    </div>
  );
}

/** One device to choose. */
function DeviceRow({
  device,
  onChoose,
  disabled,
}: {
  device: PairedBose;
  onChoose: (d: PairedBose) => void;
  disabled: boolean;
}) {
  const kind = device.model?.category ?? "headphones";
  return (
    <li>
      <button
        onClick={() => onChoose(device)}
        disabled={disabled}
        className={cn(
          "tile group flex w-full items-center gap-3.5 rounded-xl border border-border bg-card px-4 py-3 text-left outline-none",
          "hover:border-primary/30 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
        )}
      >
        <span
          aria-hidden
          className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface-2 p-1.5 ring-1 ring-border transition-transform duration-300 ease-[var(--ease-spring)] group-hover:scale-110 group-hover:-rotate-3"
        >
          <DeviceMark kind={kind} active={device.connected} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium">{device.name}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {device.model?.name ?? "Model not recognized"}
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground" data-testid="device-row-state">
            {[
              device.connected ? "Connected" : "Not connected",
              device.model?.support === "tested" ? "Tested with Void" : null,
              device.current ? "In use" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <ChevronRight className="chev size-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

/**
 * The first thing the main window shows: headphones or earbuds, then the
 * connected device of that kind, found and opened.
 *
 * Nothing here talks to any device. The search lists what the system knows
 * about its paired devices; choosing one tells the native layer which device
 * this application is about, and it is from then on that the device itself
 * is asked anything — its name, its modes, what it has.
 */
export function DeviceChooser() {
  const { choosing, chooseDevice, closeChooser, nativeAvailable, busy } = useApp();
  const [kind, setKind] = useState<DeviceCategory | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState<ipc.IpcError | null>(null);
  const [opening, setOpening] = useState<PairedBose | null>(null);
  const [preferred] = useState(lastKind);
  const search = useRef(0);
  // When the device now opening was first shown as found.
  const foundAt = useRef(0);

  const choose = useCallback(
    async (device: PairedBose) => {
      setOpening(device);
      if (!foundAt.current) foundAt.current = Date.now();
      const left = FOUND_HOLD_MS - (Date.now() - foundAt.current);
      const held = new Promise<void>((r) => setTimeout(r, Math.max(0, left)));
      const ok = await chooseDevice(device.id, device.name, held);
      if (!ok) {
        setOpening(null);
        foundAt.current = 0;
      }
    },
    [chooseDevice],
  );

  /**
   * Looks for devices of the kind asked for. `quiet` looks again without
   * putting the search screen up, for a check made by itself in the
   * background; what it finds replaces what is shown only once it differs.
   */
  const look = useCallback(
    async (wanted: DeviceCategory, quiet = false) => {
      const mine = ++search.current;
      if (!quiet) {
        setFound(null);
        setFailed(null);
        setOpening(null);
        foundAt.current = 0;
      }
      const started = Date.now();
      let devices: PairedBose[] = [];
      let error: ipc.IpcError | null = null;
      try {
        devices = await ipc.listBoseDevices();
      } catch (e) {
        error = ipc.toIpcError(e);
      }
      const left = SEARCH_AT_LEAST_MS - (Date.now() - started);
      if (!quiet && left > 0) await new Promise((r) => setTimeout(r, left));
      if (search.current !== mine) return;
      if (error) {
        if (!quiet) setFailed(error);
        return;
      }
      setFailed(null);
      const sorted = sort(devices, wanted);
      setFound(sorted);
      // One connected, and nothing else connected that it could be
      // confused with: it is the one, and it opens by itself.
      const only = sorted.connected[0];
      if (only && sorted.connected.length === 1 && sorted.unknown.length === 0) {
        setOpening(only);
        foundAt.current = Date.now();
        await new Promise((r) => setTimeout(r, FOUND_PAUSE_MS));
        if (search.current !== mine) return;
        await choose(only);
      }
    },
    [choose],
  );

  const pick = (wanted: DeviceCategory) => {
    rememberKind(wanted);
    setKind(wanted);
    void look(wanted);
  };

  const back = () => {
    search.current += 1;
    setKind(null);
    setFound(null);
    setFailed(null);
    setOpening(null);
    foundAt.current = 0;
  };

  // While the only thing in the way is a permission granted in a system
  // dialog, look again every two seconds: nothing else says it was given.
  const waitingForPermission = !!kind && failed?.kind === "not-permitted";
  useEffect(() => {
    if (!waitingForPermission || !kind) return;
    const id = window.setInterval(() => void look(kind, true), 2000);
    return () => window.clearInterval(id);
  }, [waitingForPermission, kind, look]);

  const askPermission = () => {
    ipc.requestBluetoothPermission().catch((e) => {
      setFailed(ipc.toIpcError(e));
    });
  };

  // Escape backs out, or closes a chooser that was opened to change device.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (kind) back();
      else if (choosing === "change") closeChooser();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ---- headphones or earbuds ---- */
  if (!kind) {
    return (
      <Screen step="kind">
        <div className="flex items-center justify-between">
          <Brand />
          {choosing === "change" && (
            <button
              onClick={closeChooser}
              aria-label="Keep the current device"
              className="press group rounded-md p-2 text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-5 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:rotate-90" />
            </button>
          )}
        </div>
        <div className="my-auto py-10">
          <h1 className="text-2xl font-semibold md:text-3xl">What are you using?</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Void looks for the one that is connected, works out which model it is, and shows what
            that model can do.
          </p>
          <div className="stagger mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {KINDS.map((k) => (
              <button
                key={k.kind}
                onClick={() => pick(k.kind)}
                className={cn(
                  "tile panel-enter group relative flex flex-col items-center overflow-hidden rounded-2xl border bg-card px-5 pb-5 pt-4 text-center outline-none",
                  "hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring",
                  preferred === k.kind ? "border-primary/35" : "border-border",
                )}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,color-mix(in_oklch,var(--chart-4)_16%,transparent),transparent_65%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
                <span
                  aria-hidden
                  className="relative flex size-32 items-center justify-center transition-transform duration-500 ease-[var(--ease-spring)] group-hover:-translate-y-1 group-hover:scale-105"
                >
                  <DeviceMark kind={k.kind} />
                </span>
                <span className="relative mt-1 text-lg font-semibold">{k.label}</span>
                <span className="relative mt-1 text-xs text-muted-foreground">{k.examples}</span>
                {preferred === k.kind && (
                  <span className="pop-in absolute right-3 top-3 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground ring-1 ring-border">
                    Last used
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </Screen>
    );
  }

  const header = (
    <div className="flex items-center justify-between">
      <button
        onClick={back}
        className="press group inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-4 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:-translate-x-0.5" /> Back
      </button>
      <Brand />
    </div>
  );

  /* ---- found the one: it opens ---- */
  if (opening) {
    const openingKind = opening.model?.category ?? kind;
    return (
      <Screen step="found">
        {header}
        <div className="my-auto flex flex-col items-center py-10 text-center" data-testid="device-found">
          <DeviceVisual size={240} kind={openingKind} active={opening.connected} state="connected" />
          <p className="mt-4 text-sm text-muted-foreground">Found</p>
          <h1 className="text-2xl font-semibold">{opening.name}</h1>
          <p className="mt-1 text-sm">{opening.model?.name ?? "A Bose device Void does not know"}</p>
          {opening.model && (
            <p className="mt-3 max-w-sm text-xs text-muted-foreground">
              {supportNote(opening.model.support)}
            </p>
          )}
          <p className="fade-up mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" /> Opening…
          </p>
        </div>
      </Screen>
    );
  }

  /* ---- looking ---- */
  if (!found && !failed) {
    return (
      <Screen step="searching">
        {header}
        <div className="my-auto flex flex-col items-center py-10 text-center" data-testid="device-searching">
          <DeviceVisual size={220} kind={kind} active state="searching" />
          <h1 className="mt-4 text-xl font-semibold">Looking for your {noun(kind)}…</h1>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            Checking which Bose {noun(kind)} are connected to this{" "}
            {ipc.hostPlatform() === "android" ? "phone" : "computer"}.
          </p>
        </div>
      </Screen>
    );
  }

  const choosingDisabled = busy === "chooseDevice";
  // A device of the other kind that is connected, when none of this kind is.
  const other = found?.otherKind[0];
  const otherKind = other?.model ? { device: other, kind: other.model.category } : null;

  /* ---- what the search found ---- */
  return (
    <Screen step="results">
      {header}
      <div className="py-8">
        {failed?.kind === "not-permitted" ? (
          <div data-testid="needs-permission">
            <h1 className="text-xl font-semibold">Bluetooth access is needed.</h1>
            <p className="mt-2 text-sm text-muted-foreground">{failed.message}</p>
            <Button
              className="mt-5"
              icon={<ShieldQuestion className="size-4" />}
              onClick={askPermission}
            >
              Allow Bluetooth access
            </Button>
          </div>
        ) : failed?.kind === "bluetooth-unavailable" ? (
          <>
            <h1 className="text-xl font-semibold">Bluetooth is off.</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Turn Bluetooth on, then search again.
            </p>
          </>
        ) : failed ? (
          <>
            <h1 className="text-xl font-semibold">Could not look for {noun(kind)}.</h1>
            <p className="mt-2 text-sm text-muted-foreground">{failed.message}</p>
          </>
        ) : found && found.connected.length > 0 ? (
          <>
            <h1 className="text-xl font-semibold">Which {noun(kind)}?</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {found.connected.length > 1
                ? "More than one is connected. Choose the one to control."
                : "Choose the one to control."}
            </p>
            <ul className="stagger mt-5 space-y-2" aria-label={`Connected ${noun(kind)}`}>
              {found.connected.map((d) => (
                <DeviceRow key={d.id} device={d} onChoose={choose} disabled={choosingDisabled} />
              ))}
            </ul>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">No Bose {noun(kind)} connected.</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Turn them on and connect them in Bluetooth settings, then search again.
            </p>
          </>
        )}

        {found && found.unknown.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-medium text-muted-foreground">Other Bose devices</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Connected, but Void does not know which model they are, so only what the system
              reports about them can be shown.
            </p>
            <ul className="mt-3 space-y-2">
              {found.unknown.map((d) => (
                <DeviceRow key={d.id} device={d} onChoose={choose} disabled={choosingDisabled} />
              ))}
            </ul>
          </section>
        )}

        {found && found.connected.length === 0 && otherKind && (
          <section className="mt-6 rounded-xl border border-border bg-card/60 p-4" data-testid="other-kind">
            <p className="text-sm">
              <span className="font-medium">{otherKind.device.name}</span> is connected —{" "}
              {otherKind.kind === "earbuds" ? "a pair of earbuds" : "a pair of headphones"}.
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => pick(otherKind.kind)}
            >
              Look for {noun(otherKind.kind)} instead
            </Button>
          </section>
        )}

        {found && found.paired.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-medium text-muted-foreground">
              Paired, not connected
            </h2>
            <ul className="mt-3 space-y-2">
              {found.paired.map((d) => (
                <DeviceRow key={d.id} device={d} onChoose={choose} disabled={choosingDisabled} />
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8 flex flex-wrap gap-2">
          <Button icon={<RefreshCw className="size-4" />} iconAnim="spin" onClick={() => void look(kind)}>
            Search again
          </Button>
          {nativeAvailable && (
            <Button
              variant="outline"
              icon={<Bluetooth className="size-4" />}
              onClick={() => void openBluetoothSettings()}
            >
              Bluetooth settings
            </Button>
          )}
        </div>
      </div>
    </Screen>
  );
}

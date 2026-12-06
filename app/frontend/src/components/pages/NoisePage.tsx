import { useState } from "react";
import { Info, Plus, TriangleAlert, Wind } from "lucide-react";
import { Button, Panel, Range, SectionLabel, Toggle } from "../primitives";
import { Modal } from "../Modal";
import { NoiseModePicker, describeMode, isSwitchingMode } from "../NoiseModes";
import { useApp, type NoiseMode, capabilityMeta, isShown, isUnavailable } from "../../store";

const descriptions: Record<NoiseMode, string> = {
  quiet: "Maximum noise cancellation for focus and quiet environments.",
  aware: "Let ambient sound through so you stay aware of your surroundings.",
  custom: "Dial in the exact level of noise cancellation you prefer.",
};

/** The longest name the headphones hold for a mode, in bytes of UTF-8. */
const MAX_MODE_NAME_BYTES = 31;

/** Why a name cannot be a new mode's, or null when it can. */
function nameProblem(name: string, taken: string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Give the mode a name.";
  if (new TextEncoder().encode(trimmed).length > MAX_MODE_NAME_BYTES) return "That name is too long.";
  if (trimmed.toLowerCase() === "none") return "Choose another name.";
  if (taken.some((t) => t.trim().toLowerCase() === trimmed.toLowerCase())) {
    return "A mode already has that name.";
  }
  return null;
}

/**
 * Sets up a new custom mode in a free slot on the headphones: its name, its
 * noise-cancellation level and wind block. Closes once the headphones list it.
 */
function NewModeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createCustomMode, noiseModes, busy } = useApp();
  const [name, setName] = useState("");
  const [level, setLevel] = useState(10);
  const [wind, setWind] = useState(false);
  const [touched, setTouched] = useState(false);
  const saving = busy === "createCustomMode";
  const problem = nameProblem(name, (noiseModes ?? []).map((m) => m.name));

  const close = () => {
    onClose();
    setName("");
    setLevel(10);
    setWind(false);
    setTouched(false);
  };
  const create = async () => {
    setTouched(true);
    if (problem || saving) return;
    // With wind block on, the headphones take the cancellation to full
    // themselves, so the level written with it is the full one.
    if (await createCustomMode(name, wind ? 10 : level, wind)) close();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="New custom mode"
      description="Saved on your headphones, alongside Quiet and Aware."
      width={440}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button onClick={() => void create()} loading={saving} disabled={!!problem}>
            Create mode
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <label htmlFor="new-mode-name" className="mb-1.5 block">
            Name
          </label>
          <input
            id="new-mode-name"
            autoFocus
            value={name}
            maxLength={40}
            placeholder="e.g. Commute"
            disabled={saving}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setTouched(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void create();
            }}
            className="w-full rounded-lg border border-border bg-input-background px-3 py-2 text-sm outline-none transition-[border-color] duration-200 focus:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring/50"
          />
          {touched && problem && <p className="mt-1.5 text-xs text-warning">{problem}</p>}
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm">Wind Block</div>
            <div className="text-xs text-muted-foreground">Cuts wind noise outdoors.</div>
          </div>
          <Toggle checked={wind} onChange={setWind} label="Wind Block for the new mode" disabled={saving} />
        </div>
        {wind ? (
          <WindHoldsLevel />
        ) : (
          <Range
            label="Noise Cancellation"
            value={level}
            min={0}
            max={10}
            leftLabel="0"
            rightLabel="10"
            continuous
            disabled={saving}
            onChange={setLevel}
          />
        )}
      </div>
    </Modal>
  );
}

/** In place of the level while wind block is on: the headphones set it then. */
function WindHoldsLevel() {
  return (
    <p
      className="fade-up flex items-start gap-2 rounded-lg border border-border bg-accent/40 p-3 text-sm text-muted-foreground"
      data-testid="wind-holds-level"
    >
      <Wind className="mt-0.5 size-4 shrink-0 text-primary" />
      <span>
        Wind Block runs full noise cancellation, so the level can&apos;t be changed while it&apos;s
        on. Turn Wind Block off to choose a level.
      </span>
    </p>
  );
}

export function NoisePage() {
  const {
    noise,
    noiseLabel,
    deviceNotice,
    ancLevel,
    setAncLevel,
    windBlock,
    setWindBlock,
    capabilities,
    snapshot,
    simulated,
    busy,
    noiseModes,
    canAddMode,
  } = useApp();
  const [adding, setAdding] = useState(false);
  const cap = capabilities.noiseControl;
  const customCap = capabilities.customAnc;
  const disabled = isUnavailable(cap);
  const customUnavailable = isUnavailable(customCap);
  const switching = isSwitchingMode(busy);
  const adjusting = busy === "setNoiseControlLevel" || busy === "setWindBlock";
  // The mode the device listed itself as in, where it has given its list.
  const activeMode = noiseModes?.find((m) => m.active) ?? null;

  // Why each capability is in its current state, in the backend's own words.
  const evidence = snapshot?.capabilities.noiseControl.evidence;
  const customEvidence = snapshot?.capabilities.customNoiseControl.evidence;

  // The level is shown for a mode whose level can be changed from here: one
  // the device's list marks so, or without a list, a custom mode. A built-in
  // mode such as Immersion has no level to show.
  const inCustom =
    !disabled &&
    isShown(customCap) &&
    (activeMode ? activeMode.adjustable : noise === "custom");

  return (
    <div className="stagger mx-auto max-w-3xl space-y-5">
      <Panel className="p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <SectionLabel>Noise Mode</SectionLabel>
          {canAddMode && !disabled && (
            <Button
              variant="ghost"
              size="sm"
              iconAnim="spin"
              icon={<Plus className="size-4" />}
              onClick={() => setAdding(true)}
              disabled={busy !== null}
            >
              New custom mode
            </Button>
          )}
        </div>

        <NoiseModePicker
          icons
          customHint={customEvidence ?? "Custom modes cannot be set from here."}
        />

        <p key={activeMode?.name ?? noise ?? "none"} className="fade-up mt-3 text-sm text-muted-foreground">
          {disabled
            ? capabilityMeta[cap].note
            : activeMode
              ? describeMode(activeMode)
              : noise
                ? descriptions[noise]
                : "The device has not reported its current mode, so none is shown as active."}
        </p>

        {deviceNotice && (
          <div
            role="alert"
            className="fade-up mt-4 flex items-start gap-2 rounded-lg border border-border bg-warning-subtle/40 p-3 text-sm"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <span className="text-muted-foreground">
              {deviceNotice}
              {noise && " The mode shown is the last one the headphones confirmed."}
            </span>
          </div>
        )}

        {disabled && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-warning-subtle/40 p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-warning" />
            <span className="text-muted-foreground">
              {evidence ??
                "This control is not yet verified on your headphones, so changes may not take effect on the device."}
            </span>
          </div>
        )}

        {!disabled && customUnavailable && isShown(customCap) && customEvidence && (
          <p className="mt-3 text-xs text-muted-foreground" data-testid="custom-unavailable">
            Custom: {customEvidence}
          </p>
        )}
      </Panel>

      {inCustom && (
        <Panel className="space-y-6 p-6" data-testid="custom-panel">
          <div>
            <div className="flex items-center justify-between">
              <SectionLabel>Custom Noise Cancellation</SectionLabel>
            </div>

            {noiseLabel && (
              <p className="mt-2 text-sm text-muted-foreground">
                Adjusting <span className="font-medium text-foreground">{noiseLabel}</span>
                {simulated ? "." : ". The level is saved to that mode on your headphones."}
              </p>
            )}

            <div className="mt-4">
              {windBlock ? (
                <WindHoldsLevel />
              ) : ancLevel === null ? (
                <p className="text-sm text-muted-foreground" data-testid="level-unknown">
                  The headphones have not reported this mode&apos;s level, so there is nothing to
                  show or adjust yet.
                </p>
              ) : (
                <>
                  <Range
                    label="Noise Cancellation"
                    value={ancLevel}
                    min={0}
                    max={10}
                    leftLabel="0"
                    rightLabel="10"
                    displayValue={`${ancLevel}`}
                    onChange={setAncLevel}
                    disabled={customUnavailable || adjusting || switching}
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    0 lets the most sound through; 10 cancels the most.
                    {adjusting && " Applying, then reading the headphones back…"}
                  </p>
                </>
              )}
            </div>

          </div>

          {/* Wind block, where the headphones report it for this mode: the
              switch moves when they report the change, not when tapped. */}
          {windBlock !== null && (
            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div>
                <div className="text-sm">Wind Block</div>
                <div className="text-xs text-muted-foreground">
                  Cuts wind noise outdoors.
                  {busy === "setWindBlock" && " Applying, then reading the headphones back…"}
                </div>
              </div>
              <Toggle
                checked={windBlock}
                onChange={setWindBlock}
                label="Wind Block"
                disabled={customUnavailable || adjusting || switching}
              />
            </div>
          )}
        </Panel>
      )}

      <NewModeDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

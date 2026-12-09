import { Play, RefreshCw, Square } from "lucide-react";
import { Button, Panel, Range, SectionLabel, Toggle } from "../primitives";
import { useApp } from "../../store";
import { hostPlatform, VOICE_SPEED, type SettingKey, type VoiceState } from "@/services/ipc";
import { cn } from "../ui/utils";

const stateMeta: Record<VoiceState, { label: string; tone: string }> = {
  "not-installed": { label: "Not installed", tone: "bg-warning-subtle text-warning" },
  initializing: { label: "Initializing", tone: "bg-info-subtle text-info" },
  ready: { label: "Ready", tone: "bg-success-subtle text-success" },
  synthesizing: { label: "Synthesizing", tone: "bg-info-subtle text-info" },
  playing: { label: "Playing", tone: "bg-info-subtle text-info" },
  unavailable: { label: "Unavailable", tone: "bg-muted text-muted-foreground" },
  error: { label: "Error", tone: "bg-warning-subtle text-warning" },
};

/** The command that fetches the voice model. Shown, never run from here. */
function Row({
  title,
  desc,
  unavailable,
  children,
}: {
  title: string;
  desc?: React.ReactNode;
  unavailable?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="-mx-2 flex items-center justify-between gap-4 rounded-lg border-b border-border px-2 py-3.5 transition-colors duration-200 last:border-0 hover:bg-accent/40">
      <div className={unavailable ? "opacity-60" : undefined}>
        <div className="text-sm">{title}</div>
        {desc && <div className="text-xs text-muted-foreground">{desc}</div>}
        {unavailable && <div className="mt-0.5 text-xs text-warning">{unavailable}</div>}
      </div>
      {children}
    </div>
  );
}

/**
 * Voice feedback: spoken announcements, synthesized on this computer.
 *
 * Everything shown here is what the native layer reports. The status is the
 * speech worker's own account of what it is doing, the voices are those of
 * the model it found installed, and a control that cannot work is disabled
 * with the reason rather than left to do nothing.
 */
export function VoiceFeedbackPanel() {
  const {
    settings,
    toggleSetting,
    voice,
    setVoiceOption,
    testVoice,
    stopSpeaking,
    recheckVoice,
  } = useApp();

  const meta = stateMeta[voice.state];
  const onPhone = hostPlatform() === "android";
  // The headphones are announced by their own name. Until one is known,
  // the sentence is described rather than made up.
  const name = settings.preferredDeviceName;
  // The reason the whole feature is out of reach — loading, or a browser tab.
  const blocked = settings.unavailable.voiceEnabled;
  const installed = voice.voices.length > 0;
  const canSpeak = !blocked && installed;
  const busy =
    voice.state === "initializing" || voice.state === "synthesizing" || voice.state === "playing";
  // The kinds of announcement only matter while voice feedback is on.
  const kindsOff = !settings.voiceEnabled;

  const toggle = (key: SettingKey, title: string, disabled = false) => (
    <Toggle
      label={title}
      disabled={!!settings.unavailable[key] || disabled}
      checked={settings[key]}
      onChange={() => toggleSetting(key)}
    />
  );

  return (
    <Panel className="p-6">
      <div className="flex items-center justify-between">
        <SectionLabel>Voice Feedback</SectionLabel>
        <span
          key={voice.state}
          data-testid="voice-state"
          className={cn("pop-in rounded-md px-2 py-0.5 text-xs font-medium", meta.tone)}
        >
          {meta.label}
        </span>
      </div>

      <div className="mt-2">
        <Row
          title="Voice feedback"
          desc={
            onPhone
              ? "Speaks changes aloud. Made on this phone; nothing leaves it."
              : "Speaks changes aloud. Made on this computer; nothing leaves it."
          }
          unavailable={blocked}
        >
          {toggle("voiceEnabled", "Voice feedback")}
        </Row>
      </div>

      <div className="mt-3 rounded-lg border border-border bg-surface-2/40 p-3" aria-live="polite">
        <div className="text-sm" data-testid="voice-detail">
          {voice.detail}
        </div>
        {voice.speaking && (
          <div className="mt-1 text-xs text-muted-foreground" data-testid="voice-speaking">
            {voice.isTest ? "Test: " : "Announcement: "}
            <span className="text-foreground">“{voice.speaking}”</span>
          </div>
        )}
        {voice.state === "not-installed" && (
          <div className="mt-3 space-y-2 text-xs text-muted-foreground" data-testid="voice-install">
            <p>
              This copy of Void was built without its voice. Install Void again from its setup to
              add it; nothing is downloaded.
            </p>
            <Button
              variant="outline"
              size="sm"
              iconAnim="spin"
              icon={<RefreshCw className="size-4" />}
              onClick={recheckVoice}
            >
              Check again
            </Button>
          </div>
        )}
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="voice-select" className="mb-2 block text-sm">
            Voice
          </label>
          <select
            id="voice-select"
            className="h-10 w-full rounded-xl border border-border bg-card px-3 text-sm outline-none transition-[border-color,box-shadow] duration-200 hover:border-primary/25 focus:border-ring/60 focus:ring-4 focus:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canSpeak}
            // Only voices the installed model has are offered; with no model
            // there are none to offer.
            value={installed ? settings.voiceId : ""}
            onChange={(e) => setVoiceOption({ kind: "voice", id: e.target.value })}
          >
            {!installed && <option value="">No voice model installed</option>}
            {voice.voices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <Range
          label="Speed"
          value={settings.voiceSpeedPercent}
          min={VOICE_SPEED.min}
          max={VOICE_SPEED.max}
          step={5}
          leftLabel="0.5×"
          rightLabel="2×"
          displayValue={`${(settings.voiceSpeedPercent / 100).toFixed(2)}×`}
          suffix="%"
          disabled={!canSpeak}
          onChange={(percent) => setVoiceOption({ kind: "speed", percent })}
        />

        <div>
          <Range
            label="Speech volume"
            value={settings.voiceVolumePercent}
            min={0}
            max={100}
            step={5}
            leftLabel="0"
            rightLabel="100"
            suffix="%"
            disabled={!canSpeak}
            onChange={(percent) => setVoiceOption({ kind: "volume", percent })}
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Speech only: your music volume stays as it is.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            iconAnim="nudge"
            icon={<Play className="size-4" />}
            disabled={!canSpeak}
            onClick={testVoice}
          >
            Test Voice
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Square className="size-4" />}
            disabled={blocked !== undefined || !busy}
            onClick={stopSpeaking}
          >
            Stop Speaking
          </Button>
          {voice.output && (
            <span className="text-xs text-muted-foreground" data-testid="voice-output">
              Last spoken through {voice.output}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5">
        <SectionLabel>Announce</SectionLabel>
        <div className="mt-2">
          <Row
            title="Mode changes"
            desc="“Quiet mode activated.” and the like, once the headphones confirm it"
            unavailable={settings.unavailable.announceModeChanges}
          >
            {toggle("announceModeChanges", "Mode changes", kindsOff)}
          </Row>
          <Row
            title="Connection and disconnection"
            desc={`“${name ?? "Headphones"} connected.” Disconnection is heard only with the option below on.`}
            unavailable={settings.unavailable.announceConnection}
          >
            {toggle("announceConnection", "Connection and disconnection", kindsOff)}
          </Row>
          <Row
            title="Low battery"
            desc="Once, at 20% or below"
            unavailable={settings.unavailable.announceBattery}
          >
            {toggle("announceBattery", "Low battery warning", kindsOff)}
          </Row>
          <Row
            title="Speak through the speakers when needed"
            desc={
              onPhone
                ? "When the headphones are off, use the phone’s speaker instead of staying silent"
                : "When the headphones are off, use the computer’s speakers instead of staying silent"
            }
            unavailable={settings.unavailable.voiceUseDefaultOutput}
          >
            {toggle("voiceUseDefaultOutput", "Use another output when the headphones are unavailable")}
          </Row>
        </div>
      </div>
    </Panel>
  );
}

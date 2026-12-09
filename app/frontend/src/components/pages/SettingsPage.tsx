import {
  Panel,
  SectionLabel,
  Toggle,
} from "../primitives";
import { VoiceFeedbackPanel } from "./VoiceFeedbackPanel";
import { WolfMark } from "../Sidebar";
import { useApp } from "../../store";
import { appVersion } from "@/version";
import { hostPlatform, type SettingKey } from "@/services/ipc";

function SettingRow({
  title,
  desc,
  unavailable,
  children,
}: {
  title: string;
  desc?: string;
  /** Explains why the control is inert, when the backing feature is missing. */
  unavailable?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="-mx-2 flex items-center justify-between gap-4 rounded-lg border-b border-border px-2 py-3.5 transition-colors duration-200 last:border-0 hover:bg-accent/40">
      <div className={unavailable ? "opacity-60" : undefined}>
        <div className="text-sm">{title}</div>
        {desc && <div className="text-xs text-muted-foreground">{desc}</div>}
        {unavailable && (
          <div className="mt-0.5 text-xs text-warning">{unavailable}</div>
        )}
      </div>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const { settings, toggleSetting } = useApp();
  // Starting with the system and starting minimized are desktop notions; on
  // a phone they are left out rather than listed as unavailable. "Minimize
  // to tray" is the same switch there, under the name of what it does.
  const onPhone = hostPlatform() === "android";

  /**
   * One switch. A switch that cannot be used in this build is shown disabled
   * with the native layer's reason, rather than hidden or left to do nothing.
   */
  const row = (key: SettingKey, title: string, desc?: string) => (
    <SettingRow title={title} desc={desc} unavailable={settings.unavailable[key]}>
      <Toggle
        label={title}
        disabled={!!settings.unavailable[key]}
        checked={settings[key]}
        onChange={() => toggleSetting(key)}
      />
    </SettingRow>
  );

  return (
    <div className="stagger mx-auto max-w-2xl space-y-5">
      <Panel className="p-6">
        <SectionLabel>General</SectionLabel>
        <div className="mt-2">
          {!onPhone &&
            row("startWithWindows", "Start with Windows", "Open Void when you sign in")}
          {!onPhone &&
            row(
              "startMinimized",
              "Start minimized",
              settings.minimizeToTray ? "Open in the tray" : "Open minimized to the taskbar",
            )}
          {onPhone
            ? row(
                "minimizeToTray",
                "Keep running in the background",
                "Announcements keep working when Void is closed. Android shows a notification meanwhile",
              )
            : row(
                "minimizeToTray",
                "Minimize to tray",
                "Closing the window keeps Void running in the tray",
              )}
          {row("autoConnect", "Auto-connect", "Connect to your headphones when Void opens")}
          {!onPhone &&
            row(
              "desktopWidget",
              "Desktop widget",
              "A small floating panel for modes and the equalizer",
            )}
          {!onPhone &&
            settings.desktopWidget &&
            row(
              "widgetOnTop",
              "Keep the widget on top",
              "Above other windows",
            )}
        </div>
      </Panel>

      <Panel className="p-6">
        <SectionLabel>Notifications</SectionLabel>
        <div className="mt-2">
          {row("notifyConnected", "Device connected")}
          {row("notifyDisconnected", "Device disconnected")}
          {row("notifyLowBattery", "Low battery", "At 20% or below")}
        </div>
      </Panel>

      <VoiceFeedbackPanel />

      <Panel className="p-6" data-testid="about">
        <SectionLabel>About</SectionLabel>
        <div className="mt-4 flex items-center gap-4">
          <WolfMark className="size-12" />
          <div className="leading-tight">
            <div className="text-lg font-semibold tracking-[0.28em]">VOID</div>
            <div className="mt-1 text-sm text-muted-foreground">
              Version <span className="font-medium tabular-nums text-foreground">{appVersion}</span>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}

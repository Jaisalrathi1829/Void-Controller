import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AppProvider, shownPages, useApp, type ConnectionState } from "./store";
import { DeviceChooser } from "./components/DeviceChooser";
import { type PageId } from "./pages";
import { BottomNav, Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { SimulatedBanner } from "./components/SimulatedBanner";
import { ConnectionScreen } from "./components/ConnectionScreens";
import { Backdrop } from "./components/Backdrop";
import { DashboardPage } from "./components/pages/DashboardPage";

/*
 * The dashboard is what opens, so it comes with the application. Every
 * other page is loaded the first time it is opened, and kept: memory and
 * start-up time are not spent on screens that may not be visited.
 */
const DevicePage = lazy(() =>
  import("./components/pages/DevicePage").then((m) => ({ default: m.DevicePage })),
);
const NoisePage = lazy(() =>
  import("./components/pages/NoisePage").then((m) => ({ default: m.NoisePage })),
);
const EqualizerPage = lazy(() =>
  import("./components/pages/EqualizerPage").then((m) => ({ default: m.EqualizerPage })),
);
const ProfilesPage = lazy(() =>
  import("./components/pages/ProfilesPage").then((m) => ({ default: m.ProfilesPage })),
);
const SettingsPage = lazy(() =>
  import("./components/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

/**
 * Whether `page` is shown as itself, rather than replaced by the connection
 * screen. Device and Settings stay reachable while disconnected — Device is
 * where you reconnect from, and Settings is where you switch device source,
 * so gating either behind a connection would strand the user.
 */
function showsPage(page: PageId, connection: ConnectionState): boolean {
  return connection === "connected" || page === "settings" || page === "device";
}

/**
 * Names the screen `Content` puts up. It changes when what is on screen is
 * replaced by something else — another page, or the connection screen in
 * another of its states — and at no other time. In particular it does not
 * change when the connection state changes underneath a page that goes on
 * being shown, which is what used to rebuild the whole dashboard, restart its
 * animation from the beginning, and now and then leave it blank.
 */
export function screenKey(page: PageId, connection: ConnectionState): string {
  return showsPage(page, connection) ? page : `offline:${connection}`;
}

function Content({ page, onNavigate }: { page: PageId; onNavigate: (p: PageId) => void }) {
  const { connection } = useApp();

  if (!showsPage(page, connection)) {
    return <ConnectionScreen state={connection} />;
  }

  switch (page) {
    case "dashboard": return <DashboardPage onNavigate={onNavigate} />;
    case "device": return <DevicePage />;
    case "noise": return <NoisePage />;
    case "equalizer": return <EqualizerPage />;
    case "profiles": return <ProfilesPage />;
    case "settings": return <SettingsPage />;
  }
}

function Shell() {
  const [chosenPage, setPage] = useState<PageId>("dashboard");
  const { connection, simulated, capabilities, choosing } = useApp();
  // A page for something this device does not have is not shown, and one
  // that was open when the device changed gives way to the dashboard.
  const page = shownPages(capabilities).has(chosenPage) ? chosenPage : "dashboard";
  const screen = screenKey(page, connection);

  // A new screen starts at its top, not wherever the last one was left.
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (main.current) main.current.scrollTop = 0;
  }, [screen]);

  // Headphones or earbuds, and which: asked on every start, and whenever the
  // device is changed.
  if (choosing) return <DeviceChooser />;

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <Backdrop />
      <Sidebar page={page} onNavigate={setPage} />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <TopBar page={page} />
        {/* Keyed off the device source, not the connection state: a simulated
            device can be connected, disconnected or reconnecting, and the
            warning must be visible in all of those cases. */}
        {simulated && <SimulatedBanner />}
        <main ref={main} className="flex-1 overflow-auto overscroll-contain">
          {/* A new screen is a new element, and fades in by a CSS animation
              that starts when it appears. It is not held back for the old
              screen to fade out first: that arrangement waited on script to
              finish one animation before starting the next, and when the
              screen changed again in the meantime the new one could be left
              waiting at fully transparent — a blank page. */}
          <div key={screen} className="page-enter min-h-full p-4 md:p-8">
            <Suspense fallback={null}>
              <Content page={page} onNavigate={setPage} />
            </Suspense>
          </div>
        </main>
        <BottomNav page={page} onNavigate={setPage} />
      </div>
    </div>
  );
}

// No pop-ups: what the headphones report is what the controls show, and the
// owner asked for the notices that used to pop up over it to go (2026-10-16).
export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}

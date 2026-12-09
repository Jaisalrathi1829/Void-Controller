import { Moon, Sun } from "lucide-react";
import { pageTitles, type PageId } from "../pages";
import { useApp, type ThemePref } from "../store";
import { ConnectionBadge, Button } from "./primitives";

const themeNext: Record<ThemePref, ThemePref> = { dark: "light", light: "dark" };
const themeIcon: Record<ThemePref, React.ElementType> = { dark: Moon, light: Sun };

export function TopBar({ page }: { page: PageId }) {
  const { connection, theme, setTheme } = useApp();
  const meta = pageTitles[page];
  const ThemeIcon = themeIcon[theme];

  return (
    // Opaque, not frosted: blurring whatever scrolls behind it, on every
    // frame, is the costliest thing a bar can do, and it showed as stutter.
    <header className="relative z-50 flex items-center justify-between gap-3 border-b border-border bg-background px-4 py-3 md:px-8 md:py-4">
      {/* A new page's name rises into place. Entrance only, by CSS: the new
          name is there at once, whatever the frame rate. */}
      <div key={page} className="fade-up min-w-0">
        <h1 className="truncate">{meta.title}</h1>
        <p className="hidden truncate text-sm text-muted-foreground sm:block">{meta.subtitle}</p>
      </div>

      <div className="flex items-center gap-2">
        {/* The connection as the device reports it: a status, not a control.
            On a computer the sidebar says it; on a phone, this. */}
        <span className="flex items-center rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm md:hidden">
          <ConnectionBadge state={connection} />
        </span>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setTheme(themeNext[theme])}
          iconAnim="spin"
          aria-label={`Theme: ${theme}`}
          icon={<ThemeIcon key={theme} className="spin-in size-4" />}
        >
          <span className="hidden capitalize sm:inline">{theme}</span>
        </Button>
      </div>
    </header>
  );
}

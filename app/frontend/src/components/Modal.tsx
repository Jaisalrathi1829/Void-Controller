import { X } from "lucide-react";
import { type ReactNode } from "react";
import { usePresence } from "./motion";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 440,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  // Kept on screen for its exit, then gone.
  const { mounted, closing } = usePresence(open);
  if (!mounted) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Dimmed, not blurred: blurring everything behind a dialog is a
          redraw of the whole window on every frame of its arrival. */}
      <div
        className={`${closing ? "fade-out" : "fade-in"} absolute inset-0 bg-black/60`}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ width }}
        className={`${closing ? "dialog-out" : "dialog-in"} relative z-10 max-h-[85vh] overflow-auto rounded-xl border border-border bg-popover shadow-[var(--shadow-lg)]`}
      >
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <h3>{title}</h3>
            {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="press group rounded-md p-1 text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4 transition-transform duration-300 ease-[var(--ease-spring)] group-hover:rotate-90" />
          </button>
        </div>
        {children && <div className="px-5 py-4">{children}</div>}
        {footer && <div className="flex justify-end gap-2 border-t border-border px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

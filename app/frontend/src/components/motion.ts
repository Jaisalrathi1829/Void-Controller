import { useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";

/*
 * The two things CSS cannot do by itself, done with as little script as
 * possible. Everything else that moves in the application is CSS (styles.css):
 * no animation library is loaded, which is about a hundred kilobytes less
 * script to hold in memory in each window.
 */

/**
 * Keeps something on screen while it goes away. `open` going false leaves
 * it `mounted` and `closing` for `exitMs`, long enough for its CSS exit to
 * play, and then unmounted.
 */
export function usePresence(open: boolean, exitMs = 160) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const id = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, exitMs);
    return () => window.clearTimeout(id);
  }, [open, exitMs, mounted]);

  return { mounted: open || mounted, closing: !open && closing };
}

/**
 * A highlight that slides to whichever item is chosen.
 *
 * The chosen item is found in `container` by `[data-active]`, measured, and
 * the indicator is moved to it by transform and sized to it; CSS glides it
 * there (`.slide-indicator`). It is placed without gliding the first time,
 * and measured again when the container changes size.
 */
export function useSlidingIndicator(
  container: RefObject<HTMLElement | null>,
  activeKey: string | null,
): {
  style: CSSProperties;
  ready: boolean;
  shown: boolean;
  box: { x: number; y: number; w: number; h: number } | null;
} {
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const measure = () => {
      const el = root.querySelector<HTMLElement>("[data-active]");
      if (!el) {
        setBox(null);
        return;
      }
      // Its offset within the container, summed up the chain of offset
      // parents: an item still arriving (moving by transform) is a step in
      // that chain of its own.
      let x = 0;
      let y = 0;
      for (let n: HTMLElement | null = el; n && n !== root; n = n.offsetParent as HTMLElement | null) {
        x += n.offsetLeft;
        y += n.offsetTop;
      }
      setBox({ x, y, w: el.offsetWidth, h: el.offsetHeight });
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const watch = new ResizeObserver(measure);
    watch.observe(root);
    return () => watch.disconnect();
  }, [container, activeKey]);

  // Glide only once it has been placed: the first placing is not a move.
  useEffect(() => {
    if (!box || ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [box, ready]);

  return {
    box,
    shown: !!box,
    ready,
    style: box
      ? { transform: `translate3d(${box.x}px, ${box.y}px, 0)`, width: box.w, height: box.h }
      : { opacity: 0 },
  };
}

import type { DeviceCategory } from "@/types/device";

/*
 * Which kind of device the owner last chose: headphones or earbuds. The
 * chooser offers it first; the rest of the app falls back on it when the
 * device itself cannot say — disconnected earbuds are still earbuds.
 */

const KIND_KEY = "void.kind";

export function lastKind(): DeviceCategory | null {
  try {
    const raw = localStorage.getItem(KIND_KEY);
    return raw === "headphones" || raw === "earbuds" ? raw : null;
  } catch {
    return null;
  }
}

export function rememberKind(kind: DeviceCategory) {
  try {
    localStorage.setItem(KIND_KEY, kind);
  } catch {
    /* only a convenience */
  }
}

/* The theme in effect ("light" or "dark"), for components and 3D scenes that cannot rely on CSS alone
   (logo plates, dark logo cuts, the globe scene, and the campus island's day/night cycle). One shared
   observer serves every subscriber. */
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

export function currentTheme(): Theme {
  if (typeof document === "undefined") return "light";
  const attr = document.documentElement.dataset?.theme;
  if (attr === "dark" || attr === "light") return attr;
  const cs = typeof getComputedStyle === "function" ? getComputedStyle(document.documentElement)?.colorScheme : "";
  if (cs && cs.includes("dark")) return "dark";
  if (typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!stop && typeof document !== "undefined") {
    const wake = () => listeners.forEach((l) => l());
    const attr = new MutationObserver(wake);
    attr.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const system = typeof window !== "undefined" ? window.matchMedia?.("(prefers-color-scheme: dark)") : null;
    system?.addEventListener?.("change", wake);
    stop = () => {
      attr.disconnect();
      system?.removeEventListener?.("change", wake);
    };
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      stop?.();
      stop = null;
    }
  };
}

/** Subscribe to the active interface theme (explicit toggle, ?theme= param, or OS preference). */
export function useThemeInEffect(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => "light");
}

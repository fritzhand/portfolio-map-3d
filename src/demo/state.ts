/* Lightweight tour state kept in the main bundle so TopBar, SiteMenu, and ?demo links work
   while the tour UI itself (DemoTour.tsx) stays lazy-loaded. */
import { create } from "zustand";
import { CHAPTERS, HAS_TOUR } from "./script";
import type { ChapterId } from "./types";

export { HAS_TOUR };

export function parseDemoParam(search: string, pathname = ""): { open: boolean; chapter: ChapterId } {
  const fallback = CHAPTERS[0]?.id ?? "overview";
  if (!HAS_TOUR) return { open: false, chapter: fallback };
  const p = new URLSearchParams(search);
  const byPath = pathname.replace(/\/+$/, "").endsWith("/tour");
  if (!p.has("demo") && !byPath) return { open: false, chapter: fallback };
  const v = p.get("demo") ?? "";
  const valid = CHAPTERS.some((c) => c.id === v);
  return { open: true, chapter: valid ? v : fallback };
}

const boot = parseDemoParam(
  typeof window !== "undefined" ? window.location.search : "",
  typeof window !== "undefined" ? window.location.pathname : "",
);

export type DemoStage = "closed" | "launch" | "run" | "end";

interface DemoState {
  stage: DemoStage;
  index: number;
  startAt: ChapterId;
  paused: boolean;
  muted: boolean;
  blocked: boolean;
  launch: (chapter?: ChapterId) => void;
  close: () => void;
}

export const useDemo = create<DemoState>((set) => ({
  stage: boot.open ? "launch" : "closed",
  index: 0,
  startAt: boot.chapter,
  paused: false,
  muted: false,
  blocked: false,
  launch: (chapter) =>
    set({
      stage: HAS_TOUR ? "launch" : "closed",
      index: 0,
      startAt: chapter ?? CHAPTERS[0]?.id ?? "overview",
      paused: false,
      blocked: false,
    }),
  close: () => set({ stage: "closed" }),
}));

/* Reads the optional site/tour.json and site/tour-manifest.json so any site can opt in to a
   narrated guided tour without touching src/. Without site/tour.json, HAS_TOUR is false. */
import type { ChapterId, TourConfig, TourManifest, TourStep } from "./types";

const tourFiles = import.meta.glob("../../site/tour.json", { eager: true, import: "default" }) as Record<string, TourConfig>;
const manifestFiles = import.meta.glob("../../site/tour-manifest.json", { eager: true, import: "default" }) as Record<string, TourManifest>;

export const TOUR_CONFIG: TourConfig | null = Object.values(tourFiles)[0] ?? null;
export const TOUR_MANIFEST: TourManifest = Object.values(manifestFiles)[0] ?? { takes: {} };
export const STEPS: TourStep[] = TOUR_CONFIG?.steps ?? [];
export const CHAPTERS = TOUR_CONFIG?.chapters ?? [];
export const HAS_TOUR = STEPS.length > 0;

/** Short pause after each step before advancing. */
export const DWELL_S = 1.1;

export interface Take {
  url: string;
  seconds: number;
}

export function readingMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2600, Math.round((words / 2.6) * 1000));
}

export function takeOf(step: TourStep): Take | null {
  const info = TOUR_MANIFEST.takes?.[step.id];
  if (!info) return null;
  const base = import.meta.env.BASE_URL || "/";
  return { url: `${base.replace(/\/$/, "")}/tour/voice/${step.id}.mp3`, seconds: info.seconds };
}

export function stepSeconds(step: TourStep): number {
  const t = takeOf(step);
  return (t ? t.seconds : readingMs(step.say) / 1000) + DWELL_S;
}

export function chapterSeconds(id: ChapterId): number {
  return STEPS.filter((s) => s.chapter === id).reduce((sum, s) => sum + stepSeconds(s), 0);
}

export function totalDuration(): number {
  return STEPS.reduce((sum, s) => sum + stepSeconds(s), 0);
}

export function firstIndexOf(chapter: ChapterId): number {
  const idx = STEPS.findIndex((s) => s.chapter === chapter);
  return idx >= 0 ? idx : 0;
}

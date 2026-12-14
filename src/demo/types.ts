import type { DistrictSlug } from "../data/types";
import type { Panel, Roster, View } from "../state/store";
import type { TourTarget } from "./targets";

export type ChapterId = string;

export interface TourScene {
  view?: View;
  roster?: Roster;
  panel?: Panel;
  district?: DistrictSlug | null;
  company?: string | null;
  person?: string | null;
  query?: string;
  theme?: "light" | "dark" | null;
}

export interface TourStep {
  id: string;
  chapter: ChapterId;
  title: string;
  say: string;
  spot?: TourTarget | null;
  scene?: TourScene;
  district?: DistrictSlug;
  company?: string;
  link?: { href: string; label: string };
}

export interface TourChapter {
  id: ChapterId;
  title: string;
}

export interface TourConfig {
  title?: string;
  lede?: string;
  voice?: { engine: string; voice: string; speed: number };
  chapters: TourChapter[];
  steps: TourStep[];
}

export interface TourManifest {
  takes: Record<string, { hash: string; seconds: number }>;
}

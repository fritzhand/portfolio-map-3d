/* Applies a tour step's scene state to the map store (and optional theme preview). */
import { useStore } from "../state/store";
import type { TourScene } from "./types";

let savedThemeAttr: string | undefined;

export function applyScene(scene: TourScene = {}): void {
  const s = useStore.getState();
  s.setMenu(null);
  s.setView(scene.view ?? "mindmap");
  s.setRoster(scene.roster ?? "companies");
  s.openPanel(scene.panel ?? null);
  s.setQuery(scene.query ?? "");
  if (scene.company) {
    s.focusOn(scene.district ?? null, { fly: false });
    s.select(scene.company, { fly: true });
  } else if (scene.person) {
    s.selectPerson(scene.person, { fly: true });
  } else {
    s.select(null);
    s.selectPerson(null);
    if (scene.district) s.focusOn(scene.district, { fly: true });
    else s.flyHome();
  }
  if (typeof document !== "undefined" && scene.theme) {
    if (savedThemeAttr === undefined) savedThemeAttr = document.documentElement.dataset.theme ?? "";
    document.documentElement.dataset.theme = scene.theme;
  } else if (typeof document !== "undefined" && savedThemeAttr !== undefined && scene.theme === null) {
    if (savedThemeAttr) document.documentElement.dataset.theme = savedThemeAttr;
    else delete document.documentElement.dataset.theme;
    savedThemeAttr = undefined;
  }
}

export function restoreTourTheme(): void {
  if (typeof document !== "undefined" && savedThemeAttr !== undefined) {
    if (savedThemeAttr) document.documentElement.dataset.theme = savedThemeAttr;
    else delete document.documentElement.dataset.theme;
    savedThemeAttr = undefined;
  }
}

/* Interface elements the guided tour can spotlight via data-tour={TOUR.x}. */
export const TOUR = {
  demo: "demo",
  views: "views",
  viewWalk: "view-walk",
  viewList: "view-list",
  search: "search",
  finder: "finder",
  districts: "districts",
  nexus: "nexus",
  music: "music",
  theme: "theme",
  about: "about",
  panel: "panel",
  sheet: "sheet",
  globe: "globe",
  globeSwitch: "globe-switch",
  key: "key",
  globeControls: "globe-controls",
  menu: "menu",
} as const;

export type TourTarget = (typeof TOUR)[keyof typeof TOUR];

/** On phones these controls live inside the Menu panel: a step pointing at one opens the menu. */
export const IN_MENU: ReadonlySet<string> = new Set<string>([
  TOUR.views,
  TOUR.finder,
  TOUR.districts,
  TOUR.nexus,
  TOUR.demo,
  TOUR.music,
  TOUR.theme,
  TOUR.about,
]);

export const VIA_MENU: ReadonlySet<string> = new Set<string>([...IN_MENU, TOUR.viewWalk, TOUR.viewList]);

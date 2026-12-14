/* Unified "Menu" pill and portalled panel at every width: views, Find a provider, Districts,
   Nexus network link, optional guided tour, optional music, theme toggle, and About.
   Uses SITE.theme tokens so every organization gets its own branded menu automatically. */
import { CircleHelp, CirclePlay, Footprints, LayoutGrid, Moon, Music, Network, Orbit, Shapes, Sun, Waypoints, X } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { HAS_FINDER, HAS_PEOPLE } from "../data/catalog";
import { HAS_TOUR, useDemo } from "../demo/state";
import { TOUR } from "../demo/targets";
import { HAS_MUSIC, useMusic } from "../music";
import { NETWORK_NAME, NEXUS_HREF } from "../network";
import { L, SITE } from "../site";
import { useStore, type View } from "../state/store";

export default function SiteMenu({ theme, toggleTheme }: { theme: string; toggleTheme: () => void }) {
  const menu = useStore((s) => s.menu);
  const setMenu = useStore((s) => s.setMenu);
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const openPanel = useStore((s) => s.openPanel);
  const panel = useStore((s) => s.panel);
  const musicOn = useMusic((s) => s.on);
  const toggleMusic = useMusic((s) => s.toggle);
  const pill = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const open = menu !== null;
  const mine = menu === "visitor";

  const views: { id: View; label: string; note: string; Icon: typeof Network }[] = [
    { id: "mindmap", label: "Globe", note: HAS_PEOPLE ? `${L.Companies} and ${L.people} on a 3D globe` : `${L.Companies} on a 3D globe`, Icon: Network },
    { id: "walk", label: "Walk", note: `Walk an island of ${L.district}s`, Icon: Footprints },
    { id: "list", label: "List", note: "A searchable directory", Icon: LayoutGrid },
  ];

  const close = () => {
    setMenu(null);
    if (mine) pill.current?.focus({ preventScroll: true });
  };
  const go = (act: () => void) => {
    close();
    act();
  };

  useEffect(() => {
    if (!mine) return;
    const frame = requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true }));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey))) return setMenu(null);
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setMenu(null);
      pill.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [mine, setMenu]);

  const onTab = (e: ReactKeyboardEvent) => {
    if (e.key !== "Tab" || !mine || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <button
        ref={pill}
        type="button"
        className="menu-pill"
        aria-expanded={open}
        aria-controls="site-menu-panel"
        aria-label={open ? "Close menu" : "Open menu"}
        data-tour={TOUR.menu}
        onClick={() => setMenu(open ? null : "visitor")}
      >
        <span className="menu-pill-label">Menu</span>
        <span className="burger" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      {typeof document !== "undefined" &&
        createPortal(
          <div className={`smenu ${open ? "is-open" : ""}`} aria-hidden={!open}>
            <div className="smenu-veil" onClick={close} />
            <div
              id="site-menu-panel"
              ref={panelRef}
              className="smenu-panel"
              role={mine ? "dialog" : "region"}
              aria-modal={mine ? true : undefined}
              aria-label={`${SITE.map.title} menu`}
              onKeyDown={onTab}
            >
              <div className="smenu-bar">
                <span className="smenu-title">{SITE.map.title}</span>
                <button type="button" className="smenu-close" onClick={close} aria-label="Close menu">
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <ul className="smenu-views" data-tour={TOUR.views}>
                {views.map(({ id, label, note, Icon }) => (
                  <li key={id}>
                    <button
                      type="button"
                      className="smenu-view"
                      aria-current={view === id ? "true" : undefined}
                      onClick={() => go(() => setView(id))}
                    >
                      <span className="smenu-name">
                        <Icon size={22} aria-hidden="true" />
                        <span className="smenu-label">{label}</span>
                      </span>
                      <span className="smenu-note">{note}</span>
                    </button>
                  </li>
                ))}
              </ul>

              {HAS_FINDER && (
                <div className="smenu-cta">
                  <button
                    type="button"
                    className="btn btn-cta"
                    data-tour={TOUR.finder}
                    aria-pressed={panel === "finder"}
                    onClick={() => go(() => openPanel(panel === "finder" ? null : "finder"))}
                  >
                    <Waypoints size={17} aria-hidden="true" />
                    <span>Find a provider</span>
                  </button>
                </div>
              )}

              <ul className="smenu-more">
                <li>
                  <button
                    type="button"
                    className="smenu-item"
                    data-tour={TOUR.districts}
                    aria-pressed={panel === "districts"}
                    onClick={() => go(() => openPanel(panel === "districts" ? null : "districts"))}
                  >
                    <Shapes size={16} aria-hidden="true" />
                    <span>{L.Districts}</span>
                  </button>
                </li>
                {HAS_TOUR && (
                  <li>
                    <button
                      type="button"
                      className="smenu-item"
                      data-tour={TOUR.demo}
                      onClick={() => go(() => useDemo.getState().launch())}
                    >
                      <CirclePlay size={16} aria-hidden="true" />
                      <span>Tour</span>
                    </button>
                  </li>
                )}
                {HAS_MUSIC && (
                  <li>
                    <button
                      type="button"
                      className="smenu-item"
                      data-tour={TOUR.music}
                      aria-pressed={musicOn}
                      onClick={toggleMusic}
                    >
                      <Music size={16} aria-hidden="true" />
                      <span>Music</span>
                      <span className="smenu-state">{musicOn ? "On" : "Off"}</span>
                    </button>
                  </li>
                )}
                <li>
                  <button type="button" className="smenu-item" data-tour={TOUR.theme} onClick={toggleTheme}>
                    {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                    <span>{theme === "dark" ? "Light theme" : "Dark theme"}</span>
                  </button>
                </li>
                <li>
                  <a className="smenu-item" data-tour={TOUR.nexus} href={NEXUS_HREF} title={`The Nexus: every map in the ${NETWORK_NAME}`}>
                    <Orbit size={16} aria-hidden="true" />
                    <span>The Nexus</span>
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    className="smenu-item"
                    data-tour={TOUR.about}
                    aria-pressed={panel === "help"}
                    onClick={() => go(() => openPanel(panel === "help" ? null : "help"))}
                  >
                    <CircleHelp size={16} aria-hidden="true" />
                    <span>About</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

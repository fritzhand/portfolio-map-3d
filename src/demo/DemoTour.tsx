/* The guided tour: launcher modal, spotlight ring on UI elements, and narrated caption card.
   Lazy-loaded from App.tsx only when opened. Captions are always shown so the tour works silently. */
import { ExternalLink, Music, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { DistrictIcon, LogoThumb } from "../components/bits";
import { isNarrow } from "../components/viewport";
import { companyBySlug, districtBySlug } from "../data/catalog";
import { HAS_MUSIC, MUSIC, useMusic } from "../music";
import { SITE } from "../site";
import { useStore } from "../state/store";
import { begin, dispose, goTo, next, previous, setPaused, toggleMute, togglePause } from "./director";
import { placeCard, type Box } from "./placement";
import { CHAPTERS, STEPS, TOUR_CONFIG, chapterSeconds, firstIndexOf, stepSeconds, totalDuration } from "./script";
import { useDemo } from "./state";
import { IN_MENU, TOUR, VIA_MENU } from "./targets";
import "./demo.css";

const PAD = 6;
const TOPBAR_H = 60;

function fmtTime(sec: number): string {
  const s = Math.round(sec);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

export default function DemoTour() {
  const stage = useDemo((s) => s.stage);

  useEffect(
    () => () => {
      dispose();
      useStore.getState().setMenu(null);
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`[data-tour="${isNarrow() ? TOUR.menu : TOUR.demo}"]`)?.focus({ preventScroll: true }),
      );
    },
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      useDemo.getState().close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  if (stage === "closed" || !TOUR_CONFIG) return null;
  return createPortal(stage === "launch" ? <Launcher /> : <Runner />, document.body);
}

function Launcher() {
  const startAt = useDemo((s) => s.startAt);
  const close = useDemo((s) => s.close);
  const title = TOUR_CONFIG?.title ?? `Tour ${SITE.map.title}`;
  const lede = TOUR_CONFIG?.lede ?? "A short guided walkthrough of the globe, walkable world, and searchable directory.";

  return (
    <div className="demo-backdrop" role="dialog" aria-modal="true" aria-labelledby="demo-launch-title" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="demo-launch">
        <h2 id="demo-launch-title">{title}</h2>
        <p className="demo-lede">
          {lede} <span className="demo-dim">({fmtTime(totalDuration())})</span>
        </p>
        <ul className="demo-chapters">
          {CHAPTERS.map((c) => (
            <li key={c.id}>
              <button type="button" className="demo-chapter-btn" onClick={() => begin(c.id)}>
                <span>{c.title}</span>
                <span className="demo-dim">{fmtTime(chapterSeconds(c.id))}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="demo-actions">
          <button type="button" className="btn btn-cta" autoFocus onClick={() => begin(startAt)}>
            <Play size={16} aria-hidden="true" /> Start tour
          </button>
          <button type="button" className="btn btn-quiet demo-not-now" onClick={close}>
            Not now
          </button>
        </div>
        <p className="demo-fine">
          Captions stay on throughout, and you can pause, mute, or jump chapters at any time.
          {MUSIC ? (
            <>
              {" "}
              Music: {MUSIC.title} by {MUSIC.artist} ({MUSIC.license}).
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}

function Runner() {
  const stage = useDemo((s) => s.stage);
  const index = useDemo((s) => s.index);
  const paused = useDemo((s) => s.paused);
  const muted = useDemo((s) => s.muted);
  const blocked = useDemo((s) => s.blocked);
  const close = useDemo((s) => s.close);
  const musicOn = useMusic((s) => s.on);
  const toggleMusic = useMusic((s) => s.toggle);
  const step = STEPS[index];
  const cardRef = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<Box | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 12, y: 72 });

  // Open the Menu panel on narrow screens when a step spotlights a control inside it.
  useEffect(() => {
    if (stage !== "run" || !step) return;
    const narrow = isNarrow();
    if (narrow && step.spot && IN_MENU.has(step.spot)) {
      useStore.getState().setMenu("tour");
    } else if (useStore.getState().menu === "tour") {
      useStore.getState().setMenu(null);
    }
  }, [stage, step]);

  useLayoutEffect(() => {
    const measure = () => {
      const narrow = isNarrow();
      let target: Box | null = null;
      if (stage === "run" && step?.spot) {
        const selector =
          narrow && VIA_MENU.has(step.spot) && !IN_MENU.has(step.spot)
            ? `[data-tour="${TOUR.menu}"]`
            : `[data-tour="${step.spot}"]`;
        const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
        const el = candidates.find((c) => {
          const r = c.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
        if (el) {
          const r = el.getBoundingClientRect();
          target = { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
        }
      }
      setSpot(target);
      const cardRect = cardRef.current?.getBoundingClientRect();
      const card = { w: cardRect?.width || Math.min(440, window.innerWidth - 24), h: cardRect?.height || 180 };
      const sheetH = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sheet-h")) || 0;
      const p = placeCard(target, card, { w: window.innerWidth, h: window.innerHeight }, { top: TOPBAR_H, bottom: sheetH, left: 260, right: 80 }, narrow);
      setPos(p);
    };
    measure();
    const id = requestAnimationFrame(measure);
    const t = setTimeout(measure, 360);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(t);
      window.removeEventListener("resize", measure);
    };
  }, [stage, index, step]);

  if (stage === "end") {
    return (
      <div className="demo-backdrop" role="dialog" aria-modal="true" aria-labelledby="demo-end-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="demo-launch">
          <h2 id="demo-end-title">Ready to explore</h2>
          <p className="demo-lede">That is the tour. Click any company on the globe, walk the island, or open the Menu anytime.</p>
          <div className="demo-actions">
            <button type="button" className="btn btn-cta" autoFocus onClick={close}>
              Explore the map
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => begin(CHAPTERS[0]?.id)}>
              <RotateCcw size={15} aria-hidden="true" /> Replay tour
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!step) return null;
  const chapter = CHAPTERS.find((c) => c.id === step.chapter);
  const company = step.company ? companyBySlug.get(step.company) : undefined;
  const district = step.district ? districtBySlug.get(step.district) : undefined;
  const seconds = stepSeconds(step);
  const spotStyle: CSSProperties = spot ? { left: spot.x, top: spot.y, width: spot.w, height: spot.h } : { left: "50%", top: "50%", width: 0, height: 0 };

  return (
    <>
      <div className="demo-spot" data-off={!spot} style={spotStyle} aria-hidden="true" />
      <aside
        ref={cardRef}
        className="demo-card"
        role="region"
        aria-label="Guided tour"
        style={{ transform: `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)` }}
      >
        <div className="demo-progress" aria-hidden="true">
          <i key={step.id} style={{ animationDuration: `${seconds}s`, animationPlayState: paused ? "paused" : "running" }} />
        </div>
        <div className="demo-head">
          <span className="demo-eyebrow">
            {chapter?.title ?? "Tour"} · {index + 1} / {STEPS.length}
          </span>
          <button type="button" className="icon-btn demo-close" onClick={close} aria-label="Close tour" title="Close tour">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {company || district ? (
          <div className="demo-titlerow">
            {company ? (
              <LogoThumb company={company} size={28} />
            ) : district ? (
              <span className="demo-chip" style={{ background: district.color }} aria-hidden="true">
                <DistrictIcon slug={district.slug} size={16} />
              </span>
            ) : null}
            <h3 className="demo-title">{step.title}</h3>
          </div>
        ) : (
          <h3 className="demo-title">{step.title}</h3>
        )}

        <p className="demo-text">{step.say}</p>

        {step.link && (
          <p className="demo-link-row">
            <a className="btn btn-quiet demo-link" href={step.link.href} target="_blank" rel="noopener noreferrer">
              {step.link.label} <ExternalLink size={14} aria-hidden="true" />
            </a>
          </p>
        )}

        {blocked && <p className="demo-blocked">Audio is paused by the browser — press Play to hear the narration.</p>}

        <div className="demo-controls">
          <button type="button" className="icon-btn" onClick={previous} disabled={index === 0} aria-label="Previous step" title="Previous">
            <SkipBack size={16} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn demo-play" onClick={togglePause} aria-label={paused ? "Resume tour" : "Pause tour"} title={paused ? "Resume" : "Pause"}>
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
          <button type="button" className="icon-btn" onClick={next} aria-label="Next step" title="Next">
            <SkipForward size={16} aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn" onClick={toggleMute} aria-label={muted ? "Unmute narration" : "Mute narration"} title={muted ? "Unmute" : "Mute"}>
            {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
          </button>
          {HAS_MUSIC && (
            <button type="button" className="icon-btn" aria-pressed={musicOn} onClick={toggleMusic} aria-label="Background music" title="Background music">
              <Music size={16} aria-hidden="true" />
            </button>
          )}
          <div className="demo-chapters-mini" role="group" aria-label="Chapters">
            {CHAPTERS.map((c) => (
              <button key={c.id} type="button" className="demo-pill" aria-pressed={step.chapter === c.id} onClick={() => goTo(firstIndexOf(c.id))}>
                {c.title}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}

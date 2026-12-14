/* The walk view: one of the two walk worlds, as site.json chooses (walk.world, docs/configuration.md).

   - "campus" (the default, IslandWalk.tsx and src/island): a tech campus on an island, every model
     built in Blender from code (art/). The richer look; customizing its models takes Blender.
   - "classic" (ClassicWalk.tsx): a village world built entirely in TypeScript, with live explorers.
     No model files and no Blender, so it is the cheaper one to restyle.

   Each world is its own chunk: a visit loads only the chosen one. Visitors can switch worlds in
   production with the Campus | Classic toggle or via ?world=classic or ?world=campus. */
import { lazy, Suspense, useCallback, useState } from "react";
import { WALK_WORLD, type WalkWorldName } from "../../site";
import { WalkBoundary, WalkFallback, hasWebGL } from "./fallback";
import "./walk.css";

const IslandWalk = lazy(() => import("./IslandWalk"));
const ClassicWalk = lazy(() => import("./ClassicWalk"));

function chosenWorld(): WalkWorldName {
  if (typeof location !== "undefined") {
    const w = new URLSearchParams(location.search).get("world");
    if (w === "classic" || w === "campus") return w;
  }
  return WALK_WORLD;
}

export default function WalkView() {
  const [webgl] = useState(hasWebGL);
  const [world, setWorld] = useState<WalkWorldName>(chosenWorld);

  const pickWorld = useCallback((next: WalkWorldName) => {
    setWorld(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === WALK_WORLD) url.searchParams.delete("world");
    else url.searchParams.set("world", next);
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);

  if (!webgl) return <WalkFallback />;
  return (
    <WalkBoundary>
      <div className="walk-host">
        <Suspense fallback={<div className="view-loading">Loading the walkable world…</div>}>
          {world === "classic" ? <ClassicWalk key="classic" /> : <IslandWalk key="campus" />}
        </Suspense>
        <div className="walk-world-switch" role="group" aria-label="Walk world">
          <button type="button" className="walk-world-btn" aria-pressed={world === "campus"} onClick={() => pickWorld("campus")}>
            Campus
          </button>
          <button type="button" className="walk-world-btn" aria-pressed={world === "classic"} onClick={() => pickWorld("classic")}>
            Classic
          </button>
        </div>
      </div>
    </WalkBoundary>
  );
}

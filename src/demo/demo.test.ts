import { describe, expect, it } from "vitest";
import { placeCard } from "./placement";

describe("tour card placement", () => {
  const vp = { w: 1280, h: 800 };
  const card = { w: 420, h: 180 };
  const inset = { top: 60, bottom: 0, left: 260, right: 80 };

  it("places the card beside a top-bar target without overlapping it", () => {
    const target = { x: 800, y: 8, w: 110, h: 44 };
    const p = placeCard(target, card, vp, inset, false);
    expect(p.y).toBeGreaterThanOrEqual(target.y + target.h);
    expect(p.x).toBeGreaterThanOrEqual(12);
    expect(p.x + card.w).toBeLessThanOrEqual(vp.w - 12);
  });

  it("docks at top-right when a detail sheet covers the lower stage", () => {
    const p = placeCard(null, card, vp, { ...inset, bottom: 320 }, false);
    expect(p.y).toBe(inset.top + 12);
    expect(p.x + card.w).toBeLessThanOrEqual(vp.w - inset.right + 1);
  });

  it("moves to the top on narrow viewports when the target is in the lower half", () => {
    const narrowVp = { w: 390, h: 844 };
    const narrowCard = { w: 366, h: 170 };
    const target = { x: 40, y: 620, w: 200, h: 60 };
    const p = placeCard(target, narrowCard, narrowVp, { top: 60, bottom: 0, left: 0, right: 0 }, true);
    expect(p.y).toBe(72);
  });
});

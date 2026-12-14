/* Where the tour card sits. Pure, so it is unit-tested (demo.test.ts). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const MARGIN = 12;
const GAP = 14;

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function placeCard(target: Box | null, card: { w: number; h: number }, vp: { w: number; h: number }, inset: Insets, narrow: boolean): { x: number; y: number } {
  const bottomDock = () => ({ y: vp.h - inset.bottom - card.h - MARGIN });
  if (narrow) {
    const topDock = target && target.y + target.h / 2 > vp.h / 2;
    return { x: Math.max(0, (vp.w - card.w) / 2), y: topDock ? inset.top + MARGIN : bottomDock().y };
  }
  const free = vp.w - inset.left - inset.right;
  const sheetOpen = inset.bottom > 0;
  const dock = sheetOpen
    ? { x: Math.max(MARGIN, vp.w - inset.right - card.w), y: inset.top + MARGIN }
    : { x: free >= card.w ? inset.left + (free - card.w) / 2 : (vp.w - card.w) / 2, y: bottomDock().y };
  if (!target) return dock;

  const lowerHalf = target.y + target.h / 2 > vp.h / 2;
  const cx = clamp(target.x + target.w / 2 - card.w / 2, MARGIN, vp.w - card.w - MARGIN);
  const cy = clamp(target.y + target.h / 2 - card.h / 2, inset.top + MARGIN, vp.h - inset.bottom - card.h - MARGIN);
  const sides = {
    below: { x: cx, y: target.y + target.h + GAP },
    above: { x: cx, y: target.y - card.h - GAP },
    right: { x: target.x + target.w + GAP, y: cy },
    left: { x: target.x - card.w - GAP, y: cy },
  };
  const order = lowerHalf ? (["above", "left", "right", "below"] as const) : (["below", "right", "left", "above"] as const);
  for (const side of order) {
    const p = sides[side];
    const box = { ...p, w: card.w, h: card.h };
    const inside = p.x >= MARGIN && p.y >= inset.top + MARGIN && p.x + card.w <= vp.w - MARGIN && p.y + card.h <= vp.h - MARGIN;
    if (inside && !overlaps(box, target)) return p;
  }
  return dock;
}

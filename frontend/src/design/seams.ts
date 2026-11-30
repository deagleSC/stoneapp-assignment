// Where seams are likely to go. A real shop decides this when laying the
// pieces out on actual slabs; this is the estimate a salesperson would make:
//   - every corner between two legs is a seam (an L or U rarely fits on one slab), and
//   - a leg longer than one slab is split into roughly equal pieces, with each
//     seam moved clear of sinks and cooktops (a seam through a cutout is weak
//     and looks bad) as long as every piece still fits on a slab.

import type { Geometry, Point } from './geometry';
import type { Material } from './materials';
import type { Piece } from './types';

export interface Seam {
  kind: 'corner' | 'run';
  legIndex: number;
  a: Point;
  b: Point;
}

export function estimateSeams(piece: Piece, geometry: Geometry, material: Material): Seam[] {
  const seams: Seam[] = [];
  const { back, front } = geometry;
  piece.legs.forEach((leg, i) => {
    if (i > 0 && back[i] && front[i]) seams.push({ kind: 'corner', legIndex: i, a: back[i], b: front[i] });
    const pieces = Math.ceil(leg.length / material.usableSlabLength);
    if (pieces <= 1 || !back[i + 1]) return;
    const dir = { x: (back[i + 1].x - back[i].x) / leg.length, y: (back[i + 1].y - back[i].y) / leg.length };
    const normal = { x: -dir.y, y: dir.x };
    const blocked = piece.cutouts
      .filter((c) => c.legIndex === i)
      .map((c) => [c.offset - c.width / 2 - CUTOUT_CLEARANCE, c.offset + c.width / 2 + CUTOUT_CLEARANCE]);
    let previous = 0;
    for (let k = 1; k < pieces; k++) {
      const along = placeSeam((leg.length * k) / pieces, previous, leg.length, pieces - k, material.usableSlabLength, blocked);
      previous = along;
      const a = { x: back[i].x + dir.x * along, y: back[i].y + dir.y * along };
      seams.push({ kind: 'run', legIndex: i, a, b: { x: a.x + normal.x * leg.depth, y: a.y + normal.y * leg.depth } });
    }
  });
  return seams;
}

/** Keep seams at least this far from the edge of a cutout. */
export const CUTOUT_CLEARANCE = 3;

/**
 * The position nearest the ideal that keeps this piece and the rest within
 * a slab, and stays out of every blocked span. Falls back to the ideal if
 * nothing fits (the shop will have to deal with it at layout).
 */
function placeSeam(ideal: number, previous: number, length: number, piecesAfter: number, slab: number, blocked: number[][]) {
  // Everything after this seam has to fit on the remaining pieces.
  const min = Math.max(previous + 1, length - slab * piecesAfter);
  const max = Math.min(previous + slab, length - 1);
  const ok = (x: number) => x >= min && x <= max && !blocked.some(([from, to]) => x > from && x < to);
  if (ok(ideal)) return ideal;
  const candidates = blocked.flatMap(([from, to]) => [from, to]).filter(ok);
  if (candidates.length === 0) return ideal;
  return candidates.reduce((best, x) => (Math.abs(x - ideal) < Math.abs(best - ideal) ? x : best));
}

// Practical checks a fabricator would raise while quoting. These don't stop
// a quote; they show up as warnings next to the item and in the quote.

import type { Cutout, Piece } from './types';

/** How far in from the counter's front edge each kind of cutout sits. */
export const FRONT_SETBACK: Record<Cutout['type'], number> = {
  'undermount-sink': 3,
  'dropin-sink': 2.5,
  'farmhouse-sink': 0,
  'vanity-sink': 3.5,
  cooktop: 3,
  outlet: 0,
};

/** Keep sinks and cooktops this far from corners and ends (cabinet sides, stone strength). */
export const CORNER_CLEARANCE = 3;
/** Standard 24″ cabinet + 1½″ overhang; more than 10″ beyond the cabinet needs support. */
const UNSUPPORTED_DEPTH = 24 + 1.5 + 10;

export const CUTOUT_NAMES: Record<Cutout['type'], string> = {
  'undermount-sink': 'Undermount sink',
  'dropin-sink': 'Drop-in sink',
  'farmhouse-sink': 'Farmhouse sink',
  'vanity-sink': 'Vanity sink',
  cooktop: 'Cooktop',
  outlet: 'Outlet',
};

export interface CutoutProblem {
  cutoutId: string;
  message: string;
}

export function checkCutouts(piece: Piece): CutoutProblem[] {
  const problems: CutoutProblem[] = [];
  const n = piece.legs.length;
  for (const cutout of piece.cutouts) {
    const name = CUTOUT_NAMES[cutout.type];
    const leg = piece.legs[cutout.legIndex];
    const add = (message: string) => problems.push({ cutoutId: cutout.id, message: `${name}: ${message}` });
    if (!leg) {
      add('its leg no longer exists. Move it to another leg.');
      continue;
    }
    const start = cutout.offset - cutout.width / 2;
    const end = cutout.offset + cutout.width / 2;

    if (start < 0 || end > leg.length) {
      add(`it runs past the ${start < 0 ? 'start' : 'end'} of leg ${cutout.legIndex + 1}.`);
      continue;
    }
    if (cutout.depth + FRONT_SETBACK[cutout.type] > leg.depth - 1) {
      add(`it's too deep for a ${leg.depth}″ counter.`);
      continue;
    }
    if (cutout.type !== 'outlet') {
      // The square where two legs meet belongs to both; a sink can't sit in it.
      const cornerBefore = cutout.legIndex > 0 ? piece.legs[cutout.legIndex - 1].depth : 0;
      const cornerAfter = cutout.legIndex < n - 1 ? piece.legs[cutout.legIndex + 1].depth : 0;
      const before = start - cornerBefore;
      const after = leg.length - cornerAfter - end;
      const tight = Math.min(before, after);
      const where = (before <= after ? cornerBefore : cornerAfter) > 0 ? 'the corner' : 'the end of the counter';
      if (tight < 0) add(`it runs into ${where}.`);
      else if (tight < CORNER_CLEARANCE) add(`it's only ${Math.round(tight * 10) / 10}″ from ${where}; keep ${CORNER_CLEARANCE}″ or more.`);
    }
    for (const other of piece.cutouts) {
      if (other === cutout || other.legIndex !== cutout.legIndex) continue;
      const otherStart = other.offset - other.width / 2;
      const otherEnd = other.offset + other.width / 2;
      if (start < otherEnd && otherStart < end && piece.cutouts.indexOf(other) < piece.cutouts.indexOf(cutout)) {
        add(`it overlaps the ${CUTOUT_NAMES[other.type].toLowerCase()}.`);
        break;
      }
    }
  }
  return problems;
}

export function checkOverhangs(piece: Piece): string[] {
  return piece.legs
    .map((leg, i) =>
      leg.depth > UNSUPPORTED_DEPTH
        ? `Leg ${i + 1} is ${leg.depth}″ deep, about ${Math.round(leg.depth - 25.5)}″ past a standard cabinet; overhangs over 10″ need support brackets.`
        : null,
    )
    .filter((m): m is string => m !== null);
}

/** A free spot for a new cutout: the middle of the longest leg, or the nearest gap. */
export function freeSpot(piece: Piece, width: number): { legIndex: number; offset: number } {
  const order = piece.legs.map((leg, i) => ({ leg, i })).sort((a, b) => b.leg.length - a.leg.length);
  for (const { leg, i } of order) {
    const before = i > 0 ? piece.legs[i - 1].depth : 0;
    const after = i < piece.legs.length - 1 ? piece.legs[i + 1].depth : 0;
    const min = before + CORNER_CLEARANCE + width / 2;
    const max = leg.length - after - CORNER_CLEARANCE - width / 2;
    if (max < min) continue;
    const taken = piece.cutouts.filter((c) => c.legIndex === i).map((c) => [c.offset - c.width / 2 - 2, c.offset + c.width / 2 + 2]);
    const fits = (x: number) => !taken.some(([from, to]) => x + width / 2 > from && x - width / 2 < to);
    const middle = (min + max) / 2;
    for (let step = 0; step <= max - min; step += 1) {
      for (const x of [middle + step, middle - step]) if (x >= min && x <= max && fits(x)) return { legIndex: i, offset: Math.round(x) };
    }
  }
  return { legIndex: order[0]?.i ?? 0, offset: Math.round((order[0]?.leg.length ?? 0) / 2) };
}

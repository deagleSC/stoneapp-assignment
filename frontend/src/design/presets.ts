// Starting shapes. Each gives a correct quote with no extra clicks:
// back edges against the wall, front edges finished, ends against walls or
// appliances, and a sink centred on the longest run.

import { newId } from './ids';
import { DEFAULT_MATERIAL_ID } from './materials';
import type { Cutout, CutoutType, Design, Leg, Piece } from './types';

export type PresetId = 'rect' | 'l' | 'u' | 'vanity';

export const STANDARD_DEPTH = 25.5;
export const VANITY_DEPTH = 22;

export interface Preset {
  id: PresetId;
  label: string;
  caption: string;
}

export const PRESETS: Preset[] = [
  { id: 'rect', label: 'Straight', caption: 'One run, e.g. a galley wall' },
  { id: 'l', label: 'L-shape', caption: 'Two runs around a corner' },
  { id: 'u', label: 'U-shape', caption: 'Three runs, two corners' },
  { id: 'vanity', label: 'Vanity', caption: 'Bathroom top between two walls' },
];

const leg = (length: number, depth = STANDARD_DEPTH, turn = 90): Leg => ({ id: newId(), length, depth, turn });

/** Typical cutout sizes in inches (width along the counter × depth across it). */
export const CUTOUT_SIZES: Record<CutoutType, { width: number; depth: number; faucetHoles: number }> = {
  'undermount-sink': { width: 30, depth: 18, faucetHoles: 1 },
  'dropin-sink': { width: 33, depth: 22, faucetHoles: 1 },
  'farmhouse-sink': { width: 33, depth: 20, faucetHoles: 1 },
  'vanity-sink': { width: 19, depth: 15, faucetHoles: 1 },
  cooktop: { width: 30, depth: 20, faucetHoles: 0 },
  outlet: { width: 4, depth: 2, faucetHoles: 0 },
};

export function makeCutout(type: CutoutType, legIndex: number, offset: number): Cutout {
  return { id: newId(), type, legIndex, offset, ...CUTOUT_SIZES[type] };
}

function legsFor(preset: PresetId): Leg[] {
  switch (preset) {
    case 'rect':
      return [leg(96, STANDARD_DEPTH, 0)];
    case 'l':
      return [leg(120), leg(84, STANDARD_DEPTH, 0)];
    case 'u':
      return [leg(84), leg(120), leg(84, STANDARD_DEPTH, 0)];
    case 'vanity':
      return [leg(48, VANITY_DEPTH, 0)];
  }
}

/** A sink centred on the longest leg (on the middle leg for a U). */
function defaultSink(preset: PresetId, legs: Leg[]): Cutout {
  if (preset === 'vanity') return makeCutout('vanity-sink', 0, legs[0].length / 2);
  let index = 0;
  legs.forEach((l, i) => {
    if (l.length > legs[index].length) index = i;
  });
  return makeCutout('undermount-sink', index, legs[index].length / 2);
}

export function makePiece(preset: PresetId): Piece {
  const legs = legsFor(preset);
  return {
    id: newId(),
    name: preset === 'vanity' ? 'Vanity' : 'Kitchen',
    // A U starts up the left wall so it opens toward the viewer.
    rotation: preset === 'u' ? -90 : 0,
    legs,
    edges: {},
    backsplash: {},
    corners: {},
    cutouts: [defaultSink(preset, legs)],
  };
}

export function makeDesign(preset: PresetId, materialId = DEFAULT_MATERIAL_ID): Design {
  return {
    version: 1,
    pieces: [makePiece(preset)],
    materialId,
    thickness: '3cm',
    edgeProfileId: 'eased',
    options: { tearOut: false },
  };
}

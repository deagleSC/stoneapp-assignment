// All edits to a design go through this reducer, so every change is a plain,
// testable state transition. Derived data (geometry, quote) is never stored.

import { newId } from './ids';
import { makePiece, type PresetId, STANDARD_DEPTH } from './presets';
import type { BacksplashState, Cutout, Design, EdgeState, Leg, Piece, Thickness } from './types';

export type DesignAction =
  | { type: 'applyPreset'; preset: PresetId }
  | { type: 'setLeg'; index: number; patch: Partial<Omit<Leg, 'id'>> }
  | { type: 'addLeg' }
  | { type: 'removeLeg'; index: number }
  | { type: 'rotate'; degrees: number }
  | { type: 'setMaterial'; materialId: string }
  | { type: 'setThickness'; thickness: Thickness }
  | { type: 'setEdgeProfile'; edgeProfileId: string }
  | { type: 'setTearOut'; tearOut: boolean }
  | { type: 'setEdge'; key: string; state: EdgeState }
  | { type: 'toggleCorner'; key: string }
  | { type: 'setBacksplash'; keys: string[]; value: BacksplashState }
  | { type: 'addCutout'; cutout: Cutout }
  | { type: 'updateCutout'; id: string; patch: Partial<Omit<Cutout, 'id'>> }
  | { type: 'removeCutout'; id: string }
  | { type: 'replace'; design: Design };

export const MAX_LEGS = 6;
const NEW_LEG_LENGTH = 60;

export function designReducer(design: Design, action: DesignAction): Design {
  switch (action.type) {
    case 'replace':
      return action.design;

    case 'applyPreset':
      return updatePiece(design, () => makePiece(action.preset));

    case 'setLeg':
      return updatePiece(design, (piece) => ({
        ...piece,
        legs: piece.legs.map((leg, i) => (i === action.index ? { ...leg, ...action.patch } : leg)),
      }));

    case 'addLeg':
      return updatePiece(design, (piece) => {
        if (piece.legs.length >= MAX_LEGS) return piece;
        const last = piece.legs[piece.legs.length - 1];
        // The old last leg now needs a corner; default to a normal 90° inside corner.
        const legs = piece.legs.map((leg, i) =>
          i === piece.legs.length - 1 && Math.abs(leg.turn) < 1 ? { ...leg, turn: 90 } : leg,
        );
        // The old end of the counter is now a corner, so its end-cap settings no longer apply.
        const { 'end.end': _end, ...edges } = piece.edges;
        const { 'end.end': _splash, ...backsplash } = piece.backsplash;
        return {
          ...piece,
          edges,
          backsplash,
          legs: [...legs, { id: newId(), length: NEW_LEG_LENGTH, depth: last?.depth ?? STANDARD_DEPTH, turn: 0 }],
        };
      });

    case 'removeLeg':
      return updatePiece(design, (piece) => {
        if (piece.legs.length <= 1 || action.index < 0 || action.index >= piece.legs.length) return piece;
        const legs = piece.legs.filter((_, i) => i !== action.index);
        return {
          ...piece,
          legs,
          edges: remapLegKeys(piece.edges, action.index),
          backsplash: remapLegKeys(piece.backsplash, action.index),
          // Corner positions all move when a leg goes; start those over.
          corners: {},
          cutouts: piece.cutouts
            .filter((c) => c.legIndex !== action.index)
            .map((c) => (c.legIndex > action.index ? { ...c, legIndex: c.legIndex - 1 } : c)),
        };
      });

    case 'rotate':
      return updatePiece(design, (piece) => ({ ...piece, rotation: normaliseAngle(piece.rotation + action.degrees) }));

    case 'setMaterial':
      return { ...design, materialId: action.materialId };
    case 'setThickness':
      return { ...design, thickness: action.thickness };
    case 'setEdgeProfile':
      return { ...design, edgeProfileId: action.edgeProfileId };
    case 'setTearOut':
      return { ...design, options: { ...design.options, tearOut: action.tearOut } };

    case 'setEdge':
      return updatePiece(design, (piece) => {
        // A finished edge can't carry a backsplash.
        const { [action.key]: _dropped, ...backsplash } = piece.backsplash;
        return {
          ...piece,
          edges: { ...piece.edges, [action.key]: action.state },
          backsplash: action.state === 'finished' ? backsplash : piece.backsplash,
        };
      });

    case 'toggleCorner':
      return updatePiece(design, (piece) => {
        const { [action.key]: current, ...rest } = piece.corners;
        return { ...piece, corners: current === 'radius' ? rest : { ...rest, [action.key]: 'radius' } };
      });

    case 'setBacksplash':
      return updatePiece(design, (piece) => {
        const backsplash = { ...piece.backsplash };
        for (const key of action.keys) {
          if (action.value === 'none') delete backsplash[key];
          else backsplash[key] = action.value;
        }
        return { ...piece, backsplash };
      });

    case 'addCutout':
      return updatePiece(design, (piece) => ({ ...piece, cutouts: [...piece.cutouts, action.cutout] }));
    case 'updateCutout':
      return updatePiece(design, (piece) => ({
        ...piece,
        cutouts: piece.cutouts.map((c) => (c.id === action.id ? { ...c, ...action.patch } : c)),
      }));
    case 'removeCutout':
      return updatePiece(design, (piece) => ({ ...piece, cutouts: piece.cutouts.filter((c) => c.id !== action.id) }));
  }
}

/** Edits apply to the first piece for now; the model already allows several. */
function updatePiece(design: Design, update: (piece: Piece) => Piece, index = 0): Design {
  return { ...design, pieces: design.pieces.map((p, i) => (i === index ? update(p) : p)) };
}

/** Drop settings for a removed leg and renumber the legs after it. */
function remapLegKeys<T>(record: Record<string, T>, removed: number): Record<string, T> {
  const result: Record<string, T> = {};
  for (const [key, value] of Object.entries(record)) {
    const match = /^leg(\d+)\.(.+)$/.exec(key);
    if (!match) {
      result[key] = value;
      continue;
    }
    const index = Number(match[1]);
    if (index === removed) continue;
    result[index > removed ? `leg${index - 1}.${match[2]}` : key] = value;
  }
  return result;
}

const normaliseAngle = (degrees: number) => {
  const a = ((degrees % 360) + 360) % 360;
  return a > 180 ? a - 360 : a;
};

/** Which preset a piece looks like, by leg count, for the shape switcher. */
export function shapeOf(piece: Piece): 'rect' | 'l' | 'u' | 'custom' {
  return piece.legs.length === 1 ? 'rect' : piece.legs.length === 2 ? 'l' : piece.legs.length === 3 ? 'u' : 'custom';
}

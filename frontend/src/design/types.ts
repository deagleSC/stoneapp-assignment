// The design document: everything needed to draw and price a counter.
// All lengths are in inches. Saved to the API as JSON (see api.ts).

/**
 * One straight run of counter. A counter is a chain of legs:
 * a rectangle has 1 leg, an L has 2, a U has 3.
 *
 * Walking along the wall, the counter is always on the right-hand side.
 */
export interface Leg {
  id: string;
  /** Measured along the wall (the back edge), as a shop measures it. */
  length: number;
  /** Wall to finished front edge. A standard base run is 25.5". */
  depth: number;
  /**
   * Degrees to turn before the next leg (ignored on the last leg).
   * +90 is a normal inside corner (turning toward the counter, as in an L or U).
   * Negative values turn away from the counter (an outside corner of the wall).
   * The corner angle between the two walls is 180 - |turn|.
   */
  turn: number;
}

export type EdgeState = 'wall' | 'finished';
export type CornerState = 'square' | 'radius';
export type BacksplashState = 'none' | '4in' | 'full';

export type CutoutType =
  | 'undermount-sink'
  | 'dropin-sink'
  | 'farmhouse-sink'
  | 'vanity-sink'
  | 'cooktop'
  | 'outlet';

export interface Cutout {
  id: string;
  type: CutoutType;
  legIndex: number;
  /** Centre of the cutout, measured from the start of the leg along the wall. */
  offset: number;
  /** Along the leg. */
  width: number;
  /** Across the leg (front to back). */
  depth: number;
  faucetHoles: number;
}

/** One separate piece of stone, e.g. the perimeter run, an island or a vanity. */
export interface Piece {
  id: string;
  name: string;
  /** Direction of the first leg in degrees: 0 = to the right, -90 = up. Rotates the whole drawing. */
  rotation: number;
  legs: Leg[];
  /** Overrides keyed by edge key; edges not listed use their default (see geometry.defaultEdgeState). */
  edges: Record<string, EdgeState>;
  /** Keyed by edge key; only meaningful on wall edges. */
  backsplash: Record<string, BacksplashState>;
  /** Keyed by corner key; corners not listed are square. */
  corners: Record<string, CornerState>;
  cutouts: Cutout[];
}

export type Thickness = '2cm' | '3cm';

export interface QuoteLine {
  key: string;
  label: string;
  qty: number;
  unit: 'sq ft' | 'lin ft' | 'each' | 'job';
  rate: number;
  amount: number;
  note?: string;
}

export interface Quote {
  lines: QuoteLine[];
  netSqFt: number;
  billableSqFt: number;
  subtotal: number;
  total: number;
  warnings: string[];
}

export interface Design {
  version: 1;
  pieces: Piece[];
  materialId: string;
  thickness: Thickness;
  edgeProfileId: string;
  options: { tearOut: boolean };
  /** Snapshot of the quote at the time the job was last saved. */
  savedQuote?: Quote;
}

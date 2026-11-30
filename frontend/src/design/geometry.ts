// Turns a chain of legs into an outline polygon, edges, corners and an area.
//
// Coordinates are inches, x to the right and y down (same as SVG).
// We walk along the wall from the start of leg 0. The wall is the "back" line;
// the counter is always on the right-hand side of the walking direction.
// The "front" line is the back line offset by each leg's depth, with adjacent
// offset lines intersected at the joints. That handles any corner angle and
// legs of different depths, and because the result is one polygon the corner
// square of an L or U is never counted twice.

import type { CornerState, EdgeState, Leg, Piece } from './types';

export interface Point {
  x: number;
  y: number;
}

export type EdgeKind = 'back' | 'front' | 'end';

export interface Edge {
  /** Stable key, e.g. "leg0.back", "leg1.front", "start.end", "end.end". */
  key: string;
  kind: EdgeKind;
  /** The leg this edge belongs to (for end caps: the first or last leg). */
  legIndex: number;
  a: Point;
  b: Point;
  length: number;
  /** Unit vector pointing out of the counter, used to place dimensions. */
  outward: Point;
}

export interface Corner {
  /** Stable key, e.g. "back0" (B0), "front2" (F2). */
  key: string;
  point: Point;
  /** Interior angle of the outline at this corner, in degrees. */
  angle: number;
  convex: boolean;
  /** Keys of the two edges meeting here: [incoming, outgoing] in outline order. */
  edgeKeys: [string, string];
}

export type IssueCode =
  | 'leg-length'
  | 'leg-depth'
  | 'turn-range'
  | 'leg-too-short'
  | 'self-intersection';

export interface Issue {
  code: IssueCode;
  message: string;
  legIndex?: number;
}

export interface Geometry {
  /** Wall line: B0..Bn. */
  back: Point[];
  /** Front line: F0..Fn. */
  front: Point[];
  /** Closed outline: B0..Bn, Fn..F0. */
  outline: Point[];
  edges: Edge[];
  corners: Corner[];
  /** Square inches. */
  area: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  issues: Issue[];
}

export const MIN_CORNER_ANGLE = 30;
export const MAX_CORNER_ANGLE = 150;
/** Below this much turn, two legs are treated as one straight run. */
const PARALLEL_TURN = 5;
const EPSILON = 1e-6;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });
const scale = (p: Point, k: number): Point => ({ x: p.x * k, y: p.y * k });
const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y;
const cross = (p: Point, q: Point) => p.x * q.y - p.y * q.x;
export const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

/** Direction of travel for a heading in degrees (0 = right, 90 = down). */
const direction = (heading: number): Point => ({ x: Math.cos(toRadians(heading)), y: Math.sin(toRadians(heading)) });
/** The counter side of the wall: right-hand side of the walking direction. */
const rightNormal = (d: Point): Point => ({ x: -d.y, y: d.x });

/** Intersection of two infinite lines (point + direction), or null if parallel. */
function intersectLines(p: Point, d: Point, q: Point, e: Point): Point | null {
  const denominator = cross(d, e);
  if (Math.abs(denominator) < EPSILON) return null;
  const t = cross(sub(q, p), e) / denominator;
  return add(p, scale(d, t));
}

/** True if segments ab and cd cross (touching at an endpoint doesn't count). */
function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const d1 = cross(sub(b, a), sub(c, a));
  const d2 = cross(sub(b, a), sub(d, a));
  const d3 = cross(sub(d, c), sub(a, c));
  const d4 = cross(sub(d, c), sub(b, c));
  return d1 * d2 < -EPSILON && d3 * d4 < -EPSILON;
}

function polygonArea(points: Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum / 2;
}

// Round away float noise (and -0) so results are stable to compare and display.
const round = (value: number) => Math.round(value * 1e6) / 1e6 || 0;
const roundPoint = (p: Point): Point => ({ x: round(p.x), y: round(p.y) });

/** Corner angle between two walls for a given turn: 90 for a normal L corner. */
export const cornerAngleForTurn = (turn: number) => 180 - Math.abs(turn);

export function computeGeometry(legs: Leg[], rotation = 0): Geometry {
  const issues: Issue[] = [];
  const n = legs.length;
  if (n === 0) {
    return {
      back: [], front: [], outline: [], edges: [], corners: [], area: 0,
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
      issues: [{ code: 'leg-length', message: 'Add at least one leg.' }],
    };
  }

  legs.forEach((leg, i) => {
    const label = `Leg ${i + 1}`;
    if (!(leg.length > 0)) issues.push({ code: 'leg-length', legIndex: i, message: `${label} needs a length.` });
    if (!(leg.depth > 0)) issues.push({ code: 'leg-depth', legIndex: i, message: `${label} needs a depth.` });
    if (i < n - 1) {
      const angle = cornerAngleForTurn(leg.turn);
      if (angle < MIN_CORNER_ANGLE || angle > MAX_CORNER_ANGLE)
        issues.push({
          code: 'turn-range',
          legIndex: i,
          message: `The corner after ${label.toLowerCase()} must be between ${MIN_CORNER_ANGLE}° and ${MAX_CORNER_ANGLE}°.`,
        });
    }
  });

  // Use safe values for drawing even when the input is invalid, so the
  // drawing can still show something and highlight the problem.
  const lengths = legs.map((leg) => (leg.length > 0 ? leg.length : 1));
  const depths = legs.map((leg) => (leg.depth > 0 ? leg.depth : 1));

  // 1. Wall (back) line.
  const headings: number[] = [];
  const back: Point[] = [{ x: 0, y: 0 }];
  let heading = rotation;
  for (let i = 0; i < n; i++) {
    headings.push(heading);
    back.push(add(back[i], scale(direction(heading), lengths[i])));
    heading += legs[i].turn;
  }
  const dirs = headings.map(direction);
  const normals = dirs.map(rightNormal);

  // 2. Front line: offset each back segment, intersect neighbours at joints.
  const front: Point[] = [add(back[0], scale(normals[0], depths[0]))];
  for (let i = 1; i < n; i++) {
    const p = add(back[i], scale(normals[i - 1], depths[i - 1]));
    const q = add(back[i], scale(normals[i], depths[i]));
    const meet = Math.abs(legs[i - 1].turn) < PARALLEL_TURN ? null : intersectLines(p, dirs[i - 1], q, dirs[i]);
    front.push(meet ?? q);
  }
  front.push(add(back[n], scale(normals[n - 1], depths[n - 1])));

  // A leg is too short if its front edge runs backwards (or vanishes)
  // after the corners have taken their share.
  for (let i = 0; i < n; i++) {
    if (dot(sub(front[i + 1], front[i]), dirs[i]) <= 0.5)
      issues.push({
        code: 'leg-too-short',
        legIndex: i,
        message: `Leg ${i + 1} is too short for the depth of the counter around its corners.`,
      });
  }

  // 3. Outline and edges, in outline order: back edges, end cap, front edges (reversed), start cap.
  const rawOutline = [...back, ...[...front].reverse()];
  const outline = rawOutline.map(roundPoint);
  const edges: Edge[] = [];
  for (let i = 0; i < n; i++)
    edges.push(makeEdge(`leg${i}.back`, 'back', i, back[i], back[i + 1], scale(normals[i], -1)));
  edges.push(makeEdge('end.end', 'end', n - 1, back[n], front[n], dirs[n - 1]));
  for (let i = n - 1; i >= 0; i--)
    edges.push(makeEdge(`leg${i}.front`, 'front', i, front[i + 1], front[i], normals[i]));
  edges.push(makeEdge('start.end', 'end', 0, front[0], back[0], scale(dirs[0], -1)));

  // 4. Corners. Vertex k of the outline sits between edge k-1 and edge k.
  const signedArea = polygonArea(rawOutline);
  const orientation = Math.sign(signedArea) || 1;
  const cornerKeys = [...back.map((_, i) => `back${i}`), ...front.map((_, i) => `front${i}`).reverse()];
  const corners: Corner[] = outline.map((point, k) => {
    const previous = outline[(k - 1 + outline.length) % outline.length];
    const next = outline[(k + 1) % outline.length];
    const incoming = sub(point, previous);
    const outgoing = sub(next, point);
    const turnAngle = Math.atan2(cross(incoming, outgoing), dot(incoming, outgoing)) * (180 / Math.PI);
    const convex = turnAngle * orientation > -EPSILON;
    const angle = round(180 - turnAngle * orientation);
    return {
      key: cornerKeys[k],
      point,
      angle,
      convex,
      edgeKeys: [edges[(k - 1 + edges.length) % edges.length].key, edges[k].key],
    };
  });

  // 5. Self-intersection: any two non-neighbouring edges crossing.
  if (!issues.some((issue) => issue.code === 'leg-too-short')) {
    outer: for (let i = 0; i < edges.length; i++) {
      for (let j = i + 2; j < edges.length; j++) {
        if (i === 0 && j === edges.length - 1) continue;
        if (segmentsCross(edges[i].a, edges[i].b, edges[j].a, edges[j].b)) {
          issues.push({ code: 'self-intersection', message: 'The counter overlaps itself. Check the leg lengths and angles.' });
          break outer;
        }
      }
    }
  }

  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  return {
    back: back.map(roundPoint),
    front: front.map(roundPoint),
    outline,
    edges,
    corners,
    area: round(Math.abs(signedArea)),
    bounds: { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) },
    issues,
  };
}

function makeEdge(key: string, kind: EdgeKind, legIndex: number, a: Point, b: Point, outward: Point): Edge {
  return { key, kind, legIndex, a: roundPoint(a), b: roundPoint(b), length: round(distance(a, b)), outward: roundPoint(outward) };
}

/** Back edges and end caps sit against walls by default; front edges are finished. */
export const defaultEdgeState = (edge: Pick<Edge, 'kind'>): EdgeState => (edge.kind === 'front' ? 'finished' : 'wall');

export const edgeState = (piece: Pick<Piece, 'edges'>, edge: Pick<Edge, 'key' | 'kind'>): EdgeState =>
  piece.edges[edge.key] ?? defaultEdgeState(edge);

/** Only outside (convex) corners where two finished edges meet can be rounded. */
export function canRadiusCorner(piece: Pick<Piece, 'edges'>, geometry: Geometry, corner: Corner): boolean {
  if (!corner.convex) return false;
  return corner.edgeKeys.every((key) => {
    const edge = geometry.edges.find((e) => e.key === key);
    return edge !== undefined && edgeState(piece, edge) === 'finished';
  });
}

export function cornerState(piece: Pick<Piece, 'edges' | 'corners'>, geometry: Geometry, corner: Corner): CornerState {
  return canRadiusCorner(piece, geometry, corner) ? piece.corners[corner.key] ?? 'square' : 'square';
}

import { describe, expect, it } from 'vitest';
import { canRadiusCorner, computeGeometry, edgeState } from './geometry';
import type { Leg, Piece } from './types';

const leg = (length: number, depth = 25.5, turn = 90): Leg => ({ id: 'x', length, depth, turn });
const sqFt = (squareInches: number) => squareInches / 144;
const issueCodes = (legs: Leg[]) => computeGeometry(legs).issues.map((i) => i.code);
const piece = (edges: Piece['edges'] = {}): Pick<Piece, 'edges'> => ({ edges });

describe('area', () => {
  it('rectangle 96 × 25.5 is 17 sq ft', () => {
    expect(sqFt(computeGeometry([leg(96, 25.5, 0)]).area)).toBeCloseTo(17, 6);
  });

  it('L counts the corner square once', () => {
    // Measured along the walls: 120 + 84, both 25.5 deep.
    const expected = (120 * 25.5 + (84 - 25.5) * 25.5) / 144; // 31.61
    expect(sqFt(computeGeometry([leg(120), leg(84, 25.5, 0)]).area)).toBeCloseTo(expected, 6);
  });

  it('U counts both corner squares once', () => {
    const expected = (120 * 25.5 + 2 * (84 - 25.5) * 25.5) / 144; // 41.97
    const g = computeGeometry([leg(84), leg(120), leg(84, 25.5, 0)], -90);
    expect(sqFt(g.area)).toBeCloseTo(expected, 6);
    expect(g.issues).toEqual([]);
  });

  it('handles legs of different depths', () => {
    // Second leg is deeper (36"), so the inside corner moves.
    const g = computeGeometry([leg(120, 25.5), leg(84, 36, 0)]);
    expect(g.area).toBeCloseTo(120 * 25.5 + (84 - 25.5) * 36, 6);
  });

  it('handles a 135° corner', () => {
    // Turning 45° leaves a 135° corner. The inside of the corner loses
    // d² · tan(turn / 2) compared with two separate strips.
    const d = 25.5;
    const g = computeGeometry([leg(100, d, 45), leg(60, d, 0)]);
    expect(g.issues).toEqual([]);
    expect(g.area).toBeCloseTo(d * (100 + 60) - d * d * Math.tan(Math.PI / 8), 6);
  });
});

describe('edges', () => {
  it('lists back, end and front edges with stable keys', () => {
    const g = computeGeometry([leg(120), leg(84, 25.5, 0)]);
    expect(g.edges.map((e) => e.key)).toEqual([
      'leg0.back', 'leg1.back', 'end.end', 'leg1.front', 'leg0.front', 'start.end',
    ]);
    const longer = computeGeometry([leg(150), leg(90, 25.5, 0)]);
    expect(longer.edges.map((e) => e.key)).toEqual(g.edges.map((e) => e.key));
  });

  it('front edges of an L are shorter than the walls by the depth', () => {
    const g = computeGeometry([leg(120), leg(84, 25.5, 0)]);
    const length = (key: string) => g.edges.find((e) => e.key === key)!.length;
    expect(length('leg0.back')).toBe(120);
    expect(length('leg1.back')).toBe(84);
    expect(length('leg0.front')).toBeCloseTo(94.5, 6);
    expect(length('leg1.front')).toBeCloseTo(58.5, 6);
    expect(length('start.end')).toBeCloseTo(25.5, 6);
    expect(length('end.end')).toBeCloseTo(25.5, 6);
  });

  it('defaults: front edges finished, back and ends against the wall; overrides win', () => {
    const g = computeGeometry([leg(96, 25.5, 0)]);
    const states = (p: Pick<Piece, 'edges'>) => Object.fromEntries(g.edges.map((e) => [e.key, edgeState(p, e)]));
    expect(states(piece())).toEqual({
      'leg0.back': 'wall', 'end.end': 'wall', 'leg0.front': 'finished', 'start.end': 'wall',
    });
    expect(states(piece({ 'end.end': 'finished' }))['end.end']).toBe('finished');
  });

  it('outward normals point away from the counter', () => {
    const g = computeGeometry([leg(96, 25.5, 0)]);
    const outward = (key: string) => g.edges.find((e) => e.key === key)!.outward;
    expect(outward('leg0.back')).toEqual({ x: 0, y: -1 }); // wall side is up
    expect(outward('leg0.front')).toEqual({ x: 0, y: 1 }); // front is down
    expect(outward('end.end')).toEqual({ x: 1, y: 0 });
    expect(outward('start.end')).toEqual({ x: -1, y: 0 });
  });
});

describe('corners', () => {
  it('an L has one inside (270°) corner and five 90° corners', () => {
    const g = computeGeometry([leg(120), leg(84, 25.5, 0)]);
    const inside = g.corners.filter((c) => !c.convex);
    expect(inside.map((c) => c.key)).toEqual(['front1']);
    expect(inside[0].angle).toBeCloseTo(270, 6);
    expect(g.corners.filter((c) => c.convex).every((c) => Math.abs(c.angle - 90) < 1e-6)).toBe(true);
  });

  it('only outside corners between two finished edges can be rounded', () => {
    const g = computeGeometry([leg(120), leg(84, 25.5, 0)]);
    const corner = (key: string) => g.corners.find((c) => c.key === key)!;
    // By default every outside corner touches a wall edge.
    expect(g.corners.some((c) => canRadiusCorner(piece(), g, c))).toBe(false);
    // Finishing the exposed end makes the corner at its front eligible, not the one at the wall.
    const exposedEnd = piece({ 'end.end': 'finished' });
    expect(canRadiusCorner(exposedEnd, g, corner('front2'))).toBe(true);
    expect(canRadiusCorner(exposedEnd, g, corner('back2'))).toBe(false);
    // The inside corner never can.
    expect(canRadiusCorner(piece({ 'leg0.front': 'finished' }), g, corner('front1'))).toBe(false);
  });
});

describe('rotation', () => {
  it('a U rotated -90° opens downward', () => {
    const g = computeGeometry([leg(84), leg(120), leg(84, 25.5, 0)], -90);
    expect(g.back[0]).toEqual({ x: 0, y: 0 });
    expect(g.back[1]).toEqual({ x: 0, y: -84 });
    expect(g.back[3]).toEqual({ x: 120, y: 0 });
    expect(g.bounds).toEqual({ minX: 0, minY: -84, maxX: 120, maxY: 0 });
  });
});

describe('validation', () => {
  it('accepts the standard shapes', () => {
    expect(issueCodes([leg(96, 25.5, 0)])).toEqual([]);
    expect(issueCodes([leg(120), leg(84, 25.5, 0)])).toEqual([]);
  });

  it('flags missing length and depth', () => {
    expect(issueCodes([leg(0, 25.5, 0)])).toContain('leg-length');
    expect(issueCodes([leg(96, 0, 0)])).toContain('leg-depth');
  });

  it('flags corners outside 30°–150°', () => {
    expect(issueCodes([leg(120, 25.5, 170), leg(84, 25.5, 0)])).toContain('turn-range');
    expect(issueCodes([leg(120, 25.5, 10), leg(84, 25.5, 0)])).toContain('turn-range');
    expect(issueCodes([leg(120, 25.5, 150), leg(84, 25.5, 0)])).not.toContain('turn-range');
  });

  it('ignores the turn on the last leg', () => {
    expect(issueCodes([leg(96, 25.5, 170)])).toEqual([]);
  });

  it('flags a leg too short for the corner', () => {
    const g = computeGeometry([leg(120), leg(20, 25.5, 0)]);
    expect(g.issues).toEqual([expect.objectContaining({ code: 'leg-too-short', legIndex: 1 })]);
  });

  it('flags a counter that overlaps itself', () => {
    // A spiral: the fourth leg runs back across the first.
    expect(issueCodes([leg(100), leg(100), leg(100), leg(120, 25.5, 0)])).toContain('self-intersection');
  });

  it('never throws on empty or nonsense input', () => {
    expect(computeGeometry([]).issues[0].code).toBe('leg-length');
    expect(() => computeGeometry([leg(NaN, NaN, NaN), leg(-5, -5, 0)])).not.toThrow();
  });
});

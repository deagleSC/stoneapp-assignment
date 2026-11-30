import { describe, expect, it } from 'vitest';
import { checkCutouts, checkOverhangs, freeSpot } from './checks';
import { makeCutout, makePiece } from './presets';

describe('checkCutouts', () => {
  it('is happy with the presets', () => {
    for (const p of ['rect', 'l', 'u', 'vanity'] as const) expect(checkCutouts(makePiece(p))).toEqual([]);
  });

  it('flags a sink in the corner square of an L', () => {
    const piece = makePiece('l'); // leg 2 starts in the corner, which is 25½″ of leg 1's depth
    piece.cutouts = [makeCutout('undermount-sink', 1, 20)]; // spans 5–35″
    expect(checkCutouts(piece)[0].message).toContain('runs into the corner');
  });

  it('warns when a sink is close to the end', () => {
    const piece = makePiece('rect'); // 96″
    piece.cutouts = [makeCutout('undermount-sink', 0, 16)]; // starts at 1″
    expect(checkCutouts(piece)[0].message).toContain('only 1″ from the end of the counter');
  });

  it('flags a cutout too deep for the counter', () => {
    const piece = makePiece('rect');
    piece.legs[0].depth = 18;
    expect(checkCutouts(piece)[0].message).toContain('too deep');
  });

  it('flags overlapping cutouts once', () => {
    const piece = makePiece('rect');
    piece.cutouts = [makeCutout('undermount-sink', 0, 40), makeCutout('cooktop', 0, 55)];
    const problems = checkCutouts(piece);
    expect(problems).toHaveLength(1);
    expect(problems[0].message).toContain('overlaps the undermount sink');
  });

  it('flags a cutout whose leg was removed', () => {
    const piece = makePiece('rect');
    piece.cutouts = [makeCutout('cooktop', 3, 40)];
    expect(checkCutouts(piece)[0].message).toContain('no longer exists');
  });
});

describe('checkOverhangs', () => {
  it('warns about deep unsupported overhangs only', () => {
    const piece = makePiece('l');
    expect(checkOverhangs(piece)).toEqual([]);
    piece.legs[1].depth = 40;
    expect(checkOverhangs(piece)[0]).toContain('Leg 2 is 40″ deep');
  });
});

describe('freeSpot', () => {
  it('uses the middle of the usable part of the longest leg', () => {
    // Leg 1 of the L is 120″, but its last 25½″ is the corner square: usable 3″–91½″ for a 30″ sink's edges.
    const piece = makePiece('l');
    piece.cutouts = [];
    expect(freeSpot(piece, 30)).toEqual({ legIndex: 0, offset: 47 });
  });

  it('moves along to avoid an existing sink', () => {
    const piece = makePiece('rect');
    piece.legs[0].length = 144;
    piece.cutouts = [makeCutout('undermount-sink', 0, 72)];
    const spot = freeSpot(piece, 30);
    expect(Math.abs(spot.offset - 72)).toBeGreaterThanOrEqual(32); // 30″ wide each + 2″ gap
  });

  it('falls back to the middle when nothing fits', () => {
    const piece = makePiece('rect'); // 96″ with a 30″ sink in the middle
    expect(freeSpot(piece, 30)).toEqual({ legIndex: 0, offset: 48 });
  });
});

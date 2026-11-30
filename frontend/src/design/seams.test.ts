import { describe, expect, it } from 'vitest';
import { computeGeometry } from './geometry';
import { findMaterial } from './materials';
import { makePiece } from './presets';
import { estimateSeams } from './seams';

describe('estimateSeams', () => {
  it('puts a seam at each corner of a U', () => {
    const piece = makePiece('u');
    const seams = estimateSeams(piece, computeGeometry(piece.legs, piece.rotation), findMaterial('quartz-1'));
    expect(seams.map((s) => [s.kind, s.legIndex])).toEqual([['corner', 1], ['corner', 2]]);
  });

  it('splits a run longer than a slab into equal pieces', () => {
    const piece = { ...makePiece('rect'), legs: [{ id: 'a', length: 240, depth: 25.5, turn: 0 }] };
    const seams = estimateSeams(piece, computeGeometry(piece.legs), findMaterial('granite-1')); // 116″ usable
    expect(seams).toHaveLength(2); // 240 / 116 → 3 pieces of 80″
    expect(seams.map((s) => s.a.x)).toEqual([80, 160]);
    expect(seams[0].b).toEqual({ x: 80, y: 25.5 });
  });

  it('moves a seam off a sink, keeping both pieces within a slab', () => {
    // 120″ granite run (116″ usable) with a 30″ sink centred at 60″ would seam through the sink.
    const piece = makePiece('rect');
    piece.legs = [{ id: 'a', length: 120, depth: 25.5, turn: 0 }];
    piece.cutouts = [{ ...piece.cutouts[0], offset: 60, width: 30 }];
    const [seam] = estimateSeams(piece, computeGeometry(piece.legs), findMaterial('granite-1'));
    // Sink spans 45–75″; with 3″ clearance the nearest allowed spots are 42″ or 78″.
    expect([42, 78]).toContain(seam.a.x);
  });

  it('leaves the seam where it is if no clear spot fits on the slabs', () => {
    // A 230″ run in 116″ slabs must seam within 114–116″; a sink there can't be avoided.
    const piece = makePiece('rect');
    piece.legs = [{ id: 'a', length: 230, depth: 25.5, turn: 0 }];
    piece.cutouts = [{ ...piece.cutouts[0], offset: 115, width: 30 }];
    const [seam] = estimateSeams(piece, computeGeometry(piece.legs), findMaterial('granite-1'));
    expect(seam.a.x).toBe(115);
  });

  it('needs none for a short straight run', () => {
    const piece = makePiece('rect');
    expect(estimateSeams(piece, computeGeometry(piece.legs), findMaterial('marble'))).toEqual([]);
  });
});

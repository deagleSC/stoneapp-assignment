import { describe, expect, it } from 'vitest';
import { computeGeometry } from './geometry';
import { makeDesign } from './presets';
import { designReducer, MAX_LEGS, shapeOf } from './reducer';

describe('designReducer', () => {
  it('applyPreset swaps the shape and keeps the material', () => {
    const design = makeDesign('rect', 'marble');
    const next = designReducer(design, { type: 'applyPreset', preset: 'u' });
    expect(next.materialId).toBe('marble');
    expect(next.pieces[0].legs).toHaveLength(3);
    expect(shapeOf(next.pieces[0])).toBe('u');
  });

  it('setLeg changes one leg and nothing else', () => {
    const design = makeDesign('l');
    const next = designReducer(design, { type: 'setLeg', index: 1, patch: { length: 100 } });
    expect(next.pieces[0].legs[1].length).toBe(100);
    expect(next.pieces[0].legs[0]).toBe(design.pieces[0].legs[0]);
    expect(design.pieces[0].legs[1].length).toBe(84); // not mutated
  });

  it('addLeg turns a straight run into a valid L', () => {
    const next = designReducer(makeDesign('rect'), { type: 'addLeg' });
    const [piece] = next.pieces;
    expect(piece.legs).toHaveLength(2);
    expect(piece.legs[0].turn).toBe(90);
    expect(piece.legs[1].turn).toBe(0);
    expect(computeGeometry(piece.legs, piece.rotation).issues).toEqual([]);
  });

  it('addLeg drops end-cap settings, because the old end is now a corner', () => {
    const design = makeDesign('rect');
    design.pieces[0].edges = { 'end.end': 'finished', 'start.end': 'finished' };
    const next = designReducer(design, { type: 'addLeg' });
    expect(next.pieces[0].edges).toEqual({ 'start.end': 'finished' });
  });

  it(`addLeg stops at ${MAX_LEGS} legs`, () => {
    let design = makeDesign('rect');
    for (let i = 0; i < MAX_LEGS + 2; i++) design = designReducer(design, { type: 'addLeg' });
    expect(design.pieces[0].legs).toHaveLength(MAX_LEGS);
  });

  it('removeLeg renumbers edge settings and cutouts after the removed leg', () => {
    const design = makeDesign('u');
    design.pieces[0].edges = { 'leg0.front': 'wall', 'leg1.front': 'wall', 'leg2.back': 'finished', 'end.end': 'finished' };
    design.pieces[0].cutouts = [
      { ...design.pieces[0].cutouts[0], legIndex: 1 },
      { ...design.pieces[0].cutouts[0], id: 'c2', legIndex: 2 },
    ];
    const next = designReducer(design, { type: 'removeLeg', index: 1 });
    const [piece] = next.pieces;
    expect(piece.legs).toHaveLength(2);
    expect(piece.edges).toEqual({ 'leg0.front': 'wall', 'leg1.back': 'finished', 'end.end': 'finished' });
    expect(piece.cutouts.map((c) => [c.id, c.legIndex])).toEqual([['c2', 1]]);
  });

  it('removeLeg never removes the only leg', () => {
    const design = makeDesign('rect');
    expect(designReducer(design, { type: 'removeLeg', index: 0 })).toEqual(design);
  });

  it('rotate keeps the angle between -180 and 180', () => {
    let design = makeDesign('rect');
    design = designReducer(design, { type: 'rotate', degrees: 90 });
    design = designReducer(design, { type: 'rotate', degrees: 90 });
    design = designReducer(design, { type: 'rotate', degrees: 90 });
    expect(design.pieces[0].rotation).toBe(-90);
  });

  it('shapeOf reports custom for more than three legs', () => {
    let design = makeDesign('u');
    design = designReducer(design, { type: 'addLeg' });
    expect(shapeOf(design.pieces[0])).toBe('custom');
  });
});

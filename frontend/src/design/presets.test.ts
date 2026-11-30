import { describe, expect, it } from 'vitest';
import { computeGeometry } from './geometry';
import { findMaterial, materialFromLegacyName, MATERIALS } from './materials';
import { makeDesign, PRESETS } from './presets';

describe('presets', () => {
  it.each(PRESETS.map((p) => p.id))('%s is a valid design with a sink inside the counter', (id) => {
    const design = makeDesign(id);
    const [piece] = design.pieces;
    const g = computeGeometry(piece.legs, piece.rotation);
    expect(g.issues).toEqual([]);
    expect(piece.cutouts).toHaveLength(1);
    const sink = piece.cutouts[0];
    const run = piece.legs[sink.legIndex];
    expect(sink.offset - sink.width / 2).toBeGreaterThan(0);
    expect(sink.offset + sink.width / 2).toBeLessThan(run.length);
    expect(sink.depth).toBeLessThan(run.depth);
  });

  it('puts the U sink on the middle (back) run', () => {
    expect(makeDesign('u').pieces[0].cutouts[0].legIndex).toBe(1);
  });

  it('gives every leg a unique id', () => {
    const ids = makeDesign('u').pieces[0].legs.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('materials', () => {
  it('has unique ids', () => {
    expect(new Set(MATERIALS.map((m) => m.id)).size).toBe(MATERIALS.length);
  });

  it('falls back to the default for unknown ids', () => {
    expect(findMaterial('nope').id).toBe('quartz-1');
  });

  it('maps the starter app material names', () => {
    expect(materialFromLegacyName('Granite').stone).toBe('granite');
    expect(materialFromLegacyName('Quartz').stone).toBe('quartz');
    expect(materialFromLegacyName('Marble').stone).toBe('marble');
    expect(materialFromLegacyName('Formica').id).toBe('quartz-1');
    expect(materialFromLegacyName('Granite · Group 2').id).toBe('granite-2');
  });
});

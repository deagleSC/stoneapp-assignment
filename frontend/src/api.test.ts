import { describe, expect, it } from 'vitest';
import { lastUpdated, parseDesign } from './api';
import { makeDesign } from './design/presets';

describe('parseDesign', () => {
  it('reads a saved design', () => {
    const design = makeDesign('u', 'marble');
    expect(parseDesign({ designJson: JSON.stringify(design), material: 'Marble' })).toEqual(design);
  });

  it.each(['', '{not json', '{"version":2,"pieces":[]}', '[]'])('falls back to an L in the job material for %j', (json) => {
    const design = parseDesign({ designJson: json, material: 'Granite' });
    expect(design.pieces[0].legs).toHaveLength(2);
    expect(design.materialId).toBe('granite-1');
  });

  it('fills in fields missing from older saves', () => {
    const old = { version: 1, materialId: 'quartz-1', pieces: [{ id: 'p', name: 'K', legs: [{ id: 'a', length: 96, depth: 25.5, turn: 0 }] }] };
    const design = parseDesign({ designJson: JSON.stringify(old), material: '' });
    expect(design.pieces[0].cutouts).toEqual([]);
    expect(design.edgeProfileId).toBe('eased');
  });
});

describe('lastUpdated', () => {
  it('falls back to the created date for rows from before the column existed', () => {
    expect(lastUpdated({ createdDate: '2026-11-30T10:00:00Z', updatedDate: '0001-01-01T00:00:00Z' })).toBe('2026-11-30T10:00:00Z');
    expect(lastUpdated({ createdDate: '2026-11-30T10:00:00Z', updatedDate: '2026-12-01T10:00:00Z' })).toBe('2026-12-01T10:00:00Z');
  });
});

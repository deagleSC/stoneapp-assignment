import { describe, expect, it } from 'vitest';
import { makeDesign } from './presets';
import { PRICE_SHEET, quote } from './pricing';
import type { Design, Leg } from './types';

const line = (q: ReturnType<typeof quote>, key: string) => q.lines.find((l) => l.key === key);
const leg = (length: number, depth = 25.5, turn = 0): Leg => ({ id: `${length}`, length, depth, turn });

function design(overrides: Partial<Design> = {}, preset: Parameters<typeof makeDesign>[0] = 'l', materialId = 'quartz-1'): Design {
  return { ...makeDesign(preset, materialId), ...overrides };
}

describe('quote', () => {
  it('prices the default L kitchen exactly as worked out by hand', () => {
    // 120″ + 84″ L at 25½″: 31.61 sq ft → 32 billed.
    //   Countertop  32 × $55  = 1760
    //   Eased edge  (included)      0
    //   Undermount sink           250
    //   Faucet hole  1 × $35       35
    //   Seams        1 × $150     150   (the corner; neither leg is longer than a quartz slab)
    //   Total                    2195
    const q = quote(design());
    expect(q.netSqFt).toBeCloseTo(31.61, 2);
    expect(q.billableSqFt).toBe(32);
    expect(q.lines.map((l) => [l.key, l.amount])).toEqual([
      ['countertop', 1760],
      ['edge', 0],
      ['cutout-undermount-sink', 250],
      ['faucet', 35],
      ['seams', 150],
    ]);
    expect(q.total).toBe(2195);
    expect(q.warnings).toEqual([]);
  });

  it('rounds billable area up and never deducts cutouts', () => {
    const base = design();
    const twoSinks = { ...base, pieces: [{ ...base.pieces[0], cutouts: [...base.pieces[0].cutouts, { ...base.pieces[0].cutouts[0], id: 'x', legIndex: 1 }] }] };
    expect(quote(twoSinks).billableSqFt).toBe(quote(base).billableSqFt);
    expect(line(quote(twoSinks), 'cutout-undermount-sink')?.qty).toBe(2);
  });

  it('charges a premium edge on finished edges only, by the linear foot rounded up', () => {
    // Finished front edges of the L: 94.5″ + 58.5″ = 153″ = 12.75 → 13 lin ft.
    const q = quote(design({ edgeProfileId: 'ogee' }));
    expect(line(q, 'edge')).toMatchObject({ qty: 13, rate: 25, amount: 325 });

    // Finishing the exposed end adds its 25½″: 178.5″ = 14.9 → 15 lin ft.
    const d = design({ edgeProfileId: 'ogee' });
    d.pieces[0].edges = { 'end.end': 'finished' };
    expect(line(quote(d), 'edge')?.qty).toBe(15);
  });

  it('includes standard edges at no charge', () => {
    expect(line(quote(design({ edgeProfileId: 'eased' })), 'edge')).toMatchObject({ amount: 0, note: 'Included' });
  });

  it('adds a seam for a leg longer than a slab, with a warning', () => {
    const d = design({}, 'rect', 'granite-1');
    d.pieces[0].legs = [leg(140)]; // granite usable length is 116″
    const q = quote(d);
    expect(line(q, 'seams')?.qty).toBe(1);
    expect(q.warnings.some((w) => w.includes('longer than one granite slab'))).toBe(true);
  });

  it('counts only radius corners that are allowed', () => {
    const d = design({}, 'rect');
    d.pieces[0].edges = { 'end.end': 'finished' };
    // front1 sits between the finished front and the finished end: allowed.
    // back0 sits against the wall: ignored even if set.
    d.pieces[0].corners = { front1: 'radius', back0: 'radius' };
    expect(line(quote(d), 'radius')).toMatchObject({ qty: 1, amount: PRICE_SHEET.radiusCorner });
  });

  it('prices backsplash by linear foot (4″) or as extra stone (full height)', () => {
    const d = design({}, 'rect'); // 96″ wall
    d.pieces[0].backsplash = { 'leg0.back': '4in' };
    expect(line(quote(d), 'splash-4in')).toMatchObject({ qty: 8, amount: 200 });
    d.pieces[0].backsplash = { 'leg0.back': 'full' };
    // 96″ × 18″ = 12 sq ft at the installed rate.
    expect(line(quote(d), 'splash-full')).toMatchObject({ qty: 12, rate: 55, amount: 660 });
  });

  it('ignores backsplash on finished edges', () => {
    const d = design({}, 'rect');
    d.pieces[0].backsplash = { 'leg0.front': '4in' };
    expect(line(quote(d), 'splash-4in')).toBeUndefined();
  });

  it('adds a minimum-job top-up only below the minimum', () => {
    const small = design({}, 'rect');
    small.pieces[0].legs = [leg(30, 22)];
    small.pieces[0].cutouts = [];
    // 30 × 22 = 4.58 sq ft → 5 × $55 = 275; topped up to 650.
    const q = quote(small);
    expect(line(q, 'minimum')?.amount).toBe(375);
    expect(q.total).toBe(PRICE_SHEET.minimumJob);
    expect(line(quote(design()), 'minimum')).toBeUndefined();
  });

  it('2 cm is a little cheaper and warns about the edge', () => {
    const q = quote(design({ thickness: '2cm' }));
    expect(line(q, 'countertop')?.rate).toBe(50);
    expect(q.warnings.some((w) => w.startsWith('2 cm'))).toBe(true);
    expect(quote(design({ thickness: '2cm', edgeProfileId: 'mitered' })).warnings).toEqual([]);
  });

  it('adds tear-out by the billable sq ft', () => {
    expect(line(quote(design({ options: { tearOut: true } })), 'tear-out')).toMatchObject({ qty: 32, amount: 320 });
  });

  it('still returns a quote, with a warning, for an invalid drawing', () => {
    const d = design();
    d.pieces[0].legs[1] = { ...d.pieces[0].legs[1], length: 10 };
    const q = quote(d);
    expect(Number.isFinite(q.total)).toBe(true);
    expect(q.warnings[0]).toContain('too short');
  });

  it('never produces float noise in amounts', () => {
    for (const materialId of Object.keys(PRICE_SHEET.installed)) {
      const q = quote(design({ edgeProfileId: 'full-bullnose', thickness: '2cm' }, 'u', materialId));
      for (const l of q.lines) expect(Math.round(l.amount * 100) / 100).toBe(l.amount);
    }
  });
});

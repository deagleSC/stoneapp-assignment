// The API seeds two sample jobs with a design and a saved total
// (backend/CounterQuote.Api/Data/SampleJobs.cs). Check that those totals are what
// this pricing calculates, so the samples don't open with a "price changed" note.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { quote } from './pricing';

const SEEDS = '../backend/CounterQuote.Api/Data/SampleJobs.cs';

describe.skipIf(!existsSync(SEEDS))('sample jobs seeded by the API', () => {
  it('have saved totals and areas that match the pricing', () => {
    const cs = readFileSync(SEEDS, 'utf8');
    const designs = [...cs.matchAll(/"""\s*([\s\S]*?)\s*"""/g)].map((m) => JSON.parse(m[1]));
    const totals = [...cs.matchAll(/QuoteTotal = ([\d.]+)m/g)].map((m) => Number(m[1]));
    const areas = [...cs.matchAll(/AreaSqFt = ([\d.]+)m/g)].map((m) => Number(m[1]));
    expect(designs).toHaveLength(2);
    designs.forEach((design, i) => {
      const q = quote(design);
      expect(q.warnings).toEqual([]);
      expect(q.total).toBe(totals[i]);
      expect(q.netSqFt).toBe(areas[i]);
    });
  });
});

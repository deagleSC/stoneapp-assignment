// Material catalogue. Prices live in pricing.ts (Phase 4); this file holds
// what the stone is and how to draw it.
//
// Shops sell stone in price groups (also called levels or tiers): the same
// kind of stone costs more as colours get rarer. Slab sizes limit how long a
// single piece can be before it needs a seam.

export type StoneType = 'granite' | 'quartz' | 'marble' | 'quartzite';

export interface Material {
  id: string;
  name: string;
  stone: StoneType;
  /** Price group, 1 = most common colours. */
  group: number;
  description: string;
  /** Longest piece we plan to cut from one slab, leaving room to trim edges. */
  usableSlabLength: number;
  /** Colours for the swatch and the drawing's texture. */
  swatch: { base: string; detail: string; accent: string };
}

export const MATERIALS: Material[] = [
  {
    id: 'granite-1',
    name: 'Granite · Group 1',
    stone: 'granite',
    group: 1,
    description: 'Common colours, e.g. Luna Pearl, Uba Tuba',
    usableSlabLength: 116, // ~120" slab
    swatch: { base: '#cdc8bf', detail: '#5d5850', accent: '#1f1d1b' },
  },
  {
    id: 'granite-2',
    name: 'Granite · Group 2',
    stone: 'granite',
    group: 2,
    description: 'Less common colours, e.g. Colonial White, Black Pearl',
    usableSlabLength: 116,
    swatch: { base: '#efece6', detail: '#8a8378', accent: '#2b2724' },
  },
  {
    id: 'quartz-1',
    name: 'Quartz · Group 1',
    stone: 'quartz',
    group: 1,
    description: 'Solid and fine-grain engineered colours',
    usableSlabLength: 126, // ~130" jumbo slab
    swatch: { base: '#ebe6de', detail: '#a89f91', accent: '#8a8172' },
  },
  {
    id: 'quartz-2',
    name: 'Quartz · Group 2',
    stone: 'quartz',
    group: 2,
    description: 'Veined, marble-look engineered colours',
    usableSlabLength: 126,
    swatch: { base: '#f6f5f2', detail: '#c2bfb9', accent: '#6f6b64' },
  },
  {
    id: 'marble',
    name: 'Marble',
    stone: 'marble',
    group: 3,
    description: 'Natural marble, e.g. Carrara, Calacatta',
    usableSlabLength: 110,
    swatch: { base: '#f3f2ef', detail: '#a3a6ad', accent: '#5f636b' },
  },
  {
    id: 'quartzite',
    name: 'Quartzite',
    stone: 'quartzite',
    group: 3,
    description: 'Natural quartzite, e.g. Taj Mahal, Sea Pearl',
    usableSlabLength: 116,
    swatch: { base: '#e4d9c6', detail: '#b9a584', accent: '#86704f' },
  },
];

export const DEFAULT_MATERIAL_ID = 'quartz-1';

export function findMaterial(id: string): Material {
  return MATERIALS.find((m) => m.id === id) ?? MATERIALS.find((m) => m.id === DEFAULT_MATERIAL_ID)!;
}

/**
 * Maps the free-text Job.Material column to a catalogue entry. Matches a full
 * name ("Quartz · Group 1") first, then the starter's plain stone names
 * ("Granite", "Quartz", "Marble"), so older jobs still open.
 */
export function materialFromLegacyName(name: string): Material {
  const text = name.trim().toLowerCase();
  return (
    MATERIALS.find((m) => m.name.toLowerCase() === text) ??
    MATERIALS.find((m) => m.stone === text) ??
    findMaterial(DEFAULT_MATERIAL_ID)
  );
}

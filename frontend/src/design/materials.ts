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
    swatch: { base: '#d9d4cc', detail: '#6f6a63', accent: '#2f2c29' },
  },
  {
    id: 'granite-2',
    name: 'Granite · Group 2',
    stone: 'granite',
    group: 2,
    description: 'Less common colours, e.g. Colonial White, Black Pearl',
    usableSlabLength: 116,
    swatch: { base: '#ece8e1', detail: '#9a9184', accent: '#4a4038' },
  },
  {
    id: 'quartz-1',
    name: 'Quartz · Group 1',
    stone: 'quartz',
    group: 1,
    description: 'Solid and fine-grain engineered colours',
    usableSlabLength: 126, // ~130" jumbo slab
    swatch: { base: '#f1efeb', detail: '#c9c4bb', accent: '#a39d93' },
  },
  {
    id: 'quartz-2',
    name: 'Quartz · Group 2',
    stone: 'quartz',
    group: 2,
    description: 'Veined, marble-look engineered colours',
    usableSlabLength: 126,
    swatch: { base: '#f6f5f2', detail: '#b9b4ab', accent: '#8b857b' },
  },
  {
    id: 'marble',
    name: 'Marble',
    stone: 'marble',
    group: 3,
    description: 'Natural marble, e.g. Carrara, Calacatta',
    usableSlabLength: 110,
    swatch: { base: '#f3f2ef', detail: '#a7a8ab', accent: '#7d7f84' },
  },
  {
    id: 'quartzite',
    name: 'Quartzite',
    stone: 'quartzite',
    group: 3,
    description: 'Natural quartzite, e.g. Taj Mahal, Sea Pearl',
    usableSlabLength: 116,
    swatch: { base: '#ebe4d8', detail: '#c2b39b', accent: '#9c8a70' },
  },
];

export const DEFAULT_MATERIAL_ID = 'quartz-1';

export function findMaterial(id: string): Material {
  return MATERIALS.find((m) => m.id === id) ?? MATERIALS.find((m) => m.id === DEFAULT_MATERIAL_ID)!;
}

/**
 * Maps the starter's free-text Job.Material ("Granite", "Quartz", "Marble")
 * to a catalogue entry, so jobs saved before the editor existed still open.
 */
export function materialFromLegacyName(name: string): Material {
  const stone = name.trim().toLowerCase();
  return MATERIALS.find((m) => m.stone === stone) ?? findMaterial(DEFAULT_MATERIAL_ID);
}

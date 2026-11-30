// Procedural stone textures as SVG patterns, so a counter can be shown in
// "its" material without any image files. Seeded, so the same material always
// looks the same. Kept low-contrast so dimensions drawn on top stay readable.

import type { Material } from '../design/materials';

/** Small deterministic PRNG (mulberry32). */
function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const seedFrom = (text: string) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

interface StonePatternProps {
  id: string;
  material: Material;
  /** Tile size in user units. The drawing uses inches; swatches use pixels. */
  size?: number;
  /** Multiplies the contrast of the texture (1 = default). */
  strength?: number;
  /** Multiplies the size of speckles and grain; below 1 gives a finer stone. */
  grain?: number;
}

/** An SVG <pattern> to place inside <defs>; fill shapes with url(#id). */
export function StonePattern({ id, material, size = 60, strength = 1, grain = 1 }: StonePatternProps) {
  const rand = random(seedFrom(material.id));
  const { base, detail, accent } = material.swatch;
  const s = size;
  const g = grain * (s / 60);
  const shapes: JSX.Element[] = [];

  if (material.stone === 'granite') {
    // Speckles of two colours plus a few larger crystals.
    for (let i = 0; i < 90; i++) {
      const big = rand() < 0.12;
      shapes.push(
        <circle
          key={i}
          cx={rand() * s}
          cy={rand() * s}
          r={(big ? 0.9 + rand() * 0.9 : 0.25 + rand() * 0.5) * g}
          fill={rand() < 0.35 ? accent : detail}
          opacity={Math.min(1, (0.45 + rand() * 0.4) * strength)}
        />,
      );
    }
  } else if (material.stone === 'quartz') {
    // Fine, even grain; group 2 adds a faint vein.
    for (let i = 0; i < 160; i++)
      shapes.push(
        <circle key={i} cx={rand() * s} cy={rand() * s} r={(0.25 + rand() * 0.35) * g} fill={rand() < 0.2 ? accent : detail} opacity={0.5 * strength} />,
      );
    if (material.group > 1) {
      shapes.push(vein('v1', rand, s, detail, 2.2, 0.22 * strength));
      shapes.push(vein('v2', rand, s, accent, 0.7, 0.55 * strength));
    }
  } else if (material.stone === 'marble') {
    // Soft grey veins of varying weight.
    shapes.push(vein('v1', rand, s, detail, 3, 0.2 * strength));
    shapes.push(vein('v2', rand, s, accent, 0.9, 0.6 * strength));
    shapes.push(vein('v3', rand, s, accent, 0.45, 0.5 * strength));
    shapes.push(vein('v4', rand, s, detail, 0.35, 0.5 * strength));
  } else {
    // Quartzite: broad soft bands with a fine vein.
    for (let i = 0; i < 3; i++) shapes.push(vein(`b${i}`, rand, s, detail, 6 + rand() * 6, 0.22 * strength));
    shapes.push(vein('v1', rand, s, accent, 0.8, 0.5 * strength));
    shapes.push(vein('v2', rand, s, accent, 0.4, 0.45 * strength));
  }

  return (
    <pattern id={id} width={s} height={s} patternUnits="userSpaceOnUse">
      <rect width={s} height={s} fill={base} />
      {shapes}
    </pattern>
  );
}

/** A meandering cubic curve across the tile. */
function vein(key: string, rand: () => number, s: number, color: string, width: number, opacity: number) {
  const y0 = rand() * s;
  const y1 = rand() * s;
  const d = `M ${-s * 0.1} ${y0} C ${s * 0.3} ${y0 + (rand() - 0.5) * s}, ${s * 0.6} ${y1 + (rand() - 0.5) * s}, ${s * 1.1} ${y1}`;
  return (
    <path key={key} d={d} fill="none" stroke={color} strokeWidth={width * (s / 60)} strokeLinecap="round" opacity={opacity} />
  );
}

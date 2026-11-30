import { useId } from 'react';
import { computeGeometry } from '../design/geometry';
import type { Material } from '../design/materials';
import type { Piece } from '../design/types';
import { StonePattern } from '../ui/StoneTexture';

/** A small outline of a counter in its stone, for lists and pickers. */
export function ShapeThumb({ piece, material, size = 40 }: { piece: Piece; material: Material; size?: number }) {
  const id = `thumb-${useId().replace(/:/g, '')}`;
  const g = computeGeometry(piece.legs, piece.rotation);
  const { minX, minY, maxX, maxY } = g.bounds;
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const pad = span * 0.08;
  const viewBox = [minX - pad - (span - (maxX - minX)) / 2, minY - pad - (span - (maxY - minY)) / 2, span + 2 * pad, span + 2 * pad];
  return (
    <svg className="shape-thumb" width={size} height={size} viewBox={viewBox.join(' ')} aria-hidden="true">
      <defs><StonePattern id={id} material={material} size={span / 3} strength={1.2} grain={0.6} /></defs>
      <polygon points={g.outline.map((p) => `${p.x},${p.y}`).join(' ')} fill={`url(#${id})`} stroke="var(--edge-finished)" strokeWidth={1.25} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

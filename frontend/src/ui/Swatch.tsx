import { useId } from 'react';
import type { Material } from '../design/materials';
import { StonePattern } from './StoneTexture';

/** A small square of the stone, for pickers, lists and the quote. */
export function Swatch({ material, size = 20 }: { material: Material; size?: number }) {
  const id = `swatch-${useId().replace(/:/g, '')}`;
  return (
    <svg className="swatch" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <StonePattern id={id} material={material} size={40} strength={1} />
      </defs>
      <rect width="40" height="40" rx="8" fill={`url(#${id})`} />
      <rect x="0.5" y="0.5" width="39" height="39" rx="7.5" fill="none" stroke="rgba(0,0,0,.12)" />
    </svg>
  );
}

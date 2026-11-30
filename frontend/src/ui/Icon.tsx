// A small hand-drawn icon set (24×24, 1.75 stroke) so we don't need an icon package.

const PATHS = {
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  trash: 'M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
  alert: 'M12 3.5L2.5 20h19L12 3.5zM12 10v4.5M12 17.5v.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.5v.01',
  chevronDown: 'M6 9.5l6 6 6-6',
  chevronRight: 'M9.5 6l6 6-6 6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  print: 'M7 9V3.5h10V9M7 17.5H4.5v-8h15v8H17M7 14h10v6.5H7z',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  ruler: 'M3.5 16.5l13-13 4 4-13 13-4-4zM7.5 12.5l2 2M10.5 9.5l2 2M13.5 6.5l2 2',
  sink: 'M3 10h18M5 10v3.5A4.5 4.5 0 0 0 9.5 18h5a4.5 4.5 0 0 0 4.5-4.5V10M12 10V5.5a1.5 1.5 0 0 1 3 0',
  layers: 'M12 3.5l9 5-9 5-9-5 9-5zM3 13.5l9 5 9-5',
  file: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  rotate: 'M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5',
  minus: 'M5 12h14',
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  /** Icons are decorative by default; pass a label to expose one to screen readers. */
  label?: string;
}

export function Icon({ name, size = 16, className, label }: IconProps) {
  return (
    <svg
      className={['icon', className].filter(Boolean).join(' ')}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The app's mark: an L-shaped counter in plan view. */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--accent)" />
      <path d="M6 6h12v12h-4.5V10.5H6z" fill="#fff" opacity="0.95" />
    </svg>
  );
}

import { type ReactNode, useId } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Accessible name when the label is only an icon. */
  ariaLabel?: string;
}

interface SegmentedProps<T extends string> {
  /** Accessible name for the whole group. */
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}

/** A radio group styled as joined buttons. Arrow keys move between options. */
export function Segmented<T extends string>({ label, value, options, onChange, size = 'md', fullWidth }: SegmentedProps<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={['segmented', `segmented-${size}`, fullWidth ? 'segmented-full' : ''].filter(Boolean).join(' ')}
    >
      {options.map((option) => (
        <label key={option.value} className="segmented-option" data-checked={option.value === value || undefined}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            aria-label={option.ariaLabel}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

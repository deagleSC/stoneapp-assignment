import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { formatFeetInches, formatInches, parseLength, roundToSixteenth } from '../design/units';
import { Input } from '../ui/Field';

interface MeasureInputProps {
  id?: string;
  value: number;
  onCommit: (value: number) => void;
  /** 'ft-in' for run lengths, 'in' for depths and sizes, 'deg' for angles. */
  kind: 'ft-in' | 'in' | 'deg';
  min: number;
  max: number;
  /** Accessible name when there is no visible label. */
  'aria-label'?: string;
  'aria-describedby'?: string;
  /** Reports a validation message (or null) so the parent can show it. */
  onError?: (message: string | null) => void;
  className?: string;
  size?: 'sm' | 'md';
}

const STEP = { 'ft-in': 0.5, in: 0.5, deg: 5 };
const BIG_STEP = { 'ft-in': 12, in: 1, deg: 15 };

function format(kind: MeasureInputProps['kind'], value: number) {
  if (kind === 'deg') return `${Math.round(value * 10) / 10}°`;
  return kind === 'ft-in' ? formatFeetInches(value) : formatInches(value);
}

function parse(kind: MeasureInputProps['kind'], text: string): number | null {
  if (kind === 'deg') {
    const match = /^\s*(\d+(?:\.\d+)?)\s*°?\s*$/.exec(text);
    return match ? Number(match[1]) : null;
  }
  return parseLength(text);
}

function describeRange(kind: MeasureInputProps['kind'], min: number, max: number) {
  return `Use ${format(kind, min)} to ${format(kind, max)}.`;
}

/**
 * A text field for a measurement. Accepts what people actually type
 * (10'6", 10 6, 126 1/2, 25½), commits on Enter or blur, reformats nicely,
 * and steps with the arrow keys (½″, or 1′ / 1″ with Shift).
 */
export function MeasureInput({ id, value, onCommit, kind, min, max, onError, className, size = 'sm', ...aria }: MeasureInputProps) {
  const [text, setText] = useState(() => format(kind, value));
  const focused = useRef(false);
  const [invalid, setInvalid] = useState(false);

  // Follow outside changes (e.g. a preset was applied) unless the user is typing.
  // A rejected entry stays visible after blur, with its error, until it's fixed.
  useEffect(() => {
    if (!focused.current) {
      setText(format(kind, value));
      setInvalid(false);
    }
  }, [value, kind]);

  const fail = (message: string) => {
    setInvalid(true);
    onError?.(message);
  };

  const commit = (raw: string) => {
    const parsed = parse(kind, raw);
    if (parsed === null) {
      fail(kind === 'deg' ? 'Enter an angle in degrees, e.g. 90.' : 'Enter a length like 10′ 6″, 10 6 or 126.');
      return false;
    }
    if (parsed < min || parsed > max) {
      fail(describeRange(kind, min, max));
      return false;
    }
    setInvalid(false);
    onError?.(null);
    setText(format(kind, parsed));
    if (parsed !== value) onCommit(parsed);
    return true;
  };

  const step = (direction: 1 | -1, big: boolean) => {
    const next = Math.min(max, Math.max(min, roundToSixteenth(value + direction * (big ? BIG_STEP[kind] : STEP[kind]))));
    setText(format(kind, next));
    setInvalid(false);
    onError?.(null);
    if (next !== value) onCommit(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit(text);
    } else if (event.key === 'Escape') {
      setText(format(kind, value));
      setInvalid(false);
      onError?.(null);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      step(event.key === 'ArrowUp' ? 1 : -1, event.shiftKey);
    }
  };

  return (
    <Input
      id={id}
      className={[size === 'sm' ? 'input-sm' : '', 'num', 'measure-input', className].filter(Boolean).join(' ')}
      value={text}
      inputMode={kind === 'deg' ? 'decimal' : 'text'}
      autoComplete="off"
      spellCheck={false}
      aria-invalid={invalid || undefined}
      {...aria}
      onChange={(e) => setText(e.target.value)}
      onFocus={(e) => {
        focused.current = true;
        e.target.select();
      }}
      onBlur={() => {
        focused.current = false;
        commit(text);
      }}
      onKeyDown={onKeyDown}
    />
  );
}

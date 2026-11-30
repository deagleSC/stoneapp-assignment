import { describe, expect, it } from 'vitest';
import { formatFeetInches, formatInches, parseLength } from './units';

describe('parseLength', () => {
  it.each([
    ['126', 126],
    ['126.5', 126.5],
    ['126 1/2', 126.5],
    ['126-1/2', 126.5],
    ['1/2', 0.5],
    ['25½', 25.5],
    ["10'", 120],
    ["10.5'", 126],
    [`10'6"`, 126],
    [`10' 6 1/2"`, 126.5],
    [`10'-6"`, 126],
    [`10'6`, 126],
    ['10ft 6in', 126],
    ['10 ft', 120],
    ['126 in', 126],
    ['10 6', 126],
    ['10 6 1/2', 126.5],
    ['10′ 6½″', 126.5],
    ['10′ 6 3/16″', 126.1875],
    ['  96  ', 96],
    ['126.53', 126.5], // rounded to the nearest 1/16"
    ['126.55', 126.5625],
  ])('parses %j as %d inches', (text, inches) => {
    expect(parseLength(text)).toBe(inches);
  });

  it.each(['', '   ', 'abc', '-5', '1/0', `10'6"7`, `10' 6' `, '6"5"', '10 6 7', '1/2/3'])(
    'rejects %j',
    (text) => {
      expect(parseLength(text)).toBeNull();
    },
  );
});

describe('formatting', () => {
  it.each([
    [126.5, '10′ 6½″'],
    [120, '10′ 0″'],
    [9, '9″'],
    [126.1875, '10′ 6 3/16″'],
    [143.97, '12′ 0″'], // rounds up into the next foot, never "11′ 12″"
    [0.5, '½″'],
  ])('formatFeetInches(%d) is %s', (inches, text) => {
    expect(formatFeetInches(inches)).toBe(text);
  });

  it.each([
    [25.5, '25½″'],
    [22, '22″'],
    [0.1875, '3/16″'],
    [36.75, '36¾″'],
  ])('formatInches(%d) is %s', (inches, text) => {
    expect(formatInches(inches)).toBe(text);
  });

  it('round-trips every sixteenth through format and parse', () => {
    for (let sixteenths = 1; sixteenths < 16 * 200; sixteenths += 7) {
      const inches = sixteenths / 16;
      expect(parseLength(formatFeetInches(inches))).toBe(inches);
      expect(parseLength(formatInches(inches))).toBe(inches);
    }
  });
});

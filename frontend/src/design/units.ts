// Feet-and-inches parsing and formatting. Everything is stored in inches.
// Shops measure to the sixteenth of an inch, so values are rounded to 1/16".

const SIXTEENTHS = 16;

export const roundToSixteenth = (inches: number) => Math.round(inches * SIXTEENTHS) / SIXTEENTHS;

const NUMBER = /^\d+(?:\.\d+)?$|^\.\d+$/;
const FRACTION = /^(\d+)\/(\d+)$/;

/** "6", "6.5", "1/2" → number of inches, or null. */
function parseSimple(token: string): number | null {
  if (NUMBER.test(token)) return Number(token);
  const fraction = FRACTION.exec(token);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator === 0 ? null : Number(fraction[1]) / denominator;
  }
  return null;
}

/** "6", "6 1/2", "6-1/2", "1/2", "6.5" → inches, or null. */
function parseInches(text: string): number | null {
  const tokens = text.replace(/(\d)-(\d)/g, '$1 $2').split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;
  if (tokens.length === 1) return parseSimple(tokens[0]);
  if (tokens.length === 2 && FRACTION.test(tokens[1]) && !tokens[0].includes('/')) {
    const whole = parseSimple(tokens[0]);
    const fraction = parseSimple(tokens[1]);
    return whole === null || fraction === null ? null : whole + fraction;
  }
  return null;
}

/**
 * Parses what a person types into a length field. Accepts, for example:
 *   126   126.5   126 1/2   10'   10.5'   10'6"   10' 6 1/2"   10'-6"   10ft 6in
 *   10 6          (two plain numbers mean feet and inches)
 *   10 6 1/2      (feet, inches and a fraction)
 * Returns inches rounded to 1/16", or null if the text isn't a valid length.
 */
export function parseLength(input: string): number | null {
  let text = input
    .trim()
    .toLowerCase()
    .replace(/[½¼¾⅛⅜⅝⅞]/g, (c) => ` ${VULGAR_TO_TEXT[c]}`)
    .replace(/⁄/g, '/')
    .replace(/[′’‘`]/g, "'")
    .replace(/[″“”]|''/g, '"')
    .replace(/\s*(feet|foot|ft)\b/g, "'")
    .replace(/\s*(inches|inch|in)\b/g, '"');
  if (!text) return null;

  let feet = 0;
  const footMark = text.indexOf("'");
  if (footMark >= 0) {
    const feetPart = text.slice(0, footMark).trim();
    if (!NUMBER.test(feetPart)) return null;
    feet = Number(feetPart);
    text = text.slice(footMark + 1).replace(/^\s*-\s*/, '');
  } else {
    // No foot mark: "10 6" and "10 6 1/2" mean feet and inches.
    const tokens = text.replace(/"$/, '').trim().split(/\s+/);
    const isFeetInches =
      !text.includes('"') &&
      ((tokens.length === 2 && NUMBER.test(tokens[0]) && NUMBER.test(tokens[1])) ||
        (tokens.length === 3 && NUMBER.test(tokens[0]) && NUMBER.test(tokens[1]) && FRACTION.test(tokens[2])));
    if (isFeetInches) {
      feet = Number(tokens[0]);
      text = tokens.slice(1).join(' ');
    }
  }

  const inchText = text.trim();
  if ((inchText.match(/"/g) ?? []).length > 1) return null;
  if (inchText.includes('"') && !inchText.endsWith('"')) return null;
  const inches = parseInches(inchText.replace(/"$/, '').trim());
  if (inches === null) return null;

  const total = feet * 12 + inches;
  if (!Number.isFinite(total) || total < 0) return null;
  return roundToSixteenth(total);
}

const VULGAR: Record<string, string> = {
  '1/2': '½', '1/4': '¼', '3/4': '¾',
  '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞',
};

const VULGAR_TO_TEXT: Record<string, string> = Object.fromEntries(
  Object.entries(VULGAR).map(([text, glyph]) => [glyph, text]),
);

/** 0.5 → "½", 0.1875 → " 3/16" (sixteenths have no single character). */
function formatFraction(sixteenths: number): string {
  if (sixteenths === 0) return '';
  let numerator = sixteenths;
  let denominator = SIXTEENTHS;
  while (numerator % 2 === 0) {
    numerator /= 2;
    denominator /= 2;
  }
  const key = `${numerator}/${denominator}`;
  return VULGAR[key] ?? ` ${key}`;
}

function splitInches(inches: number) {
  const totalSixteenths = Math.round(inches * SIXTEENTHS);
  return { whole: Math.floor(totalSixteenths / SIXTEENTHS), sixteenths: totalSixteenths % SIXTEENTHS };
}

/** 25.5 → "25½″". Used for depths and small dimensions. */
export function formatInches(inches: number): string {
  const { whole, sixteenths } = splitInches(inches);
  const fraction = formatFraction(sixteenths);
  if (whole === 0 && fraction) return `${fraction.trim()}″`;
  return `${whole}${fraction}″`;
}

/** 126.5 → "10′ 6½″", 120 → "10′ 0″", 9 → "9″". Used for run lengths. */
export function formatFeetInches(inches: number): string {
  const totalSixteenths = Math.round(inches * SIXTEENTHS);
  const feet = Math.floor(totalSixteenths / (12 * SIXTEENTHS));
  const rest = (totalSixteenths - feet * 12 * SIXTEENTHS) / SIXTEENTHS;
  if (feet === 0) return formatInches(rest);
  return `${feet}′ ${formatInches(rest)}`;
}

/** Square inches → square feet (unrounded). */
export const toSqFt = (squareInches: number) => squareInches / 144;

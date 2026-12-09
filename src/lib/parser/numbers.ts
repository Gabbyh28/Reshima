import {
  FRACTION_ADDERS,
  HUNDREDS,
  HUNDREDS_PLURAL,
  ONES,
  SPECIAL_QUANTITIES,
  TEEN_SUFFIX,
  TENS,
} from './lexicon';

export interface NumberMatch {
  value: number;
  /** How many words the number spans. */
  length: number;
}

const DIGITS = /^\d+(?:\.\d+)?$/;

/** A continuation word may carry the conjunction: "עשרים ואחד", "מאה ושלושים". */
function stripWaw(word: string | undefined): string | undefined {
  return word && word.length > 1 && word.startsWith('ו') ? word.slice(1) : word;
}

/**
 * Reads a Hebrew number written in words or digits starting at `words[start]`
 * (words must be normalized). Handles 1–999 in masculine, feminine and construct forms,
 * teens ("שלוש עשרה"), compounds ("מאה עשרים ואחת"), "חצי", "זוג", "תריסר",
 * and a trailing "וחצי"/"ורבע" ("שניים וחצי" = 2.5).
 */
export function readNumber(words: readonly string[], start: number): NumberMatch | null {
  const first = words[start];
  if (first === undefined) return null;

  if (DIGITS.test(first)) return withFraction(words, start, Number(first), 1);
  const special = SPECIAL_QUANTITIES[first];
  if (special !== undefined) return { value: special, length: 1 };

  let i = start;
  let total = 0;
  let matched = false;

  // Hundreds: "מאה", "מאתיים", "שלוש מאות".
  const hundred = HUNDREDS[first];
  const onesBeforeHundreds = ONES[first];
  if (hundred !== undefined) {
    total += hundred;
    i += 1;
    matched = true;
  } else if (onesBeforeHundreds !== undefined && words[start + 1] === HUNDREDS_PLURAL) {
    total += onesBeforeHundreds * 100;
    i += 2;
    matched = true;
  }

  // Tens: "עשרים", optionally after hundreds ("מאה ועשרים").
  const tensWord = matched ? stripWaw(words[i]) : words[i];
  const tens = tensWord !== undefined ? TENS[tensWord] : undefined;
  if (tens !== undefined) {
    total += tens;
    i += 1;
    matched = true;
  }

  // Ones or teens: "שלוש", "שלוש עשרה", "ואחד".
  const onesWord = matched ? stripWaw(words[i]) : words[i];
  const ones = onesWord !== undefined ? ONES[onesWord] : undefined;
  if (ones !== undefined) {
    const next = words[i + 1];
    if (ones < 10 && next !== undefined && TEEN_SUFFIX.has(next) && tens === undefined) {
      total += ones + 10;
      i += 2;
    } else {
      total += ones;
      i += 1;
    }
    matched = true;
  }

  return matched ? withFraction(words, start, total, i - start) : null;
}

function withFraction(
  words: readonly string[],
  start: number,
  value: number,
  length: number,
): NumberMatch {
  const next = words[start + length];
  const fraction = next !== undefined ? FRACTION_ADDERS[next] : undefined;
  return fraction !== undefined
    ? { value: value + fraction, length: length + 1 }
    : { value, length };
}

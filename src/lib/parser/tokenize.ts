import { isKnownProduct, longestProductAt, startsKnownProduct } from '../departments/classify';
import { normalizeName } from '../text/normalize';
import type { UnitId } from '../types';
import {
  CONTAINERS,
  FILLER_WORDS,
  FRACTION_ADDERS,
  LINKING_WORDS,
  SEPARATOR_WORDS,
  UNITS,
  VAGUE_QUANTITIES,
  WAW_WORDS,
} from './lexicon';
import { readNumber } from './numbers';

export type Token =
  | { kind: 'number'; value: number; vague?: boolean; postfixMarker?: boolean }
  | { kind: 'unit'; unit: UnitId }
  | { kind: 'fraction'; value: number }
  | { kind: 'separator' }
  | { kind: 'word'; raw: string; norm: string; assumedWaw?: boolean };

const NIQQUD = /[֑-ׇ]/g;
/** Commas, semicolons, new lines, "+", "&", and periods that are not decimal points. */
const HARD_SEPARATORS = /[,;\n\r،+&]+|(?<!\d)\.|\.(?!\d)/;
const VULGAR: Record<string, string> = { '¼': '25', '½': '5', '¾': '75' };
const DIGIT_GLUE = /^(\d+(?:\.\d+)?)([^\d.%].*)$/;
const TIMES = /^(?:[x×*](\d+)|(\d+)[x×*])$/i;
const EDGE_PUNCTUATION = /^[^\p{L}\p{N}%]+|[^\p{L}\p{N}%'"׳״]+$/gu;

/** Splits free text into chunks at hard separators; each chunk is a list of raw words. */
export function splitChunks(text: string): string[][] {
  const prepared = text
    .normalize('NFC')
    .replace(NIQQUD, '')
    .replace(/(\d),(\d)/g, '$1.$2') // "1,5" is a decimal, not a list
    .replace(/(\d*)\s?([¼½¾])/g, (_m, whole: string, symbol: string) => {
      // "1½" (how the app writes quantities, e.g. in a shared list) → "1.5"
      return `${whole || '0'}.${VULGAR[symbol] ?? '5'}`;
    })
    .replace(/[-–—/\\]/g, ' '); // "קוקה-קולה" → "קוקה קולה"
  return prepared
    .split(HARD_SEPARATORS)
    .map((chunk) => chunk.split(/\s+/).flatMap(splitGluedWord).filter(Boolean))
    .filter((words) => words.length > 0);
}

/** "2ק"ג" → ["2", "ק"ג"]; "500גרם" → ["500", "גרם"]. Leaves "3%" and "x2" alone. */
function splitGluedWord(word: string): string[] {
  const clean = word.replace(EDGE_PUNCTUATION, '');
  if (!clean || TIMES.test(clean)) return clean ? [clean] : [];
  const glued = DIGIT_GLUE.exec(clean);
  return glued?.[1] && glued[2] ? [glued[1], glued[2]] : [clean];
}

/** Could a word that follows a ו start a new item? */
function startsNewItem(word: string): boolean {
  return (
    readNumber([word], 0) !== null ||
    word in UNITS ||
    word in CONTAINERS ||
    word in FRACTION_ADDERS ||
    startsKnownProduct(word)
  );
}

/** Turns one chunk of raw words into tokens. */
export function tokenize(rawWords: readonly string[]): Token[] {
  const raw = [...rawWords];
  const norm = raw.map((word) => normalizeName(word));
  const tokens: Token[] = [];
  const last = () => tokens.at(-1);
  let assumedWaw = false;

  for (let i = 0; i < norm.length;) {
    const word = norm[i] ?? '';
    if (!word) {
      i += 1;
      continue;
    }

    const times = TIMES.exec(word);
    if (times) {
      tokens.push({ kind: 'number', value: Number(times[1] ?? times[2]), postfixMarker: true });
      i += 1;
      continue;
    }

    // "וחצי" right after a unit: "קילו וחצי". After a number, readNumber already took it.
    const fraction = FRACTION_ADDERS[word];
    if (fraction !== undefined && last()?.kind === 'unit') {
      tokens.push({ kind: 'fraction', value: fraction });
      i += 1;
      continue;
    }

    const number = readNumber(norm, i);
    if (number) {
      tokens.push({ kind: 'number', value: number.value });
      i += number.length;
      continue;
    }

    if (SEPARATOR_WORDS.has(word)) {
      tokens.push({ kind: 'separator' });
      i += 1;
      continue;
    }
    if (FILLER_WORDS.has(word)) {
      i += 1;
      continue;
    }
    const previous = last()?.kind;
    if (LINKING_WORDS.has(word) && (previous === 'number' || previous === 'unit')) {
      i += 1;
      continue;
    }
    if (VAGUE_QUANTITIES.has(word)) {
      tokens.push({ kind: 'number', value: 1, vague: true });
      i += 1;
      continue;
    }

    const unit = UNITS[word];
    if (unit) {
      tokens.push({ kind: 'unit', unit });
      i += 1;
      continue;
    }
    const container = CONTAINERS[word];
    if (container && longestProductAt(norm, i) < 2) {
      tokens.push({ kind: 'unit', unit: container });
      i += 1;
      continue;
    }

    // A leading ו is usually "and" ("ועגבניות"), unless the word is a product ("וופל").
    if (word.length > 1 && word.startsWith('ו') && !WAW_WORDS.has(word)) {
      const rest = word.slice(1);
      const restStarts = startsNewItem(rest);
      // At the start of a chunk "and" makes no sense, so only a clear case counts.
      const atStart = tokens.length === 0;
      if (restStarts || (!atStart && !isKnownProduct(word))) {
        tokens.push({ kind: 'separator' });
        norm[i] = rest;
        raw[i] = (raw[i] ?? '').replace(/^ו/, '');
        // Neither reading is known: guess "and", but say so.
        assumedWaw = !restStarts && !isKnownProduct(word);
        continue;
      }
    }

    tokens.push({
      kind: 'word',
      raw: raw[i] ?? word,
      norm: word,
      ...(assumedWaw && { assumedWaw }),
    });
    assumedWaw = false;
    i += 1;
  }
  return tokens;
}

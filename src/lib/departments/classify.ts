import { normalizeName, withFinalLetter } from '../text/normalize';
import type { DepartmentId } from './departments';
import { buildDictionary, type ProductDictionary } from './dictionary';

const dictionary: ProductDictionary = buildDictionary(normalizeName);
const MAX_PHRASE_WORDS = 4;
const firstWords = new Set([...dictionary.keys()].map((key) => key.split(' ')[0] ?? key));

/**
 * Plene spelling varies ("עגבנייה" / "עגבניה", "קפה נטול" ...): a doubled yod or vav inside
 * a word is collapsed for a second-chance lookup.
 */
const collapseSpelling = (key: string) => key.replace(/יי/g, 'י').replace(/וו(?!$)/g, 'ו');
const collapsedDictionary = new Map<string, DepartmentId>();
for (const [key, department] of dictionary) {
  const collapsed = collapseSpelling(key);
  if (!collapsedDictionary.has(collapsed)) collapsedDictionary.set(collapsed, department);
}

/**
 * Words that say where a product is kept, whatever the product: frozen peas are in the freezer
 * and canned corn is on the cans shelf, even though peas and corn alone are vegetables.
 */
const STATE_WORDS = new Map<string, DepartmentId>([
  ['קפוא', 'frozen'],
  ['קפואה', 'frozen'],
  ['קפואים', 'frozen'],
  ['קפואות', 'frozen'],
  ['שימורים', 'canned'],
  ['בשימורים', 'canned'],
  ['משומר', 'canned'],
  ['משומרת', 'canned'],
  ['משומרים', 'canned'],
]);

/** Very light singular forms, only used as a fallback lookup (the full parser comes in stage 3). */
function singularCandidates(word: string): string[] {
  const out: string[] = [];
  if (word.length > 3 && word.endsWith('ים')) out.push(withFinalLetter(word.slice(0, -2)));
  if (word.length > 3 && word.endsWith('ות')) {
    out.push(word.slice(0, -2) + 'ה', word.slice(0, -2) + 'ת', withFinalLetter(word.slice(0, -2)));
  }
  return out;
}

/**
 * Guesses a product's department from its name, or `undefined` when unknown.
 * Tries the longest known phrase first; among equally long phrases, the earliest wins,
 * because in Hebrew the head noun comes first ("שוקולד חלב" is chocolate, not milk).
 */
export function classifyProduct(
  name: string,
  dict: ProductDictionary = dictionary,
): DepartmentId | undefined {
  const key = normalizeName(name);
  if (!key) return undefined;
  if (dict === dictionary && key.includes(' ')) {
    for (const word of key.split(' ')) {
      const state = STATE_WORDS.get(word);
      if (state) return state;
    }
  }
  const found = lookup(key, dict);
  if (found || dict !== dictionary) return found;
  const collapsed = collapseSpelling(key);
  return collapsed === key ? undefined : lookup(collapsed, collapsedDictionary);
}

function lookup(key: string, dict: ProductDictionary): DepartmentId | undefined {
  const exact = dict.get(key);
  if (exact) return exact;

  const words = key.split(' ');
  for (let size = Math.min(MAX_PHRASE_WORDS, words.length); size >= 1; size--) {
    for (let start = 0; start + size <= words.length; start++) {
      const hit = dict.get(words.slice(start, start + size).join(' '));
      if (hit) return hit;
    }
  }
  for (const word of words) {
    for (const candidate of singularCandidates(word)) {
      const hit = dict.get(candidate);
      if (hit) return hit;
    }
  }
  return undefined;
}

/** Is this normalized phrase (or its simple singular) a product in the dictionary? */
export function isKnownProduct(normalized: string): boolean {
  if (dictionary.has(normalized) || collapsedDictionary.has(collapseSpelling(normalized))) {
    return true;
  }
  return !normalized.includes(' ') && singularCandidates(normalized).some((c) => dictionary.has(c));
}

/** Does some dictionary product begin with this normalized word? */
export function startsKnownProduct(word: string): boolean {
  return firstWords.has(word) || singularCandidates(word).some((c) => firstWords.has(c));
}

/** Length (in words) of the longest dictionary product starting at `words[start]`, or 0. */
export function longestProductAt(words: readonly string[], start: number): number {
  for (let size = Math.min(MAX_PHRASE_WORDS, words.length - start); size >= 1; size--) {
    if (isKnownProduct(words.slice(start, start + size).join(' '))) return size;
  }
  return 0;
}

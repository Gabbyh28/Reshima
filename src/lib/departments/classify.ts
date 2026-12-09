import { normalizeName } from '../text/normalize';
import type { DepartmentId } from './departments';
import { buildDictionary, type ProductDictionary } from './dictionary';

const dictionary: ProductDictionary = buildDictionary(normalizeName);
const MAX_PHRASE_WORDS = 4;

/** Very light singular forms, only used as a fallback lookup (the full parser comes in stage 3). */
function singularCandidates(word: string): string[] {
  const out: string[] = [];
  if (word.length > 3 && word.endsWith('ים')) out.push(word.slice(0, -2));
  if (word.length > 3 && word.endsWith('ות')) out.push(word.slice(0, -2) + 'ה', word.slice(0, -2));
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

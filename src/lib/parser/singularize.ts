import { isKnownProduct } from '../departments/classify';
import { withFinalLetter } from '../text/normalize';
import { KEEP_PLURAL, SINGULAR_EXCEPTIONS } from './lexicon';

/**
 * Singular form of the head (first) word of a normalized product name, or `undefined` to keep it.
 * Only changes words whose singular is a known product, so unknown words are never mangled:
 * "מלפפונים" → "מלפפון", "תפוחי אדמה" → "תפוח אדמה", "עגבניות" stays.
 */
export function singularHead(words: readonly string[]): string | undefined {
  const head = words[0];
  if (!head || KEEP_PLURAL.has(head) || KEEP_PLURAL.has(words.join(' '))) return undefined;

  const exception = SINGULAR_EXCEPTIONS[head];
  if (exception) return exception;

  const candidates: string[] = [];
  if (head.length > 3 && head.endsWith('ים')) candidates.push(withFinalLetter(head.slice(0, -2)));
  if (head.length > 3 && head.endsWith('ות')) {
    const stem = head.slice(0, -2);
    candidates.push(`${stem}ה`, `${stem}ת`, withFinalLetter(stem));
  }
  // In a longer name the rest must still agree: "תפוחי אדמה" → "תפוח אדמה" is a known product,
  // but "פלפלים אדומים" must not become "פלפל אדומים".
  const rest = words.slice(1).join(' ');
  return candidates.find((candidate) => isKnownProduct(rest ? `${candidate} ${rest}` : candidate));
}

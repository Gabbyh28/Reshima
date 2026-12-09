import { assemble } from './assemble';
import { splitChunks, tokenize, type Token } from './tokenize';
import { REVIEW_THRESHOLD, type ParseResult } from './types';

export type { ParsedItem, ParseResult } from './types';
export { REVIEW_THRESHOLD } from './types';

/**
 * Parses free Hebrew text, typed or spoken, into shopping-list items:
 * "שני ליטר חלב, שלושה מלפפונים, קילו עגבניות וחבילת פסטה" →
 * חלב 2 ליטר | מלפפון 3 יח' | עגבניות 1 ק"ג | פסטה 1 חבילה.
 * Pure and synchronous: no network, no database.
 */
export function parseItems(text: string): ParseResult {
  // Chunks are tokenized one by one but assembled together, so a stray quantity after a comma
  // ("חלב, שניים") can still reach the item before it.
  const tokens = splitChunks(text).flatMap((words): Token[] => [
    { kind: 'separator' },
    ...tokenize(words),
  ]);
  const items = assemble(tokens);
  return { items, needsReview: items.some((item) => item.confidence < REVIEW_THRESHOLD) };
}

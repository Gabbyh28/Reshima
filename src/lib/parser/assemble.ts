import { classifyProduct, isKnownProduct } from '../departments/classify';
import type { UnitId } from '../types';
import { CONSTRUCT_HEADS } from './lexicon';
import { singularHead } from './singularize';
import type { Token } from './tokenize';
import type { ParsedItem } from './types';

type Word = Extract<Token, { kind: 'word' }>;

interface Draft {
  quantity?: number;
  unit?: UnitId;
  words: Word[];
  /** A quantity or unit came after the name ("חלב 2"); the next word starts a new item. */
  closed: boolean;
  penalty: number;
  /** Quantities before names ("3 מלפפונים") or after them ("מלפפונים 3"), per run. */
  style: Style;
}

type Style = 'prefix' | 'postfix';

const newDraft = (style: Style = 'prefix'): Draft => ({
  words: [],
  closed: false,
  penalty: 1,
  style,
});

/**
 * Builds items from the tokens of one chunk. A "run" is the stretch between separators; if it
 * starts with a number or unit, quantities come before names ("3 מלפפונים 2 חלב"), otherwise
 * after them ("חלב 2 לחם 3").
 */
export function assemble(tokens: readonly Token[]): ParsedItem[] {
  const drafts: Draft[] = [];
  let current = newDraft();
  let runStart = true;
  let style: Style = 'prefix';

  const finish = () => {
    if (current.words.length > 0) {
      drafts.push(current);
    } else if (current.quantity !== undefined || current.unit !== undefined) {
      // A quantity with no product ("חלב, שניים"): give it to the previous item if it has none.
      const previous = drafts.at(-1);
      if (previous && previous.quantity === undefined && previous.unit === undefined) {
        if (current.quantity !== undefined) previous.quantity = current.quantity;
        if (current.unit !== undefined) previous.unit = current.unit;
        previous.penalty *= 0.7;
      } else if (previous) {
        previous.penalty *= 0.5;
      }
    }
    current = newDraft(style);
  };

  const onlyUnitsUntilSeparator = (from: number) => {
    for (let k = from; k < tokens.length; k++) {
      const kind = tokens[k]?.kind;
      if (kind === 'separator') return true;
      if (kind !== 'unit' && kind !== 'fraction') return false;
    }
    return true;
  };

  tokens.forEach((token, index) => {
    if (token.kind === 'separator') {
      finish();
      runStart = true;
      return;
    }
    if (runStart) {
      style = token.kind === 'word' ? 'postfix' : 'prefix';
      current.style = style;
    }
    runStart = false;
    const previous = tokens[index - 1];

    switch (token.kind) {
      case 'number': {
        if (token.vague) current.penalty *= 0.6;
        if (current.words.length === 0) {
          if (current.quantity !== undefined) current.penalty *= 0.5; // "2 3 חלב"
          current.quantity = token.value;
        } else if (
          current.quantity === undefined &&
          !current.closed &&
          (current.style === 'postfix' || token.postfixMarker || onlyUnitsUntilSeparator(index + 1))
        ) {
          current.quantity = token.value;
          current.closed = true;
        } else {
          finish();
          current.quantity = token.value;
        }
        break;
      }
      case 'unit': {
        if (current.words.length === 0 && current.unit === undefined) {
          current.unit = token.unit;
        } else if (
          current.words.length > 0 &&
          current.unit === undefined &&
          (current.style === 'postfix' || current.closed)
        ) {
          current.unit = token.unit;
          current.closed = true;
        } else {
          finish();
          current.unit = token.unit;
        }
        break;
      }
      case 'fraction': {
        if (previous?.kind === 'unit' || previous?.kind === 'number') {
          current.quantity = (current.quantity ?? 1) + token.value;
        } else {
          finish();
          current.quantity = token.value;
        }
        break;
      }
      case 'word': {
        if (current.closed) finish();
        current.words.push(token);
        break;
      }
    }
  });
  finish();

  return drafts.flatMap(splitKnownProducts).map(toItem);
}

/**
 * "חלב לחם ביצים" (no separators) → three items, but only when every part is a known product
 * and the whole phrase is not ("גבינה צהובה" stays one item).
 */
function splitKnownProducts(draft: Draft): Draft[] {
  const norms = draft.words.map((w) => w.norm);
  if (norms.length < 2 || isKnownProduct(norms.join(' '))) return [draft];

  // Fewest segments that each are a dictionary product (dynamic programming from the end).
  const best: (number[] | null)[] = Array.from({ length: norms.length + 1 }, () => null);
  best[norms.length] = [];
  for (let start = norms.length - 1; start >= 0; start--) {
    for (let end = norms.length; end > start; end--) {
      const tail = best[end];
      if (tail && isKnownProduct(norms.slice(start, end).join(' '))) {
        if (!best[start] || (best[start]?.length ?? Infinity) > tail.length + 1) {
          best[start] = [end, ...tail];
        }
      }
    }
  }
  const ends = best[0];
  if (!ends || ends.length < 2) return [draft];

  const parts: Draft[] = [];
  let start = 0;
  for (const end of ends) {
    // Never cut right after a word that needs a complement ("מיץ | לימון").
    if (end < norms.length && CONSTRUCT_HEADS.has(norms[end - 1] ?? '')) return [draft];
    parts.push({
      ...newDraft(),
      words: draft.words.slice(start, end),
      penalty: draft.penalty * 0.9,
    });
    start = end;
  }
  const carrier = draft.style === 'prefix' ? parts[0] : parts.at(-1);
  if (carrier) {
    if (draft.quantity !== undefined) carrier.quantity = draft.quantity;
    if (draft.unit !== undefined) carrier.unit = draft.unit;
  }
  return parts;
}

function toItem(draft: Draft): ParsedItem {
  const unit = draft.unit ?? 'unit';
  const norms = draft.words.map((w) => w.norm);
  const raws = draft.words.map((w) => w.raw);

  // Countable items read better in the singular ("3 מלפפון"); "קילו מלפפונים" keeps the plural.
  const singular = unit === 'unit' ? singularHead(norms) : undefined;
  if (singular) {
    raws[0] = singular;
    norms[0] = singular;
  }
  const name = raws.join(' ');
  const department = classifyProduct(name);

  // "0 חלב" makes no sense on a shopping list: keep the item, ask for review.
  const validQuantity = draft.quantity === undefined || draft.quantity > 0;
  const quantity = validQuantity ? (draft.quantity ?? 1) : 1;

  let confidence = draft.penalty;
  if (!validQuantity) confidence *= 0.5;
  if (!department) confidence *= 0.85;
  if (draft.words.some((w) => w.assumedWaw)) confidence *= 0.85;
  if (draft.words.length > 4) confidence *= 0.5;
  if (unit === 'unit' && quantity > 50) confidence *= 0.6;

  return {
    name,
    quantity,
    unit,
    department,
    explicitQuantity: draft.quantity !== undefined && validQuantity,
    explicitUnit: draft.unit !== undefined,
    confidence: Math.round(confidence * 100) / 100,
  };
}

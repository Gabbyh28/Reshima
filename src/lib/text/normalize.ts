const NIQQUD = /[֑-ׇ]/g;
const GERESH = /[׳'`´]/g;
const GERSHAYIM = /[״"“”]/g;
const PUNCTUATION = /[.,;:!?()[\]{}\-–—_/\\]+/g;

/**
 * Canonical form of a product name for comparisons and lookups:
 * no niqqud, unified geresh/gershayim, no punctuation, lower-case Latin, single spaces.
 * Hebrew final letters are kept as-is (they are meaningful in lookups).
 */
export function normalizeName(name: string): string {
  return name
    .normalize('NFC')
    .replace(NIQQUD, '')
    .replace(GERSHAYIM, '"')
    .replace(GERESH, "'")
    .replace(PUNCTUATION, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Display form of a user-typed name: trimmed, single spaces, original letters kept. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

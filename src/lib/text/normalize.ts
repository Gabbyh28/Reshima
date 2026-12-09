const NIQQUD = /[֑-ׇ]/g;
const GERESH = /[׳'`´]/g;
const GERSHAYIM = /[״"“”]/g;
const PUNCTUATION = /[,;:!?()[\]{}\-–—_/\\]+/g;
/** A period, unless it is a decimal point between two digits ("1.5"). */
const PERIOD = /(?<!\d)\.|\.(?!\d)/g;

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
    .replace(PERIOD, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Display form of a user-typed name: trimmed, single spaces, original letters kept. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

const FINAL_FORMS: Readonly<Record<string, string>> = { כ: 'ך', מ: 'ם', נ: 'ן', פ: 'ף', צ: 'ץ' };

/** Writes a word's last letter in its final form, as after removing a suffix ("מלפפונ" → "מלפפון"). */
export function withFinalLetter(word: string): string {
  const last = word.at(-1);
  const final = last ? FINAL_FORMS[last] : undefined;
  return final ? word.slice(0, -1) + final : word;
}

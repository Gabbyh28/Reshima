/**
 * Cleans text pasted from a chat (WhatsApp and the like) before it is parsed, line by line:
 * - the "[10/12/2026, 14:03] אמא: " or "10.12.2026, 14:05 - אבא: " that copied messages start with
 * - bullets and check boxes ("- ", "• ", "[ ] ", "☐ ") and chat markup (*bold*, _italic_, ~strike~)
 * - numbering ("1. ", "2) "), but only when the numbers count up line after line; otherwise
 *   "3. חלב" means three
 * - title lines that end with a colon ("צריך מהסופר:") and placeholders such as "<המדיה לא נכללה>"
 * Text without a new line is left alone, apart from a chat prefix.
 */
const DIRECTION_MARKS = /[\uFE0F‎‏‪-‮⁦-⁩]/g;
const DATE = String.raw`\d{1,4}[./-]\d{1,2}[./-]\d{2,4}`;
const TIME = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AaPp]\.?[Mm]\.?)?`;
/** Date and time in either order, then optionally " - " and the sender's name. */
const CHAT_PREFIX = new RegExp(
  String.raw`^\[?(?:${DATE},?\s+${TIME}|${TIME},?\s+${DATE})\]?\s*(?:-\s*)?(?:[^:\n]{1,40}:\s*)?`,
);
const BULLET = /^(?:[-*•·●▪◦▫–—>✓✔☐☑✅⬜🔲]\s*|\[[ xX✓]?\]\s*)+/u;
const NUMBERING = /^(\d{1,2})[.)]\s+/;
const MARKUP = /(^|\s)[*_~]+|[*_~]+(?=\s|$)/g;
const PLACEHOLDER = /^<[^>]*>$/;

export function cleanPastedText(text: string): string {
  const lines = text.replace(DIRECTION_MARKS, '').split(/\r?\n/);
  if (lines.length === 1) return text.replace(DIRECTION_MARKS, '').replace(CHAT_PREFIX, '');

  const stripped = lines.map((line) =>
    line.trim().replace(CHAT_PREFIX, '').replace(MARKUP, '$1').replace(BULLET, '').trim(),
  );
  const numbered = countsUp(stripped);
  return stripped
    .map((line) => line.replace(NUMBERING, numbered ? '' : '$1 '))
    .filter((line) => line && !line.endsWith(':') && !PLACEHOLDER.test(line))
    .join('\n');
}

/** Do the lines that start with "N." or "N)" number a list (1, 2, 3...)? */
function countsUp(lines: readonly string[]): boolean {
  const numbers = lines
    .map((line) => NUMBERING.exec(line)?.[1])
    .filter((n): n is string => n !== undefined)
    .map(Number);
  return numbers.length >= 2 && numbers.every((n, i) => i === 0 || n === (numbers[i - 1] ?? 0) + 1);
}

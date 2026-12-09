const FRACTIONS: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

/** Formats a quantity the way people write it on a note: 1.5 → "1½", 0.5 → "½". */
export function formatQuantity(quantity: number): string {
  const whole = Math.trunc(quantity);
  const fraction = Math.round((quantity - whole) * 100) / 100;
  const symbol = FRACTIONS[fraction];
  if (symbol) return whole === 0 ? symbol : `${whole}${symbol}`;
  return String(Math.round(quantity * 100) / 100);
}

import type { UnitId } from '../types';

const STEP: Record<UnitId, number> = { unit: 1, kg: 0.5, gram: 100, liter: 1, pack: 1, tray: 1 };

export function quantityStep(unit: UnitId): number {
  return STEP[unit];
}

/** The smallest quantity +/- can reach; typing can still set smaller values. */
export function minQuantity(unit: UnitId): number {
  return STEP[unit];
}

export function stepQuantity(quantity: number, unit: UnitId, direction: 1 | -1): number {
  const step = STEP[unit];
  const next = direction === 1 ? quantity + step : quantity - step;
  return roundQuantity(Math.max(minQuantity(unit), next));
}

export function roundQuantity(quantity: number): number {
  return Math.round(quantity * 1000) / 1000;
}

export function isValidQuantity(quantity: number): boolean {
  return Number.isFinite(quantity) && quantity > 0 && quantity <= 10_000;
}

const FRACTION_CHARS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

/** Parses what a person types into a quantity box: "2", "1.5", "1,5", "½", "1½". */
export function parseQuantityInput(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const match = /^(\d+(?:[.,]\d+)?)?\s*([½¼¾])?$/.exec(trimmed);
  if (!match || (!match[1] && !match[2])) return null;
  const whole = match[1] ? Number(match[1].replace(',', '.')) : 0;
  const fraction = match[2] ? (FRACTION_CHARS[match[2]] ?? 0) : 0;
  const value = roundQuantity(whole + fraction);
  return isValidQuantity(value) ? value : null;
}

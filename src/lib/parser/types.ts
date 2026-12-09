import type { DepartmentId } from '../departments/departments';
import type { UnitId } from '../types';

export interface ParsedItem {
  /** Display name, singular where that is natural ("מלפפון"). */
  name: string;
  quantity: number;
  unit: UnitId;
  /** Dictionary guess; the app may override it with what the household taught it. */
  department: DepartmentId | undefined;
  /** Whether the text said how many / in what unit (vs. the defaults 1 and יח'). */
  explicitQuantity: boolean;
  explicitUnit: boolean;
  /** 0–1. Below `REVIEW_THRESHOLD` the item is worth a second opinion (the AI layer). */
  confidence: number;
}

export interface ParseResult {
  items: ParsedItem[];
  /** Some part of the text was not understood well; the AI layer may help when online. */
  needsReview: boolean;
}

export const REVIEW_THRESHOLD = 0.6;

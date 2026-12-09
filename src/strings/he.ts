import type { DepartmentId } from '../lib/departments/departments';
import type { UnitId } from '../lib/types';

export const he = {
  appName: 'פתק',
  mainList: 'רשימה ראשית',
  itemCount: (count: number) => (count === 1 ? 'פריט אחד' : `${count} פריטים`),
  leftToBuy: (count: number) => (count === 0 ? 'הכול נקנה!' : `נשארו ${count}`),
  missingMark: 'אין!',
  missingLabel: 'חסר בחנות',
  boughtLabel: 'נקנה',
  addedBy: (name: string) => `נוסף על ידי ${name}`,
  familyInks: 'הדיו של המשפחה',
  departments: {
    produce: 'ירקות ופירות',
    dairy: 'מוצרי חלב',
    meat: 'בשר ועוף',
    fish: 'דגים',
    bakery: 'מאפים ולחם',
    dryGoods: 'יבשים',
    canned: 'שימורים',
    frozen: 'קפואים',
    drinks: 'משקאות',
    snacks: 'חטיפים ומתוקים',
    cleaning: 'ניקיון',
    hygiene: 'היגיינה ופארם',
    baby: 'תינוקות',
    pets: 'חיות מחמד',
    other: 'אחר',
  } satisfies Record<DepartmentId, string>,
  units: {
    unit: "יח'",
    kg: 'ק"ג',
    gram: 'גרם',
    liter: 'ליטר',
    pack: 'חבילה',
    tray: 'מגש',
  } satisfies Record<UnitId, string>,
} as const;

import type { UnitId } from '../types';

/**
 * Word lists for the Hebrew parser. All entries are in normalized form (see `normalizeName`):
 * no niqqud, geresh as ', gershayim as ".
 */

/** Cardinal numbers 1–10 in every form used before a noun (masculine, feminine, construct). */
export const ONES: Readonly<Record<string, number>> = {
  אחד: 1,
  אחת: 1,
  שניים: 2,
  שנים: 2,
  שתיים: 2,
  שתים: 2,
  שני: 2,
  שתי: 2,
  שלושה: 3,
  שלוש: 3,
  שלושת: 3,
  שלשה: 3,
  שלש: 3,
  ארבעה: 4,
  ארבע: 4,
  ארבעת: 4,
  חמישה: 5,
  חמש: 5,
  חמשת: 5,
  חמשה: 5,
  שישה: 6,
  שש: 6,
  ששת: 6,
  ששה: 6,
  שבעה: 7,
  שבע: 7,
  שבעת: 7,
  שמונה: 8,
  שמונת: 8,
  תשעה: 9,
  תשע: 9,
  תשעת: 9,
  עשרה: 10,
  עשר: 10,
  עשרת: 10,
};

/** The second word of 11–19 ("אחד עשר", "שלוש עשרה"). */
export const TEEN_SUFFIX = new Set(['עשר', 'עשרה']);

export const TENS: Readonly<Record<string, number>> = {
  עשרים: 20,
  שלושים: 30,
  ארבעים: 40,
  חמישים: 50,
  שישים: 60,
  שבעים: 70,
  שמונים: 80,
  תשעים: 90,
};

export const HUNDREDS: Readonly<Record<string, number>> = { מאה: 100, מאתיים: 200 };
/** "שלוש מאות" = 3 × 100. */
export const HUNDREDS_PLURAL = 'מאות';

/** Words that are a quantity on their own. */
export const SPECIAL_QUANTITIES: Readonly<Record<string, number>> = {
  חצי: 0.5,
  רבע: 0.25,
  זוג: 2,
  זוגות: 2,
  תריסר: 12,
};

/** "וחצי" / "ורבע" after a number or a unit adds to it ("קילו וחצי" = 1.5). */
export const FRACTION_ADDERS: Readonly<Record<string, number>> = { וחצי: 0.5, ורבע: 0.25 };

/** Vague amounts: kept as quantity 1 but lower the confidence. */
// Not "מלא": it is also an adjective ("לחם מלא").
export const VAGUE_QUANTITIES = new Set(['כמה', 'קצת', 'הרבה']);

/** Measuring units. These never start a product name. */
export const UNITS: Readonly<Record<string, UnitId>> = {
  קילו: 'kg',
  'ק"ג': 'kg',
  קג: 'kg',
  קילוגרם: 'kg',
  קילוגרמים: 'kg',
  kg: 'kg',
  גרם: 'gram',
  גרמים: 'gram',
  "גר'": 'gram',
  גר: 'gram',
  'ג"ר': 'gram',
  g: 'gram',
  ליטר: 'liter',
  ליטרים: 'liter',
  "ל'": 'liter',
  l: 'liter',
  יחידה: 'unit',
  יחידות: 'unit',
  "יח'": 'unit',
  יח: 'unit',
};

/**
 * Containers ("חבילת פסטה"). Unlike units they can also begin a product ("שקיות זבל"),
 * so the tokenizer checks the product dictionary first.
 */
export const CONTAINERS: Readonly<Record<string, UnitId>> = {
  חבילה: 'pack',
  חבילת: 'pack',
  חבילות: 'pack',
  "חב'": 'pack',
  שקית: 'pack',
  שקיות: 'pack',
  קופסה: 'pack',
  קופסת: 'pack',
  קופסא: 'pack',
  קופסאות: 'pack',
  קופסאת: 'pack',
  קרטון: 'pack',
  קרטונים: 'pack',
  קרטוני: 'pack',
  מארז: 'pack',
  מארזים: 'pack',
  מארזי: 'pack',
  שישיה: 'pack',
  שישייה: 'pack',
  שישיית: 'pack',
  שישיות: 'pack',
  מגש: 'tray',
  מגשים: 'tray',
  מגשי: 'tray',
  תבנית: 'tray',
  תבניות: 'tray',
  בקבוק: 'unit',
  בקבוקים: 'unit',
  בקבוקי: 'unit',
  צרור: 'unit',
  צרורות: 'unit',
  צרורי: 'unit',
  פחית: 'unit',
  פחיות: 'unit',
};

/** Words that separate items ("חלב גם לחם", "ועוד שתי חבילות"). */
export const SEPARATOR_WORDS = new Set(['גם', 'וגם', 'ועוד', 'עוד', 'ואז', 'פלוס']);

/** Speech filler and command words that carry no item information. */
export const FILLER_WORDS = new Set([
  'צריך',
  'צריכה',
  'צריכים',
  'צריכות',
  'תוסיף',
  'תוסיפי',
  'תוסיפו',
  'להוסיף',
  'הוסף',
  'הוסיפי',
  'תקנה',
  'תקני',
  'תקנו',
  'לקנות',
  'קנה',
  'קני',
  'תביא',
  'תביאי',
  'תביאו',
  'להביא',
  'בבקשה',
  'אה',
  'אהה',
  'אממ',
  'אמ',
  'יאללה',
  'טוב',
  'לי',
  'לנו',
  'את',
  'יש',
  'לרשימה',
  'ברשימה',
  'לפתק',
  'בפתק',
  'רשום',
  'תרשום',
  'תרשמי',
  'לרשום',
  'בערך',
  // Words that open a chat message: "חסר חלב", "נגמרו ביצים", "תודה".
  'חסר',
  'חסרה',
  'חסרים',
  'נגמר',
  'נגמרה',
  'נגמרו',
  'תודה',
  'היי',
]);

/** Dropped only right after a number or unit ("שני קילו של עגבניות"). */
export const LINKING_WORDS = new Set(['של']);

/** Products that really begin with ו, so the ו is not "and". */
export const WAW_WORDS = new Set([
  'וופל',
  'וופלים',
  'וופלה',
  'ופל',
  'ופלים',
  'וואפל',
  'וניל',
  'ונילה',
  'וודקה',
  'ודקה',
  'ויסקי',
  'וויסקי',
  'ויטמין',
  'ויטמינים',
  'ורד',
  'ורדים',
  'ואזלין',
  'וזלין',
  'וואקום',
  'ויניגרט',
  'ווק',
  'וופלס',
  'ויטמינצ',
]);

/**
 * Plural product names people write as-is on a list; never singularized.
 * ("עגבניות" stays עגבניות, as the spec asks.)
 */
export const KEEP_PLURAL = new Set([
  'עגבניות',
  'ביצים',
  'ענבים',
  'פטריות',
  'עדשים',
  'אטריות',
  'שקדים',
  'צימוקים',
  'תמרים',
  'דובדבנים',
  'אוכמניות',
  'נבטים',
  'חיתולים',
  'טיטולים',
  'מגבונים',
  'ממחטות',
  'ויטמינים',
  'גרעינים',
  'בוטנים',
  'קרקרים',
  'פריכיות',
  'עוגיות',
  'סוכריות',
  'חטיפים',
  'תבלינים',
  'פתיתים',
  'נקניקיות',
  'כנפיים',
  'שוקיים',
  'כרעיים',
  'פרגיות',
  'חמוצים',
  'זיתים',
  'שימורים',
  'ממתקים',
  'תותים',
  'קציצות',
  'צלעות',
  'מפיות',
  'כפפות',
  'סוללות',
  'מטליות',
  'פירות',
  'ירקות',
  'אגוזים',
  'פדים',
  'טמפונים',
  'תחבושות',
  'פלסטרים',
  'מחיות',
  'גומי',
  'ספגטי',
  'קורנפלקס',
  'דגים',
  'עלים',
  'פרוסות',
  'פירורים',
  'משקאות',
  'סלטים',
  'מרשמלו',
  'שעועית',
]);

/** Irregular singulars, checked before the regular -ים / -ות rules. */
export const SINGULAR_EXCEPTIONS: Readonly<Record<string, string>> = {
  תפוחי: 'תפוח',
  לחמניות: 'לחמניה',
  בצלים: 'בצל',
  גזרים: 'גזר',
  לימונים: 'לימון',
  קישואים: 'קישוא',
  אבוקדואים: 'אבוקדו',
  בטטות: 'בטטה',
  טורטיות: 'טורטיה',
  חלות: 'חלה',
  פיתות: 'פיתה',
  לאפות: 'לאפה',
  בירות: 'בירה',
  חסות: 'חסה',
  מנגואים: 'מנגו',
  קיווים: 'קיווי',
  אשכוליות: 'אשכולית',
};

/**
 * Words that take a complement ("מיץ לימון", "שמן קנולה"): a dictionary-based split never
 * separates one of these from the word after it.
 */
export const CONSTRUCT_HEADS = new Set([
  'מיץ',
  'רסק',
  'שמן',
  'קמח',
  'אבקת',
  'גבינת',
  'ממרח',
  'חטיף',
  'חטיפי',
  'מעדן',
  'ריבת',
  'משקה',
  'רוטב',
  'עוגת',
  'דגני',
  'מרק',
  'אוכל',
  'מזון',
  'סבון',
  'נייר',
  'תה',
  'קפה',
  'שקיות',
  'סלט',
  'נוזל',
  'מי',
  'פילה',
  'חזה',
  'מגבות',
  'משחת',
  'מברשת',
  'קרם',
  "ג'ל",
  'ספריי',
  'חומץ',
  'פירורי',
  'אבקה',
  'דג',
]);

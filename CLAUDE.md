# CLAUDE.md — פתק (Petek)

אפליקציית רשימת קניות משפחתית, משותפת ובזמן אמת, שנראית כמו פתק נייר בכתב יד. האתר (PWA) ואפליקציית האנדרואיד (Capacitor) נבנים מאותו קוד.
התוכנית המלאה והסטטוס של כל שלב נמצאים ב-`PLAN.md`.

## כללי עבודה עם המשתמש
- **לדבר בעברית.** קוד, שמות משתנים ו-commits כותבים באנגלית. כל טקסט שמוצג למשתמש כתוב בעברית.
- עובדים בשלבים לפי `PLAN.md`. בסוף כל שלב: lint, typecheck, בדיקות, build, הרצה ובדיקה חזותית (צילום מסך עם Playwright), תיקון, commit, push, ואז **עצירה לאישור** לפני השלב הבא.
- כשצריך משהו מהמשתמש (חשבונות, מפתחות, Android Studio): לעצור ולתת הוראות מדויקות צעד-אחר-צעד.
- ענף פיתוח: `ccr-feef404e-1murwm`. לא לפתוח PR בלי בקשה מפורשת.

## עיקרי האפיון
- **משתמשים:** התחברות עם Google או קישור קסם. כל משתמש שייך ל**בית אחד בלבד**, ומצטרפים אליו בקישור או בקוד. לכל משתמש צבע דיו משלו, וכל פריט נכתב בצבע של מי שהוסיף אותו.
- **רשימות:** כמה רשימות (סופר, פארם, שוק), והרשימה הראשית היא ברירת המחדל.
- **פריט:** שם + כמות + יחידה (`יח'`, `ק"ג`, `גרם`, `ליטר`, `חבילה`, `מגש`). שינוי כמות ב-+/- או בלחיצה על הכמות.
- **מחלקות (בסדר ברירת המחדל):** ירקות ופירות, מוצרי חלב, בשר ועוף, דגים, מאפים ולחם, יבשים, שימורים, קפואים, משקאות, חטיפים ומתוקים, ניקיון, היגיינה ופארם, תינוקות, חיות מחמד, אחר. המחלקה מזוהה אוטומטית ממילון, ותיקון ידני נזכר לפעם הבאה. אפשר לקפל מחלקות ולשנות את סדרן.
- **מצבי פריט:** `toBuy` (כתב רגיל), `bought` (קו עט מונפש, הפריט יורד לתחתית המחלקה, הקשה נוספת מבטלת), `missing` (החלקה או לחיצה ארוכה: דיו אדום וסימון בכתב יד. עובר אוטומטית לפתק הבא בסיום קנייה).
- **מיזוג כפילויות:** אם המוצר כבר ברשימה, מציעים להגדיל כמות במקום להוסיף שורה.
- **מנתח עברית (לב האפליקציה):** משפט חופשי מתפרק לשורות של מוצר + כמות + יחידה. מבין מספרים במילים בזכר ובנקבה (עד עשרים), חצי, קילו וחצי, זוג וספרות. מפרידים: "ו", פסיק, "גם", "ועוד". ממיר ליחיד ("מלפפונים" → מלפפון, "עגבניות" נשאר). אותו מנתח משמש לקול ולהקלדה. שכבה שנייה: Claude דרך Edge Function, רק במקרים עמומים ורק כשיש רשת. תמיד מוצג מסך אישור לפני ההוספה.
- **קול:** Web Speech API (`he-IL`) באתר, ופלאגין נייטיבי באנדרואיד.
- **עוד:** מוצרים קבועים (כוכבית), ארכיון פתקים, השלמה אוטומטית, הצעות חכמות לפי תדירות קנייה, מצב קנייה (המסך דולק, מונה "נשארו 7", presence "אמא בסופר עכשיו 🛒"), מצב לילה (נייר קרפט כהה), רטט באנדרואיד. Push נדחה לשלב אחרון ואופציונלי.
- **אופליין מלא:** כל שינוי נשמר מקומית ומסתנכרן בלי איבוד נתונים ובלי כפילויות.
- **עיצוב:** נייר פתקים עם טקסטורה, שורות כחולות דהויות, קו שוליים אדום **מימין**, סלוטייפ חצי שקוף, הטיה קלה וצל. פונט כתב יד עברי, ופונט קריא למספרים. אנימציות: משיכת עט, כתיבה אות-אחר-אות, קריעת דף.

## טכנולוגיות
React 19 + TypeScript (strict) + Vite · CSS Modules + משתני CSS · Zustand · Dexie (IndexedDB) · vite-plugin-pwa · Supabase (Auth, Postgres+RLS, Realtime, Edge Functions) · Claude Haiku (Edge Function) · Capacitor (Android) · Vitest + Testing Library · Playwright · ESLint + Prettier · zod.

## מבנה הפרויקט (יעד)
```
src/
  app/              App, routes, providers, layout
  components/
    paper/          PaperSheet, Tape, RuledLines, Handwriting primitives
    list/           ItemRow, DepartmentSection, QuantityControl, PenStrike
    voice/          MicButton, ConfirmSheet
    common/         Button, Sheet, Snackbar, EmptyState
  features/         list, voice, household, history, shopping, settings (screens + hooks)
  lib/
    parser/         Hebrew parser: normalize, numbers, units, split, singularize, dictionary, index
    departments/    department enum, default order, product→department dictionary
    db/             Dexie schema and repositories (the only place that touches IndexedDB)
    sync/           outbox, push/pull, realtime, conflict resolution
    supabase/       client and generated types
    platform/       web/native adapters: speech, haptics, wakeLock, share
  store/            Zustand stores (UI state only)
  strings/he.ts     all user-facing strings
  styles/           tokens.css, paper.css, fonts.css, themes (light / kraft-night)
  assets/fonts/     self-hosted fonts (for offline use)
supabase/
  migrations/       SQL + RLS
  functions/        parse-items (later: notify)
tests/e2e/          Playwright
android/            created by Capacitor (stage 8)
```

## פקודות
```bash
npm install
npm run dev          # dev server (Vite)
npm run build        # typecheck + production build
npm run preview      # serve the build (for PWA/offline testing)
npm run lint         # ESLint
npm run typecheck    # tsc --noEmit
npm run format       # Prettier
npm test             # Vitest (run once)
npm run test:watch
npm run e2e          # Playwright: build + preview + smoke tests (mobile & desktop)
node scripts/generate-icons.mjs   # re-render PWA PNG icons from public/icon.svg
# Stage 5 onwards:
npx supabase start | npx supabase db reset | npx supabase functions serve
# Stage 8 onwards:
npm run build && npx cap sync android && npx cap open android
```
> לעדכן את הקובץ הזה כשנוספות פקודות או שהמבנה משתנה.

## עיצוב: החלטות שננעלו בשלב 1
- פונטים (OFL, דרך `@fontsource`, ב-`src/styles/fonts.css`): **Gveret Levin** לכתב יד, **Playpen Sans Hebrew** למספרים, **Rubik** לטקסט UI ול"כתב קריא".
- כל הצבעים והמידות ב-`src/styles/tokens.css`. כל שורה בפתק בגובה `--line` בדיוק, כדי שהכתב יישב על השורות.
- כמות: המספר תמיד ב-`<bdi dir="ltr">`, אחרת "1½" מוצג כ-"½1" בתוך RTL (יש בדיקת e2e לזה).
- Playwright מקומי מוצמד לגרסה 1.63.0, כדי להתאים לדפדפן המותקן בסביבה. לא לשדרג בנפרד.

## כללי קוד
- **TypeScript strict.** אסור `any` (רק `unknown` עם צמצום טיפוס), ואסור `@ts-ignore`. נתונים מבחוץ (Supabase, AI, תשובות רשת) עוברים ולידציה ב-zod.
- **רכיבים קטנים**, אחד לקובץ. לוגיקה מחוץ ל-JSX, ב-hooks ובפונקציות טהורות ב-`lib/`.
- **המנתח (`lib/parser`) הוא TypeScript טהור:** בלי React, בלי DOM ובלי רשת. כל שינוי בו מלווה בבדיקה. אסור להוריד את מספר הבדיקות מתחת ל-30 משפטים.
- **גישה לנתונים** רק דרך `lib/db` (repositories). רכיבים לא ניגשים ישירות ל-Dexie או ל-Supabase. כל כתיבה עוברת דרך שכבה שמעדכנת גם את ה-outbox.
- **מזהים:** `crypto.randomUUID()` בצד הלקוח, וכל פעולה מול השרת אידמפוטנטית.
- **פלטפורמה:** אין קריאה ישירה ל-API של Capacitor או של הדפדפן מתוך רכיבים, רק דרך `lib/platform`.
- **RTL:** רק תכונות CSS לוגיות (`margin-inline-start`, `inset-inline-end`, `text-align: start`). אסור `left`/`right` מלבד מקרים מוצדקים עם הערה. מחוות ואנימציות מתחשבות בכיוון. מספרים, יחידות ומותגים באנגלית עטופים ב-`<bdi>` או ב-`unicode-bidi: isolate`.
- **טקסטים:** כל מחרוזת למשתמש נמצאת ב-`src/strings/he.ts`, בלי מחרוזות קשיחות בתוך JSX.
- **נגישות:** מטרות לחיצה של 48px לפחות, תוויות ARIA בעברית, ניגודיות AA בשני המצבים, תמיכה ב-`prefers-reduced-motion` ובהגדלת טקסט.
- **סודות:** אף פעם לא בקוד. משתני `VITE_*` הם ציבוריים בלבד (Supabase URL ו-anon key). מפתח Anthropic נשמר רק ב-Supabase secrets. כל משתנה חדש מתועד ב-`.env.example`.
- **Commits:** באנגלית, בצורה `stage N: <what>` או `fix: ...`. לא לבצע commit לקבצי `.env`.

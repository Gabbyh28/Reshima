# CLAUDE.md — רשימה (Reshima; earlier called פתק / Petek)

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
- **מצבי פריט:** `toBuy` (כתב רגיל), `bought` (קו עט מונפש, הפריט יורד לתחתית המחלקה, הקשה נוספת מבטלת), `missing` (החלקה ימינה או לחיצה ארוכה: דיו אדום וסימון בכתב יד. עובר אוטומטית לפתק הבא בסיום קנייה).
- **מחיקה:** החלקה שמאלה (עם "ביטול" ב-snackbar), או ממסך העריכה (הקשה על הכמות). כיווני ההחלקה פיזיים בכוונה, כמו בכל טלפון.
- **תפריט** (כפתור "תפריט" בכותרת): הדפסה, סידור המחלקות, ובמצב מסונכרן גם המשפחה ויציאה מהחשבון (עם אישור, ואזהרה אם יש שינויים שלא נשלחו).
- **הדפסה:** כל רשימה בדף A4 לבן אחד (הצפיפות ומספר העמודות לפי האורך, `printDensity`), כותרת לכל מחלקה, משבצת לסימון ליד כל מוצר, ושורות ריקות בסוף. בוחרים רשימות, ואם להדפיס גם מה שנקנה.
- **מיזוג כפילויות:** אם המוצר כבר ברשימה, מציעים להגדיל כמות במקום להוסיף שורה.
- **מנתח עברית (לב האפליקציה):** משפט חופשי מתפרק לשורות של מוצר + כמות + יחידה. מבין מספרים במילים בזכר ובנקבה (עד עשרים), חצי, קילו וחצי, זוג וספרות. מפרידים: "ו", פסיק, "גם", "ועוד". ממיר ליחיד ("מלפפונים" → מלפפון, "עגבניות" נשאר). אותו מנתח משמש לקול ולהקלדה. שכבה שנייה: Claude דרך Edge Function, רק במקרים עמומים ורק כשיש רשת. תמיד מוצג מסך אישור לפני ההוספה.
- **קול:** Web Speech API (`he-IL`) באתר, ופלאגין נייטיבי באנדרואיד.
- **עוד:** מוצרים קבועים (כוכבית), ארכיון פתקים, השלמה אוטומטית, הצעות חכמות לפי תדירות קנייה, מצב קנייה (המסך דולק, מונה "נשארו 7", presence "אמא בסופר עכשיו 🛒"), מצב לילה (נייר קרפט כהה), רטט באנדרואיד. Push נדחה לשלב אחרון ואופציונלי.
- **אופליין מלא:** כל שינוי נשמר מקומית ומסתנכרן בלי איבוד נתונים ובלי כפילויות.
- **ערכות עיצוב:** ערכות נייר (קלאסי, מחברת משבצות, פתק צהוב, קרפט לילה, לוח גיר), חמש ערכות "שטוחות" עם פריסה משלהן (מדף בסופר, קבלה, שקט ונוח, ושתיים עם איורי Higgsfield ב-`public/designs/`: שוק בערב, וחלון לים, שבה האיור ממלא את המסך מאחורי רשימה על זכוכית חלבית), ו"אוטומטי" (קלאסי ביום, קרפט במצב כהה). הגדרות: ערכה, גודל טקסט, כתב קריא, שם ודיו.
- **מצב קנייה:** "אני בסופר 🛒": המסך דולק, מה שנקנה מתקפל, מונה גדול, presence. "סיימתי" ← סיכום ← תלישת דף ← ארכיון.
- **עיצוב:** נייר פתקים עם טקסטורה, שורות כחולות דהויות, קו שוליים אדום **מימין**, סלוטייפ חצי שקוף, הטיה קלה וצל. פונט כתב יד עברי, ופונט קריא למספרים. אנימציות: משיכת עט, כתיבה אות-אחר-אות, קריעת דף.

## טכנולוגיות
React 19 + TypeScript (strict) + Vite · CSS Modules + משתני CSS · Zustand · Dexie (IndexedDB) · vite-plugin-pwa · Supabase (Auth, Postgres+RLS, Realtime, Edge Functions) · Claude Haiku (Edge Function) · Capacitor (Android) · Vitest + Testing Library · Playwright · ESLint + Prettier · zod.

## מבנה הפרויקט
```
src/
  app/              App (local-only NoteApp, or lazy-loaded Supabase services + AccountGate), NoteApp,
                    useAppearance (applies theme + reading settings)
  components/       presentational, reusable
    paper/          PaperSheet, Tape
    list/           ItemRow (gestures, animations), DepartmentSection, PenStrike, QuantityInput, UnitPicker
    common/         Sheet (native <dialog>), Snackbar, HandText (digits in the number font)
  features/         screens + their hooks
    list/           ListScreen, ListHeader (tabs), Composer (live parse preview), ItemEditor,
                    DepartmentOrderSheet (lazy), NewListSheet, MenuSheet, EmptyNote, useListData, useItemActions,
                    OfflineSheet + useBackOnlineNotice (the calm "no network" chip, "הרשת חזרה ✓")
    recap/          RecapSheet ("סיכום השנה": cards from the archive, year switch, share to WhatsApp)
    share/          ShareListSheet (the list as a WhatsApp message: wa.me, system share, copy)
    print/          PrintSheet (choose lists), PrintView (portal outside #root, shown only in @media print)
    staples/        StaplesSheet (add every starred product missing from the list)
    suggest/        SuggestionNote (the yellow slip: yes / not now / don't suggest)
    archive/        FinishSheet (trip summary), useFinishTrip (tear → archive), ArchiveSheet (old notes)
    settings/       SettingsSheet (theme, text size, readable font, name + ink)
    account/        useAccount (signedOut → profile → household → ready), useSync (engine + realtime + presence),
                    AccountGate, SignInScreen, ProfileScreen (name + InkPicker), HouseholdScreen, FamilySheet
    add/            ConfirmItemsSheet ("מה הבנתי", shared by typing and voice), VoiceInput (mic + listening
                    sheet), useVoiceCapture
  hooks/            generic hooks (useItemGestures)
  lib/              pure TypeScript, no React
    text/           normalizeName / cleanName
    departments/    ids and default order, dictionary, classifyProduct
    list/           grouping, quantity steps and parsing, formatting, print pages, shareText (chat message)
    db/             Dexie schema + repositories (items, lists, settings, memory, trips) + outbox: the ONLY code
                    that touches IndexedDB
    platform/       web/native adapters: native (isNative), haptics, speech/ (web + native), invite (/join/CODE),
                    deepLinks (sign-in returns to /auth/app: App Link, else a web hand-off page with an intent:// link), backButton, share, print,
                    wakeLock, appearance (theme vars + status bar), motion (reduced motion)
    theme/          themes (all colors, per theme), contrast (WCAG), text sizes
    recap/          yearRecap (pure: a year of trips → top products, weekday, month, people, elusive)
    suggest/        pure: purchases (record/undo/merge), autocomplete (frecency), due (median interval ×1.3),
                    staples
    ai/             refine.ts: the AI second opinion (Edge Function call, zod validation, timeout, local fallback)
    parser/         Hebrew free-text parser (see below)
    sync/           backend-agnostic: rows (zod + mappers), push, merge, pull, adopt, SyncEngine; Remote interface
    supabase/       the only supabase-js code: config (no supabase-js), client, remote, realtime, account,
                    services; database.types.ts is generated (npm run db:types)
  store/            Zustand: ui.ts (open sheet, snackbar), sync.ts (status, pending, online)
  strings/he.ts     all user-facing strings
  styles/           tokens.css, fonts.css, global.css (incl. shared .btn classes)
  test/             vitest setup (fake-indexeddb, <dialog> polyfill), resetDb, FakeRecognition, FakeServer
tests/e2e/          Playwright, local-only mode
tests/e2e-sync/     Playwright, two phones against the local Supabase (magic links read from Mailpit)
supabase/functions/ parse-items/ (Deno entry, deno.json import map), _shared/ (pure cores + their Vitest tests,
                    type-checked by tsconfig.edge.json)
supabase/migrations/ schema, RLS, RPCs, triggers, realtime publication
supabase/tests/     RLS/RPC tests against the local stack (npm run test:db; skipped when it is down)
android/            Capacitor project (committed). keystore/petek.jks.enc = encrypted release key
.github/workflows/  android.yml: builds + signs the APK in CI, publishes the "android-latest" release
scripts/            generate-icons.mjs (PWA), generate-android-assets.mjs (launcher icons, splash)
```

## המנתח (`src/lib/parser`)
`parseItems(text) → { items: ParsedItem[], needsReview }`, טהור וסינכרוני (פחות מ-1ms למשפט).
- `tokenize.ts`: פיצול לקטעים במפרידים קשים (פסיק, נקודה שאינה עשרונית, שורה חדשה, +), ואחר כך טוקנים: number / unit / fraction / separator / word. כאן מוחלט אם "ו" בתחילת מילה היא "וגם" או חלק מהמילה.
- `numbers.ts`: מספרים במילים ובספרות (1–999, זכר/נקבה/סמיכות, "וחצי").
- `assemble.ts`: מכונת מצבים שבונה פריטים. כאן ממוקמים סגנון prefix/postfix, פיצול לפי מילון, וחישוב ה-confidence.
- `pasted.ts`: `cleanPastedText` מנקה רשימה שהועתקה מצ'אט (שעה ושם שולח של וואטסאפ, תבליטים, מספור עוקב, שורות כותרת שמסתיימות בנקודתיים). שדה ההוספה הוא textarea בשורה אחת (ולא input, שמוחק ירידות שורה), כי הדבקה מהמקלדת באנדרואיד לא מגיעה כאירוע paste. טקסט עם כמה שורות הולך ישר למסך האישור, ו-Enter מוסיף. הודעת השיתוף (`shareText`) בנויה כך שהדבקה שלה בחזרה מחזירה את אותם פריטים, ויש בדיקה לזה.
- `lexicon.ts`: כל רשימות המילים. מקרה חדש מתחילים בהוספת משפט לטבלה ב-`parser.test.ts`, ורק אחר כך מתקנים.
- `REVIEW_THRESHOLD` (0.6): מתחת לסף, הפריט נשלח למסך האישור, וגם לשכבת ה-AI (`lib/ai/refine.ts`) כשיש רשת ו-Supabase מוגדר.

## קול ו-AI
- רכיבים לא נוגעים ב-`SpeechRecognition`, רק ב-`speech` מ-`lib/platform/speech`. בבדיקות מציבים `FakeRecognition` (`src/test/fakeSpeech.ts`) על `window.SpeechRecognition`. ב-e2e מזריקים מחלקה מזויפת ב-`addInitScript`, גם ל-`SpeechRecognition` וגם ל-`webkitSpeechRecognition`, כי ל-Chromium יש מימוש אמיתי.
- ה-Edge Function לא סומכת על המודל: הפלט עובר zod ו-`cleanItems` בשרת, ועוד ולידציה ב-zod בלקוח. המחלקה מהמילון שלנו גוברת על ניחוש המודל.
- מזהי יחידות ומחלקות משוכפלים ב-`_shared/parse-items-core.ts` (Deno לא מייבא מ-`src`), ובדיקה מוודאת שהם זהים.

## דפוסים שכדאי להכיר
- **נתונים:** הקומפוננטות קוראות דרך `useLiveQuery` (ב-`features/*/use*.ts`) וכותבות רק דרך repositories ב-`lib/db`. ה-UI מתעדכן לבד אחרי כל כתיבה.
- **הגדרות:** טבלת key/value אחת. כל מפתח, הטיפוס שלו וברירת המחדל מוגדרים ב-`Settings` / `DEFAULT_SETTINGS` (`lib/db/settings.ts`).
- **אנימציה רק על שינוי:** שורה מזהה שינוי סטטוס בעזרת state של "הסטטוס הקודם", לא ב-ref, כדי לא לשבור את כללי ה-lint של react-hooks. מכיוון שסידור מחדש מזיז אלמנטים ב-DOM ומפעיל מחדש אנימציות CSS, אנימציה חד-פעמית נכבית ב-`onAnimationEnd`.
- **סנכרון:** Dexie הוא מקור האמת. כל כתיבה ב-`lib/db` מוסיפה פעולה ל-`outbox` באותה טרנזקציה (רק כשיש בית). כמות משתנה תמיד כ-delta (`addToQuantity` ← `increment_qty`), לא כערך מוחלט. שורות מהשרת עוברות `mergeRows`, ששומר על שינויים מקומיים שעוד לא נדחפו. טבלה או עמודה חדשה: migration, אחר כך `npm run db:types`, ואז schema ב-`sync/rows.ts`.
- **זיכרון מוצרים** (`ProductMemory`, לפי שם מנורמל): מחלקה, יחידה, תדירות, קבוע, קניות, השתקת הצעות. כותבים רק דרך `updateMemory` ב-`lib/db/items.ts` (בתוך טרנזקציה עם `productMemory` ו-`outbox`). כל השאר LWW, אבל `purchases` מתאחד בין טלפונים.
- **השרת לא סומך על הלקוח:** `updated_at`, `added_by` ו-`household_id` נקבעים בטריגרים. בית, הזמנה והצטרפות רק דרך RPC.
- **אבטחה** (`*_security.sql`): `added_by` חייב להיות חבר בבית, ואחרת הוא הופך למי שקרא. פריט חייב להיות ברשימה של אותו בית. `join_household` מחזיר null על קוד שגוי (כדי שהניסיון יירשם ולא יבוטל ב-rollback), ואחרי 10 ניסיונות בשעה מחזיר `PT429`. ה-Edge Function משרתת רק משתמש מחובר: `checkQuota` קורא ל-`use_ai_quota` עם הטוקן שלו (עד 60 בשעה), והלקוח מעביר את הטוקן דרך `setAiAccessToken`. ב-`vercel.json` יש CSP: שירות חיצוני חדש צריך להיכנס ל-`connect-src`. באנדרואיד `allowBackup="false"`.
- **Sheet פותח Sheet:** פשוט קוראים ל-`openSheet` עם הסוג החדש. `Sheet` מדווח `onClose` רק על סגירה של המשתמש, ולא על סגירה בגלל ש-`open` הפך ל-false.
- **ביקורת מסכים** (`tests/e2e/audit.spec.ts`, חלק מ-`npm run e2e`): עוברת על כל המסכים ב-6 צירופים של ערכה וגודל טקסט. היא נכשלת על גלילה הצידה, על כפתור קטן מ-44px ועל שגיאה בקונסול, ושומרת צילומי מסך. רכיב חדש מקבל `min-block-size: var(--tap)`.
- **שורה בפתק:** שם ארוך נשבר לשתי שורות. כל שורת טקסט בגובה `--line` בדיוק, ולכן השורה נשארת על הקווים. בודקים עם `offsetHeight`, כי הדף מוטה ב-0.5° וה-bounding box מוגדל.
- **עדכון גרסה:** ה-service worker במצב `prompt`. גרסה חדשה מוחלת כשהאפליקציה יוצאת מהמסך (`main.tsx`), ולא באמצע הקלדה. `/auth/*` לא מוגש מה-cache.
- **בדיקות:** ה-`.env` לא משפיע על הבדיקות (vitest ו-`npm run e2e` מאפסים את משתני Supabase). `resetDb()` ב-`beforeEach`. Testing Library מנרמל רווחים (גם nbsp), ולכן מחפשים טקסט עם רווח רגיל.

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
npx deno check supabase/functions/parse-items/index.ts   # type-check the Deno entry (optional)
# Supabase (needs Docker; if the daemon is not running: `dockerd &`):
npx supabase start -x studio,imgproxy,vector,logflare,supavisor,edge-runtime   # API :54321, Mailpit :54324
npx supabase db reset   # re-apply migrations
npm run test:db         # RLS/RPC tests against the local stack
npm run e2e:sync        # two-phone sync e2e against the local stack
npm run db:types        # regenerate src/lib/supabase/database.types.ts after a migration
# Android (no Android Studio needed: CI builds the APK on every push → release "android-latest"):
npm run android:sync     # build + copy into android/ (Capacitor CLI needs Node 24:
                         #   npx -y -p node@24 -- node node_modules/@capacitor/cli/bin/capacitor sync android)
npm run android:assets   # re-render launcher icons + splash from public/icon.svg
```
> לעדכן את הקובץ הזה כשנוספות פקודות או שהמבנה משתנה.

## עיצוב: החלטות שננעלו בשלב 1
- פונטים (OFL, דרך `@fontsource`, ב-`src/styles/fonts.css`): **Gveret Levin** לכתב יד, **Playpen Sans Hebrew** למספרים, **Rubik** לטקסט UI ול"כתב קריא".
- הצבעים של כל ערכה מוגדרים ב-`lib/theme/themes.ts`, ו-`applyTheme` מציב אותם כמשתני CSS על `<html>` (גם `data-theme`, `data-pattern`, `data-margin`, `data-tape`). `tokens.css` מחזיק את ערכי הקלאסי לצביעה הראשונה ואת המידות. ב-CSS משתמשים רק במשתנים (`--hairline`, `--tint-*`, `rgb(var(--shadow-rgb) / a)`), ובלי צבעים קשיחים. צבע חדש מוסיפים ל-`ThemeColors` בכל הערכות, והבדיקה מוודאת ניגודיות.
- **ערכות שטוחות** (`flat: true`, `data-flat` על `<html>`): לכל אחת פונטים, גובה שורה ו-`handScale` משלה (`ThemeType`). עיגול סימון בתחילת כל שורה, בצבע הדיו של מי שכתב. העיצוב של כל ערכה נמצא בתוך ה-CSS של כל רכיב, תחת `:global(:root[data-theme='...'])`.
- **גדלים:** גודל של טקסט בכתב יד נכתב כ-`calc(Xrem * var(--hand-scale))`. ה-scale הוא 1 לכתב יד, וקטן יותר לפונט דפוס (ערכה שטוחה או "כתב קריא"). כותרות מקבלות `--font-heading`. צבע של כפתורים וקישורים הוא `--accent`, ולא אחד מצבעי הדיו של המשפחה.
- **שם האפליקציה:** "רשימה" (`he.appName`, manifest, Capacitor, `strings.xml`). ה-appId נשאר `app.petek.family`, כי שינוי שלו מתקין אפליקציה חדשה, וגם החבילה, ה-scheme וה-keystore נשארים. המילה "פתק" בטקסטים מתייחסת לדף הרשימה.
- **תמונות של ערכה** ב-`public/designs/*.webp` (נכנסות ל-precache). איור חדש: מייצרים ב-Higgsfield, ממירים ל-webp עם PIL (quality 72), ומוסיפים גרסה קטנה לתצוגה המקדימה בהגדרות.
- המידות ב-`src/styles/tokens.css`. כל שורה בפתק בגובה `--line` בדיוק, כדי שהכתב יישב על השורות.
- כמות: המספר תמיד ב-`<bdi dir="ltr">`, אחרת "1½" מוצג כ-"½1" בתוך RTL (יש בדיקת e2e לזה).
- Playwright מקומי מוצמד לגרסה 1.63.0, כדי להתאים לדפדפן המותקן בסביבה. לא לשדרג בנפרד.

## כללי קוד
- **TypeScript strict.** אסור `any` (רק `unknown` עם צמצום טיפוס), ואסור `@ts-ignore`. נתונים מבחוץ (Supabase, AI, תשובות רשת) עוברים ולידציה ב-zod.
- **רכיבים קטנים**, אחד לקובץ. לוגיקה מחוץ ל-JSX, ב-hooks ובפונקציות טהורות ב-`lib/`.
- **המנתח (`lib/parser`) הוא TypeScript טהור:** בלי React, בלי DOM ובלי רשת. כל שינוי בו מלווה בבדיקה. אסור להוריד את מספר הבדיקות מתחת ל-30 משפטים.
- **גישה לנתונים** רק דרך `lib/db` (repositories). רכיבים לא ניגשים ישירות ל-Dexie או ל-Supabase. כל כתיבה עוברת דרך שכבה שמעדכנת גם את ה-outbox.
- **מזהים:** `crypto.randomUUID()` בצד הלקוח, וכל פעולה מול השרת אידמפוטנטית.
- **פלטפורמה:** אין קריאה ישירה ל-API של Capacitor או של הדפדפן מתוך רכיבים, רק דרך `lib/platform`. כל adapter בודק `isNative()` ובוחר מימוש. קישורים שמשתפים עם אחרים נבנים מ-`publicOrigin()` (`VITE_PUBLIC_URL`), כי בתוך האפליקציה הכתובת היא localhost.
- **Android:** קוד נייטיבי משלנו נמצא ב-`android/app/src/main/java/app/petek/family/`: `PrintPlugin` (הדפסה דרך PrintManager, כי `window.print` לא עובד ב-WebView) ו-`AudioPlugin` (מנמיך את צפצופי מזהה הדיבור בזמן האזנה ומחזיר את הווליום). רושמים אותם ב-`MainActivity`. אחרי שינוי ב-`AndroidManifest.xml` או ב-`build.gradle` אין דרך לבנות כאן (ה-SDK חסום). בודקים את ריצת ה-CI. הסוד היחיד הוא `ANDROID_KEYSTORE_PASSWORD` ב-GitHub. ה-keystore המפוענח לעולם לא נכנס ל-git.
- **RTL:** רק תכונות CSS לוגיות (`margin-inline-start`, `inset-inline-end`, `text-align: start`). אסור `left`/`right` מלבד מקרים מוצדקים עם הערה. מחוות ואנימציות מתחשבות בכיוון. מספרים, יחידות ומותגים באנגלית עטופים ב-`<bdi>` או ב-`unicode-bidi: isolate`.
- **טקסטים:** כל מחרוזת למשתמש נמצאת ב-`src/strings/he.ts`, בלי מחרוזות קשיחות בתוך JSX.
- **נגישות:** מטרות לחיצה של 48px לפחות, תוויות ARIA בעברית, ניגודיות AA בשני המצבים, תמיכה ב-`prefers-reduced-motion` ובהגדלת טקסט.
- **סודות:** אף פעם לא בקוד. משתני `VITE_*` הם ציבוריים בלבד (Supabase URL ו-anon key). מפתח Anthropic נשמר רק ב-Supabase secrets. כל משתנה חדש מתועד ב-`.env.example`.
- **Commits:** באנגלית, בצורה `stage N: <what>` או `fix: ...`. לא לבצע commit לקבצי `.env`.

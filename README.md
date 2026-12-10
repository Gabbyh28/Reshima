# פתק

רשימת קניות משפחתית, משותפת ובזמן אמת, שנראית כמו פתק נייר בכתב יד. האפליקציה עובדת באתר (PWA) ובאנדרואיד (Capacitor).

> בפיתוח: https://petek-omega.vercel.app · סטטוס ושלבים: [PLAN.md](PLAN.md). הוראות מלאות לפריסה יתווספו בשלב 9.

## הרצה מקומית

דרוש Node.js 22 ומעלה.

```bash
npm install
npm run dev        # http://localhost:5173
```

| פקודה | מה היא עושה |
|---|---|
| `npm run build` | בדיקת טיפוסים ובנייה לפרודקשן (כולל service worker) |
| `npm run preview` | הגשת הבנייה, לבדיקת PWA ואופליין |
| `npm test` | בדיקות יחידה ורכיבים (Vitest) |
| `npm run e2e` | בדיקות קצה-לקצה בדפדפן (Playwright), במצב מקומי |
| `npm run test:db` | בדיקות הרשאות (RLS) מול Supabase מקומי |
| `npm run e2e:sync` | שני טלפונים מול Supabase מקומי: הזמנה, זמן אמת, אופליין |
| `npm run db:types` | יצירה מחדש של טיפוסי הסכמה (`src/lib/supabase/database.types.ts`) |
| `npm run lint` / `npm run typecheck` / `npm run format` | איכות קוד |

![הפתק במובייל](docs/screenshots/stage2-list.png)

![מסך האישור](docs/screenshots/stage3-confirm.png)

![הוספה בקול](docs/screenshots/stage4-listening.png)

![המשפחה בפתק](docs/screenshots/stage5-family.png)

![דף מודפס](docs/screenshots/print-sample.png)

![הצעה חכמה וקבועים](docs/screenshots/stage6-suggestion.png)

| קלאסי | משבצות | פתק צהוב | קרפט לילה | לוח גיר |
|---|---|---|---|---|
| ![](docs/screenshots/stage7-theme-classic.png) | ![](docs/screenshots/stage7-theme-grid.png) | ![](docs/screenshots/stage7-theme-sticky.png) | ![](docs/screenshots/stage7-theme-kraft.png) | ![](docs/screenshots/stage7-theme-chalk.png) |

## הוספה בקול ושכבת ה-AI

- הקול משתמש ב-Web Speech API (עברית). הוא עובד ב-Chrome, ב-Edge וב-Safari, ודורש רשת והרשאת מיקרופון. בדפדפן שלא תומך מוצגת הודעה, ואפשר להקליד.
- משפטים שהמנתח המקומי לא בטוח בהם נשלחים ל-Claude דרך ה-Edge Function `parse-items`, ורק כשיש רשת. מפתח Anthropic נשמר רק ב-Supabase secrets (`supabase/functions/.env.example`), ולעולם לא בקוד או בלקוח. בלי Supabase מוגדר, האפליקציה עובדת עם המנתח המקומי בלבד.

## אפליקציית אנדרואיד

בכל push, GitHub Actions בונה APK חתום ומפרסם אותו ב-[release `android-latest`](../../releases/tag/android-latest). להתקנה: פותחים את הקישור בטלפון, מורידים את `petek.apk`, ומאשרים "התקנה ממקורות לא ידועים". גרסה חדשה מותקנת מעל הקודמת.

דרישה חד-פעמית: הסוד `ANDROID_KEYSTORE_PASSWORD` ב-Settings → Secrets and variables → Actions (ראו `android/keystore/README.md`). ב-Supabase צריך להוסיף את `app.petek.family://auth` לכתובות ההפניה.

## סנכרון משפחתי (Supabase)

בלי קובץ `.env` האפליקציה עובדת על המכשיר בלבד. כדי לשתף את הפתק:

1. מעתיקים את `.env.example` ל-`.env` וממלאים בו את ה-URL וה-anon key של הפרויקט (שניהם ציבוריים).
2. `npx supabase link --project-ref <ref>` ואז `npx supabase db push`, כדי ליצור את הטבלאות וההרשאות. אפשר גם להריץ את קובצי `supabase/migrations/*.sql` לפי הסדר ב-SQL Editor של Supabase.
3. ב-Supabase: Authentication → URL Configuration. ה-Site URL הוא כתובת האתר, ובכתובות ההפניה מוסיפים גם `http://localhost:5173`.
4. כניסה עם Google: יוצרים OAuth Client ב-Google Cloud עם ה-redirect `https://<ref>.supabase.co/auth/v1/callback`, ומפעילים את Google ב-Authentication → Providers.
5. שכבת ה-AI: `npx supabase secrets set ANTHROPIC_API_KEY=...` ואז `npx supabase functions deploy parse-items`.

### פיתוח מול Supabase מקומי

דרוש Docker.

```bash
npx supabase start          # Postgres, Auth, Realtime ו-Mailpit (http://127.0.0.1:54324)
npx supabase db reset       # מריץ מחדש את ה-migrations
npm run test:db && npm run e2e:sync
```

ב-`.env` לפיתוח מקומי שמים את `API URL` ואת `anon key` שהפקודה `npx supabase status` מדפיסה. מיילי הכניסה מגיעים ל-Mailpit.

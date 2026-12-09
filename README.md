# פתק

רשימת קניות משפחתית, משותפת ובזמן אמת, שנראית כמו פתק נייר בכתב יד. האפליקציה עובדת באתר (PWA) ובאנדרואיד (Capacitor).

> בפיתוח. סטטוס ושלבים: [PLAN.md](PLAN.md). הוראות מלאות לפריסה יתווספו בשלב 9.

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
| `npm run e2e` | בדיקות קצה-לקצה בדפדפן (Playwright) |
| `npm run lint` / `npm run typecheck` / `npm run format` | איכות קוד |

![הפתק במובייל](docs/screenshots/stage2-list.png)

![מסך האישור](docs/screenshots/stage3-confirm.png)

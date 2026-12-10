# חממת ים – חוגי הטכנולוגיה של מתנ״ס קריית ים

אתר בשלוש שפות (עברית, `/en`, `/ru`) עם אזור ניהול `/admin`, פניות, הרשמות לחוגים וימי הולדת.

## טכנולוגיה (כמו Parco וממלכת הילדים)
- **עמודים:** `netlify/functions/site.mjs` בונה כל עמוד בשרת מתוך התוכן (`netlify/lib/render.mjs`), כך שגוגל ותצוגת השיתוף ברשתות רואים את הכותרת, התיאור והתמונה של כל עמוד.
- **תוכן:** מסמך JSON אחד ב-Netlify Blobs (`hy-data` / `content`), עם היסטוריה של 30 השמירות האחרונות. עד השמירה הראשונה מוצג `data/seed.mjs`. ענף `dev` שומר נתונים נפרדים (`hy-data-dev`).
- **פניות:** `POST /api/contact` שומר ב-Blobs (`inquiries/…`) ושולח מייל אם Resend מוגדר.
- **תמונות שהועלו בניהול:** `hy-images`, מוגשות ב-`/img/<key>`.
- **טקסטים קבועים בשלוש השפות:** `netlify/lib/i18n.mjs`.
- **SEO:** כותרת ותיאור לכל עמוד ובכל שפה, canonical, hreflang, Open Graph ו-Twitter (תמונת החוג 1200×630), JSON-LD, `sitemap.xml`, `robots.txt`. אתר dev מסומן noindex.

## משתני סביבה ב-Netlify
| משתנה | חובה | מה |
|---|---|---|
| `ADMIN_PASSWORD` | כן | הסיסמה לניהול |
| `SESSION_SECRET` | מומלץ | מחרוזת אקראית לחתימת ההתחברות |
| `RESEND_API_KEY`, `NOTIFY_FROM` | לא | מייל על כל פנייה חדשה (הנמען: "מייל להתראות" בהגדרות בניהול, או `NOTIFY_TO`) |
| `ANTHROPIC_API_KEY` | לא | כפתור "תרגום בעזרת AI" בניהול |

## עבודה מקומית
```
npm install
ADMIN_PASSWORD=test npm run local     # http://localhost:8888 , ניהול: /admin/
npm test
node tools/export-static.mjs OUT      # צילום סטטי של כל העמודים לתצוגה מקדימה
```

## עבודה
כל השינויים נשמרים בענף `dev`. העלייה ל-`main` ולאוויר רק באישור. רשימת השינויים: `PENDING-CHANGES.md`.

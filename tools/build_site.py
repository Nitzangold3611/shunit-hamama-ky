"""Generate the static Shonit website (Hebrew, RTL) into the folder given as argv[1]."""
import sys, os, html

OUT = sys.argv[1]

LOGO = '''<svg width="{s}" height="{s}" viewBox="0 0 120 120" {aria}>
<rect width="120" height="120" rx="28" fill="#13294A"/>
<path d="M60 100 V40 M60 80 H44 L36 72 V50 M36 64 H27 M60 70 H74 L84 60 V42 M84 54 H96" fill="none" stroke="#14B8A6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M22 100 H98" stroke="#FF6B57" stroke-width="6" stroke-linecap="round"/>
<g fill="#13294A" stroke="#FF6B57" stroke-width="4"><circle cx="36" cy="45" r="5"/><circle cx="22" cy="64" r="5"/><circle cx="84" cy="37" r="5"/><circle cx="101" cy="54" r="5"/><circle cx="60" cy="35" r="5"/></g>
<g fill="#FFC53D"><rect x="42" y="17" width="7" height="7" rx="1"/><rect x="70" y="12" width="7" height="7" rx="1"/><rect x="92" y="20" width="6" height="6" rx="1"/><rect x="24" y="30" width="5" height="5" rx="1"/></g>
</svg>'''

ICONS = {
 'robot': '<rect x="9" y="14" width="30" height="24" rx="6"/><path d="M24 14 V7 M15 44 V38 M33 44 V38 M4 24 V30 M44 24 V30 M19 32 H29"/><circle cx="24" cy="6" r="2"/><circle cx="18" cy="25" r="2.5"/><circle cx="30" cy="25" r="2.5"/>',
 'cube': '<path d="M24 5 L41 14 V34 L24 43 L7 34 V14 Z M7 14 L24 23 L41 14 M24 23 V43"/>',
 'code': '<path d="M16 14 L6 24 L16 34 M32 14 L42 24 L32 34 M27 10 L21 38"/>',
 'shield': '<path d="M24 5 L40 11 V23 C40 33 33 40 24 43 C15 40 8 33 8 23 V11 Z"/><rect x="17" y="22" width="14" height="11" rx="2"/><path d="M20 22 V18 A4 4 0 0 1 28 18 V22"/>',
 'printer': '<rect x="6" y="8" width="36" height="12" rx="3"/><path d="M24 20 V26 M18 26 H30 L27 31 H21 Z M14 42 H34 M17 38 H31 M20 34 H28 M38 30 L44 36"/>',
 'chat': '<path d="M8 10 H40 A4 4 0 0 1 44 14 V30 A4 4 0 0 1 40 34 H22 L12 42 V34 H8 A4 4 0 0 1 4 30 V14 A4 4 0 0 1 8 10 Z M14 20 H34 M14 26 H28"/>',
 'party': '<path d="M8 42 L18 14 L34 30 Z M14 30 L22 34 M11 37 L16 39"/><path d="M28 10 V6 M36 16 H42 M34 10 L38 6 M40 26 L44 28"/>',
}
WA_ICON = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2z"/></svg>'
MAIL_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>'

def icon(name, bg, size=84, stroke='#FFFFFF', svg=48):
    return (f'<span class="ico" style="background:{bg};width:{size}px;height:{size}px;--glow:{bg}66">'
            f'<svg width="{svg}" height="{svg}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="{stroke}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg></span>')

CLUBS = [
 dict(slug='robotics', name='רובוטיקה', icon='robot', bg='#FF6B57', stroke='#FFFFFF',
      short='בונים רובוטים, מחברים חיישנים ומנועים ומתכנתים אותם לבצע משימות.',
      lead='בחוג הרובוטיקה הילדים בונים רובוטים מאפס, מחברים חיישנים ומנועים ומלמדים אותם לבצע משימות.',
      ages='יעודכן בקרוב', school='רובוטיקה',
      items=['בנייה של רובוטים ומנגנונים', 'תכנות התנהגות בעזרת חיישנים', 'משימות ואתגרים בעבודת צוות', 'פרויקט מסכם שמוצג ביום ההדגמות']),
 dict(slug='minecraft', name='מיינקראפט', icon='cube', bg='#14B8A6', stroke='#FFFFFF',
      short='בונים עולמות, פותרים אתגרים ולומדים חשיבה הנדסית בתוך המשחק.',
      lead='בחוג המיינקראפט המשחק הופך לכלי למידה: מתכננים, בונים עולמות שלמים ופותרים אתגרים הנדסיים.',
      ages='יעודכן בקרוב', school='מיינקראפט',
      items=['תכנון ובנייה של מבנים ועולמות', 'לוגיקה ומעגלים עם רדסטון', 'עבודה בצוות על פרויקט משותף', 'צעדים ראשונים בתכנות']),
 dict(slug='coding', name='תכנות', icon='code', bg='#3B82F6', stroke='#FFFFFF',
      short='מהמשחק הראשון ועד אפליקציה: לומדים לחשוב כמו מתכנתים.',
      lead='בחוג התכנות הילדים לומדים לחשוב כמו מתכנתים ובונים משחקים, אנימציות ופרויקטים שעובדים באמת.',
      ages='יעודכן בקרוב', school=None,
      items=['תכנות בלוקים למתחילים ומעבר לשפת קוד', 'בניית משחקים ואנימציות', 'פתרון בעיות וחשיבה לוגית', 'פרויקט אישי לכל ילד']),
 dict(slug='cyber-ai', name='סייבר ובינה מלאכותית', icon='shield', bg='#FFC53D', stroke='#0A1B33',
      short='מכירים את העולם הדיגיטלי מבפנים, ולומדים להשתמש בבינה מלאכותית בחוכמה.',
      lead='בחוג הסייבר והבינה המלאכותית הילדים מגלים איך העולם הדיגיטלי עובד, איך שומרים על עצמנו ברשת ואיך משתמשים בכלי בינה מלאכותית בחוכמה.',
      ages='כיתות ב׳–ו׳', school='סייבר',
      items=['גלישה בטוחה וזיהוי ניסיונות הונאה', 'סיסמאות, הצפנה ואתגרי סייבר', 'יצירה בעזרת כלי בינה מלאכותית', 'חשיבה ביקורתית על מה שרואים ברשת']),
 dict(slug='3d-wood', name='עיצוב בתלת־ממד וחיתוך עץ', icon='printer', bg='#14B8A6', stroke='#FFFFFF',
      short='מרעיון לחפץ אמיתי: מעצבים במחשב, מדפיסים בתלת־ממד וחותכים בעץ.',
      lead='בחוג העיצוב בתלת־ממד וחיתוך העץ רעיון הופך לחפץ אמיתי: מעצבים במחשב, מדפיסים במדפסת תלת־ממד וחותכים חלקים מעץ.',
      ages='יעודכן בקרוב', school=None,
      items=['עיצוב מודלים בתוכנת תלת־ממד', 'הדפסה במדפסת תלת־ממד', 'תכנון וחיתוך חלקים מעץ', 'כל ילד יוצא עם מוצרים שהכין בעצמו']),
 dict(slug='english', name='אנגלית מדוברת', icon='chat', bg='#A78BFA', stroke='#0A1B33', home=False,
      short='מדברים אנגלית בביטחון, דרך משחק, שיחה ופעילות.',
      lead='בחוג האנגלית המדוברת הילדים מתרגלים לדבר אנגלית בביטחון, בקבוצה קטנה ובאווירה של משחק, בלי לחץ של מבחנים.',
      ages='כיתות א׳–ב׳ ומעלה (לפי בית הספר)', school='אנגלית מדוברת',
      items=['שיחה באנגלית דרך משחקים ושירים', 'אוצר מילים לחיי היום־יום', 'הבנת הנשמע וביטוי בעל פה', 'ביטחון לדבר מול הקבוצה']),
]

# Clubs that run inside schools (from the handwritten list, 2026-12-10)
SCHOOL_CLUB_TYPES = {
  'רובוטיקה': dict(icon='robot', bg='#FF6B57', stroke='#FFFFFF', page='robotics'),
  'מיינקראפט': dict(icon='cube', bg='#14B8A6', stroke='#FFFFFF', page='minecraft'),
  'סייבר': dict(icon='shield', bg='#FFC53D', stroke='#0A1B33', page='cyber-ai'),
  'אנגלית מדוברת': dict(icon='chat', bg='#A78BFA', stroke='#0A1B33', page='english'),
}
DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳']
SCHOOL_CLUBS = [
  # school, club, day, time, note
  ('סביונים', 'רובוטיקה', 'א׳', '', ''),
  ('סביונים', 'אנגלית מדוברת', 'ג׳', '', 'לכיתות א׳–ב׳'),
  ('עלומים', 'רובוטיקה', 'א׳', '', ''),
  ('עלומים', 'אנגלית מדוברת', 'ב׳', '', ''),
  ('עלומים', 'מיינקראפט', 'ג׳', '', ''),
  ('גלים', 'רובוטיקה', 'ב׳', '', '2 קבוצות'),
  ('גלים', 'אנגלית מדוברת', 'ג׳', '', ''),
  ('גלים', 'סייבר', 'ד׳', '13:45–14:30', ''),
  ('אורים', 'סייבר', 'א׳', '12:45', ''),
  ('אורים', 'אנגלית מדוברת', 'ג׳', '', '2 קבוצות'),
  ('אורים', 'רובוטיקה', 'ד׳', '13:30', ''),
  ('אמירים', 'אנגלית מדוברת', 'ה׳', '', ''),
]

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;800&family=Assistant:wght@400;600;700&display=swap" rel="stylesheet">'

def head(title, search, root):
    return f'''<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="claude:search" content="{html.escape(search)}">
<link rel="icon" type="image/png" href="{root}assets/favicon.png">
<meta name="description" content="{html.escape(search)}">
{FONTS}
<link rel="stylesheet" href="{root}assets/style.css">
</head>'''

def header(root, current):
    links = [('index.html', 'ראשי', 'home'), ('index.html#clubs', 'החוגים', 'clubs'), ('schools.html', 'בבתי הספר', 'schools'), ('events.html', 'אירועים בחממה', 'events'), ('#contact', 'צרו קשר', 'contact')]
    nav = ''.join(f'<a href="{(root + h) if not h.startswith("#") else h}"{" aria-current=page" if k == current else ""}>{t}</a>' for h, t, k in links)
    return f'''<header class="top"><div class="wrap">
<a class="brand" href="{root}index.html"><img class="logo" src="{root}assets/logo-hamama.png" alt="" width="60" height="61"><span><b>חממת ים</b><small>חוגי טכנולוגיה · מתנ״ס קריית ים</small></span></a>
<nav class="nav" aria-label="ניווט ראשי">{nav}</nav>
</div></header>'''

def contact(club, title, intro, select=False, events=False):
    if select:
        opts = ''.join(f'<option>{c["name"]}</option>' for c in CLUBS)
        club_field = f'<label>במה אתם מתעניינים?<select name="club"><option>כללי</option>{opts}<option>השכרה לאירוע</option></select></label>'
    else:
        club_field = f'<input type="hidden" name="club" value="{club}">'
    # every form carries the same field names so Netlify Forms keeps all of them
    third = ('<input type="hidden" name="age" value=""><label>פרטי האירוע <span>(סוג, תאריך משוער, מספר משתתפים)</span><input name="details" autocomplete="off"></label>' if events
             else '<input type="hidden" name="details" value=""><label>גיל הילד/ה <span>(לא חובה)</span><input name="age" inputmode="numeric" autocomplete="off"></label>')
    return f'''<section class="band contact" id="contact"><div class="wrap">
<div>
<h2>{title}</h2>
<p>{intro}</p>
<div class="direct">
<div>וואטסאפ: <span class="js-wa-text"></span></div>
<div>מייל: <a class="js-mail-text"></a></div>
</div>
</div>
<form class="cform" name="contact" method="POST" data-netlify="true" netlify-honeypot="bot-field" novalidate>
<input type="hidden" name="form-name" value="contact">
<p hidden><label>לא למלא <input name="bot-field"></label></p>
{club_field}
<div class="row2">
<label>שם מלא<input name="name" autocomplete="name" required></label>
<label>טלפון<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required></label>
</div>
{third}
<label>הודעה <span>(לא חובה)</span><textarea name="message"></textarea></label>
<div class="sendrow">
<a class="btn btn-wa js-wa" href="https://wa.me/" target="_blank" rel="noopener">{WA_ICON}שליחה בוואטסאפ</a>
<button class="btn btn-mail" type="submit">{MAIL_ICON}שליחה במייל</button>
</div>
<div class="status" role="status" aria-live="polite"></div>
</form>
</div></section>'''

def footer(root):
    return f'''<footer class="foot"><div class="wrap">
<div class="partners"><img src="{root}assets/logo-hamama.png" alt="חממת ים"><img src="{root}assets/matnas-logo.png" alt="רשת המתנ״סים קריית ים"><img src="{root}assets/kiryat-yam-logo.png" alt="עיריית קריית ים"></div>
<p>חממת ים – חוגי הטכנולוגיה של מתנ״ס קריית ים</p>
</div></footer>
<a class="fab" href="https://wa.me/" target="_blank" rel="noopener" aria-label="שליחת הודעה בוואטסאפ">{WA_ICON.replace('width="24" height="24"', 'width="32" height="32"').replace('currentColor', '#FFFFFF')}</a>
<script src="{root}assets/site.js"></script>
</body>
</html>
'''

VIDEO = 'assets/hero-beach'  # morning beach, Mixkit clip 5016 (free license), crossfaded loop; e.g. 'assets/beach.mp4' – when set, the video plays behind the hero instead of the illustration

def wave(y, amp, period=240, width=2880, bottom=None):
    d = f'M0 {y} '
    x = 0
    while x < width:
        d += f'Q{x + period/4:.0f} {y - amp:.1f} {x + period/2:.0f} {y:.1f} T{x + period:.0f} {y:.1f} '
        x += period
    return d + (f'V{bottom} H0 Z' if bottom is not None else '')

def neon_waves(top, bottom, n, amp0, amp1):
    out = []
    for i in range(n):
        t = i / (n - 1)
        y = top + (bottom - top) * t ** 1.7
        cls = 'd1' if t < .34 else 'd2' if t < .67 else 'd3'
        out.append(f'<g class="drift {cls}"><path d="{wave(y, amp0 + (amp1 - amp0) * t)}" fill="none" stroke="#22D3EE" stroke-opacity="{.18 + .62 * t:.2f}" stroke-width="{1 + 1.6 * t:.1f}"/></g>')
    return ''.join(out)

STARS = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#CFEFFF" opacity="{o}"/>' for x, y, r, o in [
    (90, 60, 1.5, .7), (220, 140, 1, .5), (380, 40, 1.2, .6), (640, 90, 1, .5), (760, 30, 1.5, .7), (900, 150, 1, .4), (1040, 70, 1.3, .6),
    (1180, 120, 1, .5), (1320, 50, 1.5, .7), (1400, 170, 1, .4), (520, 200, 1, .4), (300, 250, 1.2, .5)])

SCENE = f"""<svg class="bg" viewBox="0 0 1440 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040915"/><stop offset=".57" stop-color="#0A2440"/><stop offset=".58" stop-color="#03101F"/><stop offset="1" stop-color="#020812"/></linearGradient>
<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC53D"/><stop offset="1" stop-color="#FF6B57"/></linearGradient>
<radialGradient id="haze" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#22D3EE" stop-opacity=".35"/><stop offset="1" stop-color="#22D3EE" stop-opacity="0"/></radialGradient>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="above"><rect width="1440" height="402"/></clipPath>
</defs>
<rect width="1440" height="700" fill="url(#sky)"/>
{STARS}
<ellipse cx="480" cy="402" rx="520" ry="120" fill="url(#haze)"/>
<g class="sun" clip-path="url(#above)"><circle cx="480" cy="372" r="120" fill="url(#sun)"/>
<g fill="#0A2440"><rect x="340" y="336" width="280" height="5"/><rect x="340" y="352" width="280" height="7"/><rect x="340" y="370" width="280" height="9"/><rect x="340" y="390" width="280" height="12"/></g></g>
<path d="M0 402 H1440" stroke="#22D3EE" stroke-width="2" filter="url(#glow)"/>
<g stroke="#22D3EE" stroke-opacity=".12">{''.join(f'<path d="M720 402 L{x} 700"/>' for x in range(-1200, 2700, 180))}</g>
<g filter="url(#glow)">{neon_waves(418, 690, 12, 2, 12)}</g>
<g transform="translate(150 0)" filter="url(#glow)"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M150 560 C158 470 168 380 192 300" stroke="#2DD4BF" stroke-width="7"/>
<path d="M192 300 H130 L98 332 M192 300 H256 L288 332 M192 300 L152 260 H110 M192 300 L232 260 H276 M192 300 V238" stroke="#22D3EE" stroke-width="5"/>
<path d="M90 560 H230" stroke="#2DD4BF" stroke-width="4" stroke-opacity=".6"/>
</g>
<g fill="#040915" stroke="#FF6B57" stroke-width="4"><circle cx="94" cy="337" r="7"/><circle cx="292" cy="337" r="7"/><circle cx="102" cy="260" r="7"/><circle cx="284" cy="260" r="7"/><circle cx="192" cy="230" r="7"/></g></g>
<g class="bits"><g class="float"><rect x="590" y="150" width="12" height="12" rx="2" fill="#FFC53D"/><rect x="260" y="120" width="8" height="8" rx="1" fill="#22D3EE"/><rect x="420" y="190" width="10" height="10" rx="2" fill="#22D3EE"/></g>
<g class="pulse"><rect x="630" y="235" width="10" height="10" rx="2" fill="#2DD4BF"/><rect x="560" y="60" width="8" height="8" rx="1" fill="#FFC53D"/><rect x="300" y="80" width="8" height="8" rx="1" fill="#FF6B57"/></g></g>
</svg>"""

SEA_STRIP = f"""<svg class="sea" viewBox="0 0 1440 130" preserveAspectRatio="none" aria-hidden="true">
<path d="M0 8 H1440" stroke="#22D3EE" stroke-opacity=".5" stroke-width="1.5"/>
{neon_waves(20, 126, 7, 2, 9)}
</svg>"""

def home():
    video = (f'<video class="bgvid" autoplay muted loop playsinline preload="auto" poster="{VIDEO}-poster.jpg" aria-hidden="true">'
             f'<source src="{VIDEO}-360.mp4" type="video/mp4" media="(max-width: 700px)"><source src="{VIDEO}-720.mp4" type="video/mp4"></video>'
             '<div class="shade" aria-hidden="true"></div>') if VIDEO else ''
    cards = ''.join(f'''<a class="card" href="clubs/{c["slug"]}.html">{icon(c["icon"], c["bg"], stroke=c["stroke"])}<h3>{c["name"]}</h3><p>{c["short"]}</p><span class="more">מידע נוסף ←</span></a>''' for c in CLUBS if c.get('home', True))
    return (head('חממת ים – חוגי הטכנולוגיה של קריית ים',
                 'אתר חממת חוגי הטכנולוגיה של מתנ״ס קריית ים: רובוטיקה, מיינקראפט, תכנות, סייבר ובינה מלאכותית, ועיצוב בתלת־ממד וחיתוך עץ. הורים מוצאים חוג, קוראים עליו ושולחים פנייה בוואטסאפ או במייל. עיצוב כחול לילה עם אלמוג שבנוי ממעגל חשמלי.', '')
     + '<body>' + header('', 'home') + f'''
<main>
<section class="hero">{video}{SCENE}<div class="wrap">
<div class="txt">
<img class="hero-logo" src="assets/logo-hamama.png" alt="לוגו חממת ים: חממה מעל הים עם ילדים, מחשבים ורובוט" width="150" height="152">
<div class="chip"><i></i>חממת חוגי טכנולוגיה · קריית ים</div>
<h1>כאן גדלים היוצרים של המחר<span>חממת ים – חוגי הטכנולוגיה של מתנ״ס קריית ים</span></h1>
<p>רובוטיקה, מיינקראפט, תכנות, סייבר ותלת־ממד, בחממה אחת מול הים של קריית ים, שבה כל רעיון מקבל מקום לצמוח.</p>
<div class="ctas"><a class="btn btn-alt" href="#clubs">לכל החוגים</a><a class="btn btn-wa" href="#contact">{WA_ICON}דברו איתנו</a></div>
</div>
</div></section>

<section class="band" id="clubs"><div class="wrap">
<div class="head"><h2>החוגים בחממה</h2><p>בחרו חוג כדי לקרוא עליו ולשלוח פנייה.</p></div>
<div class="grid">{cards}</div>
<a class="schools-cta" href="schools.html"><span><b>חוגים בבתי הספר</b>רובוטיקה, מיינקראפט, סייבר ואנגלית מדוברת בבתי הספר בעיר. מסננים לפי בית ספר ונרשמים.</span><span class="btn btn-alt">לרשימת החוגים</span></a>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
<div class="head"><h2>למה חממת ים?</h2></div>
<div class="why">
<div><h3>כרטיס ניסיון</h3><p>3 מפגשי ניסיון בחוגים שונים, ובוחרים את מה שהכי מתאים.</p></div>
<div><h3>תגי הישג</h3><p>כמו במשחק: תג על כל פרויקט ושלב, שמעודד התמדה.</p></div>
<div><h3>יום הדגמות</h3><p>הילדים מציגים להורים רובוטים, עולמות ופרויקטים שבנו.</p></div>
</div>
</div></section>

<section class="band events"><div class="wrap">
<div><h2>אירוע קטן? בואו לחממה</h2><p>המקום להשכרה לאירועים קטנים: ימי הולדת, סדנאות, מפגשים וימי גיבוש.</p></div>
<a class="btn btn-mail" href="events.html">לפרטים על השכרה</a>
</div></section>
''' + contact('כללי', 'רוצים לשמוע עוד?', 'השאירו פרטים ושלחו לנו בוואטסאפ או במייל, ונחזור אליכם.', select=True) + '</main>' + footer(''))

ALTS = {'robotics': 'ילדים בונים ובודקים רובוט יחד עם מדריכה', 'minecraft': 'ילדים בונים יחד מבנים מקוביות צבעוניות', 'coding': 'ילדה עובדת על מחשב נייד', 'cyber-ai': 'מסך מחשב עם קוד באור כחול', '3d-wood': 'משמאל מסור חותך לוח עץ לפי קו מסומן, מימין מדפסת תלת־ממד מדפיסה דגם', 'english': 'ילדים בכיתה מקשיבים ומשתתפים'}

def school_list(c):
    rows = [r for r in SCHOOL_CLUBS if c.get('school') and r[1] == c['school']]
    if not rows:
        return ''
    rows.sort(key=lambda r: (DAYS.index(r[2]), r[0]))
    li = ''.join(f'<li><b>{r[0]}</b> · יום {r[2]}' + (f' · {r[3]}' if r[3] else '') + (f' · {r[4]}' if r[4] else '') + '</li>' for r in rows)
    return f'<h2>בבתי הספר</h2><ul class="slist">{li}</ul><p class="note" style="margin:-12px 0 24px"><a href="../schools.html">לכל החוגים בבתי הספר והרשמה</a></p>'

def club_page(c):
    c = dict(c, alt=ALTS[c['slug']])
    return (head(f'חוג {c["name"]} – חממת ים', f'עמוד חוג {c["name"]} בחממת ים, חוגי הטכנולוגיה של מתנ״ס קריית ים: מה עושים בחוג, פרטים ושליחת פנייה בוואטסאפ או במייל.', '../')
     + f'<body data-club="{c["name"]}">' + header('../', 'clubs') + f'''
<main>
<section class="band chero">{SEA_STRIP}<div class="wrap" style="display:block">
<div class="crumbs"><a href="../index.html">ראשי</a> · <a href="../index.html#clubs">החוגים</a></div>
<div style="display:flex;align-items:center;gap:28px;flex-wrap:wrap">
{icon(c["icon"], c["bg"], size=120, stroke=c["stroke"], svg=68)}
<div><h1>{c["name"]}</h1><p>{c["short"]}</p></div>
</div>
</div></section>

<section class="band cbody"><div class="wrap">
<div>
<figure class="cimg"><img src="../assets/club-{c["slug"]}.jpg" alt="{c["alt"]}" width="1200" height="675" loading="eager"></figure>
<h2>על החוג</h2>
<p style="margin:0 0 24px">{c["lead"]}</p>
<h2>מה עושים בחוג</h2>
<ul>{''.join(f'<li>{i}</li>' for i in c["items"])}</ul>
{school_list(c)}
<a class="btn btn-alt" href="#contact">לשיעור ניסיון ולהרשמה</a>
</div>
<aside class="facts" aria-label="פרטי החוג">
<div class="ages"><span>גילאים</span><b>{c["ages"]}</b></div>
<h2 style="font-size:24px">פרטים</h2>
<dl><dt>ימים ושעות</dt><dd>{'ראו רשימה לפי בית ספר' if c.get('school') else 'יעודכן בקרוב'}</dd><dt>מחיר</dt><dd>יעודכן בקרוב</dd><dt>מקום</dt><dd>{'בבתי הספר ובחממת ים' if c.get('school') else 'חממת ים, מתנ״ס קריית ים'}</dd></dl>
<p class="note">לפרטים מלאים שלחו לנו פנייה.</p>
</aside>
</div></section>
''' + contact(c["name"], f'רוצים להצטרף לחוג {c["name"]}?', 'השאירו פרטים ושלחו בוואטסאפ או במייל, ונחזור אליכם עם כל הפרטים.') + '</main>' + footer('../'))

def events_page():
    return (head('אירועים בחממה – השכרת המקום', 'עמוד השכרת חממת ים במתנ״ס קריית ים לאירועים קטנים: ימי הולדת, סדנאות, מפגשים וימי גיבוש, עם טופס פנייה בוואטסאפ או במייל.', '')
     + '<body data-club="השכרה לאירוע">' + header('', 'events') + f'''
<main>
<section class="band chero">{SEA_STRIP}<div class="wrap">
{icon("party", "#FF6B57", size=120, svg=68)}
<div><h1>אירועים בחממה</h1><p>המקום להשכרה לאירועים קטנים, בתוך חממה מלאה בטכנולוגיה.</p></div>
</div></section>
<section class="band cbody"><div class="wrap">
<div>
<h2>למה זה מתאים?</h2>
<ul><li>ימי הולדת לילדים</li><li>סדנאות ומפגשים</li><li>ימי גיבוש לקבוצות קטנות</li></ul>
<p style="margin:0 0 24px">ספרו לנו מה אתם מתכננים ונחזור אליכם עם כל הפרטים.</p>
<a class="btn btn-alt" href="#contact">לבדיקת זמינות</a>
</div>
<aside class="facts" aria-label="פרטי ההשכרה">
<h2 style="font-size:24px">פרטים</h2>
<dl><dt>מספר משתתפים</dt><dd>יעודכן בקרוב</dd><dt>מחיר</dt><dd>יעודכן בקרוב</dd><dt>מקום</dt><dd>חממת ים, מתנ״ס קריית ים</dd></dl>
</aside>
</div></section>
''' + contact('השכרה לאירוע', 'מתכננים אירוע?', 'ספרו לנו על האירוע ושלחו בוואטסאפ או במייל.', events=True) + '</main>' + footer(''))

def schools_page():
    rows = sorted(SCHOOL_CLUBS, key=lambda r: (DAYS.index(r[2]), r[0]))
    schools = sorted({r[0] for r in SCHOOL_CLUBS})
    kinds = sorted({r[1] for r in SCHOOL_CLUBS})
    cards = []
    for school, club, day, time, note in rows:
        t = SCHOOL_CLUB_TYPES[club]
        when = f'יום {day}' + (f' · {time}' if time else '')
        more = f'<a class="btn btn-info sm" href="clubs/{t["page"]}.html">מידע נוסף על החוג</a>' if t['page'] else ''
        cards.append(f"""<article class="sc" data-school="{school}" data-club="{club}" data-day="{day}" data-time="{time}">
<div class="sc-top">{icon(t["icon"], t["bg"], size=56, stroke=t["stroke"], svg=32)}<div><h3>{club}</h3><div class="where">בית ספר {school}</div></div></div>
<div class="when"><span>{when}</span>{f'<span class="tag">{note}</span>' if note else ''}</div>
<div class="reg"><span class="reg-l">הרשמה:</span><a class="btn btn-wa sm js-reg-wa" href="https://wa.me/" target="_blank" rel="noopener" aria-label="הרשמה לחוג {club} בבית ספר {school} בוואטסאפ">{WA_ICON}וואטסאפ</a><a class="btn btn-mail sm js-reg-mail" href="mailto:" aria-label="הרשמה לחוג {club} בבית ספר {school} במייל">{MAIL_ICON}מייל</a></div>
{more}
</article>""")
    sopt = ''.join(f'<option>{x}</option>' for x in schools)
    kopt = ''.join(f'<option>{x}</option>' for x in kinds)
    return (head('חוגים בבתי הספר – חממת ים', 'רשימת החוגים של חממת ים שמתקיימים בבתי הספר בקריית ים: רובוטיקה, מיינקראפט, סייבר ואנגלית מדוברת. מסננים לפי בית ספר ולפי חוג, ונרשמים לכל חוג בוואטסאפ או במייל.', '')
     + '<body data-club="כללי">' + header('', 'schools') + f"""
<main>
<section class="band chero">{SEA_STRIP}<div class="wrap">
{icon("cube", "#22D3EE", size=120, stroke="#03141C", svg=68)}
<div><h1>חוגים בבתי הספר</h1><p>החוגים של חממת ים מגיעים גם לבתי הספר בעיר. בחרו בית ספר או חוג, ונרשמים בוואטסאפ או במייל.</p></div>
</div></section>
<section class="band" style="padding-top:40px"><div class="wrap">
<form class="filters" role="search" aria-label="סינון חוגים" onsubmit="return false">
<label>בית ספר<select id="f-school"><option value="">כל בתי הספר</option>{sopt}</select></label>
<label>חוג<select id="f-club"><option value="">כל החוגים</option>{kopt}</select></label>
<button type="button" class="btn btn-mail" id="f-clear">ניקוי סינון</button>
</form>
<p class="count" id="f-count" role="status" aria-live="polite">{len(rows)} חוגים</p>
<div class="sgrid" id="sgrid">{''.join(cards)}</div>
<p class="empty" id="f-empty" hidden>אין חוג כזה בבית הספר שבחרתם. נסו בחירה אחרת, או שלחו לנו פנייה.</p>
<p class="note">ימים ושעות עשויים להשתנות. פרטים מלאים נשלחים בהרשמה.</p>
</div></section>
""" + contact('כללי', 'לא מצאתם את מה שחיפשתם?', 'ספרו לנו באיזה בית ספר ובאיזה חוג אתם מתעניינים, ונחזור אליכם.', select=True) + '</main>' + footer(''))

os.makedirs(os.path.join(OUT, 'clubs'), exist_ok=True)
open(os.path.join(OUT, 'schools.html'), 'w').write(schools_page())
open(os.path.join(OUT, 'index.html'), 'w').write(home())
open(os.path.join(OUT, 'events.html'), 'w').write(events_page())
for c in CLUBS:
    open(os.path.join(OUT, 'clubs', c['slug'] + '.html'), 'w').write(club_page(c))
print('built', 3 + len(CLUBS), 'pages')

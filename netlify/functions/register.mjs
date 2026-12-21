// POST /api/register – sign a child up for a club group, with the club's own form fields.
// Every registration starts as "pending" (or "waitlist" when the group is full); staff approve it in the admin.
import { loadContent, setEnvFromContext, dataStore } from '../lib/store.mjs';
import { addRegistration, getCounts } from '../lib/registrations.mjs';
import { sendMail } from '../lib/mail.mjs';
import { getEnvVar } from '../lib/auth.mjs';
import { tx } from '../lib/i18n.mjs';
import { timeOf } from '../lib/model.mjs';
import { wantsCard, payLink } from '../lib/payments.mjs';
import { setCard } from '../lib/registrations.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const s = (v, max) => String(v ?? '').trim().slice(0, max);
const cleanPhone = (p) => String(p || '').replace(/[^\d+]/g, '').replace(/^\+972/, '0');
const LIMIT = 10; // per IP per hour
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'];
const M = {
  he: { bad: 'יש כמה שדות שצריך לתקן', name: 'נא למלא שם הורה', phone: 'נא למלא מספר טלפון תקין', email: 'מייל לא תקין', consent: 'יש לאשר את שמירת הפרטים', req: 'שדה חובה', sig: 'נא לחתום בתוך המסגרת', closed: 'ההרשמה לקבוצה הזו סגורה', many: 'נשלחו יותר מדי הרשמות. נסו שוב מאוחר יותר או כתבו לנו בוואטסאפ.' },
  en: { bad: 'Some fields need fixing', name: 'Please enter the parent’s name', phone: 'Please enter a valid phone number', email: 'Invalid email', consent: 'Please confirm that we may save your details', req: 'Required', sig: 'Please sign inside the box', closed: 'Registration for this group is closed', many: 'Too many sign-ups. Please try again later or write to us on WhatsApp.' },
  ru: { bad: 'Нужно исправить некоторые поля', name: 'Пожалуйста, укажите имя родителя', phone: 'Пожалуйста, укажите правильный номер телефона', email: 'Неверный адрес почты', consent: 'Пожалуйста, подтвердите согласие на сохранение данных', req: 'Обязательное поле', sig: 'Пожалуйста, распишитесь в рамке', closed: 'Запись в эту группу закрыта', many: 'Слишком много записей. Попробуйте позже или напишите нам в WhatsApp.' },
};

export default async (req, context) => {
  setEnvFromContext(context);
  if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return json({ error: 'blocked' }, 403);
  const b = await req.json().catch(() => ({}));
  const lang = ['en', 'ru'].includes(b.lang) ? b.lang : 'he';
  const T = M[lang];
  if (b.website) return json({ ok: true, status: 'pending' }); // honeypot

  const store = await dataStore();
  const ip = (context.ip || 'unknown').replace(/[^a-zA-Z0-9.:]/g, '_');
  const rk = `register-rate/${ip}`;
  const recent = ((await store.get(rk, { type: 'json' })) || []).filter((x) => x > Date.now() - 3600e3);
  if (recent.length >= LIMIT) return json({ error: T.many }, 429);

  const c = await loadContent();
  const g = (c.sessions || []).find((x) => x.id === s(b.groupId, 20) && x.active !== false);
  const club = g && c.clubs.find((x) => x.id === g.clubId && x.active !== false);
  if (!g || !club || g.regOpen === false) return json({ error: T.closed }, 422);

  const errors = {};
  const parentName = s(b.parentName, 80);
  const phone = cleanPhone(s(b.phone, 25));
  const email = s(b.email, 120);
  if (parentName.length < 2) errors.parentName = T.name;
  if (!/^0\d{8,9}$/.test(phone) && !/^\+?\d{9,15}$/.test(phone)) errors.phone = T.phone;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = T.email;
  if (!b.consent) errors.consent = T.consent;
  const answers = {};
  const sigs = {};
  for (const f of club.regFields || []) {
    const raw = (b.answers || {})[f.id];
    if (f.type === 'signature') {
      const ok = typeof raw === 'string' && raw.length <= 400000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(raw);
      if (ok) sigs[f.id] = raw;
      if (f.required && !ok) errors[f.id] = T.sig;
      answers[f.id] = ok ? 'signed' : '';
      continue;
    }
    const v = f.type === 'checkbox' ? raw === true : s(raw, f.type === 'textarea' ? 1000 : 200);
    if (f.required && (f.type === 'checkbox' ? !v : !v)) errors[f.id] = T.req;
    if (f.type === 'select' && v && !(f.options?.[lang] || f.options?.he || []).includes(v) && !(f.options?.he || []).includes(v)) errors[f.id] = T.req;
    answers[f.id] = v;
  }
  if (Object.keys(errors).length) return json({ error: T.bad, errors }, 422);

  await store.setJSON(rk, [...recent, Date.now()]);
  const counts = (await getCounts())[g.id] || { approved: 0 };
  const full = g.max > 0 && counts.approved >= g.max;
  const reg = await addRegistration({ groupId: g.id, clubId: club.id, schoolId: g.schoolId, parentName, phone, email, answers, lang, status: full ? 'waitlist' : 'pending' });

  // signatures are kept apart from the registration so the admin list stays light
  for (const [fid, png] of Object.entries(sigs)) await store.set(`sig/${reg.id}/${fid}`, png);

  // card on file (no charge): the parent goes straight to the clearing company's page
  const pay = wantsCard(c, club) ? payLink(new URL(req.url).origin, reg.id, lang) : null;
  if (pay) await setCard(reg.id, { status: 'pending', provider: c.settings.payments.provider });

  // let the center know (same address as inquiries)
  const to = c.settings?.notifyEmail || getEnvVar('NOTIFY_TO');
  if (to) {
    const school = tx(c.schools.find((x) => x.id === g.schoolId)?.name, 'he');
    const lines = [`חוג: ${tx(club.name, 'he')}`, `מקום: ${school}`, `מועד: יום ${DAYS[g.day]} ${timeOf(g)}`, `הורה: ${parentName}`, `טלפון: ${phone}`, email && `מייל: ${email}`,
      ...(club.regFields || []).map((f) => `${tx(f.label, 'he')}: ${f.type === 'checkbox' ? (answers[f.id] ? 'כן' : 'לא') : f.type === 'signature' ? (answers[f.id] ? 'נחתם (החתימה בניהול)' : '—') : answers[f.id] || '—'}`),
      full && 'הקבוצה מלאה – נרשם לרשימת המתנה', pay && 'ההורה הועבר/ה להזנת פרטי אשראי (בלי חיוב). המצב מופיע בניהול → נרשמים', lang !== 'he' && `שפת האתר: ${lang === 'en' ? 'אנגלית' : 'רוסית'}`].filter(Boolean);
    await sendMail({ to, subject: `הרשמה חדשה – ${tx(club.name, 'he')} · ${school}`, text: lines.join('\n') }).catch(() => null);
  }
  return json({ ok: true, status: reg.status, ...(pay ? { pay } : {}) });
};
export const config = { path: '/api/register' };

// POST /api/contact – contact form, club registration (school sessions) and birthday requests.
// Saved for the admin inbox, and emailed to the center when Resend is configured.
import { loadContent, setEnvFromContext, dataStore } from '../lib/store.mjs';
import { addInquiry } from '../lib/inquiries.mjs';
import { notifyInquiry } from '../lib/mail.mjs';
import { tx, DAYS } from '../lib/i18n.mjs';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const s = (v, max) => String(v ?? '').trim().slice(0, max);
const cleanPhone = (p) => String(p || '').replace(/[^\d+]/g, '').replace(/^\+972/, '0');
const LIMIT = 8; // per IP per hour
const MSG = {
  he: { bad: 'יש כמה שדות שצריך לתקן', name: 'נא למלא שם', phone: 'נא למלא מספר טלפון תקין', consent: 'יש לאשר את שמירת הפרטים', date: 'תאריך לא תקין', many: 'נשלחו יותר מדי פניות. נסו שוב מאוחר יותר או כתבו לנו בוואטסאפ.' },
  en: { bad: 'Some fields need fixing', name: 'Please enter your name', phone: 'Please enter a valid phone number', consent: 'Please confirm that we may save your details', date: 'Invalid date', many: 'Too many messages. Please try again later or write to us on WhatsApp.' },
  ru: { bad: 'Нужно исправить некоторые поля', name: 'Пожалуйста, укажите имя', phone: 'Пожалуйста, укажите правильный номер телефона', consent: 'Пожалуйста, подтвердите согласие на сохранение данных', date: 'Неверная дата', many: 'Слишком много сообщений. Попробуйте позже или напишите нам в WhatsApp.' },
};

export default async (req, context) => {
  setEnvFromContext(context);
  if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return json({ error: 'blocked' }, 403);
  const b = await req.json().catch(() => ({}));
  const lang = ['en', 'ru'].includes(b.lang) ? b.lang : 'he';
  const M = MSG[lang];
  if (b.website) return json({ ok: true }); // honeypot

  const store = await dataStore();
  const ip = (context.ip || 'unknown').replace(/[^a-zA-Z0-9.:]/g, '_');
  const rk = `contact-rate/${ip}`;
  const recent = ((await store.get(rk, { type: 'json' })) || []).filter((x) => x > Date.now() - 3600e3);
  if (recent.length >= LIMIT) return json({ error: M.many }, 429);

  const c = await loadContent();
  const type = ['registration', 'birthday'].includes(b.type) ? b.type : 'contact';
  const inq = {
    type,
    lang,
    name: s(b.name, 80),
    phone: cleanPhone(s(b.phone, 25)),
    childAge: s(b.childAge, 20),
    childName: s(b.childName, 80),
    grade: s(b.grade, 20),
    message: s(b.message, 3000),
    page: s(b.page, 80),
  };
  // which club / school session it is about (names saved in Hebrew for the admin)
  let clubId = s(b.clubId, 40);
  if (type === 'contact' && clubId === 'birthday') { inq.type = 'birthday'; clubId = ''; }
  if (type === 'registration') {
    const ses = (c.sessions || []).find((x) => x.id === s(b.sessionId, 20));
    if (ses) {
      clubId = ses.clubId;
      inq.sessionId = ses.id;
      inq.schoolId = ses.schoolId;
      inq.school = tx((c.schools.find((x) => x.id === ses.schoolId) || {}).name, 'he');
      inq.when = [`יום ${DAYS.he[ses.day]}`, ses.time].filter(Boolean).join(' ');
    }
  }
  const club = c.clubs.find((x) => x.id === clubId);
  if (club) { inq.clubId = club.id; inq.club = tx(club.name, 'he'); }
  if (inq.type === 'birthday') {
    inq.eventDate = s(b.eventDate, 10);
    inq.kids = s(b.kids, 5);
    inq.theme = s(b.theme, 80);
  }

  const errors = {};
  if (inq.name.length < 2) errors.name = M.name;
  if (!/^0\d{8,9}$/.test(inq.phone) && !/^\+?\d{9,15}$/.test(inq.phone)) errors.phone = M.phone;
  if (inq.eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(inq.eventDate)) errors.eventDate = M.date;
  if (!b.consent) errors.consent = M.consent;
  if (Object.keys(errors).length) return json({ error: M.bad, errors }, 422);

  await store.setJSON(rk, [...recent, Date.now()]);
  const saved = await addInquiry(inq);
  await notifyInquiry(saved, c.settings?.notifyEmail).catch(() => false);
  return json({ ok: true });
};
export const config = { path: '/api/contact' };

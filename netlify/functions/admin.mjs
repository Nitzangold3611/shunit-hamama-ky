// /api/admin/* – staff API: password login → signed cookie. Same scheme as Parco and Kids Kingdom.
import crypto from 'node:crypto';
import { checkPassword, sessionCookie, clearCookie, getSession, isConfigured } from '../lib/auth.mjs';
import { loadContent, saveContent, imageStore, dataStore, setEnvFromContext, getEnv } from '../lib/store.mjs';
import { validateContent } from '../lib/validate.mjs';
import { listInquiries, updateInquiry, deleteInquiry, addInquiry, STATUS, TYPES } from '../lib/inquiries.mjs';
import { translateTexts, translateEnabled } from '../lib/translate.mjs';

const MAX_IMAGE = 5 * 1024 * 1024;
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const FAIL_WINDOW = 15 * 60 * 1000;
const FAIL_LIMIT = 10;

const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sameOrigin = (req) => { const o = req.headers.get('origin'); return !o || o === new URL(req.url).origin; };
const s = (v, max) => String(v ?? '').trim().slice(0, max);

async function tooManyFails(ip) {
  const key = `login-fails/${ip.replace(/[^a-zA-Z0-9.:]/g, '_')}`;
  const list = ((await (await dataStore()).get(key, { type: 'json' })) || []).filter((x) => x > Date.now() - FAIL_WINDOW);
  return { key, list, blocked: list.length >= FAIL_LIMIT };
}

export default async (req, context) => {
  setEnvFromContext(context);
  const route = new URL(req.url).pathname.replace(/^\/api\/admin\/?/, '');
  const method = req.method;

  if (!isConfigured()) return json({ error: 'לא הוגדרה סיסמת ניהול (ADMIN_PASSWORD) ב-Netlify' }, 500);
  if (method !== 'GET' && !sameOrigin(req)) return json({ error: 'בקשה נחסמה' }, 403);

  if (route === 'login' && method === 'POST') {
    const fails = await tooManyFails(context.ip || 'unknown');
    if (fails.blocked) return json({ error: 'יותר מדי ניסיונות. נסו שוב בעוד 15 דקות.' }, 429);
    const body = await req.json().catch(() => ({}));
    if (checkPassword(body.password) !== 'admin') {
      await (await dataStore()).setJSON(fails.key, [...fails.list, Date.now()]);
      await sleep(700);
      return json({ error: 'סיסמה שגויה' }, 401);
    }
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(req, 'admin') });
  }
  if (route === 'logout' && method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });

  const session = getSession(req);
  if (!session || session.role !== 'admin') return json({ error: 'נדרשת התחברות' }, 401);
  if (route === 'me' && method === 'GET') return json({ env: getEnv(), ai: translateEnabled(), status: STATUS, types: TYPES });

  // ---------- content (clubs, schools, sessions, birthdays texts, settings) ----------
  if (route === 'content' && method === 'GET') return json(await loadContent());
  if (route === 'content' && method === 'PUT') {
    const body = await req.json().catch(() => null);
    if (!body?.content) return json({ error: 'בקשה לא תקינה' }, 400);
    const current = await loadContent();
    if ((body.baseVersion ?? 0) !== (current.version ?? 0)) return json({ error: 'מישהו אחר שמר שינויים בינתיים. רעננו את הדף כדי לראות את הגרסה העדכנית.', conflict: true }, 409);
    const errors = validateContent(body.content);
    if (errors.length) return json({ error: 'יש שדות שצריך לתקן', errors }, 422);
    const next = { ...body.content, version: current.version ?? 0 };
    const saved = await saveContent(next);
    return json({ ok: true, version: saved.version });
  }

  if (route === 'translate' && method === 'POST') {
    const b = await req.json().catch(() => ({}));
    const r = await translateTexts(b.lang, b.texts);
    return r.error ? json({ error: r.error }, r.status || 502) : json({ translations: r.translations });
  }

  if (route === 'upload' && method === 'POST') {
    const type = (req.headers.get('content-type') || '').split(';')[0].trim();
    const ext = IMAGE_TYPES[type];
    if (!ext) return json({ error: 'אפשר להעלות רק JPG, PNG או WebP' }, 415);
    const buf = await req.arrayBuffer();
    if (!buf.byteLength) return json({ error: 'הקובץ ריק' }, 400);
    if (buf.byteLength > MAX_IMAGE) return json({ error: 'התמונה גדולה מדי (עד 5MB)' }, 413);
    const key = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    await (await imageStore()).set(key, buf, { metadata: { contentType: type, uploadedAt: new Date().toISOString() } });
    return json({ url: `/img/${key}` });
  }

  // ---------- inquiries, registrations and birthdays ----------
  if (route === 'inquiries' && method === 'GET') return json({ inquiries: await listInquiries() });
  if (route === 'inquiries' && method === 'POST') {
    // a birthday / event added by hand (e.g. after a phone call)
    const b = await req.json().catch(() => ({}));
    const date = s(b.eventDate, 10);
    if (s(b.name, 80).length < 2) return json({ error: 'נא למלא שם' }, 422);
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'תאריך לא תקין' }, 422);
    const inq = await addInquiry({
      type: TYPES[b.type] ? b.type : 'birthday', lang: 'he', manual: true,
      name: s(b.name, 80), phone: s(b.phone, 25), childName: s(b.childName, 80), childAge: s(b.childAge, 20),
      eventDate: date, eventTime: s(b.eventTime, 20), kids: s(b.kids, 5), theme: s(b.theme, 80), message: s(b.message, 3000),
      status: STATUS[b.status] ? b.status : 'confirmed',
    });
    return json({ ok: true, inquiry: inq });
  }
  const im = route.match(/^inquiries\/([a-f0-9]{16})$/);
  if (im && method === 'PATCH') {
    const b = await req.json().catch(() => ({}));
    const inq = await updateInquiry(im[1], b);
    return inq ? json({ ok: true, inquiry: inq }) : json({ error: 'לא נמצא' }, 404);
  }
  if (im && method === 'DELETE') return (await deleteInquiry(im[1])) ? json({ ok: true }) : json({ error: 'לא נמצא' }, 404);

  return json({ error: 'לא נמצא' }, 404);
};
export const config = { path: ['/api/admin', '/api/admin/*'] };

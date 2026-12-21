// /api/admin/* – staff API. Users (admin / coordinator / teacher) log in with email + password;
// ADMIN_PASSWORD with no email logs in as the owner. Permissions are checked here, on the server.
import crypto from 'node:crypto';
import { checkPassword, sessionCookie, clearCookie, getSession, isConfigured } from '../lib/auth.mjs';
import { loadContent, saveContent, imageStore, dataStore, setEnvFromContext, getEnv, getDoc } from '../lib/store.mjs';
import { validateContent } from '../lib/validate.mjs';
import { listInquiries, updateInquiry, deleteInquiry, addInquiry, STATUS, TYPES } from '../lib/inquiries.mjs';
import { translateTexts, translateEnabled } from '../lib/translate.mjs';
import { ROLES, OWNER, can, teachesGroup, getUser, loadUsers, login, createUser, updateUser, deleteUser, resetInvite, findInvite, acceptInvite, changePassword, publicUser } from '../lib/users.mjs';
import { REG_STATUS, listRegistrations, addRegistration, updateRegistration, deleteRegistration, findReg, publicReg } from '../lib/registrations.mjs';
import { payLink, isOn } from '../lib/payments.mjs';
import { getAttendance, setAttendance, listUnavail, addUnavail, deleteUnavail, HOURS_STATUS, getHours, saveHours, listSubs, setSub } from '../lib/staff.mjs';
import { sendMail } from '../lib/mail.mjs';
import { tx } from '../lib/i18n.mjs';
import { timeOf } from '../lib/model.mjs';

const MAX_IMAGE = 5 * 1024 * 1024;
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const FAIL_WINDOW = 15 * 60 * 1000;
const FAIL_LIMIT = 10;
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'];

const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const deny = () => json({ error: 'אין הרשאה לפעולה הזו' }, 403);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sameOrigin = (req) => { const o = req.headers.get('origin'); return !o || o === new URL(req.url).origin; };
const s = (v, max) => String(v ?? '').trim().slice(0, max);
const body = (req) => req.json().catch(() => ({}));

async function tooManyFails(ip) {
  const key = `login-fails/${ip.replace(/[^a-zA-Z0-9.:]/g, '_')}`;
  const list = ((await (await dataStore()).get(key, { type: 'json' })) || []).filter((x) => x > Date.now() - FAIL_WINDOW);
  return { key, list, blocked: list.length >= FAIL_LIMIT };
}

/** "חוג רובוטיקה · גלים · יום שני 13:30–14:15" */
export function groupLabel(c, g) {
  const club = c.clubs.find((x) => x.id === g.clubId);
  const school = c.schools.find((x) => x.id === g.schoolId);
  return [tx(club?.name, 'he'), tx(school?.name, 'he'), `יום ${DAYS[g.day]}${timeOf(g) ? ' ' + timeOf(g) : ''}`].filter(Boolean).join(' · ');
}

async function adminEmails(c) {
  const list = (await loadUsers()).filter((u) => u.role === 'admin' && u.active !== false && u.email).map((u) => u.email);
  if (c.settings?.notifyEmail) list.push(...c.settings.notifyEmail.split(','));
  return [...new Set(list.map((e) => e.trim()).filter(Boolean))].join(',');
}

export default async (req, context) => {
  setEnvFromContext(context);
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/admin\/?/, '');
  const method = req.method;

  if (!isConfigured()) return json({ error: 'לא הוגדרה סיסמת ניהול (ADMIN_PASSWORD) ב-Netlify' }, 500);
  if (method !== 'GET' && !sameOrigin(req)) return json({ error: 'בקשה נחסמה' }, 403);

  /* ---------- login, invites ---------- */
  if (route === 'login' && method === 'POST') {
    const fails = await tooManyFails(context.ip || 'unknown');
    if (fails.blocked) return json({ error: 'יותר מדי ניסיונות. נסו שוב בעוד 15 דקות.' }, 429);
    const b = await body(req);
    let user = null;
    if (!s(b.email, 120) && checkPassword(b.password) === 'admin') user = OWNER;
    else if (s(b.email, 120)) user = await login(b.email, b.password);
    if (!user) {
      await (await dataStore()).setJSON(fails.key, [...fails.list, Date.now()]);
      await sleep(700);
      return json({ error: 'מייל או סיסמה שגויים' }, 401);
    }
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(req, user.id) });
  }
  if (route === 'logout' && method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
  if (route === 'invite' && method === 'GET') {
    const inv = await findInvite(s(url.searchParams.get('token'), 80));
    return inv ? json(inv) : json({ error: 'הקישור לא תקף או שפג תוקפו. בקשו קישור חדש מהמנהל.' }, 404);
  }
  if (route === 'invite' && method === 'POST') {
    const b = await body(req);
    const r = await acceptInvite(s(b.token, 80), b.password);
    return r.error ? json({ error: r.error }, 400) : json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(req, r.user.id) });
  }

  const session = getSession(req);
  const user = session?.uid ? await getUser(session.uid) : null;
  if (!user || user.active === false) return json({ error: 'נדרשת התחברות' }, 401);
  const by = user.name;

  if (route === 'me' && method === 'GET') {
    return json({ user: publicUser(user), env: getEnv(), ai: translateEnabled(), status: STATUS, types: TYPES, roles: ROLES, regStatus: REG_STATUS, hoursStatus: HOURS_STATUS });
  }
  if (route === 'password' && method === 'POST') {
    if (user.id === 'owner') return json({ error: 'את סיסמת המנהל הראשי משנים ב-Netlify (ADMIN_PASSWORD)' }, 400);
    const b = await body(req);
    const r = await changePassword(user.id, b.old, b.new);
    return r.error ? json({ error: r.error }, 400) : json({ ok: true });
  }

  /* ---------- content ---------- */
  if (route === 'content' && method === 'GET') {
    const c = await loadContent();
    if (user.role === 'teacher') delete c.settings.notifyEmail;
    return json(c);
  }
  if (route === 'content' && method === 'PUT') {
    if (!can(user, 'content')) return deny();
    const b = await body(req);
    if (!b?.content) return json({ error: 'בקשה לא תקינה' }, 400);
    const current = await loadContent();
    if ((b.baseVersion ?? 0) !== (current.version ?? 0)) return json({ error: 'מישהו אחר שמר שינויים בינתיים. רעננו את הדף כדי לראות את הגרסה העדכנית.', conflict: true }, 409);
    if (!can(user, 'settings')) b.content.settings = current.settings; // coordinators don't change settings
    const errors = validateContent(b.content);
    if (errors.length) return json({ error: 'יש שדות שצריך לתקן', errors }, 422);
    const saved = await saveContent({ ...b.content, version: current.version ?? 0 });
    return json({ ok: true, version: saved.version });
  }
  if (route === 'translate' && method === 'POST') {
    if (!can(user, 'content')) return deny();
    const b = await body(req);
    const r = await translateTexts(b.lang, b.texts);
    return r.error ? json({ error: r.error }, r.status || 502) : json({ translations: r.translations });
  }
  if (route === 'upload' && method === 'POST') {
    if (!can(user, 'content')) return deny();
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

  /* ---------- users ---------- */
  if (route === 'users' && method === 'GET') {
    const list = (await loadUsers()).map(publicUser);
    // everyone sees names (calendar, groups); only admins see emails, phones and invites
    return json({ users: can(user, 'users') ? list : list.map(({ id, name, role, active, phone }) => ({ id, name, role, active, ...(user.role !== 'teacher' ? { phone } : {}) })) });
  }
  if (route === 'users' && method === 'POST') {
    if (!can(user, 'users')) return deny();
    const r = await createUser(await body(req));
    return r.errors ? json({ error: r.errors.join(' · ') }, 422) : json({ user: publicUser(r.user), inviteToken: r.user.invite.token });
  }
  const um = route.match(/^users\/(u[a-f0-9]{10})(\/invite)?$/);
  if (um) {
    if (!can(user, 'users')) return deny();
    if (um[2] && method === 'POST') { const u = await resetInvite(um[1]); return u ? json({ inviteToken: u.invite.token, user: publicUser(u) }) : json({ error: 'לא נמצא' }, 404); }
    if (method === 'PATCH') { const r = await updateUser(um[1], await body(req)); return r.errors ? json({ error: r.errors.join(' · ') }, 422) : json({ user: publicUser(r.user) }); }
    if (method === 'DELETE') return (await deleteUser(um[1])) ? json({ ok: true }) : json({ error: 'לא נמצא' }, 404);
  }

  /* ---------- registrations ---------- */
  if (route === 'registrations' && method === 'GET') {
    const c = await loadContent();
    const subs = user.role === 'teacher' ? await listSubs() : [];
    const groups = (c.sessions || []).filter((g) => teachesGroup(user, g) || subs.some((x) => x.groupId === g.id && x.userId === user.id)).map((g) => g.id);
    const want = s(url.searchParams.get('groupId'), 20);
    const ids = want ? groups.filter((g) => g === want) : groups;
    return json({ registrations: ids.length ? (await listRegistrations(ids)).map(publicReg) : [] });
  }
  if (route === 'registrations' && method === 'POST') {
    if (!can(user, 'registrations')) return deny();
    const b = await body(req);
    const c = await loadContent();
    const g = (c.sessions || []).find((x) => x.id === s(b.groupId, 20));
    if (!g) return json({ error: 'לא נבחרה קבוצה' }, 422);
    if (s(b.parentName, 80).length < 2 || s(b.phone, 25).length < 9) return json({ error: 'נא למלא שם הורה וטלפון' }, 422);
    const answers = Object.fromEntries(Object.entries(b.answers || {}).filter(([k]) => /^[a-zA-Z0-9_]{1,30}$/.test(k)).map(([k, v]) => [k, typeof v === 'boolean' ? v : s(v, 500)]));
    const reg = await addRegistration({ groupId: g.id, clubId: g.clubId, schoolId: g.schoolId, parentName: s(b.parentName, 80), phone: s(b.phone, 25), email: s(b.email, 120), answers, lang: 'he', manual: true, status: REG_STATUS[b.status] ? b.status : 'approved' });
    return json({ registration: reg });
  }
  const sm = route.match(/^registrations\/([a-f0-9]{16})\/signature\/([a-zA-Z0-9_-]{1,40})$/);
  if (sm && method === 'GET') {
    const reg = await findReg(sm[1]);
    if (!reg) return json({ error: 'לא נמצא' }, 404);
    if (!can(user, 'registrations')) {
      const g = ((await loadContent()).sessions || []).find((x) => x.id === reg.groupId);
      const mySub = (await listSubs()).some((x) => x.groupId === reg.groupId && x.userId === user.id);
      if (!g || (!teachesGroup(user, g) && !mySub)) return deny();
    }
    const png = await (await dataStore()).get(`sig/${reg.id}/${sm[2]}`);
    return png ? json({ image: png }) : json({ error: 'אין חתימה' }, 404);
  }
  const pm = route.match(/^registrations\/([a-f0-9]{16})\/paylink$/);
  if (pm && method === 'POST') {
    if (!can(user, 'registrations')) return deny();
    if (!isOn(await loadContent())) return json({ error: 'שמירת פרטי אשראי כבויה (הגדרות → תשלומים)' }, 400);
    const reg = await findReg(pm[1]);
    if (!reg) return json({ error: 'לא נמצא' }, 404);
    return json({ link: payLink(new URL(req.url).origin, reg.id, reg.lang || 'he') });
  }
  const rm = route.match(/^registrations\/([a-f0-9]{16})$/);
  if (rm) {
    if (!can(user, 'registrations')) return deny();
    if (method === 'PATCH') { const r = await updateRegistration(rm[1], await body(req), by); return r ? json({ registration: publicReg(r) }) : json({ error: 'לא נמצא' }, 404); }
    if (method === 'DELETE') return (await deleteRegistration(rm[1])) ? json({ ok: true }) : json({ error: 'לא נמצא' }, 404);
  }

  /* ---------- attendance ---------- */
  const am = route.match(/^attendance\/([a-zA-Z0-9_-]{1,20})$/);
  if (am) {
    const c = await loadContent();
    const g = (c.sessions || []).find((x) => x.id === am[1]);
    if (!g) return json({ error: 'לא נמצא' }, 404);
    const mySub = user.role === 'teacher' && (await listSubs()).some((x) => x.groupId === g.id && x.userId === user.id);
    if (!teachesGroup(user, g) && !mySub) return deny();
    if (method === 'GET') return json(await getAttendance(g.id));
    if (method === 'PUT') {
      const b = await body(req);
      const a = await setAttendance(g.id, s(b.date, 10), b.present, by);
      return a ? json(a) : json({ error: 'תאריך לא תקין' }, 400);
    }
  }

  /* ---------- send a list by email ---------- */
  if (route === 'send' && method === 'POST') {
    const b = await body(req);
    const r = await sendMail({ to: s(b.to, 500), subject: s(b.subject, 200), text: s(b.text, 50000) });
    return r.error ? json({ error: r.error }, 400) : json({ ok: true });
  }

  /* ---------- teachers' unavailability ---------- */
  if (route === 'unavail' && method === 'GET') {
    const list = await listUnavail();
    return json({ unavail: user.role === 'teacher' ? list.filter((x) => x.userId === user.id) : list });
  }
  if (route === 'unavail' && method === 'POST') {
    const b = await body(req);
    const forId = user.role === 'teacher' ? user.id : s(b.userId, 20) || user.id;
    const teacher = await getUser(forId);
    if (!teacher) return json({ error: 'משתמש לא נמצא' }, 404);
    const r = await addUnavail(forId, b);
    if (r.error) return json({ error: r.error }, 400);
    // email the admins right away, with the lessons that are affected
    const c = await loadContent();
    const groups = (c.sessions || []).filter((g) => (g.teacherIds || []).includes(forId) && g.active !== false);
    const fmt = (d) => d.split('-').reverse().join('.');
    const days = [];
    for (let d = new Date(r.item.from + 'T12:00:00Z'); d <= new Date(r.item.to + 'T12:00:00Z') && days.length < 120; d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
    const hit = days.flatMap((d) => groups.filter((g) => g.day === new Date(d + 'T12:00:00Z').getUTCDay()).map((g) => `${fmt(d)} – ${groupLabel(c, g)}`));
    const text = `${teacher.name} סימן/ה שלא יהיה/תהיה זמין/ה: ${r.item.from === r.item.to ? fmt(r.item.from) : `${fmt(r.item.from)} עד ${fmt(r.item.to)}`}${r.item.note ? `\nהערה: ${r.item.note}` : ''}\n\n${hit.length ? 'שיעורים שצריך להם מחליף או ביטול:\n' + hit.join('\n') : 'אין שיעורים בימים האלה.'}`;
    const to = await adminEmails(c);
    const mail = to ? await sendMail({ to, subject: `חוסר זמינות – ${teacher.name}`, text }) : { error: 'אין מייל למנהל' };
    return json({ item: r.item, mailed: !!mail.ok, mailError: mail.error || null, lessons: hit });
  }
  const xm = route.match(/^unavail\/([a-f0-9]{12})$/);
  if (xm && method === 'DELETE') return (await deleteUnavail(xm[1], user)) ? json({ ok: true }) : json({ error: 'לא נמצא' }, 404);

  /* ---------- substitute teacher for one lesson ---------- */
  if (route === 'subs' && method === 'GET') return json({ subs: await listSubs() });
  if (route === 'subs' && method === 'PUT') {
    if (!can(user, 'subs')) return deny();
    const b = await body(req);
    const c = await loadContent();
    const g = (c.sessions || []).find((x) => x.id === s(b.groupId, 20));
    if (!g) return json({ error: 'לא נמצאה קבוצה' }, 404);
    const date = s(b.date, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date + 'T12:00:00Z').getUTCDay() !== g.day) return json({ error: 'התאריך לא ביום של הקבוצה' }, 400);
    const subId = s(b.userId, 20);
    const sub = subId ? await getUser(subId) : null;
    if (subId && (!sub || sub.active === false)) return json({ error: 'המורה המחליף/ה לא נמצא/ה' }, 404);
    const r = await setSub(g.id, date, subId, b.note, by);
    if (r.error) return json({ error: r.error }, 400);
    let mailed = false, mailError = null;
    if (sub?.email && b.notify !== false) {
      const fmt = (d) => d.split('-').reverse().join('.');
      const m = await sendMail({ to: sub.email, subject: `החלפה ב-${fmt(date)} – ${groupLabel(c, g)}`, text: `שלום ${sub.name},\nנקבעת כמורה מחליף/ה בשיעור:\n${fmt(date)} – ${groupLabel(c, g)}${r.item.note ? `\nהערה: ${r.item.note}` : ''}\n\nאת רשימת הילדים והנוכחות אפשר לראות בניהול: ${new URL(req.url).origin}/admin/` });
      mailed = !!m.ok; mailError = m.error || null;
    }
    return json({ item: r.item, subs: await listSubs(), mailed, mailError });
  }

  /* ---------- monthly hours ---------- */
  if (route === 'hours' && (method === 'GET' || method === 'PUT')) {
    const b = method === 'PUT' ? await body(req) : {};
    const uid = (method === 'GET' ? s(url.searchParams.get('userId'), 20) : s(b.userId, 20)) || user.id;
    const month = method === 'GET' ? s(url.searchParams.get('month'), 7) : s(b.month, 7);
    if (uid !== user.id && !can(user, 'hours-report')) return deny();
    if (method === 'GET') return json(await getHours(uid, month));
    const r = await saveHours(uid, month, b, by, can(user, 'hours-report'));
    return r.error ? json({ error: r.error }, 400) : json(r.doc);
  }
  if (route === 'hours-report' && method === 'GET') {
    if (!can(user, 'hours-report')) return deny();
    const from = s(url.searchParams.get('from'), 7), to = s(url.searchParams.get('to'), 7) || from;
    if (!/^\d{4}-\d{2}$/.test(from) || !/^\d{4}-\d{2}$/.test(to) || to < from) return json({ error: 'טווח חודשים לא תקין' }, 400);
    const months = [];
    for (let d = new Date(from + '-01T00:00:00Z'); d.toISOString().slice(0, 7) <= to && months.length < 36; d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 7));
    const users = await loadUsers(); // everyone who reported hours, managers who also teach included
    const docs = await Promise.all(users.flatMap((u) => months.map(async (m) => ({ u, m, doc: await getHours(u.id, m) }))));
    return json({ months, items: docs.filter((x) => x.doc.rows.length).map(({ u, m, doc }) => ({ userId: u.id, name: u.name, month: m, status: doc.status, rows: doc.rows })) });
  }

  /* ---------- inquiries and birthdays ---------- */
  if (route.startsWith('inquiries') && !can(user, 'inquiries')) return deny();
  if (route === 'inquiries' && method === 'GET') return json({ inquiries: await listInquiries() });
  if (route === 'inquiries' && method === 'POST') {
    const b = await body(req);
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
  if (im && method === 'PATCH') { const inq = await updateInquiry(im[1], await body(req)); return inq ? json({ ok: true, inquiry: inq }) : json({ error: 'לא נמצא' }, 404); }
  if (im && method === 'DELETE') return (await deleteInquiry(im[1])) ? json({ ok: true }) : json({ error: 'לא נמצא' }, 404);

  return json({ error: 'לא נמצא' }, 404);
};
export const config = { path: ['/api/admin', '/api/admin/*'] };

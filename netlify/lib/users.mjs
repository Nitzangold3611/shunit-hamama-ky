// Staff users: admin (מנהל), coordinator (רכז), teacher (מורה). One JSON document "users".
// Passwords are hashed with scrypt. New users get an invite link to choose their password.
// ADMIN_PASSWORD (no email) still logs in as the owner, an admin, so the site is never locked out.
import crypto from 'node:crypto';
import { getDoc, setDoc } from './store.mjs';

export const ROLES = { admin: 'מנהל', coordinator: 'רכז', teacher: 'מורה' };
export const OWNER = { id: 'owner', name: 'מנהל ראשי', email: '', role: 'admin', active: true };
const INVITE_DAYS = 7;

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const s = (v, max) => String(v ?? '').trim().slice(0, max);
export const publicUser = ({ passHash, salt, invite, ...u }) => ({ ...u, hasPassword: !!passHash, inviteExp: invite?.exp || null });

export const loadUsers = () => getDoc('users', []);
const saveUsers = (list) => setDoc('users', list);

export async function getUser(id) {
  if (id === 'owner') return OWNER;
  return (await loadUsers()).find((u) => u.id === id) || null;
}

export async function login(email, password) {
  email = s(email, 120).toLowerCase();
  const u = (await loadUsers()).find((x) => x.email === email && x.active !== false && x.passHash);
  if (!u) return null;
  const a = Buffer.from(hash(String(password || ''), u.salt), 'hex');
  const b = Buffer.from(u.passHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? u : null;
}

export function validateUser(b, list, id) {
  const e = [];
  if (s(b.name, 80).length < 2) e.push('נא למלא שם');
  const email = s(b.email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.push('מייל לא תקין');
  if (list.some((u) => u.email === email && u.id !== id)) e.push('כבר יש משתמש עם המייל הזה');
  if (!ROLES[b.role]) e.push('סוג משתמש לא תקין');
  if (b.phone && !/^[\d+\-\s]{9,16}$/.test(b.phone)) e.push('טלפון לא תקין');
  return e;
}

function newInvite() {
  return { token: crypto.randomBytes(24).toString('base64url'), exp: Date.now() + INVITE_DAYS * 864e5 };
}

export async function createUser(b) {
  const list = await loadUsers();
  const errors = validateUser(b, list);
  if (errors.length) return { errors };
  const u = { id: 'u' + crypto.randomBytes(5).toString('hex'), name: s(b.name, 80), email: s(b.email, 120).toLowerCase(), phone: s(b.phone, 16), role: b.role, active: true, createdAt: new Date().toISOString(), invite: newInvite() };
  await saveUsers([...list, u]);
  return { user: u };
}

export async function updateUser(id, b) {
  const list = await loadUsers();
  const u = list.find((x) => x.id === id);
  if (!u) return { errors: ['לא נמצא'] };
  const next = { ...u, ...b };
  const errors = validateUser(next, list, id);
  if (errors.length) return { errors };
  Object.assign(u, { name: s(next.name, 80), email: s(next.email, 120).toLowerCase(), phone: s(next.phone, 16), role: next.role, active: next.active !== false });
  await saveUsers(list);
  return { user: u };
}

export async function deleteUser(id) {
  const list = await loadUsers();
  if (!list.some((u) => u.id === id)) return false;
  await saveUsers(list.filter((u) => u.id !== id));
  return true;
}

/** New invite / reset link (the old password stops working only when a new one is set). */
export async function resetInvite(id) {
  const list = await loadUsers();
  const u = list.find((x) => x.id === id);
  if (!u) return null;
  u.invite = newInvite();
  await saveUsers(list);
  return u;
}

export async function findInvite(token) {
  const u = (await loadUsers()).find((x) => x.invite?.token === token && x.invite.exp > Date.now() && x.active !== false);
  return u ? { name: u.name, email: u.email } : null;
}

export async function acceptInvite(token, password) {
  if (String(password || '').length < 8) return { error: 'הסיסמה צריכה להיות באורך 8 תווים לפחות' };
  const list = await loadUsers();
  const u = list.find((x) => x.invite?.token === token && x.invite.exp > Date.now() && x.active !== false);
  if (!u) return { error: 'הקישור לא תקף או שפג תוקפו. בקשו קישור חדש מהמנהל.' };
  u.salt = crypto.randomBytes(16).toString('hex');
  u.passHash = hash(String(password), u.salt);
  delete u.invite;
  await saveUsers(list);
  return { user: u };
}

export async function changePassword(id, oldPw, newPw) {
  if (String(newPw || '').length < 8) return { error: 'הסיסמה צריכה להיות באורך 8 תווים לפחות' };
  const list = await loadUsers();
  const u = list.find((x) => x.id === id);
  if (!u || !(await login(u.email, oldPw))) return { error: 'הסיסמה הנוכחית שגויה' };
  u.salt = crypto.randomBytes(16).toString('hex');
  u.passHash = hash(String(newPw), u.salt);
  await saveUsers(list);
  return { ok: true };
}

/* ---------- permissions ---------- */
// admin: everything · coordinator: everything except users and settings · teacher: only their own groups
export const can = (user, area) => {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'coordinator') return !['users', 'settings'].includes(area);
  return ['me', 'my', 'calendar', 'unavail', 'hours'].includes(area);
};
export const teachesGroup = (user, group) => user.role !== 'teacher' || (group?.teacherIds || []).includes(user.id);

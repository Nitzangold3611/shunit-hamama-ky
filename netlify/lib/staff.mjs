// Attendance per group, teachers' unavailable days and monthly hours.
import crypto from 'node:crypto';
import { getDoc, setDoc } from './store.mjs';

const s = (v, max) => String(v ?? '').trim().slice(0, max);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const rid = () => crypto.randomBytes(6).toString('hex');

/* attendance: att/<groupId> = { dates: { 'YYYY-MM-DD': { regId: true } }, updated: { date: { at, by } } } */
export const getAttendance = (groupId) => getDoc(`att/${groupId}`, { dates: {}, updated: {} });
export async function setAttendance(groupId, date, present, by) {
  if (!DATE.test(date)) return null;
  const a = await getAttendance(groupId);
  a.dates[date] = Object.fromEntries(Object.entries(present || {}).filter(([k, v]) => /^[a-f0-9]{16}$/.test(k) && v === true));
  a.updated[date] = { at: new Date().toISOString(), by };
  return setDoc(`att/${groupId}`, a);
}

/* unavailability: one list */
export const listUnavail = () => getDoc('unavail', []);
export async function addUnavail(userId, b) {
  const from = s(b.from, 10), to = s(b.to || b.from, 10);
  if (!DATE.test(from) || !DATE.test(to) || to < from) return { error: 'תאריכים לא תקינים' };
  const item = { id: rid(), userId, from, to, note: s(b.note, 500), createdAt: new Date().toISOString() };
  const list = await listUnavail();
  await setDoc('unavail', [...list, item].sort((a, b2) => a.from.localeCompare(b2.from)));
  return { item };
}
export async function deleteUnavail(id, user) {
  const list = await listUnavail();
  const item = list.find((x) => x.id === id);
  if (!item || (user.role === 'teacher' && item.userId !== user.id)) return false;
  await setDoc('unavail', list.filter((x) => x.id !== id));
  return true;
}
export const isUnavailable = (list, userId, date) => list.some((x) => x.userId === userId && x.from <= date && date <= x.to);

/* substitutes for one lesson: subs = [{ id, groupId, date, userId, note, by, at }], one per group and date */
export const listSubs = () => getDoc('subs', []);
export async function setSub(groupId, date, userId, note, by) {
  if (!DATE.test(date)) return { error: 'תאריך לא תקין' };
  const list = (await listSubs()).filter((x) => !(x.groupId === groupId && x.date === date));
  const item = userId ? { id: rid(), groupId, date, userId, note: s(note, 300), by, at: new Date().toISOString() } : null;
  if (item) list.push(item);
  // keep a year back at most
  const cut = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  await setDoc('subs', list.filter((x) => x.date >= cut).sort((a, b2) => a.date.localeCompare(b2.date)));
  return { item };
}
export const subFor = (subs, groupId, date) => subs.find((x) => x.groupId === groupId && x.date === date);

/* hours: hours/<userId>/<YYYY-MM> = { status: draft|submitted|approved, rows: [{ id, date, groupId, hours, note }] } */
export const HOURS_STATUS = { draft: 'טיוטה', submitted: 'הוגש', approved: 'אושר' };
export const getHours = (userId, month) => getDoc(`hours/${userId}/${month}`, { status: 'draft', rows: [] });
export async function saveHours(userId, month, b, by, canApprove) {
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: 'חודש לא תקין' };
  const cur = await getHours(userId, month);
  if (cur.status === 'approved' && !canApprove) return { error: 'החודש כבר אושר ואי אפשר לשנות אותו' };
  const rows = [];
  for (const r of (b.rows || []).slice(0, 200)) {
    const hours = Math.round(Number(r.hours) * 100) / 100;
    if (!DATE.test(r.date || '') || !r.date.startsWith(month)) return { error: `תאריך לא בחודש: ${s(r.date, 10)}` };
    if (!(hours > 0 && hours <= 16)) return { error: `מספר שעות לא תקין בתאריך ${r.date}` };
    rows.push({ id: /^[a-f0-9]{12}$/.test(r.id || '') ? r.id : rid(), date: r.date, groupId: s(r.groupId, 20), hours, note: s(r.note, 200) });
  }
  rows.sort((a, b2) => a.date.localeCompare(b2.date));
  let status = cur.status;
  if (b.status === 'submitted' && cur.status === 'draft') status = 'submitted';
  if (b.status === 'draft' && (cur.status === 'submitted' || canApprove)) status = 'draft';
  if (b.status === 'approved' && canApprove) status = 'approved';
  const doc = { status, rows, updatedAt: new Date().toISOString(), updatedBy: by, ...(status === 'submitted' && cur.status !== 'submitted' ? { submittedAt: new Date().toISOString() } : { submittedAt: cur.submittedAt }) };
  await setDoc(`hours/${userId}/${month}`, doc);
  return { doc };
}

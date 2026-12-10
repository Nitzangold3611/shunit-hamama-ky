// Inquiries from the site (contact, club registrations, birthdays), one JSON per item: inquiries/<iso time>-<id>
import crypto from 'node:crypto';
import { dataStore } from './store.mjs';

export const TYPES = { contact: 'פנייה', registration: 'הרשמה לחוג', birthday: 'יום הולדת / אירוע' };
export const STATUS = { new: 'חדשה', in_progress: 'בטיפול', confirmed: 'אושר', closed: 'טופלה', cancelled: 'בוטל' };

export async function addInquiry(data) {
  const id = crypto.randomBytes(8).toString('hex');
  const createdAt = new Date().toISOString();
  const inq = { id, key: `inquiries/${createdAt}-${id}`, createdAt, status: 'new', note: '', ...data };
  await (await dataStore()).setJSON(inq.key, inq);
  return inq;
}

export async function listInquiries(limit = 1000) {
  const s = await dataStore();
  const { blobs } = await s.list({ prefix: 'inquiries/' });
  const keys = blobs.map((b) => b.key).sort().reverse().slice(0, limit);
  return (await Promise.all(keys.map((k) => s.get(k, { type: 'json' })))).filter(Boolean);
}

async function findById(id) {
  const s = await dataStore();
  const { blobs } = await s.list({ prefix: 'inquiries/' });
  const key = blobs.map((b) => b.key).find((k) => k.endsWith(`-${id}`));
  return key ? s.get(key, { type: 'json' }) : null;
}

const s = (v, max) => String(v ?? '').trim().slice(0, max);
export async function updateInquiry(id, patch) {
  const inq = await findById(id);
  if (!inq) return null;
  if (patch.status && STATUS[patch.status]) inq.status = patch.status;
  if (typeof patch.note === 'string') inq.note = s(patch.note, 2000);
  // birthdays: the admin can fix the date / guests / time
  if (typeof patch.eventDate === 'string' && (!patch.eventDate || /^\d{4}-\d{2}-\d{2}$/.test(patch.eventDate))) inq.eventDate = patch.eventDate;
  if (typeof patch.eventTime === 'string') inq.eventTime = s(patch.eventTime, 20);
  if (typeof patch.kids === 'string' || typeof patch.kids === 'number') inq.kids = s(patch.kids, 5);
  inq.updatedAt = new Date().toISOString();
  await (await dataStore()).setJSON(inq.key, inq);
  return inq;
}

export async function deleteInquiry(id) {
  const inq = await findById(id);
  if (inq) await (await dataStore()).delete(inq.key);
  return !!inq;
}

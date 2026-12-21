// Club registrations, one JSON per registration: reg/<groupId>/<iso time>-<id>.
// The public sees only counts (approved per group), kept in one small document "reg-counts".
import crypto from 'node:crypto';
import { dataStore, getDoc, setDoc } from './store.mjs';

export const REG_STATUS = { pending: 'ממתין לאישור', approved: 'אושר', waitlist: 'רשימת המתנה', rejected: 'לא אושר', cancelled: 'בוטל' };

async function keysOf(groupId) {
  const { blobs } = await (await dataStore()).list({ prefix: groupId ? `reg/${groupId}/` : 'reg/' });
  return blobs.map((b) => b.key).sort();
}

export async function listRegistrations(groupIds) {
  const s = await dataStore();
  const keys = groupIds ? (await Promise.all(groupIds.map(keysOf))).flat() : await keysOf();
  return (await Promise.all(keys.map((k) => s.get(k, { type: 'json' })))).filter(Boolean);
}

export async function recount(groupId) {
  const regs = await listRegistrations([groupId]);
  const counts = await getDoc('reg-counts', {});
  counts[groupId] = { approved: regs.filter((r) => r.status === 'approved').length, pending: regs.filter((r) => r.status === 'pending').length };
  await setDoc('reg-counts', counts);
  return counts[groupId];
}
export const getCounts = () => getDoc('reg-counts', {});

export async function addRegistration(data) {
  const id = crypto.randomBytes(8).toString('hex');
  const createdAt = new Date().toISOString();
  const reg = { id, key: `reg/${data.groupId}/${createdAt}-${id}`, createdAt, status: 'pending', note: '', ...data };
  await (await dataStore()).setJSON(reg.key, reg);
  await recount(data.groupId);
  return reg;
}

async function findReg(id) {
  const key = (await keysOf()).find((k) => k.endsWith(`-${id}`));
  return key ? (await dataStore()).get(key, { type: 'json' }) : null;
}

const s = (v, max) => String(v ?? '').trim().slice(0, max);
export async function updateRegistration(id, patch, by) {
  const reg = await findReg(id);
  if (!reg) return null;
  if (patch.status && REG_STATUS[patch.status]) reg.status = patch.status;
  if (typeof patch.note === 'string') reg.note = s(patch.note, 2000);
  for (const k of ['parentName', 'phone', 'email']) if (typeof patch[k] === 'string') reg[k] = s(patch[k], 120);
  if (patch.answers && typeof patch.answers === 'object') for (const [k, v] of Object.entries(patch.answers)) if (/^[a-zA-Z0-9_]{1,30}$/.test(k)) reg.answers[k] = typeof v === 'boolean' ? v : s(v, 500);
  reg.updatedAt = new Date().toISOString();
  reg.updatedBy = by;
  await (await dataStore()).setJSON(reg.key, reg);
  await recount(reg.groupId);
  return reg;
}

/** card-on-file state of a registration: { status: pending|saved|failed, provider, token, last4, exp, at } */
export async function setCard(id, card) {
  const reg = await findReg(id);
  if (!reg) return null;
  reg.card = { ...(reg.card || {}), error: '', ...card, at: new Date().toISOString() };
  await (await dataStore()).setJSON(reg.key, reg);
  return reg;
}
/** what the admin may see: never the provider's token */
export const publicReg = (r) => (r?.card ? { ...r, card: { status: r.card.status, provider: r.card.provider, last4: r.card.last4 || '', exp: r.card.exp || '', at: r.card.at, error: r.card.error || '' } } : r);

export async function deleteRegistration(id) {
  const reg = await findReg(id);
  if (!reg) return false;
  const store = await dataStore();
  await store.delete(reg.key);
  const { blobs } = await store.list({ prefix: `sig/${id}/` }).catch(() => ({ blobs: [] }));
  for (const x of blobs || []) await store.delete(x.key);
  await recount(reg.groupId);
  return true;
}
export { findReg };

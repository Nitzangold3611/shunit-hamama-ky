// Checks the content document before it is saved from the admin. Returns a list of Hebrew error messages.
const ICONS = ['robot', 'cube', 'code', 'shield', 'printer', 'chat', 'party'];
const LANGS = ['he', 'en', 'ru'];
const isText = (v, max) => v == null || (typeof v === 'string' && v.length <= max);
const isML = (v, max) => v == null || (typeof v === 'object' && !Array.isArray(v) && LANGS.every((l) => isText(v[l], max)));
const isMLList = (v) => v == null || (typeof v === 'object' && LANGS.every((l) => v[l] == null || (Array.isArray(v[l]) && v[l].length <= 30 && v[l].every((x) => isText(x, 300)))));
const isImage = (v) => !v || /^\/(img|assets)\/[a-zA-Z0-9._-]+$/.test(v);

export function validateContent(c) {
  const e = [];
  if (!c || typeof c !== 'object') return ['תוכן לא תקין'];
  const st = c.settings || {};
  if (st.whatsapp && !/^\d{9,15}$/.test(st.whatsapp)) e.push('מספר הוואטסאפ צריך להיות בספרות בלבד, בפורמט בינלאומי (למשל 972501234567)');
  for (const k of ['email', 'notifyEmail']) if (st[k] && !String(st[k]).split(',').every((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.trim()))) e.push(`כתובת מייל לא תקינה (${k === 'email' ? 'מייל לפניות' : 'מייל להתראות'})`);
  if (st.siteUrl && !/^https:\/\/[a-z0-9.-]+(\/)?$/i.test(st.siteUrl)) e.push('כתובת האתר צריכה להתחיל ב-https:// (למשל https://hamat-yam.co.il)');
  if (!Array.isArray(c.clubs) || !c.clubs.length) e.push('צריך לפחות חוג אחד');
  const ids = new Set();
  for (const [i, x] of (c.clubs || []).entries()) {
    const n = `חוג ${i + 1}`;
    if (!/^[a-z0-9-]{2,40}$/.test(x.id || '')) e.push(`${n}: הכתובת (slug) יכולה להכיל רק אותיות באנגלית קטנות, ספרות ומקף`);
    if (ids.has(x.id)) e.push(`${n}: הכתובת "${x.id}" כבר קיימת`);
    ids.add(x.id);
    if (!x.name?.he?.trim()) e.push(`${n}: חסר שם בעברית`);
    if (!ICONS.includes(x.icon)) e.push(`${n}: אייקון לא תקין`);
    if (!/^#[0-9a-fA-F]{6}$/.test(x.color || '') || !/^#[0-9a-fA-F]{6}$/.test(x.stroke || '')) e.push(`${n}: צבע לא תקין`);
    if (!isImage(x.image)) e.push(`${n}: תמונה לא תקינה`);
    for (const f of ['name', 'ages', 'schedule', 'price', 'seoTitle', 'imageAlt']) if (!isML(x[f], 200)) e.push(`${n}: השדה ${f} ארוך מדי`);
    for (const f of ['short', 'seoDescription']) if (!isML(x[f], 400)) e.push(`${n}: השדה ${f} ארוך מדי`);
    if (!isML(x.lead, 4000)) e.push(`${n}: ההסבר ארוך מדי`);
    if (!isMLList(x.items)) e.push(`${n}: רשימת "מה עושים בחוג" לא תקינה`);
  }
  const schools = new Set();
  for (const [i, x] of (c.schools || []).entries()) {
    if (!/^[a-z0-9-]{1,40}$/.test(x.id || '') || schools.has(x.id)) e.push(`בית ספר ${i + 1}: מזהה לא תקין`);
    schools.add(x.id);
    if (!x.name?.he?.trim()) e.push(`בית ספר ${i + 1}: חסר שם`);
  }
  for (const [i, x] of (c.sessions || []).entries()) {
    const n = `שורה ${i + 1} בחוגים בבתי הספר`;
    if (!schools.has(x.schoolId)) e.push(`${n}: לא נבחר בית ספר`);
    if (!ids.has(x.clubId)) e.push(`${n}: לא נבחר חוג`);
    if (!(Number.isInteger(x.day) && x.day >= 0 && x.day <= 4)) e.push(`${n}: יום לא תקין`);
    if (!isText(x.time, 30) || !isML(x.note, 120)) e.push(`${n}: שעה או הערה ארוכות מדי`);
  }
  const b = c.birthdays || {};
  if (!isML(b.text, 3000) || !isML(b.capacity, 200) || !isML(b.price, 200)) e.push('ימי הולדת: טקסט ארוך מדי');
  return e;
}

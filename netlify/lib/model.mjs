// Shape of the content document, v2: clubs run as groups ("sessions") at a school or at the center,
// with a weekly day and time, a minimum to open, a capacity and teachers. Older documents are upgraded here.
const L = (he = '', en = '', ru = '') => ({ he, en, ru });

export const CENTER_ID = 'center';
export const DEFAULT_REG_FIELDS = [
  { id: 'childName', type: 'text', required: true, label: L('שם הילד/ה', 'Child’s name', 'Имя ребёнка') },
  { id: 'grade', type: 'text', required: true, label: L('כיתה', 'Grade', 'Класс') },
];
export const FIELD_TYPES = { text: 'טקסט', textarea: 'טקסט ארוך', number: 'מספר', date: 'תאריך', email: 'מייל', tel: 'טלפון', select: 'בחירה מרשימה', checkbox: 'תיבת סימון', signature: 'חתימה' };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
function splitTime(t) {
  const m = String(t || '').match(/(\d{1,2}:\d{2})\s*(?:[–-]\s*(\d{1,2}:\d{2}))?/);
  const pad = (x) => (x && x.length === 4 ? '0' + x : x || '');
  return m ? [pad(m[1]), pad(m[2])] : ['', ''];
}

/** Upgrade any stored document to the current shape (idempotent). */
export function normalize(c) {
  c.settings ||= {};
  c.settings.term ||= { start: '2026-09-01', end: '2027-06-20' };
  c.schools ||= [];
  if (!c.schools.some((s) => s.id === CENTER_ID)) c.schools.unshift({ id: CENTER_ID, center: true, name: L('חממת ים (המתנ״ס)', 'Hamat Yam (community center)', 'Хамат Ям (матнас)') });
  for (const x of c.clubs || []) {
    if (!Array.isArray(x.regFields)) x.regFields = structuredClone(DEFAULT_REG_FIELDS);
  }
  for (const s of c.sessions || []) {
    if (s.start === undefined) { const [a, b] = splitTime(s.time); s.start = a; s.end = b; }
    s.end ??= '';
    s.min ??= 0;
    s.max ??= 0;
    s.teacherIds ||= [];
    s.regOpen ??= true;
    s.note ||= L();
    s.desc ||= L();
    s.coordinatorId ??= '';
    delete s.time;
  }
  return c;
}

export const timeOf = (s) => [s.start, s.end].filter(Boolean).join('–');
export const isTime = (t) => !t || TIME.test(t);

/** Lesson dates of a group: its weekday between the term start and end (YYYY-MM-DD, Israel time). */
export function lessonDates(group, term, until) {
  const out = [];
  const start = new Date((group.from || term?.start || '2026-09-01') + 'T12:00:00Z');
  const end = new Date((group.to || term?.end || '2027-06-30') + 'T12:00:00Z');
  const stop = until ? new Date(until + 'T12:00:00Z') : end;
  const d = new Date(start);
  while (d.getUTCDay() !== group.day) d.setUTCDate(d.getUTCDate() + 1);
  for (; d <= end && d <= stop; d.setUTCDate(d.getUTCDate() + 7)) out.push(d.toISOString().slice(0, 10));
  return out;
}
export const todayIL = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });

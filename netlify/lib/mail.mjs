// Optional email of each new inquiry to the center (Resend, like the Alon Shalev site).
// Env: RESEND_API_KEY, NOTIFY_FROM (a verified sender). The recipient is settings.notifyEmail
// in the admin, or NOTIFY_TO. Without them inquiries are only saved in the admin.
import { getEnvVar } from './auth.mjs';
import { TYPES } from './inquiries.mjs';

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABELS = { typeLabel: 'סוג', club: 'חוג', school: 'בית ספר', when: 'מועד החוג', name: 'שם', phone: 'טלפון', childName: 'שם הילד/ה', grade: 'כיתה', childAge: 'גיל', eventDate: 'תאריך מבוקש', kids: 'משתתפים', theme: 'נושא', message: 'הודעה', lang: 'שפת האתר (כדאי לענות באותה שפה)' };

export async function notifyInquiry(inq, to) {
  const key = getEnvVar('RESEND_API_KEY');
  const from = getEnvVar('NOTIFY_FROM');
  to = to || getEnvVar('NOTIFY_TO');
  if (!key || !from || !to) return false;
  const row = { ...inq, typeLabel: TYPES[inq.type] || inq.type, lang: inq.lang && inq.lang !== 'he' ? inq.lang : '' };
  const html = `<div dir="rtl" style="font-family:Arial,sans-serif">${Object.entries(LABELS).filter(([k]) => row[k]).map(([k, l]) => `<p><b>${l}:</b> ${esc(row[k])}</p>`).join('')}</div>`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: to.split(',').map((e) => e.trim()).filter(Boolean), subject: `${row.typeLabel} חדשה מהאתר – ${inq.club || inq.name}`, html }),
  });
  return res.ok;
}

/** Any email through Resend. Returns { ok } or { error } (Hebrew). */
export async function sendMail({ to, subject, html, text }) {
  const key = getEnvVar('RESEND_API_KEY');
  const from = getEnvVar('NOTIFY_FROM');
  if (!key || !from) return { error: 'שליחת מייל לא מוגדרת (RESEND_API_KEY ו-NOTIFY_FROM ב-Netlify)' };
  const list = String(to || '').split(',').map((e) => e.trim()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if (!list.length) return { error: 'כתובת מייל לא תקינה' };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: list, subject: String(subject).slice(0, 200), html: html || `<div dir="rtl" style="font-family:Arial,sans-serif;white-space:pre-line">${esc(text)}</div>`, text }),
  });
  return res.ok ? { ok: true } : { error: 'שליחת המייל נכשלה' };
}

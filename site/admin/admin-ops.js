/* חממת ים – admin, day-to-day work: registrations, attendance, calendar, teachers' availability,
   monthly hours, users. Uses window.HYA from admin.js (loaded right after this file). */
{
const H = () => window.HYA;
const $ = (s, r = document) => r.querySelector(s);
const REG_STATUS = { pending: 'ממתין לאישור', approved: 'אושר', waitlist: 'רשימת המתנה', rejected: 'לא אושר', cancelled: 'בוטל' };
const HOURS_STATUS = { draft: 'טיוטה', submitted: 'הוגש', approved: 'אושר' };
const att = {};          // attendance docs by group id
let hoursDoc = null;     // the month being edited
let report = null;       // last hours report
let lastInvite = null;   // { user, link }

/* ---------- helpers ---------- */
const esc = (v) => H().esc(v);
const fmt = (d) => (d ? d.split('-').reverse().join('.') : '');
const dayOf = (d) => new Date(d + 'T12:00:00Z').getUTCDay();
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const weekStart = (d) => addDays(d, -dayOf(d));
const hoursBetween = (a, b) => { if (!a || !b) return 1; const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); return Math.max(0.25, Math.round(((h2 * 60 + m2 - h1 * 60 - m1) / 60) * 4) / 4); };
function lessonDates(g, until) {
  const term = H().st.content.settings.term || {};
  const out = [];
  let d = g.from || term.start || '2026-09-01';
  const end = g.to || term.end || '2027-06-30';
  while (dayOf(d) !== g.day) d = addDays(d, 1);
  for (; d <= end && (!until || d <= until); d = addDays(d, 7)) out.push(d);
  return out;
}
const groupById = (id) => H().st.content.sessions.find((g) => g.id === id);
const clubOf = (g) => H().st.content.clubs.find((c) => c.id === g?.clubId);
const childName = (r, club) => { const f = (club?.regFields || [])[0]; return (f && r.answers?.[f.id] && typeof r.answers[f.id] === 'string' ? r.answers[f.id] : '') || r.parentName; };
const answerText = (f, v) => (f.type === 'checkbox' ? (v ? 'כן' : 'לא') : f.type === 'signature' ? (v ? 'נחתם' : 'לא נחתם') : v || '');
const subOf = (gid, date) => H().st.subs.find((x) => x.groupId === gid && x.date === date);
/** who actually teaches this lesson: the substitute if one was set, else the group's teachers */
const teachersOn = (g, date) => { const s0 = subOf(g.id, date); return s0 ? [s0.userId] : (g.teacherIds || []); };
const mySubGroups = () => { const { st } = H(); const ids = new Set(st.subs.filter((x) => x.userId === st.user.id).map((x) => x.groupId)); return st.content.sessions.filter((g) => ids.has(g.id)); };
/** does this user already teach another lesson that overlaps this one on that date? */
const busyAt = (uid, g, date) => H().st.content.sessions.some((o) => o.id !== g.id && o.active !== false && o.day === g.day && teachersOn(o, date).includes(uid) && o.start && g.start && o.start < (g.end || g.start) && g.start < (o.end || o.start));
const ownGroups = () => H().st.content.sessions.filter((g) => (g.teacherIds || []).includes(H().st.user.id));
/** groups for regs/attendance: a manager who also teaches can narrow the list to their own groups */
const workGroups = () => { const { st, myGroups } = H(); const own = ownGroups(); if (st.user.role === 'teacher') return [...myGroups(), ...mySubGroups().filter((g) => !myGroups().includes(g))]; if (!own.length) return myGroups(); if (st.ui.mine === undefined) st.ui.mine = true; return st.ui.mine ? own : myGroups(); };
const mineToggle = () => (H().st.user.role !== 'teacher' && ownGroups().length ? `<label class="chk"><input type="checkbox" data-act="mine" ${H().st.ui.mine ? 'checked' : ''}> רק הקבוצות שלי</label>` : '');
const isUnav = (uid, date) => H().st.unavail.some((x) => x.userId === uid && x.from <= date && date <= x.to);
function groupOptions(list, sel) {
  const byClub = {};
  for (const g of list) (byClub[H().ml(clubOf(g)?.name, 'he')] ||= []).push(g);
  return Object.entries(byClub).map(([club, gs]) => `<optgroup label="${esc(club)}">${gs.map((g) => `<option value="${esc(g.id)}"${g.id === sel ? ' selected' : ''}>${esc(H().groupLabel(g, { club: false }))}</option>`).join('')}</optgroup>`).join('');
}
function download(name, rows) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
}
/** WhatsApp + email boxes for a text (list, attendance, report) */
function sendBox(key, { phone = '', email = '' } = {}) {
  return `<div class="card"><h2 style="font-size:18px;margin-bottom:8px">שליחה</h2><div class="grid2">
<div class="sendbox"><label class="f">וואטסאפ למספר<small>ריק = בוחרים איש קשר בוואטסאפ</small><input data-send-phone="${key}" value="${esc(phone)}" dir="ltr" placeholder="050-1234567"></label><button class="b b-wa" data-act="send-wa" data-key="${key}">שליחה בוואטסאפ</button></div>
<div class="sendbox"><label class="f">מייל<small>אפשר כמה כתובות מופרדות בפסיק</small><input type="email" data-send-mail="${key}" value="${esc(email)}" dir="ltr"></label><button class="b b-ghost" data-act="send-mail" data-key="${key}">שליחה במייל</button></div>
</div></div>`;
}
const texts = {}; // key → () => { subject, text }

/* ---------- registrations ---------- */
const CARD = { saved: ['נשמר', 'st-approved'], pending: ['לא הושלם', 'st-pending'], failed: ['נכשל', 'st-rejected'] };
function cardCell(r, edit) {
  const c0 = r.card;
  const tag = c0 ? `<span class="tag ${CARD[c0.status]?.[1] || ''}">${CARD[c0.status]?.[0] || c0.status}${c0.last4 ? ` · ${esc(c0.last4)}` : ''}${c0.provider === 'demo' ? ' (הדגמה)' : ''}</span>` : '<span class="when">—</span>';
  return tag + (edit && c0?.status !== 'saved' ? ` <button class="linkbtn" data-act="paylink">קישור להורה</button>` : '');
}
function regText(g, withPending) {
  const club = clubOf(g);
  const list = H().st.regs.filter((r) => r.groupId === g.id && (r.status === 'approved' || (withPending && ['pending', 'waitlist'].includes(r.status))));
  const lines = list.map((r, i) => {
    const extra = (club?.regFields || []).slice(1).map((f) => (r.answers?.[f.id] !== undefined && r.answers[f.id] !== '' ? `${H().ml(f.label, 'he')}: ${answerText(f, r.answers[f.id])}` : '')).filter(Boolean).join(', ');
    return `${i + 1}. ${childName(r, club)}${extra ? ` (${extra})` : ''} – ${r.parentName} ${r.phone}${r.status !== 'approved' ? ` [${REG_STATUS[r.status]}]` : ''}`;
  });
  return { subject: `רשימת נרשמים – ${H().groupLabel(g)}`, text: `רשימת נרשמים – ${H().groupLabel(g)}\n${lines.length ? lines.join('\n') : 'אין נרשמים'}\n\nסה״כ: ${lines.length}${g.min ? ` · מינימום לפתיחה: ${g.min}` : ''}${g.max ? ` · מקסימום: ${g.max}` : ''}` };
}

function regsView() {
  const { st, canEdit } = H();
  const groups = workGroups();
  if (!groups.length) return `<div class="top"><h1>נרשמים</h1></div><div class="empty">${st.user.role === 'teacher' ? 'עדיין לא חוברו אליך קבוצות. פנה/י למנהל.' : 'אין קבוצות. מוסיפים במסך "חוגים בבתי ספר".'}</div>`;
  const gid = groups.some((g) => g.id === st.ui.rg) ? st.ui.rg : (st.ui.rg = groups[0].id);
  const g = groupById(gid);
  const club = clubOf(g);
  const fields = club?.regFields || [];
  const all = st.regs.filter((r) => r.groupId === gid);
  const f = st.ui.rgStatus || '';
  const list = all.filter((r) => !f || r.status === f);
  const n = (s) => all.filter((r) => r.status === s).length;
  const teacher = (g.teacherIds || []).map((id) => st.users.find((u) => u.id === id)).find(Boolean);
  texts.regs = () => regText(g, $('#rg-pending')?.checked);
  const edit = canEdit();
  const cardOn = (st.content.settings.payments?.provider || 'off') !== 'off' || all.some((r) => r.card);
  return `<div class="top"><div><h1>נרשמים</h1><p class="sub">${edit ? 'כל הרשמה מהאתר מגיעה כ"ממתין לאישור". באתר נספרות רק הרשמות שאושרו.' : 'הנרשמים לקבוצות שלך.'}</p></div></div>
<div class="filters">
<select data-ui="rg" aria-label="קבוצה">${groupOptions(groups, gid)}</select>
<select data-ui="rgStatus" aria-label="סטטוס"><option value="">כל הסטטוסים</option>${Object.entries(REG_STATUS).map(([k, v]) => `<option value="${k}"${k === f ? ' selected' : ''}>${v}</option>`).join('')}</select>
<button class="b b-ghost" data-act="regs-csv">ייצוא ל-CSV</button>
${mineToggle()}
</div>
<div class="sum"><span>אושרו: ${n('approved')}</span><span>ממתינים: ${n('pending')}</span><span>רשימת המתנה: ${n('waitlist')}</span>${g.min ? `<span>מינימום לפתיחה: ${g.min}${n('approved') >= g.min ? ' ✓' : ` (חסרים ${g.min - n('approved')})`}</span>` : ''}${g.max ? `<span>מקסימום: ${g.max}</span>` : ''}<span>מורים: ${esc((g.teacherIds || []).map(H().userName).join(', ') || '—')}</span></div>
${list.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>#</th>${fields.map((x) => `<th>${esc(H().ml(x.label, 'he'))}</th>`).join('')}<th>הורה</th><th>טלפון</th>${cardOn ? '<th>אשראי</th>' : ''}<th>סטטוס</th>${edit ? '<th>הערה</th><th></th>' : ''}</tr></thead><tbody>
${list.map((r, i) => `<tr data-reg="${r.id}">
<td>${i + 1}</td>
${fields.map((x) => `<td>${x.type === 'signature' && r.answers?.[x.id] ? `<button class="linkbtn" data-act="sig-show" data-f="${esc(x.id)}">הצגת החתימה</button>` : esc(answerText(x, r.answers?.[x.id]))}</td>`).join('')}
<td>${esc(r.parentName)}${r.lang && r.lang !== 'he' ? ` <span class="tag">${r.lang === 'en' ? 'EN' : 'RU'}</span>` : ''}${r.email ? `<br><a href="mailto:${esc(r.email)}" class="when" dir="ltr">${esc(r.email)}</a>` : ''}</td>
<td><a href="tel:${esc(r.phone)}" dir="ltr">${esc(r.phone)}</a> <a class="b b-wa b-sm" href="${H().waHref(r.phone, '')}" target="_blank" rel="noopener" aria-label="וואטסאפ להורה">WA</a></td>
${cardOn ? `<td>${cardCell(r, edit)}</td>` : ''}
<td>${edit ? `<select class="inl" data-reg-field="status">${Object.entries(REG_STATUS).map(([k, v]) => `<option value="${k}"${k === r.status ? ' selected' : ''}>${v}</option>`).join('')}</select>` : `<span class="tag st-${r.status}">${REG_STATUS[r.status]}</span>`}</td>
${edit ? `<td><input class="inl" data-reg-field="note" value="${esc(r.note || '')}" placeholder="הערה"></td><td><button class="b b-danger b-sm" data-act="reg-del">מחיקה</button></td>` : ''}
</tr>`).join('')}
</tbody></table></div>` : '<div class="empty">אין נרשמים להצגה.</div>'}
${edit ? `<details class="card" style="margin-top:14px"><summary style="cursor:pointer;font-weight:700">+ הוספת נרשם ידנית</summary>
<form id="reg-add" style="margin-top:12px"><div class="grid3">
${fields.filter((x) => x.type !== 'signature').map((x) => x.type === 'checkbox' ? `<label class="chk"><input type="checkbox" data-ans="${esc(x.id)}"> ${esc(H().ml(x.label, 'he'))}</label>` : x.type === 'select' ? `<label class="f">${esc(H().ml(x.label, 'he'))}<select data-ans="${esc(x.id)}"><option value="">—</option>${(x.options?.he || []).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>` : `<label class="f">${esc(H().ml(x.label, 'he'))}<input data-ans="${esc(x.id)}" type="${['number', 'date', 'email', 'tel'].includes(x.type) ? x.type : 'text'}"></label>`).join('')}
<label class="f">שם ההורה<input name="parentName" required></label>
<label class="f">טלפון<input name="phone" dir="ltr" required></label>
<label class="f">מייל<input name="email" type="email" dir="ltr"></label>
<label class="f">סטטוס<select name="status">${Object.entries(REG_STATUS).map(([k, v]) => `<option value="${k}"${k === 'approved' ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
</div><button class="b b-pri" style="margin-top:10px">הוספה</button></form></details>` : ''}
<label class="chk" style="margin:14px 0 0"><input type="checkbox" id="rg-pending"> לכלול ברשימה לשליחה גם ממתינים ורשימת המתנה</label>
${sendBox('regs', { phone: teacher?.phone || '' })}`;
}

/* ---------- attendance ---------- */
function attView() {
  const { st } = H();
  const groups = workGroups().filter((g) => g.active !== false);
  if (!groups.length) return `<div class="top"><h1>נוכחות</h1></div><div class="empty">אין קבוצות להצגה.</div>`;
  const gid = groups.some((g) => g.id === st.ui.ag) ? st.ui.ag : (st.ui.ag = groups[0].id);
  const g = groupById(gid);
  const club = clubOf(g);
  const today = H().todayIL();
  const dates = lessonDates(g);
  const past = dates.filter((d) => d <= today);
  if (!dates.includes(st.ui.ad)) st.ui.ad = past[past.length - 1] || dates[0] || today;
  const date = st.ui.ad;
  const kids = st.regs.filter((r) => r.groupId === gid && r.status === 'approved').sort((a, b) => childName(a, club).localeCompare(childName(b, club), 'he'));
  const doc = att[gid];
  if (!doc) { loadAtt(gid); return `<div class="top"><h1>נוכחות</h1></div><p class="sub">טוען…</p>`; }
  const marked = doc.dates[date] || {};
  const upd = doc.updated?.[date];
  const shown = past.slice(-12);
  texts.att = () => {
    const present = kids.filter((k) => marked[k.id]);
    const absent = kids.filter((k) => !marked[k.id]);
    return { subject: `נוכחות ${fmt(date)} – ${H().groupLabel(g)}`, text: `נוכחות ${fmt(date)} – ${H().groupLabel(g)}\nנכחו ${present.length} מתוך ${kids.length}\n\nנכחו:\n${present.map((k) => '✓ ' + childName(k, club)).join('\n') || '—'}\n\nחסרו:\n${absent.map((k) => '✗ ' + childName(k, club)).join('\n') || '—'}` };
  };
  return `<div class="top"><div><h1>נוכחות</h1><p class="sub">מסמנים מי הגיע לכל שיעור. הרשימה כוללת נרשמים שאושרו.</p></div></div>
<div class="filters">
<select data-ui="ag" aria-label="קבוצה">${groupOptions(groups, gid)}</select>
<select data-ui="ad" aria-label="תאריך השיעור">${dates.map((d) => `<option value="${d}"${d === date ? ' selected' : ''}>${fmt(d)}${d === today ? ' (היום)' : d > today ? ' (עתידי)' : ''}${(g.teacherIds || []).some((u) => isUnav(u, d)) ? ' – מורה לא זמין' : ''}</option>`).join('')}</select>
${mineToggle()}
</div>
${kids.length ? `<div class="card"><div class="top" style="margin-bottom:8px"><h2 style="font-size:20px">שיעור ${fmt(date)} · ${Object.values(marked).filter(Boolean).length}/${kids.length} נכחו</h2><div class="row"><button class="b b-ghost b-sm" data-act="att-all">כולם הגיעו</button><button class="b b-ghost b-sm" data-act="att-none">ניקוי</button></div></div>
<div class="att" id="att-list">${kids.map((k) => `<label class="${marked[k.id] ? 'on' : ''}"><input type="checkbox" data-kid="${k.id}" ${marked[k.id] ? 'checked' : ''}> ${esc(childName(k, club))}</label>`).join('')}</div>
<div class="row" style="margin-top:12px"><button class="b b-pri" data-act="att-save">שמירת נוכחות</button>${upd ? `<span class="when">נשמר ${new Date(upd.at).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(upd.by)}</span>` : '<span class="when">עוד לא נשמר לתאריך הזה</span>'}</div></div>
<div class="card"><div class="top" style="margin-bottom:8px"><h2 style="font-size:20px">סיכום ${shown.length} השיעורים האחרונים</h2><button class="b b-ghost b-sm" data-act="att-csv">ייצוא כל השיעורים ל-CSV</button></div>
<div class="scroll"><table class="tbl grid-att"><thead><tr><th>ילד/ה</th>${shown.map((d) => `<th>${fmt(d).slice(0, 5)}</th>`).join('')}<th>סה״כ</th></tr></thead><tbody>
${kids.map((k) => { const n = shown.filter((d) => doc.dates[d]?.[k.id]).length; return `<tr><td>${esc(childName(k, club))}</td>${shown.map((d) => `<td>${doc.dates[d] ? (doc.dates[d][k.id] ? '✓' : '✗') : ''}</td>`).join('')}<td><b>${n}/${shown.filter((d) => doc.dates[d]).length}</b></td></tr>`; }).join('')}
</tbody></table></div><p class="ml-note">✓ נכח · ✗ לא נכח · ריק = לא סומנה נוכחות בשיעור</p></div>
${sendBox('att')}` : '<div class="empty">אין נרשמים שאושרו בקבוצה הזו.</div>'}`;
}
async function loadAtt(gid) {
  try { att[gid] = await H().api('attendance/' + gid); H().render(); } catch (e) { H().toast(e.message, true); }
}

/* ---------- calendar ---------- */
function calView() {
  const { st, userName, groupLabel } = H();
  const c = st.content;
  const today = H().todayIL();
  const ws = st.ui.cw || (st.ui.cw = weekStart(today));
  const f = st.ui.cf ||= { teacher: st.user.role === 'teacher' || ownGroups().length ? st.user.id : '', club: '', day: '', place: '' };
  const groups = c.sessions.filter((g) => g.active !== false
    && (!f.teacher || (f.teacher === '-' ? !(g.teacherIds || []).length : (g.teacherIds || []).includes(f.teacher) || st.subs.some((x) => x.groupId === g.id && x.userId === f.teacher)))
    && (!f.club || g.clubId === f.club) && (f.day === '' || g.day === Number(f.day)) && (!f.place || g.schoolId === f.place));
  const days = [0, 1, 2, 3, 4, 5].filter((d) => d < 5 || groups.some((g) => g.day === 5));
  const teachers = st.users.filter((u) => u.active !== false && u.role !== 'admin' || c.sessions.some((g) => (g.teacherIds || []).includes(u.id)));
  const edit = H().canEdit();
  const opt = (v, l, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`;
  return `<div class="top"><div><h1>יומן חוגים</h1><p class="sub">כל הקבוצות לפי ימים ושעות, עם המורים. שיעור שהמורה שלו סימן שאינו זמין מסומן באדום${H().canEdit() ? ', ובלחיצה על "החלפת מורה" קובעים מחליף לאותו שיעור בלבד' : ''}.</p></div>
<div class="row"><button class="b b-ghost b-sm" data-act="cal-prev" aria-label="שבוע קודם">→</button><b>${fmt(ws)} – ${fmt(addDays(ws, 5))}</b><button class="b b-ghost b-sm" data-act="cal-next" aria-label="שבוע הבא">←</button><button class="b b-ghost b-sm" data-act="cal-today">השבוע</button></div></div>
<div class="filters">
<select data-cal="teacher" aria-label="מורה">${opt('', 'כל המורים', f.teacher)}${teachers.map((u) => opt(u.id, u.name, f.teacher)).join('')}${opt('-', 'בלי מורה', f.teacher)}</select>
<select data-cal="club" aria-label="חוג">${opt('', 'כל החוגים', f.club)}${c.clubs.map((x) => opt(x.id, H().ml(x.name, 'he'), f.club)).join('')}</select>
<select data-cal="day" aria-label="יום">${opt('', 'כל הימים', f.day)}${H().DAYS.map((d, i) => opt(i, d, f.day)).join('')}</select>
<select data-cal="place" aria-label="מקום">${opt('', 'כל המקומות', f.place)}${c.schools.map((x) => opt(x.id, H().ml(x.name, 'he'), f.place)).join('')}</select>
</div>
<div class="cal">${days.filter((d) => f.day === '' || d === Number(f.day)).map((d) => {
    const date = addDays(ws, d);
    const list = groups.filter((g) => g.day === d).filter((g) => !f.teacher || f.teacher === '-' || teachersOn(g, date).includes(f.teacher) || (g.teacherIds || []).includes(f.teacher)).sort((a, b) => (a.start || '99').localeCompare(b.start || '99'));
    return `<div class="cal-day${date === today ? ' today' : ''}"><h3>יום ${H().DAYS[d]}<small>${fmt(date)}</small></h3>${list.map((g) => {
      const club = clubOf(g);
      const sub = subOf(g.id, date);
      const off = (g.teacherIds || []).filter((u) => isUnav(u, date));
      const inTerm = lessonDates(g).includes(date);
      const key = `${g.id}|${date}`;
      const who = sub
        ? `<span><s>${esc((g.teacherIds || []).map(userName).join(', '))}</s></span><span class="sub-tag">מחליף/ה: ${esc(userName(sub.userId))}</span>${sub.note ? `<span class="when">${esc(sub.note)}</span>` : ''}`
        : `<span>${(g.teacherIds || []).length ? esc(g.teacherIds.map(userName).join(', ')) : '<span class="warn">אין מורה</span>'}</span>${off.length ? `<span class="warn">לא זמין/ה: ${esc(off.map(userName).join(', '))}</span>` : ''}`;
      const form = st.ui.subEdit === key ? `<div class="subform">
<label class="f">מורה מחליף/ה לשיעור הזה<select data-sub-user>${'<option value="">בחרו…</option>' + st.users.filter((u) => u.active !== false && !(g.teacherIds || []).includes(u.id)).sort((a, b) => isUnav(a.id, date) - isUnav(b.id, date) || a.name.localeCompare(b.name, 'he')).map((u) => `<option value="${esc(u.id)}"${sub?.userId === u.id ? ' selected' : ''}${isUnav(u.id, date) ? ' disabled' : ''}>${esc(u.name)} · ${H().ROLES[u.role]}${isUnav(u.id, date) ? ' (לא זמין/ה)' : busyAt(u.id, g, date) ? ' (יש לו/ה שיעור באותה שעה)' : ''}</option>`).join('')}</select></label>
<label class="f">הערה<input data-sub-note value="${esc(sub?.note || '')}" placeholder="לא חובה"></label>
<label class="chk"><input type="checkbox" data-sub-mail checked> לשלוח מייל למחליף/ה</label>
<div class="row"><button class="b b-pri b-sm" data-act="sub-save" data-g="${esc(g.id)}" data-d="${date}">שמירה</button>${sub ? `<button class="b b-danger b-sm" data-act="sub-del" data-g="${esc(g.id)}" data-d="${date}">ביטול ההחלפה</button>` : ''}<button class="b b-ghost b-sm" data-act="sub-cancel">סגירה</button></div></div>` : '';
      const btn = edit && inTerm && st.ui.subEdit !== key ? `<button class="linkbtn ev-btn${off.length && !sub ? ' urgent' : ''}" data-act="sub-open" data-k="${esc(key)}">${sub ? 'שינוי המחליף/ה' : 'החלפת מורה'}</button>` : '';
      return `<div class="ev${inTerm ? '' : ' off'}${sub ? ' has-sub' : ''}" style="--c:${esc(club?.color || '#22D3EE')}"><b>${esc(H().ml(club?.name, 'he'))}</b><span class="ev-time" dir="ltr">${esc([g.start, g.end].filter(Boolean).join('–') || 'שעה לא נקבעה')}</span><span>${esc(H().ml(c.schools.find((s) => s.id === g.schoolId)?.name, 'he'))}</span>${who}${inTerm ? '' : '<span class="when">מחוץ לשנת הפעילות</span>'}${btn}${form}</div>`;
    }).join('') || '<span class="when">אין חוגים</span>'}</div>`;
  }).join('')}</div>`;
}

/* ---------- availability ---------- */
function unavailView() {
  const { st, userName } = H();
  const today = H().todayIL();
  const teacher = st.user.role === 'teacher';
  const upcoming = st.unavail.filter((x) => x.to >= today);
  const past = st.unavail.filter((x) => x.to < today).reverse();
  const lessons = (x) => { let n = 0; for (let d = x.from; d <= x.to; d = addDays(d, 1)) n += st.content.sessions.filter((g) => g.active !== false && (g.teacherIds || []).includes(x.userId) && g.day === dayOf(d) && lessonDates(g).includes(d)).length; return n; };
  const row = (x) => `<div class="card inq" style="margin-bottom:8px"><div class="inq-h">${teacher ? '' : `<h3>${esc(userName(x.userId))}</h3>`}<b>${x.from === x.to ? fmt(x.from) : `${fmt(x.from)} – ${fmt(x.to)}`}</b><span class="tag">${lessons(x)} שיעורים</span>${x.note ? `<span class="when">${esc(x.note)}</span>` : ''}<button class="b b-danger b-sm" data-act="unav-del" data-id="${x.id}" style="margin-inline-start:auto">מחיקה</button></div></div>`;
  const tUsers = st.users.filter((u) => u.active !== false);
  return `<div class="top"><div><h1>${teacher ? 'הזמינות שלי' : 'זמינות מורים'}</h1><p class="sub">מסמנים יום או תקופה שבהם לא ניתן להגיע. המנהל מקבל מייל מיד, עם רשימת השיעורים שצריך להם מחליף.</p></div></div>
<form class="card" id="unav-add"><div class="grid3">
${teacher ? '' : `<label class="f">מורה<select name="userId" required>${tUsers.map((u) => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select></label>`}
<label class="f">מתאריך<input type="date" name="from" min="${today}" required></label>
<label class="f">עד תאריך<small>ליום אחד – אותו תאריך או ריק</small><input type="date" name="to" min="${today}"></label>
<label class="f" style="grid-column:1/-1">הערה<input name="note" placeholder="למשל: מילואים, מחלה, חופשה"></label>
</div><button class="b b-pri" style="margin-top:10px">שמירה ושליחה למנהל</button></form>
<h2 style="font-size:20px;margin:16px 0 8px">קרובים (${upcoming.length})</h2>
${upcoming.length ? upcoming.map(row).join('') : '<div class="empty">אין ימים שסומנו.</div>'}
${past.length ? `<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">שעברו (${past.length})</summary><div style="margin-top:8px">${past.map(row).join('')}</div></details>` : ''}`;
}

/* ---------- hours ---------- */
function myHours() {
  const { st, myGroups } = H();
  const month = st.ui.hm || (st.ui.hm = H().todayIL().slice(0, 7));
  if (!hoursDoc || hoursDoc._key !== `${st.user.id}/${month}`) { loadHours(month); return '<p class="sub">טוען…</p>'; }
  const locked = hoursDoc.status === 'approved';
  const groups = [...ownGroups(), ...mySubGroups().filter((g) => !ownGroups().includes(g))];
  const total = hoursDoc.rows.reduce((a, r) => a + (Number(r.hours) || 0), 0);
  return `<div class="filters"><label class="f" style="flex-direction:row">חודש <input type="month" data-ui="hm" value="${month}"></label><span class="tag st-${hoursDoc.status}">${HOURS_STATUS[hoursDoc.status]}</span>${hoursDoc.submittedAt ? `<span class="when">הוגש ${new Date(hoursDoc.submittedAt).toLocaleDateString('he-IL')}</span>` : ''}</div>
<div class="card">
<div class="scroll"><table class="tbl stack"><thead><tr><th>תאריך</th><th>קבוצה / פעילות</th><th>שעות</th><th>הערה</th><th></th></tr></thead><tbody>
${hoursDoc.rows.map((r, k) => `<tr data-hr="${k}">
<td><input class="inl" type="date" data-hf="date" value="${esc(r.date)}" min="${month}-01" max="${month}-31" ${locked ? 'disabled' : ''}></td>
<td><select class="inl" data-hf="groupId" ${locked ? 'disabled' : ''}><option value="">אחר (ישיבה, הכנה…)</option>${groups.map((g) => `<option value="${esc(g.id)}"${g.id === r.groupId ? ' selected' : ''}>${esc(H().groupLabel(g))}</option>`).join('')}</select></td>
<td><input class="inl" type="number" step="0.25" min="0.25" max="16" data-hf="hours" value="${esc(r.hours)}" style="width:90px" ${locked ? 'disabled' : ''}></td>
<td><input class="inl" data-hf="note" value="${esc(r.note || '')}" ${locked ? 'disabled' : ''}></td>
<td>${locked ? '' : `<button class="b b-danger b-sm" data-act="hr-del" data-k="${k}">מחיקה</button>`}</td></tr>`).join('') || '<tr><td colspan="5" class="when">אין שורות. אפשר למלא אוטומטית מהשיעורים שלך.</td></tr>'}
</tbody></table></div>
<p style="font-size:18px;margin:12px 0"><b>סה״כ: ${Math.round(total * 100) / 100} שעות</b></p>
${locked ? '<p class="sub">החודש אושר על ידי המנהל.</p>' : `<div class="row">
<button class="b b-ghost" data-act="hr-auto">מילוי אוטומטי מהשיעורים שלי בחודש</button>
<button class="b b-ghost" data-act="hr-add">+ שורה</button>
<button class="b b-pri" data-act="hr-save" data-status="draft">שמירה</button>
${hoursDoc.status === 'draft' ? '<button class="b b-pri" data-act="hr-save" data-status="submitted">הגשה למנהל</button>' : '<button class="b b-ghost" data-act="hr-save" data-status="draft">החזרה לטיוטה</button>'}
</div><p class="ml-note">המילוי האוטומטי מוסיף את השיעורים של הקבוצות שלך בחודש (לפי שעות הקבוצה), בלי ימים שסימנת שאינך זמין/ה ובלי תאריכים שכבר מופיעים.</p>`}
</div>`;
}
async function loadHours(month) {
  try { const d = await H().api(`hours?month=${month}`); hoursDoc = { ...d, _key: `${H().st.user.id}/${month}` }; H().render(); } catch (e) { H().toast(e.message, true); }
}
function readHourRows() {
  return [...document.querySelectorAll('[data-hr]')].map((tr) => {
    const k = Number(tr.dataset.hr);
    const v = (n) => tr.querySelector(`[data-hf=${n}]`).value;
    return { id: hoursDoc.rows[k].id, date: v('date'), groupId: v('groupId'), hours: Number(v('hours')), note: v('note') };
  });
}

function hoursReport() {
  const { st } = H();
  const c = st.content;
  const r = st.ui.hr ||= { from: H().todayIL().slice(0, 7), to: H().todayIL().slice(0, 7), user: '', club: '', place: '', status: '' };
  const opt = (v, l, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`;
  let body = '<p class="sub">בחרו טווח ולחצו "הצגת דוח".</p>';
  if (report) {
    const rows = report.items.filter((it) => (!r.user || it.userId === r.user) && (!r.status || it.status === r.status)).flatMap((it) => it.rows.map((x) => { const g = groupById(x.groupId); return { ...x, it, g, club: g ? H().ml(clubOf(g)?.name, 'he') : '', clubId: g?.clubId || '', place: g ? H().ml(c.schools.find((s) => s.id === g.schoolId)?.name, 'he') : '', placeId: g?.schoolId || '' }; }))
      .filter((x) => (!r.club || x.clubId === r.club) && (!r.place || x.placeId === r.place)).sort((a, b) => a.it.name.localeCompare(b.it.name, 'he') || a.date.localeCompare(b.date));
    const byUser = {};
    for (const x of rows) (byUser[x.it.name] ||= 0), (byUser[x.it.name] += x.hours);
    const total = rows.reduce((a, x) => a + x.hours, 0);
    const months = report.items.filter((it) => (!r.user || it.userId === r.user) && (!r.status || it.status === r.status));
    texts.hours = () => ({ subject: `דוח שעות ${r.from === r.to ? r.from : `${r.from} – ${r.to}`}`, text: `דוח שעות ${r.from === r.to ? r.from : `${r.from} – ${r.to}`}\n\n${Object.entries(byUser).map(([n, h]) => `${n}: ${Math.round(h * 100) / 100} שעות`).join('\n')}\n\nסה״כ: ${Math.round(total * 100) / 100} שעות` });
    st.ui.reportRows = rows;
    body = `<div class="sum">${Object.entries(byUser).map(([n, h]) => `<span>${esc(n)}: ${Math.round(h * 100) / 100}</span>`).join('')}<span><b>סה״כ: ${Math.round(total * 100) / 100} שעות</b></span></div>
<div class="card"><h2 style="font-size:18px;margin-bottom:8px">אישור חודשים</h2>${months.length ? months.map((it) => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(it.name)}</b> · ${it.month} · ${Math.round(it.rows.reduce((a, x) => a + x.hours, 0) * 100) / 100} שעות <span class="tag st-${it.status}">${HOURS_STATUS[it.status]}</span>${it.status !== 'approved' ? `<button class="b b-pri b-sm" data-act="hr-approve" data-user="${esc(it.userId)}" data-month="${it.month}">אישור</button>` : `<button class="b b-ghost b-sm" data-act="hr-reopen" data-user="${esc(it.userId)}" data-month="${it.month}">ביטול אישור</button>`}</div>`).join('') : '<p class="sub">אין דיווחים בטווח.</p>'}</div>
<div class="scroll"><table class="tbl stack"><thead><tr><th>מורה</th><th>תאריך</th><th>חוג</th><th>מקום</th><th>שעות</th><th>הערה</th><th>סטטוס</th></tr></thead><tbody>
${rows.map((x) => `<tr><td>${esc(x.it.name)}</td><td>${fmt(x.date)}</td><td>${esc(x.club || 'אחר')}</td><td>${esc(x.place)}</td><td>${x.hours}</td><td>${esc(x.note)}</td><td><span class="tag st-${x.it.status}">${HOURS_STATUS[x.it.status]}</span></td></tr>`).join('') || '<tr><td colspan="7" class="when">אין שורות.</td></tr>'}
</tbody></table></div>
<div class="row" style="margin-top:10px"><button class="b b-ghost" data-act="hr-csv">ייצוא ל-CSV</button></div>
${sendBox('hours')}`;
  }
  const people = st.users;
  return `<div class="filters">
<label class="f">מחודש<input type="month" data-rep="from" value="${r.from}"></label>
<label class="f">עד חודש<input type="month" data-rep="to" value="${r.to}"></label>
<label class="f">מורה<select data-rep="user">${opt('', 'כולם', r.user)}${people.map((u) => opt(u.id, u.name, r.user)).join('')}</select></label>
<label class="f">חוג<select data-rep="club">${opt('', 'כל החוגים', r.club)}${c.clubs.map((x) => opt(x.id, H().ml(x.name, 'he'), r.club)).join('')}</select></label>
<label class="f">מקום<select data-rep="place">${opt('', 'כל המקומות', r.place)}${c.schools.map((x) => opt(x.id, H().ml(x.name, 'he'), r.place)).join('')}</select></label>
<label class="f">סטטוס<select data-rep="status">${opt('', 'הכול', r.status)}${Object.entries(HOURS_STATUS).map(([k, v]) => opt(k, v, r.status)).join('')}</select></label>
<button class="b b-pri" data-act="hr-report" style="align-self:end">הצגת דוח</button>
</div>${body}`;
}

function hoursView() {
  const { st, canEdit } = H();
  const tab = canEdit() ? (st.ui.htab ||= st.user.id === 'owner' ? 'report' : 'mine') : 'mine';
  return `<div class="top"><div><h1>${canEdit() ? 'שעות' : 'השעות שלי'}</h1><p class="sub">${canEdit() ? 'המורים מדווחים שעות לכל חודש ומגישים. כאן מאשרים ומפיקים דוח לפי חודש או תקופה, מורה, חוג ומקום.' : 'מדווחים את השעות של כל חודש ומגישים למנהל.'}</p></div>
${canEdit() ? `<div class="seg" role="group">${st.user.id !== 'owner' ? `<button data-act="htab" data-tab="mine" aria-pressed="${tab === 'mine'}">השעות שלי</button>` : ''}<button data-act="htab" data-tab="report" aria-pressed="${tab === 'report'}">דוח שעות</button></div>` : ''}</div>
${tab === 'report' ? hoursReport() : myHours()}`;
}

/* ---------- users ---------- */
function inviteBox() {
  if (!lastInvite) return '';
  const { user, link } = lastInvite;
  texts.invite = () => ({ subject: 'הזמנה לניהול חממת ים', text: `שלום ${user.name},\nנפתח לך חשבון במערכת הניהול של חממת ים (${H().ROLES[user.role]}).\nכדי לבחור סיסמה ולהיכנס: ${link}\nהקישור בתוקף 7 ימים.` });
  return `<div class="card" style="border-color:#99F6E4;background:#F0FDFA"><h2 style="font-size:18px">קישור הזמנה ל${esc(user.name)}</h2><p class="sub">שלחו את הקישור. בו בוחרים סיסמה (בתוקף 7 ימים).</p><div class="invite-link">${esc(link)}</div>
<div class="row" style="margin-top:8px"><button class="b b-ghost b-sm" data-act="copy-invite">העתקה</button></div></div>${sendBox('invite', { phone: user.phone || '', email: user.email || '' })}`;
}
function usersView() {
  const { st } = H();
  const c = st.content;
  const edit = st.ui.ue;
  const gOf = (u) => c.sessions.filter((g) => (g.teacherIds || []).includes(u.id));
  const status = (u) => (u.active === false ? '<span class="tag st-cancelled">מושבת</span>' : u.hasPassword ? '<span class="tag st-approved">פעיל</span>' : '<span class="tag st-pending">ממתין לבחירת סיסמה</span>');
  const form = (u) => `<form class="card" data-user-form="${u ? esc(u.id) : 'new'}"><h2 style="font-size:18px;margin-bottom:8px">${u ? 'עריכת ' + esc(u.name) : 'משתמש חדש'}</h2><div class="grid3">
<label class="f">שם<input name="name" value="${esc(u?.name || '')}" required></label>
<label class="f">מייל (להתחברות)<input name="email" type="email" value="${esc(u?.email || '')}" dir="ltr" required></label>
<label class="f">טלפון<input name="phone" value="${esc(u?.phone || '')}" dir="ltr"></label>
<label class="f">סוג משתמש<select name="role">${Object.entries(H().ROLES).map(([k, v]) => `<option value="${k}"${(u?.role || 'teacher') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
${u ? `<label class="chk" style="align-self:end;min-height:42px"><input type="checkbox" name="active" ${u.active !== false ? 'checked' : ''}> פעיל</label>` : ''}
</div>
<div style="margin-top:12px"><b>קבוצות שהמשתמש מלמד</b><p class="ml-note" style="margin:2px 0 6px">מורה רואה רק את הקבוצות האלה: נרשמים, נוכחות ושעות.</p><div class="grid3">${c.sessions.map((g) => `<label class="chk"><input type="checkbox" name="g" value="${esc(g.id)}" ${u && (g.teacherIds || []).includes(u.id) ? 'checked' : ''}> ${esc(H().groupLabel(g))}</label>`).join('')}</div></div>
<div class="row" style="margin-top:12px"><button class="b b-pri">${u ? 'שמירה' : 'יצירה וקישור הזמנה'}</button><button type="button" class="b b-ghost" data-act="user-cancel">ביטול</button></div></form>`;
  return `<div class="top"><div><h1>משתמשים</h1><p class="sub">מנהל – הכול. רכז – הכול חוץ ממשתמשים והגדרות. מורה – רק הקבוצות שלו: נרשמים, נוכחות, יומן, זמינות ושעות.</p></div><button class="b b-pri" data-act="user-new">+ משתמש</button></div>
${inviteBox()}
${edit === 'new' ? form(null) : ''}
${st.users.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>שם</th><th>סוג</th><th>מייל</th><th>טלפון</th><th>קבוצות</th><th>מצב</th><th></th></tr></thead><tbody>
${st.users.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${H().ROLES[u.role]}</td><td dir="ltr">${esc(u.email)}</td><td dir="ltr">${esc(u.phone || '')}</td><td>${gOf(u).length}</td><td>${status(u)}</td>
<td><div class="row"><button class="b b-ghost b-sm" data-act="user-edit" data-id="${esc(u.id)}">עריכה</button><button class="b b-ghost b-sm" data-act="user-invite" data-id="${esc(u.id)}">${u.hasPassword ? 'קישור לאיפוס סיסמה' : 'קישור הזמנה'}</button><button class="b b-danger b-sm" data-act="user-del" data-id="${esc(u.id)}">מחיקה</button></div></td></tr>
${edit === u.id ? `<tr><td colspan="7">${form(u)}</td></tr>` : ''}`).join('')}
</tbody></table></div>` : '<div class="empty">עדיין אין משתמשים. המנהל הראשי נכנס עם הסיסמה מ-Netlify.</div>'}`;
}

function accountView() {
  const { st } = H();
  return `<div class="top"><h1>החשבון שלי</h1></div>
<div class="card"><p><b>${esc(st.user.name)}</b> · ${H().ROLES[st.user.role]}${st.user.email ? ` · <span dir="ltr">${esc(st.user.email)}</span>` : ''}</p></div>
${st.user.id === 'owner' ? '<p class="sub">את הסיסמה הראשית משנים ב-Netlify (ADMIN_PASSWORD). מומלץ ליצור לעצמך משתמש מנהל אישי במסך "משתמשים".</p>' : `<form class="card" id="pw-form" style="max-width:420px;display:grid;gap:10px"><h2 style="font-size:18px">שינוי סיסמה</h2>
<label class="f">סיסמה נוכחית<input type="password" name="old" autocomplete="current-password" required></label>
<label class="f">סיסמה חדשה (8 תווים לפחות)<input type="password" name="new" autocomplete="new-password" minlength="8" required></label>
<button class="b b-pri">שמירה</button></form>`}`;
}

/* ---------- dashboards ---------- */
function teacherDash() {
  const { st, myGroups } = H();
  const today = H().todayIL();
  const ws = weekStart(today);
  const week = [];
  for (let d = 0; d < 6; d++) { const date = addDays(ws, d); for (const g of [...myGroups(), ...mySubGroups()]) if (g.active !== false && g.day === d && lessonDates(g).includes(date) && !week.some((w) => w.g === g && w.date === date)) { const s0 = subOf(g.id, date); if (s0 && s0.userId !== st.user.id && !(g.teacherIds || []).includes(st.user.id)) continue; if (!s0 && !(g.teacherIds || []).includes(st.user.id)) continue; week.push({ date, g, sub: s0 }); } }
  week.sort((a, b) => a.date.localeCompare(b.date) || (a.g.start || '').localeCompare(b.g.start || ''));
  const pend = st.regs.filter((r) => r.status === 'approved').length;
  return `<div class="top"><div><h1>שלום ${esc(st.user.name)}</h1><p class="sub">הקבוצות שלך: ${myGroups().length} · נרשמים שאושרו: ${pend}</p></div></div>
<div class="card"><h2 style="font-size:20px;margin-bottom:10px">השיעורים שלי השבוע</h2>${week.length ? week.map(({ date, g, sub }) => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${fmt(date)}</b> <span>${esc(H().groupLabel(g))}</span>${sub ? (sub.userId === st.user.id ? ' <span class="tag sub-tag">את/ה מחליף/ה</span>' : ` <span class="tag">הוחלף/ה: ${esc(H().userName(sub.userId))}</span>`) : ''}${isUnav(st.user.id, date) ? ' <span class="tag st-rejected">סימנת שאינך זמין/ה</span>' : ''}${date <= today ? ` <button class="b b-ghost b-sm" data-act="go-att" data-g="${esc(g.id)}" data-d="${date}">נוכחות</button>` : ''}</div>`).join('') : '<p class="sub">אין שיעורים השבוע.</p>'}</div>
<div class="row"><button class="b b-ghost" data-act="go" data-view="unavail">סימון יום שאינני זמין/ה</button><button class="b b-ghost" data-act="go" data-view="hours">דיווח שעות</button></div>`;
}
function unavailSoon() {
  const { st, userName } = H();
  const today = H().todayIL();
  const soon = st.unavail.filter((x) => x.to >= today && x.from <= addDays(today, 30));
  const total = (x) => { let n = 0; for (let d = x.from > today ? x.from : today; d <= x.to; d = addDays(d, 1)) n += st.content.sessions.filter((g) => g.active !== false && (g.teacherIds || []).includes(x.userId) && g.day === dayOf(d) && lessonDates(g).includes(d)).length; return n; };
  const open = (x) => { let n = 0; for (let d = x.from > today ? x.from : today; d <= x.to; d = addDays(d, 1)) n += st.content.sessions.filter((g) => g.active !== false && (g.teacherIds || []).includes(x.userId) && g.day === dayOf(d) && lessonDates(g).includes(d) && !subOf(g.id, d)).length; return n; };
  return soon.length ? `<div class="card" style="border-color:#FECACA;background:#FEF2F2"><h2 style="font-size:20px;margin-bottom:8px">מורים שלא זמינים ב-30 הימים הקרובים</h2>${soon.map((x) => `<div class="row" style="padding:4px 0"><b>${esc(userName(x.userId))}</b> · ${x.from === x.to ? fmt(x.from) : `${fmt(x.from)} – ${fmt(x.to)}`}${x.note ? ` · ${esc(x.note)}` : ''}${H().canEdit() ? (!total(x) ? ' <span class="tag">אין לו/ה שיעורים בימים האלה</span>' : open(x) ? ` <span class="tag st-rejected">${open(x)} שיעורים בלי מחליף</span>` : ' <span class="tag st-approved">יש מחליפים לכל השיעורים</span>') : ''}</div>`).join('')}<button class="linkbtn" data-act="go" data-view="calendar">ליומן לקביעת מחליפים</button></div>` : '';
}

/* ---------- events ---------- */
async function click(act, b) {
  const h = H(); const st = h.st;
  const reg = b.closest('[data-reg]');
  switch (act) {
    case 'send-wa': {
      const t = texts[b.dataset.key]?.(); if (!t) return;
      const ph = $(`[data-send-phone="${b.dataset.key}"]`).value;
      window.open(ph.trim() ? h.waHref(ph, t.text) : 'https://wa.me/?text=' + encodeURIComponent(t.text), '_blank', 'noopener');
      return;
    }
    case 'send-mail': {
      const t = texts[b.dataset.key]?.(); if (!t) return;
      const to = $(`[data-send-mail="${b.dataset.key}"]`).value.trim();
      if (!to) return h.toast('נא למלא כתובת מייל', true);
      try { await h.api('send', { method: 'POST', body: JSON.stringify({ to, subject: t.subject, text: t.text }) }); h.toast('נשלח במייל'); }
      catch (e) { h.toast(e.message, true); location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(t.text)}`; }
      return;
    }
    case 'reg-del': {
      if (!confirm('למחוק את ההרשמה לצמיתות?')) return;
      try { await h.api('registrations/' + reg.dataset.reg, { method: 'DELETE' }); st.regs = st.regs.filter((r) => r.id !== reg.dataset.reg); h.toast('נמחק'); h.render(); } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'regs-csv': {
      const g = groupById(st.ui.rg); const club = clubOf(g); const fields = club?.regFields || [];
      download(`nirshamim-${g.id}.csv`, [[...fields.map((f) => h.ml(f.label, 'he')), 'הורה', 'טלפון', 'מייל', 'אשראי', 'סטטוס', 'הערה', 'נרשם'], ...st.regs.filter((r) => r.groupId === g.id).map((r) => [...fields.map((f) => answerText(f, r.answers?.[f.id])), r.parentName, r.phone, r.email, r.card ? CARD[r.card.status]?.[0] || r.card.status : '', REG_STATUS[r.status], r.note, new Date(r.createdAt).toLocaleString('he-IL')])]);
      return;
    }
    case 'att-all': case 'att-none':
      for (const el of document.querySelectorAll('#att-list input')) { el.checked = act === 'att-all'; el.closest('label').classList.toggle('on', el.checked); }
      return;
    case 'att-save': {
      const present = Object.fromEntries([...document.querySelectorAll('#att-list input')].filter((el) => el.checked).map((el) => [el.dataset.kid, true]));
      try { att[st.ui.ag] = await h.api('attendance/' + st.ui.ag, { method: 'PUT', body: JSON.stringify({ date: st.ui.ad, present }) }); h.toast('הנוכחות נשמרה'); h.render(); } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'att-csv': {
      const g = groupById(st.ui.ag); const club = clubOf(g); const doc = att[g.id]; const dates = lessonDates(g, h.todayIL()).filter((d) => doc.dates[d]);
      const kids = st.regs.filter((r) => r.groupId === g.id && r.status === 'approved');
      download(`nochechut-${g.id}.csv`, [['ילד/ה', ...dates.map(fmt), 'סה״כ'], ...kids.map((k) => [childName(k, club), ...dates.map((d) => (doc.dates[d][k.id] ? '✓' : '✗')), dates.filter((d) => doc.dates[d][k.id]).length])]);
      return;
    }
    case 'go-att': st.ui.ag = b.dataset.g; st.ui.ad = b.dataset.d; st.view = 'attendance'; h.render(); return;
    case 'cal-prev': st.ui.cw = addDays(st.ui.cw, -7); h.render(); return;
    case 'cal-next': st.ui.cw = addDays(st.ui.cw, 7); h.render(); return;
    case 'cal-today': st.ui.cw = weekStart(h.todayIL()); h.render(); return;
    case 'unav-del': {
      if (!confirm('למחוק את הסימון?')) return;
      try { await h.api('unavail/' + b.dataset.id, { method: 'DELETE' }); st.unavail = st.unavail.filter((x) => x.id !== b.dataset.id); h.render(); } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'sub-open': st.ui.subEdit = b.dataset.k; h.render(); return;
    case 'sub-cancel': st.ui.subEdit = null; h.render(); return;
    case 'sub-save': case 'sub-del': {
      const box = b.closest('.subform');
      const userId = act === 'sub-del' ? '' : box.querySelector('[data-sub-user]').value;
      if (act === 'sub-save' && !userId) return h.toast('נא לבחור מורה מחליף/ה', true);
      if (act === 'sub-del' && !confirm('לבטל את ההחלפה? השיעור יחזור למורה הקבוע.')) return;
      try {
        const r = await h.api('subs', { method: 'PUT', body: JSON.stringify({ groupId: b.dataset.g, date: b.dataset.d, userId, note: box.querySelector('[data-sub-note]').value, notify: box.querySelector('[data-sub-mail]').checked }) });
        st.subs = r.subs; st.ui.subEdit = null;
        h.toast(act === 'sub-del' ? 'ההחלפה בוטלה' : r.mailed ? 'נשמר ונשלח מייל למחליף/ה' : `נשמר${r.mailError && box.querySelector('[data-sub-mail]').checked ? ` (מייל לא נשלח: ${r.mailError})` : ''}`);
        h.render();
      } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'paylink': {
      const r0 = st.regs.find((x) => x.id === reg.dataset.reg);
      try {
        const { link } = await h.api(`registrations/${r0.id}/paylink`, { method: 'POST' });
        const msg = `שלום ${r0.parentName}, כדי להשלים את ההרשמה לחוג אפשר לשמור כאן פרטי אשראי בעמוד המאובטח של חברת הסליקה. לא יבוצע חיוב:\n${link}`;
        window.open(h.waHref(r0.phone, msg), '_blank', 'noopener');
        try { await navigator.clipboard.writeText(link); h.toast('הקישור הועתק ונפתח וואטסאפ להורה'); } catch { h.toast('נפתח וואטסאפ להורה'); }
      } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'sig-show': {
      try {
        const r = await h.api(`registrations/${reg.dataset.reg}/signature/${b.dataset.f}`);
        const img = document.createElement('img');
        img.src = r.image; img.alt = 'חתימת ההורה'; img.className = 'sig-img';
        b.replaceWith(img);
      } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'mine': st.ui.mine = b.checked; h.render(); return;
    case 'htab': st.ui.htab = b.dataset.tab; h.render(); return;
    case 'hr-add': hoursDoc.rows = readHourRows(); hoursDoc.rows.push({ id: '', date: `${st.ui.hm}-01`, groupId: '', hours: 1, note: '' }); h.render(); return;
    case 'hr-del': hoursDoc.rows = readHourRows(); hoursDoc.rows.splice(Number(b.dataset.k), 1); h.render(); return;
    case 'hr-auto': {
      hoursDoc.rows = readHourRows();
      const have = new Set(hoursDoc.rows.map((r) => r.date + r.groupId));
      let added = 0;
      for (const g of ownGroups().filter((x) => x.active !== false)) for (const d of lessonDates(g).filter((x) => x.startsWith(st.ui.hm))) {
        const s0 = subOf(g.id, d);
        if (have.has(d + g.id) || isUnav(st.user.id, d) || (s0 && s0.userId !== st.user.id)) continue;
        hoursDoc.rows.push({ id: '', date: d, groupId: g.id, hours: hoursBetween(g.start, g.end), note: '' }); added++;
      }
      for (const x of st.subs.filter((x) => x.userId === st.user.id && x.date.startsWith(st.ui.hm))) {
        const g = groupById(x.groupId);
        if (!g || have.has(x.date + g.id) || hoursDoc.rows.some((r) => r.date === x.date && r.groupId === g.id)) continue;
        hoursDoc.rows.push({ id: '', date: x.date, groupId: g.id, hours: hoursBetween(g.start, g.end), note: 'החלפה' }); added++;
      }
      hoursDoc.rows.sort((a, c2) => a.date.localeCompare(c2.date));
      h.toast(added ? `נוספו ${added} שיעורים. בדקו ולחצו "שמירה".` : 'לא נמצאו שיעורים חדשים לחודש הזה');
      h.render(); return;
    }
    case 'hr-save': {
      try {
        const d = await h.api('hours', { method: 'PUT', body: JSON.stringify({ month: st.ui.hm, rows: readHourRows(), status: b.dataset.status }) });
        hoursDoc = { ...d, _key: `${st.user.id}/${st.ui.hm}` }; h.toast(b.dataset.status === 'submitted' ? 'השעות הוגשו למנהל' : 'נשמר'); h.render();
      } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'hr-report': {
      const r = st.ui.hr;
      try { report = await h.api(`hours-report?from=${r.from}&to=${r.to}`); h.render(); } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'hr-approve': case 'hr-reopen': {
      const it = report.items.find((x) => x.userId === b.dataset.user && x.month === b.dataset.month);
      try { await h.api('hours', { method: 'PUT', body: JSON.stringify({ userId: it.userId, month: it.month, rows: it.rows, status: act === 'hr-approve' ? 'approved' : 'draft' }) }); it.status = act === 'hr-approve' ? 'approved' : 'draft'; h.toast(act === 'hr-approve' ? 'אושר' : 'הוחזר לטיוטה'); h.render(); } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'hr-csv': download(`doch-shaot-${st.ui.hr.from}-${st.ui.hr.to}.csv`, [['מורה', 'חודש', 'תאריך', 'חוג', 'מקום', 'שעות', 'הערה', 'סטטוס'], ...(st.ui.reportRows || []).map((x) => [x.it.name, x.it.month, fmt(x.date), x.club || 'אחר', x.place, x.hours, x.note, HOURS_STATUS[x.it.status]])]); return;
    case 'user-new': st.ui.ue = 'new'; lastInvite = null; h.render(); return;
    case 'user-edit': st.ui.ue = b.dataset.id; h.render(); return;
    case 'user-cancel': st.ui.ue = null; h.render(); return;
    case 'user-invite': {
      try { const r = await h.api(`users/${b.dataset.id}/invite`, { method: 'POST' }); lastInvite = { user: r.user, link: `${location.origin}/admin/#invite=${r.inviteToken}` }; h.render(); window.scrollTo(0, 0); } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'user-del': {
      const u = st.users.find((x) => x.id === b.dataset.id);
      if (!confirm(`למחוק את ${u.name}? הוא יוסר גם מהקבוצות שלו.`)) return;
      try {
        await h.api('users/' + u.id, { method: 'DELETE' });
        st.users = st.users.filter((x) => x.id !== u.id);
        if (st.content.sessions.some((g) => (g.teacherIds || []).includes(u.id))) { st.content.sessions.forEach((g) => { g.teacherIds = (g.teacherIds || []).filter((x) => x !== u.id); }); await saveContentNow(); }
        h.toast('נמחק'); h.render();
      } catch (e) { h.toast(e.message, true); }
      return;
    }
    case 'copy-invite': try { await navigator.clipboard.writeText(lastInvite.link); h.toast('הועתק'); } catch { h.toast('לא הצלחתי להעתיק', true); } return;
    default: return false;
  }
}

/** Save the content right away (used when users' groups change) */
async function saveContentNow() {
  const h = H(); const st = h.st;
  if (h.dirty() && JSON.stringify({ ...JSON.parse(st.saved), sessions: st.content.sessions }) !== JSON.stringify(st.content)) {
    throw new Error('יש שינויים אחרים שלא נשמרו. שמרו או בטלו אותם קודם.');
  }
  const r = await h.api('content', { method: 'PUT', body: JSON.stringify({ content: st.content, baseVersion: st.version }) });
  st.version = r.version; st.content.version = r.version; st.saved = JSON.stringify(st.content);
}

document.addEventListener('change', async (e) => {
  const el = e.target; const h = H(); if (!h?.st?.content) return; const st = h.st;
  if (el.dataset.ui) { st.ui[el.dataset.ui] = el.value; if (el.dataset.ui === 'hm') hoursDoc = null; h.render(); return; }
  if (el.dataset.cal) { st.ui.cf[el.dataset.cal] = el.value; h.render(); return; }
  if (el.dataset.rep) { st.ui.hr[el.dataset.rep] = el.value; if (['from', 'to'].includes(el.dataset.rep)) report = null; h.render(); return; }
  if (el.dataset.kid) { el.closest('label').classList.toggle('on', el.checked); return; }
  if (el.dataset.regField) {
    const id = el.closest('[data-reg]').dataset.reg;
    try { const r = await h.api('registrations/' + id, { method: 'PATCH', body: JSON.stringify({ [el.dataset.regField]: el.value }) }); st.regs = st.regs.map((x) => (x.id === id ? r.registration : x)); h.toast('נשמר'); if (el.dataset.regField === 'status') h.render(); } catch (err) { h.toast(err.message, true); }
  }
});

document.addEventListener('submit', async (e) => {
  const f = e.target; const h = H(); if (!h?.st) return; const st = h.st;
  if (f.id === 'reg-add') {
    e.preventDefault();
    const answers = Object.fromEntries([...f.querySelectorAll('[data-ans]')].map((el) => [el.dataset.ans, el.type === 'checkbox' ? el.checked : el.value.trim()]));
    try { const r = await h.api('registrations', { method: 'POST', body: JSON.stringify({ groupId: st.ui.rg, parentName: f.parentName.value, phone: f.phone.value, email: f.email.value, status: f.status.value, answers }) }); st.regs.push(r.registration); h.toast('נוסף'); h.render(); } catch (err) { h.toast(err.message, true); }
  }
  if (f.id === 'unav-add') {
    e.preventDefault();
    try {
      const r = await h.api('unavail', { method: 'POST', body: JSON.stringify({ userId: f.userId?.value, from: f.from.value, to: f.to.value || f.from.value, note: f.note.value }) });
      st.unavail.push(r.item); st.unavail.sort((a, b) => a.from.localeCompare(b.from));
      h.toast(r.mailed ? 'נשמר ונשלח מייל למנהל' : `נשמר. ${r.mailError || ''}`, !r.mailed); h.render();
    } catch (err) { h.toast(err.message, true); }
  }
  if (f.dataset.userForm) {
    e.preventDefault();
    const id = f.dataset.userForm;
    const data = { name: f.name.value, email: f.email.value, phone: f.phone.value, role: f.role.value, ...(f.active ? { active: f.active.checked } : {}) };
    const groups = new Set([...f.querySelectorAll('[name=g]:checked')].map((x) => x.value));
    try {
      let user;
      if (id === 'new') { const r = await h.api('users', { method: 'POST', body: JSON.stringify(data) }); user = r.user; st.users.push(user); lastInvite = { user, link: `${location.origin}/admin/#invite=${r.inviteToken}` }; }
      else { const r = await h.api('users/' + id, { method: 'PATCH', body: JSON.stringify(data) }); user = r.user; st.users = st.users.map((x) => (x.id === id ? user : x)); }
      let changed = false;
      for (const g of st.content.sessions) {
        const has = (g.teacherIds || []).includes(user.id);
        if (groups.has(g.id) !== has) { g.teacherIds = groups.has(g.id) ? [...(g.teacherIds || []), user.id] : g.teacherIds.filter((x) => x !== user.id); changed = true; }
      }
      if (changed) await saveContentNow();
      st.ui.ue = null; h.toast('נשמר'); h.render(); window.scrollTo(0, 0);
    } catch (err) { h.toast(err.message, true); }
  }
  if (f.id === 'pw-form') {
    e.preventDefault();
    try { await h.api('password', { method: 'POST', body: JSON.stringify({ old: f.old.value, new: f.new.value }) }); f.reset(); h.toast('הסיסמה עודכנה'); } catch (err) { h.toast(err.message, true); }
  }
});

/* invite link: choose a password */
async function invite(token) {
  const box = $('#invite');
  $('#login').hidden = true; box.hidden = false;
  const msg = box.querySelector('.msg');
  try { const r = await fetch('/api/admin/invite?token=' + encodeURIComponent(token)).then((x) => x.json()); if (r.error) throw new Error(r.error); $('#invite-who').textContent = `${r.name} · ${r.email}`; }
  catch (e) { msg.textContent = e.message; box.querySelector('button').disabled = true; return; }
  $('#invite-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.password.value !== f.password2.value) { msg.textContent = 'הסיסמאות לא זהות'; return; }
    const res = await fetch('/api/admin/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password: f.password.value }) });
    const r = await res.json().catch(() => ({}));
    if (!res.ok) { msg.textContent = r.error || 'שגיאה'; return; }
    location.replace('/admin/');
  });
}

window.HYA_OPS = {
  views: { regs: regsView, attendance: attView, calendar: calView, unavail: unavailView, hours: hoursView, users: usersView, account: accountView },
  teacherDash, unavailSoon, click, invite,
};
}

/* show / hide password: an eye button on every password field (login, invite, account) */
{
  const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M17.94 17.94A10 10 0 0 1 12 19c-7 0-11-7-11-7a18 18 0 0 1 5.06-5.94M9.9 4.24A9 9 0 0 1 12 5c7 0 11 7 11 7a18 18 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24M1 1l22 22"/></svg>';
  const add = (root) => {
    for (const inp of root.querySelectorAll?.('input[type=password]:not([data-pw])') || []) {
      inp.dataset.pw = '1';
      const wrap = document.createElement('span'); wrap.className = 'pw-wrap';
      inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pw-eye'; b.innerHTML = EYE; b.setAttribute('aria-label', 'הצגת הסיסמה'); b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        b.innerHTML = show ? EYE_OFF : EYE;
        b.setAttribute('aria-label', show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה'); b.setAttribute('aria-pressed', String(show));
        inp.focus();
      });
      wrap.appendChild(b);
    }
  };
  const go = () => { add(document); new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && add(n)))).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
}

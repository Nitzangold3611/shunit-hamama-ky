/* חממת ים – admin. One page; data from /api/admin/*. Content is edited in memory and saved as one document. */
{
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const LANGS = { he: 'עברית', en: 'English', ru: 'Русский' };
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'];
const ROLES = { admin: 'מנהל', coordinator: 'רכז', teacher: 'מורה' };
const FIELD_TYPES = { text: 'טקסט', textarea: 'טקסט ארוך', number: 'מספר', date: 'תאריך', email: 'מייל', tel: 'טלפון', select: 'בחירה מרשימה', checkbox: 'תיבת סימון', signature: 'חתימה' };
const ICONS = { robot: 'רובוט', cube: 'קובייה', code: 'קוד', shield: 'מגן', printer: 'מדפסת', chat: 'בועת שיחה', party: 'מסיבה' };
const TYPES = { contact: 'פנייה', registration: 'הרשמה לחוג', birthday: 'יום הולדת / אירוע' };
const STATUS = { new: 'חדשה', in_progress: 'בטיפול', confirmed: 'אושר', closed: 'טופלה', cancelled: 'בוטל' };
const SITE_LANG = { he: 'עברית', en: 'אנגלית', ru: 'רוסית' };

const st = { content: null, saved: '', version: 0, lang: 'he', view: 'dash', club: null, inq: [], me: {}, user: {}, users: [], regs: [], unavail: [], subs: [], inboxFilter: { type: '', status: '', q: '' }, errors: [], ui: {} };
const role = () => st.user.role;
const canEdit = () => ['admin', 'coordinator'].includes(role());
const myGroups = () => (st.content?.sessions || []).filter((g) => role() !== 'teacher' || (g.teacherIds || []).includes(st.user.id));
const userName = (id) => (st.users.find((u) => u.id === id) || {}).name || (id === 'owner' ? 'מנהל ראשי' : '—');
const todayIL = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
function groupLabel(g, { club = true, place = true, when = true } = {}) {
  const c = st.content; const cl = c.clubs.find((x) => x.id === g.clubId); const sc = c.schools.find((x) => x.id === g.schoolId);
  return [club && ml(cl?.name, 'he'), place && ml(sc?.name, 'he'), when && `יום ${DAYS[g.day]}${g.start ? ' ' + [g.start, g.end].filter(Boolean).join('–') : ''}`].filter(Boolean).join(' · ');
}

/* ---------- api ---------- */
async function api(path, opts = {}) {
  const res = await fetch('/api/admin/' + path, { credentials: 'same-origin', ...opts, headers: { ...(opts.body && !(opts.body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== 'login') { showLogin(); throw new Error('נדרשת התחברות'); }
  if (!res.ok) { const e = new Error(data.error || 'שגיאה'); e.data = data; throw e; }
  return data;
}
function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast on' + (err ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = 'toast'; }, 3200);
}

/* ---------- content helpers ---------- */
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setPath(o, p, v) { const ks = p.split('.'); const last = ks.pop(); const t = ks.reduce((a, k) => (a[k] ??= {}), o); t[last] = v; }
const ml = (v, l) => (v && typeof v === 'object' ? v[l] ?? '' : l === 'he' ? v ?? '' : '');
function dirty() { const d = JSON.stringify(st.content) !== st.saved; $('#savebar').hidden = !d; return d; }
const uid = () => Math.random().toString(36).slice(2, 8);

/* multilingual field bound to content path (value in the current language) */
function mlField(path, label, { area = false, max = 0, lines = false, hint = '' } = {}) {
  const raw = ml(getPath(st.content, path), st.lang);
  const v = lines ? (Array.isArray(raw) ? raw.join('\n') : '') : raw;
  const dir = st.lang === 'he' ? 'rtl' : 'ltr';
  const heVal = ml(getPath(st.content, path), 'he');
  const ph = st.lang !== 'he' && heVal ? (Array.isArray(heVal) ? heVal.join(' / ') : heVal) : '';
  const cnt = max ? `<span class="count" data-count="${max}">${String(v).length}/${max}</span>` : '';
  const tag = `<span class="ml-tag">${LANGS[st.lang]}</span>`;
  const attrs = `data-path="${esc(path)}" data-ml${lines ? ' data-lines' : ''} dir="${dir}" placeholder="${esc(ph)}"`;
  return `<label class="f"><span class="lbl">${esc(label)}${tag}${cnt}</span>${hint ? `<small>${esc(hint)}</small>` : ''}${area || lines ? `<textarea ${attrs}>${esc(v)}</textarea>` : `<input ${attrs} value="${esc(v)}">`}</label>`;
}
const field = (path, label, { type = 'text', hint = '', ltr = false } = {}) =>
  `<label class="f">${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ''}<input type="${type}" data-path="${esc(path)}" value="${esc(getPath(st.content, path) ?? '')}"${ltr ? ' dir="ltr"' : ''}></label>`;
const langSwitch = () => `<div class="langsw" role="group" aria-label="שפת העריכה">${Object.entries(LANGS).map(([k, l]) => `<button type="button" data-act="lang" data-lang="${k}" aria-pressed="${k === st.lang}">${l}</button>`).join('')}</div>`;
const aiBtn = (scope) => st.me.ai ? `<button type="button" class="b b-ghost" data-act="ai" data-scope="${scope}">🤖 תרגום בעזרת AI לאנגלית ולרוסית</button>` : `<span class="ml-note">תרגום AI: צריך להגדיר ANTHROPIC_API_KEY ב-Netlify</span>`;

/* ---------- views ---------- */
const views = {
  dash() {
    if (role() === 'teacher') return window.HYA_OPS.teacherDash();
    const c = st.content;
    const isNew = (x) => x.status === 'new';
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
    const upcoming = st.inq.filter((x) => x.type === 'birthday' && x.eventDate >= today && !['cancelled', 'closed'].includes(x.status)).sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    return `<div class="top"><div><h1>לוח בקרה</h1><p class="sub">${c.updatedAt ? 'עודכן לאחרונה: ' + new Date(c.updatedAt).toLocaleString('he-IL') : 'התוכן עדיין לא נשמר מהניהול (מוצג התוכן ההתחלתי)'}</p></div></div>
<div class="stats">
<div class="stat"><b>${st.inq.filter((x) => x.type !== 'birthday' && isNew(x)).length}</b><span>פניות והרשמות חדשות</span></div>
<div class="stat"><b>${st.inq.filter((x) => x.type === 'birthday' && isNew(x)).length}</b><span>בקשות חדשות לימי הולדת</span></div>
<div class="stat"><b>${upcoming.length}</b><span>אירועים קרובים</span></div>
<div class="stat"><b>${c.clubs.filter((x) => x.active !== false).length}</b><span>חוגים פעילים</span></div>
<div class="stat"><b>${(c.sessions || []).filter((x) => x.active !== false).length}</b><span>קבוצות פעילות</span></div>
<div class="stat"><b>${st.regs.filter((r) => r.status === 'pending').length}</b><span>הרשמות שממתינות לאישור</span></div>
</div>
${window.HYA_OPS.unavailSoon()}
<div class="card"><h2 style="font-size:20px;margin-bottom:10px">האירועים הקרובים</h2>${upcoming.length ? upcoming.slice(0, 6).map((x) => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(fmtDate(x.eventDate))}</b>${x.eventTime ? ` · ${esc(x.eventTime)}` : ''} · ${esc(x.name)}${x.kids ? ` · ${esc(x.kids)} משתתפים` : ''} <span class="tag st-${x.status}">${STATUS[x.status]}</span></div>`).join('') : '<p class="sub">אין אירועים קרובים.</p>'}</div>
${!c.settings.whatsapp || !c.settings.email ? `<div class="card" style="border-color:#F5D48A;background:#FFFBEB"><b>חסר באתר:</b> ${!c.settings.whatsapp ? 'מספר וואטסאפ ' : ''}${!c.settings.email ? '· מייל לפניות' : ''} – <button class="linkbtn" data-act="go" data-view="settings">להגדרות</button></div>` : ''}`;
  },

  inbox() {
    const f = st.inboxFilter;
    const q = f.q.trim().toLowerCase();
    const list = st.inq.filter((x) => x.type !== 'birthday' || f.type === 'birthday').filter((x) => (!f.type || x.type === f.type) && (!f.status || x.status === f.status) && (!q || JSON.stringify(x).toLowerCase().includes(q)));
    return `<div class="top"><div><h1>פניות והרשמות</h1><p class="sub">פניות מהאתר, הרשמות לחוגים ובקשות לימי הולדת. בקשות לימי הולדת מנוהלות גם במסך "ימי הולדת ואירועים".</p></div></div>
<div class="filters">
<select data-filter="type"><option value="">פניות והרשמות</option>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}"${f.type === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
<select data-filter="status"><option value="">כל הסטטוסים</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${f.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
<input type="search" data-filter="q" placeholder="חיפוש: שם, טלפון, חוג…" value="${esc(f.q)}">
<button class="b b-ghost" data-act="csv">ייצוא ל-CSV</button>
</div>
${list.length ? list.map(inqCard).join('') : '<div class="empty">אין פניות להצגה.</div>'}`;
  },

  birthdays() {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
    const all = st.inq.filter((x) => x.type === 'birthday');
    const future = all.filter((x) => !x.eventDate || x.eventDate >= today).sort((a, b) => (a.eventDate || '9').localeCompare(b.eventDate || '9'));
    const past = all.filter((x) => x.eventDate && x.eventDate < today).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
    return `<div class="top"><div><h1>ימי הולדת ואירועים</h1><p class="sub">בקשות מהאתר ואירועים שהוספתם ידנית. משנים סטטוס, תאריך, שעה ומספר משתתפים.</p></div><button class="b b-pri" data-act="bd-new">+ הוספת אירוע</button></div>
<form class="card" id="bd-new" hidden>
<h2 style="font-size:20px;margin-bottom:10px">אירוע חדש</h2>
<div class="grid3">
<label class="f">שם המזמין/ה<input name="name" required></label>
<label class="f">טלפון<input name="phone" dir="ltr"></label>
<label class="f">שם הילד/ה<input name="childName"></label>
<label class="f">תאריך<input type="date" name="eventDate" required></label>
<label class="f">שעה<input name="eventTime" placeholder="17:00–19:00" dir="ltr"></label>
<label class="f">משתתפים<input type="number" name="kids" min="1"></label>
<label class="f">גיל<input name="childAge"></label>
<label class="f">נושא<select name="theme"><option value="">—</option>${st.content.clubs.map((x) => `<option>${esc(ml(x.name, 'he'))}</option>`).join('')}</select></label>
<label class="f">סטטוס<select name="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === 'confirmed' ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
</div>
<label class="f" style="margin-top:10px">הערות<textarea name="message"></textarea></label>
<div class="row" style="margin-top:10px"><button class="b b-pri" type="submit">הוספה</button><button class="b b-ghost" type="button" data-act="bd-new">ביטול</button></div>
</form>
<h2 style="font-size:20px;margin:18px 0 10px">קרובים ובלי תאריך (${future.length})</h2>
${future.length ? future.map(inqCard).join('') : '<div class="empty">אין אירועים קרובים.</div>'}
${past.length ? `<details style="margin-top:16px"><summary style="cursor:pointer;font-weight:700">אירועים שעברו (${past.length})</summary><div style="margin-top:10px">${past.map(inqCard).join('')}</div></details>` : ''}
<div class="card" style="margin-top:24px">
<div class="top" style="margin-bottom:10px"><h2 style="font-size:20px">הטקסטים בעמוד "ימי הולדת ואירועים"</h2><div class="row">${langSwitch()}</div></div>
${mlField('birthdays.text', 'טקסט פתיחה', { area: true })}
<div class="grid2" style="margin-top:10px">${mlField('birthdays.capacity', 'מספר משתתפים', { hint: 'למשל: עד 25 ילדים' })}${mlField('birthdays.price', 'מחיר', { hint: 'למשל: החל מ-1,200 ₪' })}</div>
<div class="row" style="margin-top:12px">${aiBtn('birthdays')}</div>
</div>`;
  },

  clubs() {
    if (st.club != null) return clubEditor(st.club);
    const c = st.content;
    return `<div class="top"><div><h1>חוגים ותכנים</h1><p class="sub">כל חוג מקבל עמוד משלו באתר, בעברית, באנגלית וברוסית, עם תמונה, גילאים, SEO וכפתורי שיתוף.</p></div><button class="b b-pri" data-act="club-add">+ חוג חדש</button></div>
<div class="clist">${c.clubs.map((x, i) => `<div class="citem">
<span class="dot" style="background:${esc(x.color)}"></span>
${x.image ? `<img src="${esc(x.image)}" alt="">` : '<img alt="">'}
<span class="nm">${esc(ml(x.name, 'he'))} <span class="when">/clubs/${esc(x.id)}${x.home === false ? ' · לא בעמוד הראשי' : ''}</span></span>
${x.active === false ? '<span class="off">מוסתר</span>' : ''}
<button class="b b-ghost b-sm" data-act="club-up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="למעלה">▲</button>
<button class="b b-ghost b-sm" data-act="club-down" data-i="${i}" ${i === c.clubs.length - 1 ? 'disabled' : ''} aria-label="למטה">▼</button>
<button class="b b-pri b-sm" data-act="club-edit" data-i="${i}">עריכה</button>
</div>`).join('')}</div>`;
  },

  schools() {
    const c = st.content;
    const teachers = st.users.filter((u) => u.role !== 'admin' || true);
    const clubOpts = (sel) => c.clubs.map((x) => `<option value="${esc(x.id)}"${x.id === sel ? ' selected' : ''}>${esc(ml(x.name, 'he'))}</option>`).join('');
    const schoolOpts = (sel) => c.schools.map((x) => `<option value="${esc(x.id)}"${x.id === sel ? ' selected' : ''}>${esc(ml(x.name, 'he'))}</option>`).join('');
    const coords = st.users.filter((u) => u.role === 'coordinator');
    const tPick = (g, i) => `<details class="tpick"><summary>${(g.teacherIds || []).length ? esc((g.teacherIds || []).map(userName).join(', ')) : 'בחירת מורים'}</summary><div>${teachers.length ? teachers.map((u) => `<label class="chk"><input type="checkbox" data-act="teacher" data-i="${i}" data-uid="${esc(u.id)}" ${(g.teacherIds || []).includes(u.id) ? 'checked' : ''}> ${esc(u.name)} <span class="when">${ROLES[u.role]}</span></label>`).join('') : '<span class="ml-note">אין משתמשים עדיין – מוסיפים במסך "משתמשים"</span>'}</div></details>`;
    return `<div class="top"><div><h1>חוגים בבתי ספר</h1><p class="sub">כל שורה היא חוג במקום מסוים (בית ספר או המתנ״ס), ביום ובשעה קבועים, עם מורים, רכז אחראי, מינימום לפתיחה ומקסימום. התיאור מופיע באתר בכרטיס של החוג, עם ההרשמה ומונה הנרשמים.</p></div><div class="row">${langSwitch()}</div></div>
<div class="card"><h2 style="font-size:20px;margin-bottom:10px">חוגים</h2>${coords.length ? '' : '<p class="ml-note" style="margin-bottom:8px">כדי לבחור רכז אחראי, מגדירים קודם משתמשים מסוג רכז במסך "משתמשים".</p>'}
<div class="scroll"><table class="tbl stack groups-tbl"><thead><tr><th>מקום</th><th>חוג</th><th>יום</th><th>שעה</th><th>מינ׳ / מקס׳</th><th>מורים</th><th>רכז אחראי</th><th>הערה (${LANGS[st.lang]})</th><th>הרשמה</th><th>פעיל</th><th></th></tr></thead><tbody>
${(c.sessions || []).map((x, i) => `<tr>
<td><select class="inl" data-path="sessions.${i}.schoolId" aria-label="מקום">${schoolOpts(x.schoolId)}</select></td>
<td><select class="inl" data-path="sessions.${i}.clubId" aria-label="חוג">${clubOpts(x.clubId)}</select></td>
<td><select class="inl" data-path="sessions.${i}.day" data-num aria-label="יום">${DAYS.map((d, k) => `<option value="${k}"${k === x.day ? ' selected' : ''}>${d}</option>`).join('')}</select></td>
<td><div class="row" style="flex-wrap:nowrap"><input class="inl" type="time" data-path="sessions.${i}.start" value="${esc(x.start || '')}" aria-label="התחלה" style="width:104px">–<input class="inl" type="time" data-path="sessions.${i}.end" value="${esc(x.end || '')}" aria-label="סיום" style="width:104px"></div></td>
<td><div class="row" style="flex-wrap:nowrap"><input class="inl" type="number" min="0" data-path="sessions.${i}.min" data-num value="${x.min || 0}" aria-label="מינימום לפתיחה" style="width:64px">/<input class="inl" type="number" min="0" data-path="sessions.${i}.max" data-num value="${x.max || 0}" aria-label="מקסימום" style="width:64px"></div></td>
<td>${tPick(x, i)}</td>
<td><select class="inl" data-path="sessions.${i}.coordinatorId" aria-label="רכז אחראי"><option value="">—</option>${coords.map((u) => `<option value="${esc(u.id)}"${u.id === x.coordinatorId ? ' selected' : ''}>${esc(u.name)}${u.active === false ? ' (מושבת)' : ''}</option>`).join('')}${x.coordinatorId && !coords.some((u) => u.id === x.coordinatorId) ? `<option value="${esc(x.coordinatorId)}" selected>${esc(userName(x.coordinatorId))} (לא רכז)</option>` : ''}</select></td>
<td><input class="inl" data-path="sessions.${i}.note" data-ml dir="${st.lang === 'he' ? 'rtl' : 'ltr'}" value="${esc(ml(x.note, st.lang))}" placeholder="${esc(st.lang !== 'he' ? ml(x.note, 'he') : 'למשל: 2 קבוצות')}"></td>
<td><input type="checkbox" data-path="sessions.${i}.regOpen" data-bool ${x.regOpen !== false ? 'checked' : ''} aria-label="הרשמה פתוחה"></td>
<td><input type="checkbox" data-path="sessions.${i}.active" data-bool ${x.active !== false ? 'checked' : ''} aria-label="פעיל"></td>
<td><button class="b b-danger b-sm" data-act="session-del" data-i="${i}">מחיקה</button></td>
</tr>
<tr class="desc-row"><td colspan="11"><label class="f">תיאור לאתר (${LANGS[st.lang]})<small>מופיע בכרטיס החוג בעמוד בתי הספר ובעמוד החוג. עד 600 תווים</small><textarea class="inl" rows="2" maxlength="600" data-path="sessions.${i}.desc" data-ml dir="${st.lang === 'he' ? 'rtl' : 'ltr'}" placeholder="${esc(st.lang !== 'he' ? ml(x.desc, 'he') : 'תיאור קצר שיופיע באתר (לא חובה)')}">${esc(ml(x.desc, st.lang))}</textarea></label></td></tr>`).join('')}
</tbody></table></div>
<p class="ml-note">מינימום 0 = אין מינימום. מקסימום 0 = אין הגבלה (כשהקבוצה מלאה, הרשמות חדשות נכנסות לרשימת המתנה).</p>
<div class="row" style="margin-top:10px"><button class="b b-ghost" data-act="session-add">+ קבוצה</button>${aiBtn('schools')}</div></div>

${role() === 'admin' ? '<p class="sub">את רשימת בתי הספר מנהלים ב<button class="linkbtn" data-act="go" data-view="settings">הגדרות</button>.</p>' : placesCard()}`;
  },

  settings() {
    return `<div class="top"><div><h1>הגדרות</h1><p class="sub">פרטי יצירת הקשר שמופיעים באתר, ולאן נשלחות התראות על פניות.</p></div></div>
<div class="card grid2">
${field('settings.whatsapp', 'מספר וואטסאפ', { hint: 'בפורמט בינלאומי, ספרות בלבד: 972501234567', ltr: true })}
${field('settings.whatsappDisplay', 'המספר כפי שיוצג באתר', { hint: 'למשל: 050-1234567', ltr: true })}
${field('settings.email', 'מייל לפניות (מוצג באתר)', { type: 'email', ltr: true })}
${field('settings.notifyEmail', 'מייל להתראות על פניות חדשות (לא מוצג)', { hint: 'אפשר כמה כתובות מופרדות בפסיק. דורש RESEND_API_KEY ו-NOTIFY_FROM ב-Netlify', ltr: true })}
${field('settings.siteUrl', 'כתובת האתר', { hint: 'הדומיין הסופי, לקישורים קנוניים, לשיתוף ול-sitemap: https://…', ltr: true })}
</div>
<div class="card grid2"><h2 style="font-size:20px;grid-column:1/-1">שנת הפעילות</h2>
${field('settings.term.start', 'תחילת החוגים', { type: 'date', hint: 'מכאן מתחילים תאריכי השיעורים בנוכחות ובשעות' })}
${field('settings.term.end', 'סוף החוגים', { type: 'date' })}
</div>
<div class="card"><h2 style="font-size:20px">פרטי אשראי בהרשמה (בלי חיוב)</h2>
<p class="sub" style="margin:6px 0 12px">בחוגים שמסומן בהם "בקשת פרטי אשראי", ההורה עובר מיד אחרי ההרשמה לעמוד המאובטח של חברת הסליקה, שם הכרטיס נבדק ונשמר כטוקן לחיוב עתידי, בלי חיוב. האתר לא רואה ולא שומר מספרי כרטיס.</p>
<label class="f" style="max-width:420px">חברת סליקה<select data-path="settings.payments.provider">${[['off', 'כבוי'], ['demo', 'מצב הדגמה (בלי חברת סליקה – לבדיקה בלבד)']].map(([v, l]) => `<option value="${v}"${(st.content.settings.payments?.provider || 'off') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<p class="ml-note" style="margin-top:8px">קארדקום, טרנזילה או Grow יתווספו לכאן אחרי שהמתנ״ס יפתח חשבון. במצב הדגמה ההורה רואה עמוד הסבר עם כפתורי הדמיה, בלי שדות כרטיס.</p></div>
${placesCard()}
<p class="sub">סביבה: ${st.me.env === 'production' ? 'אתר אמיתי' : 'אתר בדיקה (dev) – הנתונים נפרדים מהאתר האמיתי'}</p>`;
  },
};

/** the fields every new club's registration form starts with (same as the server's defaults) */
function defaultRegFields() {
  return [
    { id: 'childName', type: 'text', required: true, label: { he: 'שם הילד/ה', en: 'Child’s name', ru: 'Имя ребёнка' } },
    { id: 'grade', type: 'text', required: true, label: { he: 'כיתה', en: 'Grade', ru: 'Класс' } },
  ];
}

function placesCard() {
  const c = st.content;
  return `<div class="card"><h2 style="font-size:20px;margin-bottom:10px">בתי ספר ומקומות</h2>
<div class="scroll"><table class="tbl stack"><thead><tr><th>שם (${LANGS[st.lang]})</th><th></th></tr></thead><tbody>
${c.schools.map((x, i) => `<tr><td><input class="inl" data-path="schools.${i}.name" data-ml dir="${st.lang === 'he' ? 'rtl' : 'ltr'}" value="${esc(ml(x.name, st.lang))}" placeholder="${esc(st.lang !== 'he' ? ml(x.name, 'he') : '')}"></td><td>${x.center ? '<span class="tag">המתנ״ס</span>' : `<button class="b b-danger b-sm" data-act="school-del" data-i="${i}">מחיקה</button>`}</td></tr>`).join('')}
</tbody></table></div>
<div class="row" style="margin-top:10px"><button class="b b-ghost" data-act="school-add">+ בית ספר</button></div></div>`;
}

function clubEditor(i) {
  const x = st.content.clubs[i];
  const P = `clubs.${i}`;
  const isNew = !!x._new;
  const name = ml(x.name, st.lang) || ml(x.name, 'he');
  const desc = ml(x.seoDescription, st.lang) || ml(x.short, st.lang) || ml(x.short, 'he');
  const pre = st.lang === 'he' ? '' : '/' + st.lang;
  return `<div class="top"><div><button class="linkbtn" data-act="club-back">→ חזרה לרשימת החוגים</button><h1 style="margin-top:6px">${esc(ml(x.name, 'he') || 'חוג חדש')}</h1></div>
<div class="row">${langSwitch()}${isNew ? '' : `<a class="b b-ghost" href="${pre}/clubs/${esc(x.id)}" target="_blank" rel="noopener">צפייה באתר ↗</a>`}</div></div>
<div class="card">
<div class="grid3">
<label class="f">כתובת העמוד (slug)<small>אותיות באנגלית, ספרות ומקף. ${isNew ? '' : 'שינוי ישנה את הקישור לעמוד.'}</small><input data-path="${P}.id" value="${esc(x.id)}" dir="ltr"></label>
<label class="f">אייקון<select data-path="${P}.icon">${Object.entries(ICONS).map(([k, v]) => `<option value="${k}"${k === x.icon ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
<div class="row"><label class="f">צבע<input type="color" data-path="${P}.color" value="${esc(x.color)}"></label><label class="f">צבע האייקון<input type="color" data-path="${P}.stroke" value="${esc(x.stroke)}"></label></div>
</div>
<div class="row" style="margin-top:12px;gap:20px">
<label class="chk"><input type="checkbox" data-path="${P}.active" data-bool ${x.active !== false ? 'checked' : ''}> מוצג באתר</label>
<label class="chk"><input type="checkbox" data-path="${P}.requireCard" data-bool ${x.requireCard ? 'checked' : ''}> אחרי ההרשמה: בקשת פרטי אשראי (בלי חיוב)${(st.content.settings.payments?.provider || 'off') === 'off' ? ' – פעיל רק אחרי בחירת חברת סליקה בהגדרות' : ''}</label>
<label class="chk"><input type="checkbox" data-path="${P}.home" data-bool ${x.home !== false ? 'checked' : ''}> מופיע בעמוד הראשי</label>
</div>
</div>

<div class="card"><h2 style="font-size:20px;margin-bottom:10px">תמונה</h2>
<div class="imgbox">${x.image ? `<img src="${esc(x.image)}" alt="">` : '<img alt="">'}
<div style="display:grid;gap:8px;flex:1;min-width:220px">
<label class="b b-ghost" style="width:max-content">העלאת תמונה<input type="file" accept="image/jpeg,image/png,image/webp" data-act="upload" data-i="${i}" hidden></label>
<p class="ml-note">JPG, PNG או WebP עד 5MB. מומלץ לרוחב (16:9). היא גם התמונה שמופיעה כשמשתפים את העמוד.</p>
${mlField(`${P}.imageAlt`, 'תיאור התמונה (לנגישות ול-SEO)', { max: 200 })}
</div></div></div>

<div class="card"><h2 style="font-size:20px;margin-bottom:10px">תוכן</h2>
<div class="grid2">${mlField(`${P}.name`, 'שם החוג', { max: 80 })}${mlField(`${P}.ages`, 'גילאים', { hint: 'למשל: כיתות ב׳–ו׳' })}</div>
<div style="margin-top:10px">${mlField(`${P}.short`, 'משפט קצר (בכרטיס ובראש העמוד)', { max: 200 })}</div>
<div style="margin-top:10px">${mlField(`${P}.lead`, 'הסבר על החוג', { area: true })}</div>
<div style="margin-top:10px">${mlField(`${P}.items`, 'מה עושים בחוג', { lines: true, hint: 'כל שורה = נקודה ברשימה' })}</div>
<div class="grid2" style="margin-top:10px">${mlField(`${P}.schedule`, 'ימים ושעות', { hint: 'ריק = "יעודכן בקרוב", או רשימת בתי הספר אם יש' })}${mlField(`${P}.price`, 'מחיר', { hint: 'למשל: 180 ₪ לחודש' })}</div>
</div>

<div class="card"><div class="top" style="margin-bottom:8px"><div><h2 style="font-size:20px">טופס ההרשמה לחוג</h2><p class="sub">השדות שההורה ממלא בהרשמה, מעבר לשם ההורה, טלפון ומייל (שתמיד מופיעים). כותרות השדות נערכות בשפה שנבחרה למעלה.</p></div></div>
${(x.regFields || []).map((f, k) => `<div class="fieldrow">
${mlField(`${P}.regFields.${k}.label`, `שדה ${k + 1}`, { max: 120 })}
<label class="f">סוג<select data-path="${P}.regFields.${k}.type">${Object.entries(FIELD_TYPES).map(([v, l]) => `<option value="${v}"${v === f.type ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
<label class="chk" style="align-self:end;min-height:42px"><input type="checkbox" data-path="${P}.regFields.${k}.required" data-bool ${f.required ? 'checked' : ''}> חובה</label>
<div class="row" style="align-self:end"><button class="b b-ghost b-sm" data-act="field-up" data-i="${i}" data-k="${k}" ${k === 0 ? 'disabled' : ''} aria-label="למעלה">▲</button><button class="b b-ghost b-sm" data-act="field-down" data-i="${i}" data-k="${k}" ${k === x.regFields.length - 1 ? 'disabled' : ''} aria-label="למטה">▼</button><button class="b b-danger b-sm" data-act="field-del" data-i="${i}" data-k="${k}">מחיקה</button></div>
${f.type === 'select' ? `<div style="grid-column:1/-1">${mlField(`${P}.regFields.${k}.options`, 'האפשרויות לבחירה', { lines: true, hint: 'כל שורה = אפשרות. באנגלית וברוסית – באותו סדר' })}</div>` : ''}
</div>`).join('')}
<div class="row" style="margin-top:10px"><button class="b b-ghost" data-act="field-add" data-i="${i}">+ שדה</button></div>
</div>

<div class="card"><h2 style="font-size:20px;margin-bottom:10px">SEO ושיתוף ברשתות</h2>
<div class="grid2">
<div style="display:grid;gap:10px">
${mlField(`${P}.seoTitle`, 'כותרת לגוגל ולשיתוף', { max: 70, hint: `ריק = "${name} – חממת ים"` })}
${mlField(`${P}.seoDescription`, 'תיאור לגוגל ולשיתוף', { area: true, max: 170, hint: 'ריק = המשפט הקצר' })}
</div>
<div><p class="ml-note" style="margin:0 0 6px">כך העמוד ייראה כשמשתפים אותו בוואטסאפ או בפייסבוק:</p>
<div class="preview">${x.image ? `<img src="${esc(x.image)}" alt="">` : '<img src="/assets/og-default.jpg" alt="">'}<div><small>${esc((st.content.settings.siteUrl || location.origin).replace(/^https?:\/\//, ''))}</small><b>${esc(ml(x.seoTitle, st.lang) || `${name} – ${st.lang === 'he' ? 'חממת ים' : st.lang === 'en' ? 'Hamat Yam' : 'Хамат Ям'}`)}</b><p>${esc(desc)}</p></div></div></div>
</div></div>

<div class="row" style="justify-content:space-between">
${aiBtn('club')}
<button class="b b-danger" data-act="club-del" data-i="${i}">מחיקת החוג</button>
</div>`;
}

function fmtDate(d) { return d ? d.split('-').reverse().join('.') : ''; }
function waHref(phone, text) {
  let p = String(phone || '').replace(/\D/g, '');
  if (p.startsWith('0')) p = '972' + p.slice(1);
  return `https://wa.me/${p}?text=${encodeURIComponent(text || '')}`;
}
function inqCard(x) {
  const kv = [
    ['טלפון', x.phone ? `<a href="tel:${esc(x.phone)}" dir="ltr">${esc(x.phone)}</a>` : ''],
    ['חוג', esc(x.club)], ['בית ספר', esc(x.school)], ['מועד', esc(x.when)],
    ['ילד/ה', esc([x.childName, x.grade && 'כיתה ' + x.grade, x.childAge && 'גיל ' + x.childAge].filter(Boolean).join(' · '))],
    ['תאריך', x.eventDate ? `<b>${esc(fmtDate(x.eventDate))}</b>${x.eventTime ? ' · ' + esc(x.eventTime) : ''}` : ''],
    ['משתתפים', esc(x.kids)], ['נושא', esc(x.theme)],
    ['שפת האתר', x.lang && x.lang !== 'he' ? `<b style="color:var(--warn)">${SITE_LANG[x.lang]}</b>` : ''],
  ].filter(([, v]) => v);
  const greet = x.lang === 'en' ? `Hi ${x.name}, this is Hamat Yam` : x.lang === 'ru' ? `Здравствуйте, ${x.name}! Это Хамат Ям` : `שלום ${x.name}, כאן חממת ים`;
  return `<div class="card inq" data-id="${x.id}">
<div class="inq-h"><h3>${esc(x.name)}</h3><span class="tag t-${x.type}">${TYPES[x.type] || x.type}</span><span class="tag st-${x.status}">${STATUS[x.status] || x.status}</span>${x.manual ? '<span class="tag">נוסף ידנית</span>' : ''}<span class="when" style="margin-inline-start:auto">${new Date(x.createdAt).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</span></div>
<div class="kv">${kv.map(([k, v]) => `<span><b>${k}:</b> ${v}</span>`).join('')}</div>
${x.message ? `<div class="msgbox">${esc(x.message)}</div>` : ''}
<div class="grid3">
<label class="f">סטטוס<select data-inq="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === x.status ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
${x.type === 'birthday' ? `<label class="f">תאריך<input type="date" data-inq="eventDate" value="${esc(x.eventDate || '')}"></label><label class="f">שעה ומשתתפים<div class="row"><input class="inl" data-inq="eventTime" value="${esc(x.eventTime || '')}" placeholder="שעה" dir="ltr" style="width:110px"><input class="inl" data-inq="kids" value="${esc(x.kids || '')}" placeholder="משתתפים" style="width:110px"></div></label>` : ''}
</div>
<label class="f">הערה פנימית<textarea data-inq="note" style="min-height:60px">${esc(x.note || '')}</textarea></label>
<div class="row"><button class="b b-pri b-sm" data-act="inq-save">שמירה</button>${x.phone ? `<a class="b b-wa b-sm" href="${waHref(x.phone, greet)}" target="_blank" rel="noopener">מענה בוואטסאפ</a>` : ''}<button class="b b-danger b-sm" data-act="inq-del" style="margin-inline-start:auto">מחיקה</button></div>
</div>`;
}

/* ---------- render ---------- */
const NAV = [
  ['dash', 'לוח בקרה', ['admin', 'coordinator', 'teacher']],
  ['regs', 'נרשמים', ['admin', 'coordinator', 'teacher'], () => st.regs.filter((r) => r.status === 'pending').length],
  ['attendance', 'נוכחות', ['admin', 'coordinator', 'teacher']],
  ['calendar', 'יומן', ['admin', 'coordinator', 'teacher']],
  ['unavail', 'זמינות מורים', ['admin', 'coordinator', 'teacher'], null, 'הזמינות שלי'],
  ['hours', 'שעות', ['admin', 'coordinator', 'teacher'], null, 'השעות שלי'],
  ['inbox', 'פניות', ['admin', 'coordinator'], () => st.inq.filter((x) => x.type !== 'birthday' && x.status === 'new').length],
  ['birthdays', 'ימי הולדת ואירועים', ['admin', 'coordinator'], () => st.inq.filter((x) => x.type === 'birthday' && x.status === 'new').length],
  ['clubs', 'חוגים ותכנים', ['admin', 'coordinator']],
  ['schools', 'חוגים בבתי ספר', ['admin', 'coordinator']],
  ['users', 'משתמשים', ['admin']],
  ['settings', 'הגדרות', ['admin']],
  ['account', 'החשבון שלי', ['admin', 'coordinator', 'teacher']],
];
function render() {
  const items = NAV.filter((n) => n[2].includes(role()));
  if (!items.some((n) => n[0] === st.view)) st.view = 'dash';
  $('#rail-nav').innerHTML = items.map(([v, l, , badge, tl]) => { const n = badge ? badge() : 0; return `<button data-view="${v}"${v === st.view ? ' aria-current="true"' : ''}>${esc(role() === 'teacher' && tl ? tl : l)}${n ? ` <span class="badge">${n}</span>` : ''}</button>`; }).join('');
  $('#whoami').textContent = `${st.user.name} · ${ROLES[role()]}`;
  $('#view').innerHTML = (st.errors.length ? `<div class="errs"><b>לא נשמר – יש שדות שצריך לתקן:</b><ul>${st.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : '') + (views[st.view] || window.HYA_OPS.views[st.view])();
  window.HYA_OPS?.after?.(st.view);
  dirty();
}

/* ---------- events ---------- */
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.filter) { st.inboxFilter[el.dataset.filter] = el.value; if (el.tagName === 'INPUT') { clearTimeout(render.t); render.t = setTimeout(() => { render(); const s = $('[data-filter=q]'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 250); } else render(); return; }
  if (!el.dataset.path || el.type === 'file') return;
  const p = el.dataset.path;
  let v = el.type === 'checkbox' ? el.checked : el.value;
  if ('num' in el.dataset) v = Number(v);
  if ('ml' in el.dataset) {
    const cur = getPath(st.content, p);
    const obj = cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : { he: typeof cur === 'string' ? cur : '' };
    obj[st.lang] = 'lines' in el.dataset ? v.split('\n').map((s) => s.trim()).filter(Boolean) : v;
    setPath(st.content, p, obj);
  } else {
    const m = p.match(/^clubs\.(\d+)\.id$/);
    if (m) { // a club's address changed: keep its school sessions linked
      v = String(v).toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const old = getPath(st.content, p);
      (st.content.sessions || []).forEach((x) => { if (x.clubId === old) x.clubId = v; });
    }
    setPath(st.content, p, v);
  }
  const cnt = el.closest('.f')?.querySelector('[data-count]');
  if (cnt) { cnt.textContent = `${el.value.length}/${cnt.dataset.count}`; cnt.classList.toggle('over', el.value.length > Number(cnt.dataset.count)); }
  dirty();
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.act === 'upload') return upload(el);
  if (el.dataset.path && (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'color')) render();
});

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act],[data-view]');
  if (!b) return;
  const act = b.dataset.act || (b.closest('#rail-nav') ? 'go' : '');
  const c = st.content;
  const i = Number(b.dataset.i);
  if (act === 'go') { st.view = b.dataset.view; st.club = null; st.errors = []; render(); window.scrollTo(0, 0); return; }
  if (act === 'lang') { st.lang = b.dataset.lang; render(); return; }
  if (act === 'club-edit') { st.club = i; render(); window.scrollTo(0, 0); return; }
  if (act === 'club-back') { st.club = null; render(); return; }
  if (act === 'club-up' || act === 'club-down') { const j = act === 'club-up' ? i - 1 : i + 1; [c.clubs[i], c.clubs[j]] = [c.clubs[j], c.clubs[i]]; c.clubs.forEach((x, k) => { x.order = k + 1; }); render(); return; }
  if (act === 'club-add') {
    c.clubs.push({ id: 'new-club-' + uid(), _new: true, active: false, home: true, order: c.clubs.length + 1, icon: 'cube', color: '#22D3EE', stroke: '#03141C', image: '', name: { he: '', en: '', ru: '' }, short: { he: '', en: '', ru: '' }, lead: { he: '', en: '', ru: '' }, items: { he: [], en: [], ru: [] }, ages: {}, schedule: {}, price: {}, seoTitle: {}, seoDescription: {}, imageAlt: {}, regFields: defaultRegFields() });
    st.club = c.clubs.length - 1; st.lang = 'he'; render(); return;
  }
  if (act === 'club-del') {
    const used = (c.sessions || []).filter((s) => s.clubId === c.clubs[i].id).length;
    if (!confirm(`למחוק את החוג "${ml(c.clubs[i].name, 'he')}"?${used ? `\nיימחקו גם ${used} שורות בחוגים בבתי הספר.` : ''}\nהמחיקה תישמר רק אחרי לחיצה על "שמירה".`)) return;
    const id = c.clubs[i].id; c.clubs.splice(i, 1); c.sessions = (c.sessions || []).filter((s) => s.clubId !== id); st.club = null; render(); return;
  }
  if (act === 'school-add') { c.schools.push({ id: 'school-' + uid(), name: { he: '', en: '', ru: '' } }); render(); return; }
  if (window.HYA_OPS?.click && (await window.HYA_OPS.click(act, b, e)) !== false) return;
  if (act === 'school-del') {
    const id = c.schools[i].id; const used = c.sessions.filter((s) => s.schoolId === id).length;
    if (used && !confirm(`בבית הספר הזה יש ${used} חוגים. למחוק גם אותם?`)) return;
    c.schools.splice(i, 1); c.sessions = c.sessions.filter((s) => s.schoolId !== id); render(); return;
  }
  if (act === 'session-add') { c.sessions.push({ id: 's' + uid(), schoolId: c.schools[0]?.id || '', clubId: c.clubs[0]?.id || '', day: 0, start: '', end: '', min: 0, max: 0, teacherIds: [], coordinatorId: '', regOpen: true, note: { he: '', en: '', ru: '' }, desc: { he: '', en: '', ru: '' }, active: true }); render(); return; }
  if (act === 'teacher') { const g = c.sessions[i]; const set = new Set(g.teacherIds || []); b.checked ? set.add(b.dataset.uid) : set.delete(b.dataset.uid); g.teacherIds = [...set]; dirty(); const sum = b.closest('details').querySelector('summary'); sum.textContent = g.teacherIds.length ? g.teacherIds.map(userName).join(', ') : 'בחירת מורים'; return; }
  if (act === 'field-add') { (c.clubs[i].regFields ||= defaultRegFields()).push({ id: 'f' + uid(), type: 'text', required: false, label: { he: '', en: '', ru: '' } }); render(); return; }
  if (act === 'field-del') { c.clubs[i].regFields.splice(Number(b.dataset.k), 1); render(); return; }
  if (act === 'field-up' || act === 'field-down') { const f = c.clubs[i].regFields; const k = Number(b.dataset.k); const j = act === 'field-up' ? k - 1 : k + 1; [f[k], f[j]] = [f[j], f[k]]; render(); return; }
  if (act === 'session-del') { c.sessions.splice(i, 1); render(); return; }
  if (act === 'ai') return translate(b);
  if (act === 'bd-new') { const f = $('#bd-new'); f.hidden = !f.hidden; if (!f.hidden) f.elements.name.focus(); return; }
  if (act === 'csv') return exportCsv();
  if (act === 'inq-save' || act === 'inq-del') {
    const card = b.closest('[data-id]'); const id = card.dataset.id;
    try {
      if (act === 'inq-del') {
        if (!confirm('למחוק את הפנייה לצמיתות?')) return;
        await api('inquiries/' + id, { method: 'DELETE' });
        st.inq = st.inq.filter((x) => x.id !== id);
        toast('נמחק');
      } else {
        const patch = Object.fromEntries([...card.querySelectorAll('[data-inq]')].map((el) => [el.dataset.inq, el.value]));
        const r = await api('inquiries/' + id, { method: 'PATCH', body: JSON.stringify(patch) });
        st.inq = st.inq.map((x) => (x.id === id ? r.inquiry : x));
        toast('נשמר');
      }
      render();
    } catch (err) { toast(err.message, true); }
  }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'bd-new') return;
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    const r = await api('inquiries', { method: 'POST', body: JSON.stringify({ ...data, type: 'birthday' }) });
    st.inq.unshift(r.inquiry); toast('האירוע נוסף'); render();
  } catch (err) { toast(err.message, true); }
});

async function upload(input) {
  const file = input.files[0];
  if (!file) return;
  try {
    toast('מעלה תמונה…');
    const r = await api('upload', { method: 'POST', body: file, headers: { 'Content-Type': file.type } });
    st.content.clubs[Number(input.dataset.i)].image = r.url;
    toast('התמונה הועלתה. לחצו "שמירה" כדי לפרסם.');
    render();
  } catch (err) { toast(err.message, true); }
}

/* AI translation: all multilingual fields on the screen, from Hebrew into English and Russian */
async function translate(btn) {
  const scope = btn.dataset.scope;
  const c = st.content;
  const paths = [];
  if (scope === 'club') { const P = `clubs.${st.club}`; paths.push(...['name', 'short', 'lead', 'items', 'ages', 'schedule', 'price', 'seoTitle', 'seoDescription', 'imageAlt'].map((f) => `${P}.${f}`)); }
  if (scope === 'schools') { c.schools.forEach((_, i) => paths.push(`schools.${i}.name`)); c.sessions.forEach((_, i) => { paths.push(`sessions.${i}.note`); paths.push(`sessions.${i}.desc`); }); }
  if (scope === 'birthdays') paths.push('birthdays.text', 'birthdays.capacity', 'birthdays.price');
  const src = paths.map((p) => [p, ml(getPath(c, p), 'he')]).filter(([, v]) => (Array.isArray(v) ? v.length : String(v || '').trim()));
  if (!src.length) return toast('אין טקסט בעברית לתרגם', true);
  if (!confirm('לתרגם את כל הטקסטים במסך הזה מעברית לאנגלית ולרוסית?\nתרגומים קיימים יוחלפו. אפשר לבדוק ולתקן לפני השמירה.')) return;
  btn.disabled = true;
  try {
    for (const lang of ['en', 'ru']) {
      toast(`מתרגם ל${lang === 'en' ? 'אנגלית' : 'רוסית'}…`);
      const texts = src.map(([, v]) => (Array.isArray(v) ? v.join('\n') : v));
      const r = await api('translate', { method: 'POST', body: JSON.stringify({ lang, texts }) });
      src.forEach(([p, v], k) => {
        const obj = getPath(c, p) && typeof getPath(c, p) === 'object' ? getPath(c, p) : { he: v };
        obj[lang] = Array.isArray(v) ? r.translations[k].split('\n').map((s) => s.trim()).filter(Boolean) : r.translations[k];
        setPath(c, p, obj);
      });
    }
    toast('התרגום מוכן. בדקו ולחצו "שמירה".');
    render();
  } catch (err) { toast(err.message, true); }
  btn.disabled = false;
}

function exportCsv() {
  const cols = [['createdAt', 'נוצר'], ['type', 'סוג'], ['status', 'סטטוס'], ['name', 'שם'], ['phone', 'טלפון'], ['club', 'חוג'], ['school', 'בית ספר'], ['when', 'מועד'], ['childName', 'ילד/ה'], ['grade', 'כיתה'], ['childAge', 'גיל'], ['eventDate', 'תאריך אירוע'], ['kids', 'משתתפים'], ['theme', 'נושא'], ['message', 'הודעה'], ['note', 'הערה'], ['lang', 'שפה']];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = st.inq.map((x) => cols.map(([k]) => q(k === 'type' ? TYPES[x[k]] : k === 'status' ? STATUS[x[k]] : x[k])).join(','));
  const blob = new Blob(['﻿' + [cols.map(([, l]) => q(l)).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `pniyot-hamat-yam-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}

/* save / discard */
$('#save').addEventListener('click', async () => {
  const btn = $('#save'); btn.disabled = true;
  const content = JSON.parse(JSON.stringify(st.content));
  content.clubs.forEach((x) => { delete x._new; });
  try {
    const r = await api('content', { method: 'PUT', body: JSON.stringify({ content, baseVersion: st.version }) });
    st.version = r.version; st.content.version = r.version; st.content.updatedAt = new Date().toISOString();
    st.content.clubs.forEach((x) => { delete x._new; });
    st.saved = JSON.stringify(st.content); st.errors = [];
    toast('נשמר ופורסם באתר');
  } catch (err) {
    st.errors = err.data?.errors || [];
    toast(err.message, true);
  }
  btn.disabled = false; render();
});
$('#discard').addEventListener('click', () => { if (!confirm('לבטל את כל השינויים שלא נשמרו?')) return; st.content = JSON.parse(st.saved); st.club = null; st.errors = []; render(); });
window.addEventListener('beforeunload', (e) => { if (st.content && dirty()) { e.preventDefault(); e.returnValue = ''; } });

/* login */
function showLogin() { $('#app').hidden = true; $('#invite').hidden = true; $('#login').hidden = false; $('#login input').focus(); }
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = $('#login .msg'); msg.textContent = '';
  try { await api('login', { method: 'POST', body: JSON.stringify({ email: e.target.email.value, password: e.target.password.value }) }); e.target.reset(); start(); }
  catch (err) { msg.textContent = err.message; }
});
$('#logout').addEventListener('click', async () => { await api('logout', { method: 'POST' }).catch(() => {}); showLogin(); });

async function start() {
  try {
    st.me = await api('me');
    st.user = st.me.user;
    const staff = ['admin', 'coordinator'].includes(st.user.role);
    const [content, inq, users, regs, un, sb] = await Promise.all([api('content'), staff ? api('inquiries') : { inquiries: [] }, api('users'), api('registrations'), api('unavail'), api('subs').catch(() => ({ subs: [] }))]);
    st.content = content; st.version = content.version || 0; st.saved = JSON.stringify(content); st.inq = inq.inquiries || [];
    st.users = users.users || []; st.regs = regs.registrations || []; st.unavail = un.unavail || []; st.subs = sb.subs || [];
    $('#env').textContent = st.me.env === 'production' ? '' : 'אתר בדיקה (dev)';
    $('#login').hidden = true; $('#app').hidden = false;
    render();
  } catch (err) { if (err.message !== 'נדרשת התחברות') { $('#login').hidden = false; $('#login .msg').textContent = err.message; } }
}
window.HYA = { st, api, esc, toast, render, ml, getPath, setPath, dirty, fmtDate, waHref, uid, DAYS, ROLES, role, canEdit, myGroups, userName, groupLabel, todayIL, mlField, langSwitch };
if (location.hash.startsWith('#invite=')) window.HYA_OPS?.invite(location.hash.slice(8)); else start();
}

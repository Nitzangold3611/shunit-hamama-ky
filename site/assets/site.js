/* ===== הגדרות יצירת קשר: לעדכן כאן בלבד ===== */
const SHONIT = {
  whatsapp: '',          // מספר בפורמט בינלאומי בלי + ובלי מקפים, למשל 972501234567
  whatsappDisplay: '',   // איך המספר יוצג באתר, למשל 050-1234567
  email: ''              // כתובת המייל שמקבלת פניות
};
/* ============================================== */
{
  const waBase = () => 'https://wa.me/' + (SHONIT.whatsapp || '');
  const waLink = (text) => waBase() + '?text=' + encodeURIComponent(text);

  const fab = document.querySelector('.fab');
  if (fab) {
    const club = document.body.dataset.club;
    fab.href = waLink(club === 'השכרה לאירוע' ? 'שלום, אשמח לפרטים על השכרת המקום לאירוע'
      : club ? `שלום, אשמח לפרטים על חוג ${club} בחממת ים` : 'שלום, אשמח לפרטים על החוגים בחממת ים');
  }

  for (const el of document.querySelectorAll('.js-wa-text')) el.textContent = SHONIT.whatsappDisplay || 'מספר יעודכן בקרוב';
  for (const el of document.querySelectorAll('.js-mail-text')) {
    el.textContent = SHONIT.email || 'כתובת תעודכן בקרוב';
    if (SHONIT.email) el.href = 'mailto:' + SHONIT.email;
  }

  for (const form of document.querySelectorAll('form.cform')) {
    const wa = form.querySelector('.js-wa');
    const status = form.querySelector('.status');
    const val = (n) => (form.elements[n]?.value || '').trim();
    const compose = () => {
      const club = val('club');
      const about = club === 'השכרה לאירוע' ? 'אשמח לפרטים על השכרת המקום לאירוע.'
        : club && club !== 'כללי' ? `אשמח לפרטים על חוג ${club} בחממת ים.` : 'אשמח לפרטים על החוגים בחממת ים.';
      const lines = [`שלום, שמי ${val('name') || '—'}.`, about, `טלפון: ${val('phone') || '—'}`];
      if (val('age')) lines.push(`גיל הילד/ה: ${val('age')}`);
      if (val('details')) lines.push(`פרטי האירוע: ${val('details')}`);
      if (val('message')) lines.push(val('message'));
      return lines.join('\n');
    };
    const refresh = () => { wa.href = waLink(compose()); };
    const check = () => {
      const missing = [];
      if (!val('name')) missing.push('שם');
      if (!val('phone')) missing.push('טלפון');
      if (missing.length) {
        status.className = 'status err';
        status.textContent = 'נא למלא ' + missing.join(' ו') + ' לפני השליחה.';
        form.elements[missing[0] === 'שם' ? 'name' : 'phone'].focus();
        return false;
      }
      status.className = 'status';
      status.textContent = '';
      return true;
    };
    form.addEventListener('input', refresh);
    refresh();

    wa.addEventListener('click', (e) => { if (!check()) e.preventDefault(); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!check()) return;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      status.className = 'status';
      status.textContent = 'שולחים…';
      let ok = false;
      try {
        const body = new URLSearchParams(new FormData(form)).toString();
        const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
        ok = res.ok;
      } catch (err) { ok = false; }
      btn.disabled = false;
      if (ok) {
        status.className = 'status ok';
        status.textContent = 'הפנייה נשלחה! נחזור אליכם בהקדם.';
        form.reset();
        refresh();
      } else {
        status.className = 'status err';
        status.textContent = 'לא הצלחנו לשלוח מכאן. אפשר לשלוח את הפנייה ישירות במייל: ';
        const a = document.createElement('a');
        a.href = 'mailto:' + (SHONIT.email || '') + '?subject=' + encodeURIComponent('פנייה מאתר חממת ים – ' + (val('club') || 'כללי')) + '&body=' + encodeURIComponent(compose());
        a.textContent = SHONIT.email || 'פתיחת המייל';
        status.append(a);
      }
    });
  }
}

/* ===== school clubs: registration links + filters ===== */
{
  const waLink = (text) => 'https://wa.me/' + (SHONIT.whatsapp || '') + '?text=' + encodeURIComponent(text);
  for (const card of document.querySelectorAll('.sc')) {
    const { school, club, day, time } = card.dataset;
    const when = 'יום ' + day + (time ? ' ' + time : '');
    const text = `שלום, אני רוצה לרשום את ילדי/ילדתי לחוג ${club} בבית ספר ${school} (${when}).\nשם הילד/ה:\nכיתה:\nשם ההורה וטלפון:`;
    card.querySelector('.js-reg-wa').href = waLink(text);
    card.querySelector('.js-reg-mail').href = 'mailto:' + (SHONIT.email || '') + '?subject=' + encodeURIComponent(`הרשמה לחוג ${club} – בית ספר ${school}`) + '&body=' + encodeURIComponent(text);
  }
  const fs = document.getElementById('f-school'), fc = document.getElementById('f-club');
  if (fs && fc) {
    const cards = [...document.querySelectorAll('.sc')];
    const count = document.getElementById('f-count'), empty = document.getElementById('f-empty');
    const apply = () => {
      let n = 0;
      for (const c of cards) {
        const show = (!fs.value || c.dataset.school === fs.value) && (!fc.value || c.dataset.club === fc.value);
        c.hidden = !show; if (show) n++;
      }
      count.textContent = n === 1 ? 'חוג אחד' : n + ' חוגים';
      empty.hidden = n > 0;
      try { sessionStorage.setItem('shonit-filter', JSON.stringify([fs.value, fc.value])); } catch (e) {}
    };
    try { const [a, b] = JSON.parse(sessionStorage.getItem('shonit-filter') || '["",""]'); fs.value = a; fc.value = b; } catch (e) {}
    fs.addEventListener('change', apply); fc.addEventListener('change', apply);
    document.getElementById('f-clear').addEventListener('click', () => { fs.value = ''; fc.value = ''; apply(); });
    apply();
  }
}

/* background video: respect reduced motion, keep the poster if autoplay is blocked */
{
  const v = document.querySelector('.hero .bgvid');
  if (v) {
    const rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) { v.removeAttribute('autoplay'); v.pause(); }
    else { const p = v.play && v.play(); if (p && p.catch) p.catch(() => {}); }
  }
}

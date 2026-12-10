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
      : club ? `שלום, אשמח לפרטים על חוג ${club} בשונית` : 'שלום, אשמח לפרטים על החוגים בשונית');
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
        : club && club !== 'כללי' ? `אשמח לפרטים על חוג ${club} בשונית.` : 'אשמח לפרטים על החוגים בשונית.';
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
        a.href = 'mailto:' + (SHONIT.email || '') + '?subject=' + encodeURIComponent('פנייה מאתר שונית – ' + (val('club') || 'כללי')) + '&body=' + encodeURIComponent(compose());
        a.textContent = SHONIT.email || 'פתיחת המייל';
        status.append(a);
      }
    });
  }
}

/* Hamat Yam – browser code for forms, WhatsApp links, school filters, sharing and the hero video.
   Texts and the WhatsApp number come from window.HY (rendered by the server). */
{
  const HY = window.HY || { lang: 'he', s: {}, wa: '', days: [] };
  const S = (k, vars) => {
    let s = HY.s[k] || k;
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(b);
    return s;
  };
  const waLink = (text) => 'https://wa.me/' + (HY.wa || '') + '?text=' + encodeURIComponent(text);
  const val = (form, n) => (form.elements[n]?.value || '').trim();

  /* floating WhatsApp button */
  const fab = document.querySelector('.js-wa-fab');
  if (fab) fab.href = waLink(fab.dataset.text || S('wa_general'));

  /* compose the WhatsApp message from a form */
  function compose(form) {
    const kind = form.dataset.kind;
    const lines = [];
    if (kind === 'registration') {
      lines.push(S('wa_reg_head', { x: form.dataset.cname || '', s: form.dataset.sname || '', d: form.dataset.when || '' }));
      if (val(form, 'childName')) lines.push(S('wa_child', { x: val(form, 'childName') }));
      if (val(form, 'grade')) lines.push(S('wa_grade', { x: val(form, 'grade') }));
    } else if (kind === 'birthday') {
      lines.push(S('wa_bd'));
    } else {
      const sel = form.elements.clubId;
      const club = sel && sel.tagName === 'SELECT' ? (sel.value ? sel.options[sel.selectedIndex].text : '') : (document.body.dataset.club ? document.querySelector('.chero h1')?.textContent || '' : '');
      lines.push(sel && sel.value === 'birthday' ? S('wa_bd') : club ? S('wa_club', { x: club }) : S('wa_general'));
    }
    if (val(form, 'name')) lines.push(S('wa_name', { x: val(form, 'name') }));
    if (val(form, 'phone')) lines.push(S('wa_phone', { x: val(form, 'phone') }));
    if (val(form, 'childAge')) lines.push(S('wa_age', { x: val(form, 'childAge') }));
    if (val(form, 'eventDate')) lines.push(S('wa_date', { x: val(form, 'eventDate').split('-').reverse().join('.') }));
    if (val(form, 'kids')) lines.push(S('wa_kids', { x: val(form, 'kids') }));
    if (val(form, 'theme')) lines.push(S('wa_theme', { x: val(form, 'theme') }));
    if (val(form, 'message')) lines.push(val(form, 'message'));
    return lines.join('\n');
  }

  function setStatus(form, cls, text) {
    const st = form.querySelector('.status');
    st.className = 'status' + (cls ? ' ' + cls : '');
    st.textContent = text || '';
  }
  function check(form, needConsent) {
    if (!val(form, 'name') || !val(form, 'phone')) {
      setStatus(form, 'err', S('err_required'));
      form.elements[val(form, 'name') ? 'phone' : 'name'].focus();
      return false;
    }
    if (needConsent && form.elements.consent && !form.elements.consent.checked) {
      setStatus(form, 'err', S('err_consent'));
      form.elements.consent.focus();
      return false;
    }
    setStatus(form, '', '');
    return true;
  }

  for (const form of document.querySelectorAll('form.js-form')) {
    const wa = form.querySelector('.js-wa');
    const refresh = () => { if (wa) wa.href = waLink(compose(form)); };
    form.addEventListener('input', refresh);
    form.addEventListener('change', refresh);
    refresh();
    if (wa) wa.addEventListener('click', (e) => { if (!check(form, false)) e.preventDefault(); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!check(form, true)) return;
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      setStatus(form, '', S('sending'));
      const data = Object.fromEntries(new FormData(form).entries());
      const type = form.dataset.kind === 'contact' ? 'contact' : form.dataset.kind;
      let ok = false, msg = '';
      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...data, consent: !!form.elements.consent?.checked, type, lang: HY.lang, page: location.pathname }),
        });
        const out = await res.json().catch(() => ({}));
        ok = res.ok && out.ok;
        if (!ok && out.errors) msg = Object.values(out.errors).join(' · ');
      } catch { ok = false; }
      btn.disabled = false;
      if (ok) {
        setStatus(form, 'ok', S('sent_ok'));
        form.reset();
        refresh();
      } else {
        setStatus(form, 'err', msg || S('sent_fail'));
      }
    });
  }

  /* signature pad: draw with finger, pen or mouse; the hidden input holds a PNG once something was drawn */
  function sigPad(box, onChange) {
    const cv = box.querySelector('canvas'), input = box.querySelector('[data-sig-input]');
    const ctx = cv.getContext('2d');
    const size = () => {
      const r = cv.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * k); cv.height = Math.round(r.height * k);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, r.width, r.height);
      ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0B1A2B';
    };
    const clear = () => { size(); input.value = ''; box.classList.remove('signed'); onChange && onChange(); };
    clear();
    let last = null;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); last = at(e); ctx.beginPath(); ctx.arc(last[0], last[1], 1.2, 0, 7); ctx.fillStyle = '#0B1A2B'; ctx.fill(); });
    cv.addEventListener('pointermove', (e) => { if (!last) return; const p = at(e); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; });
    const end = () => { if (!last) return; last = null; input.value = cv.toDataURL('image/png'); box.classList.add('signed'); onChange && onChange(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', end);
    box.querySelector('.sig-clear').addEventListener('click', clear);
  }

  /* registration for a group: the dialog takes the club's own fields from its <template> */
  const dlg = document.getElementById('regdlg');
  if (dlg) {
    const form = dlg.querySelector('form');
    const slot = form.querySelector('.rf-slot');
    const wa = form.querySelector('.js-wa');
    const regText = () => {
      const lines = [S('wa_reg_head', { x: form.dataset.cname || '', s: form.dataset.sname || '', d: form.dataset.when || '' })];
      for (const el of slot.querySelectorAll('[data-ans]')) {
        const label = (el.closest('label') || el.closest('[data-sig]').querySelector('.lbl')).firstChild.textContent.trim();
        const v = el.dataset.sigInput !== undefined ? (el.value ? '✓ ' + S('sig_signed') : '') : el.type === 'checkbox' ? (el.checked ? '✓' : '') : el.tagName === 'SELECT' ? (el.value ? el.options[el.selectedIndex].text : '') : el.value.trim();
        if (v) lines.push(`${label}: ${v}`);
      }
      if (val(form, 'parentName')) lines.push(S('wa_name', { x: val(form, 'parentName') }));
      if (val(form, 'phone')) lines.push(S('wa_phone', { x: val(form, 'phone') }));
      return lines.join('\n');
    };
    const refresh = () => { wa.href = waLink(regText()); };
    form.addEventListener('input', refresh);
    form.addEventListener('change', refresh);
    for (const btn of document.querySelectorAll('.js-reg')) {
      btn.addEventListener('click', () => {
        form.reset();
        setStatus(form, '', '');
        const tpl = document.getElementById('rf-' + btn.dataset.club);
        slot.replaceChildren(tpl ? tpl.content.cloneNode(true) : '');
        Object.assign(form.dataset, { cname: btn.dataset.cname, sname: btn.dataset.sname, when: btn.dataset.when });
        form.elements.groupId.value = btn.dataset.group;
        dlg.querySelector('#regdlg-t').textContent = S('reg_title', { x: btn.dataset.cname });
        dlg.querySelector('.dlg-sub').textContent = `${btn.dataset.sname} · ${btn.dataset.when}`;
        form.querySelector('button[type=submit]').hidden = false;
        refresh();
        if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
        for (const box of slot.querySelectorAll('[data-sig]')) sigPad(box, refresh);
        (slot.querySelector('input,select,textarea') || form.elements.parentName).focus();
      });
    }
    dlg.querySelector('.js-close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const missing = [...form.querySelectorAll('[required]')].find((el) => (el.type === 'checkbox' ? !el.checked : !el.value.trim()));
      if (missing) { setStatus(form, 'err', S(missing.dataset.sigInput !== undefined ? 'sig_missing' : 'err_required')); (missing.dataset.sigInput !== undefined ? missing.closest('[data-sig]').querySelector('canvas') : missing).focus(); return; }
      if (!form.elements.consent.checked) { setStatus(form, 'err', S('err_consent')); form.elements.consent.focus(); return; }
      const answers = {};
      for (const el of slot.querySelectorAll('[data-ans]')) answers[el.dataset.ans] = el.type === 'checkbox' ? el.checked : el.value.trim();
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      setStatus(form, '', S('sending'));
      let out = {}, ok = false;
      try {
        const res = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ groupId: val(form, 'groupId'), parentName: val(form, 'parentName'), phone: val(form, 'phone'), email: val(form, 'email'), website: val(form, 'website'), consent: form.elements.consent.checked, answers, lang: HY.lang }) });
        out = await res.json().catch(() => ({}));
        ok = res.ok && out.ok;
      } catch { ok = false; }
      btn.disabled = false;
      if (ok && out.pay) {
        setStatus(form, 'ok', S('pay_go'));
        btn.hidden = true;
        const a = document.createElement('a');
        a.className = 'btn btn-alt'; a.href = out.pay; a.textContent = S('pay_btn');
        form.querySelector('.status').after(a);
        setTimeout(() => { location.href = out.pay; }, 1800);
      } else if (ok) { setStatus(form, 'ok', S(out.status === 'waitlist' ? 'reg_ok_wait' : 'reg_ok')); btn.hidden = true; }
      else setStatus(form, 'err', out.errors ? Object.values(out.errors).join(' · ') : out.error || S('sent_fail'));
    });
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
      count.textContent = n === 1 ? S('count_one') : S('count_n', { n });
      empty.hidden = n > 0;
      try { sessionStorage.setItem('hy-filter', JSON.stringify([fs.value, fc.value])); } catch (e) {}
    };
    try {
      const q = new URLSearchParams(location.search);
      const [a, b] = q.get('school') || q.get('club') ? [q.get('school') || '', q.get('club') || ''] : JSON.parse(sessionStorage.getItem('hy-filter') || '["",""]');
      if ([...fs.options].some((o) => o.value === a)) fs.value = a;
      if ([...fc.options].some((o) => o.value === b)) fc.value = b;
    } catch (e) {}
    fs.addEventListener('change', apply); fc.addEventListener('change', apply);
    document.getElementById('f-clear').addEventListener('click', () => { fs.value = ''; fc.value = ''; apply(); });
    apply();
  }

  /* share: copy link, native share sheet */
  for (const b of document.querySelectorAll('.js-copy')) {
    b.addEventListener('click', async () => {
      const out = b.closest('.share').querySelector('.copied');
      try { await navigator.clipboard.writeText(b.dataset.url); out.textContent = S('copied'); }
      catch { out.textContent = b.dataset.url; }
      setTimeout(() => { out.textContent = ''; }, 4000);
    });
  }
  for (const b of document.querySelectorAll('.js-native')) {
    if (navigator.share) {
      b.hidden = false;
      b.addEventListener('click', () => navigator.share({ title: document.title, text: b.dataset.text, url: b.dataset.url }).catch(() => {}));
    }
  }

  /* hero video: respect reduced motion, keep the poster if autoplay is blocked */
  const v = document.querySelector('.hero .bgvid');
  if (v) {
    const rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rm) { v.removeAttribute('autoplay'); v.pause(); }
    else { const p = v.play && v.play(); if (p && p.catch) p.catch(() => {}); }
  }
}

// /pay/start  – from the parent's link: opens the clearing company's secure card page
// /pay/demo   – demo mode only: explains the step, with no card fields at all
// /pay/return – the parent comes back; we store the provider's answer (a token, never the card number)
import { loadContent, setEnvFromContext } from '../lib/store.mjs';
import { findReg, setCard } from '../lib/registrations.mjs';
import { isOn, readLink, startSession, readReturn } from '../lib/payments.mjs';
import { tx } from '../lib/i18n.mjs';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const T = {
  he: { title: 'פרטי אשראי', sub: 'שמירת אמצעי תשלום – לא מתבצע חיוב', okT: 'פרטי האשראי נשמרו', ok: 'לא בוצע חיוב. המתנ״ס יחייב רק לפי מה שסוכם איתכם, ותקבלו על כך הודעה.', failT: 'לא הצלחנו לשמור את הכרטיס', fail: 'לא בוצע חיוב. אפשר לנסות שוב, או לכתוב לנו בוואטסאפ.', again: 'לנסות שוב', bad: 'הקישור לא תקין או שפג תוקפו. כתבו לנו ונשלח קישור חדש.', off: 'שמירת פרטי אשראי לא פעילה כרגע.', done: 'פרטי האשראי להרשמה הזו כבר נשמרו. אין צורך לעשות דבר.', home: 'לאתר חממת ים', demoT: 'מצב הדגמה', demo: 'כאן יופיע העמוד המאובטח של חברת הסליקה, שבו ההורה מקליד את פרטי הכרטיס. האתר שלנו לא רואה ולא שומר את מספר הכרטיס – רק אישור (טוקן) מחברת הסליקה. בדף הזה אין שדות כרטיס, וגם אין להקליד בו מספר כרטיס.', demoOk: 'הדמיה: הכרטיס אושר', demoFail: 'הדמיה: הכרטיס נדחה', child: 'הרשמה עבור' },
  en: { title: 'Card details', sub: 'Saving a payment method – no charge is made', okT: 'Your card was saved', ok: 'No charge was made. The center will only charge as agreed with you, and will let you know.', failT: 'We couldn’t save the card', fail: 'No charge was made. You can try again, or write to us on WhatsApp.', again: 'Try again', bad: 'This link isn’t valid or has expired. Write to us and we’ll send a new one.', off: 'Saving card details is not active right now.', done: 'Card details for this registration were already saved. Nothing else to do.', home: 'Back to Hamat Yam', demoT: 'Demo mode', demo: 'Here the clearing company’s secure page will appear, where the parent types the card details. Our site never sees or stores the card number – only a confirmation (token) from the company. This page has no card fields; do not type a card number here.', demoOk: 'Demo: card approved', demoFail: 'Demo: card declined', child: 'Registration for' },
  ru: { title: 'Данные карты', sub: 'Сохранение способа оплаты – без списания', okT: 'Карта сохранена', ok: 'Деньги не списаны. Центр спишет оплату только по договорённости с вами и сообщит об этом.', failT: 'Не удалось сохранить карту', fail: 'Деньги не списаны. Можно попробовать ещё раз или написать нам в WhatsApp.', again: 'Попробовать ещё раз', bad: 'Ссылка недействительна или устарела. Напишите нам, и мы пришлём новую.', off: 'Сохранение данных карты сейчас не работает.', done: 'Данные карты для этой записи уже сохранены. Больше ничего не нужно.', home: 'На сайт Хамат Ям', demoT: 'Демо-режим', demo: 'Здесь откроется защищённая страница платёжной компании, где родитель вводит данные карты. Наш сайт не видит и не хранит номер карты – только подтверждение (токен) от компании. На этой странице нет полей для карты; не вводите здесь номер карты.', demoOk: 'Демо: карта одобрена', demoFail: 'Демо: карта отклонена', child: 'Запись на' },
};
const home = (lang) => (lang === 'he' ? '/' : `/${lang}/`);

function page(lang, { title, body, tone = '' }) {
  const t = T[lang];
  return new Response(`<!DOCTYPE html><html lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${esc(title)} · ${esc(t.title)}</title><link rel="icon" href="/assets/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Rubik:wght@500;700;800&display=swap">
<link rel="stylesheet" href="/assets/style.css"><style>
.paybox{max-width:560px;margin:8vh auto;padding:32px;border-radius:24px;background:var(--glass);border:1px solid var(--edge);text-align:center}
.paybox img.logo{width:84px;height:84px}
.paybox h1{font-size:30px;margin:14px 0 6px}
.paybox .sub{color:var(--soft);margin:0 0 18px}
.paybox .msg{margin:14px 0 22px;line-height:1.7}
.paybox.ok h1{color:var(--cyan)} .paybox.err h1{color:#FCA5A5}
.paybox .btns{display:flex;flex-direction:column;gap:12px}
.demo-tag{display:inline-block;background:#FBBF24;color:#0B1A2B;font-weight:800;border-radius:999px;padding:4px 14px}
</style></head><body><main class="paybox ${tone}"><img class="logo" src="/assets/logo-hamama.png" alt="חממת ים">${body}</main></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

export default async (req, context) => {
  setEnvFromContext(context);
  const url = new URL(req.url);
  const lang = ['en', 'ru'].includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'he';
  const t = T[lang];
  const token = url.searchParams.get('t') || '';
  const fail = (msg, head = t.title) => page(lang, { title: head, tone: 'err', body: `<h1>${esc(head)}</h1><p class="msg">${esc(msg)}</p><div class="btns"><a class="btn btn-mail" href="${home(lang)}">${esc(t.home)}</a></div>` });

  const c = await loadContent();
  if (!isOn(c)) return fail(t.off);
  let regId = null;
  try { regId = readLink(token); } catch { regId = null; }
  const reg = regId && (await findReg(regId));
  if (!reg) return fail(t.bad);
  const club = c.clubs.find((x) => x.id === reg.clubId);
  const who = `<p class="sub">${esc(t.child)} ${esc(tx(club?.name, lang))}${reg.answers?.childName ? ` · ${esc(reg.answers.childName)}` : ''}</p>`;
  const step = url.pathname.replace(/\/+$/, '').split('/').pop();

  if (step === 'start') {
    if (reg.card?.status === 'saved') return page(lang, { title: t.okT, tone: 'ok', body: `<h1>${esc(t.okT)}</h1>${who}<p class="msg">${esc(t.done)}</p><div class="btns"><a class="btn btn-alt" href="${home(lang)}">${esc(t.home)}</a></div>` });
    const s = await startSession(c, reg, { origin: url.origin, token, lang });
    if (s.error) return fail(s.error);
    await setCard(reg.id, { status: 'pending', provider: c.settings.payments.provider });
    return Response.redirect(s.url, 302);
  }
  if (step === 'demo') {
    if (c.settings.payments.provider !== 'demo') return fail(t.bad);
    const back = (r) => `/pay/return?t=${encodeURIComponent(token)}&lang=${lang}&demo=${r}`;
    return page(lang, { title: t.demoT, body: `<span class="demo-tag">${esc(t.demoT)}</span><h1>${esc(t.title)}</h1>${who}<p class="msg">${esc(t.demo)}</p><div class="btns"><a class="btn btn-alt" href="${back('ok')}">${esc(t.demoOk)}</a><a class="btn btn-mail" href="${back('fail')}">${esc(t.demoFail)}</a></div>` });
  }
  if (step === 'return') {
    const r = await readReturn(c, url.searchParams);
    await setCard(reg.id, r);
    if (r.status === 'saved') return page(lang, { title: t.okT, tone: 'ok', body: `<h1>${esc(t.okT)}</h1>${who}<p class="msg">${esc(t.ok)}</p><div class="btns"><a class="btn btn-alt" href="${home(lang)}">${esc(t.home)}</a></div>` });
    return page(lang, { title: t.failT, tone: 'err', body: `<h1>${esc(t.failT)}</h1>${who}<p class="msg">${esc(t.fail)}</p><div class="btns"><a class="btn btn-alt" href="/pay/start?t=${encodeURIComponent(token)}&lang=${lang}">${esc(t.again)}</a><a class="btn btn-mail" href="${home(lang)}">${esc(t.home)}</a></div>` });
  }
  return fail(t.bad);
};
export const config = { path: ['/pay/start', '/pay/demo', '/pay/return'] };

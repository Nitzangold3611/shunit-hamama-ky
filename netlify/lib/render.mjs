// All public pages, rendered on the server from the content document (so search engines and
// share previews see the real texts, title and image of every page) in Hebrew, English and Russian.
import { t, tx, DIR, LANGS, LANG_LABEL, LANG_SHORT, PREFIX, DAYS, clientStrings } from './i18n.mjs';
import { SCENE, SEA_STRIP, WA_ICON, MAIL_ICON, ICONS } from './art.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const VIDEO = '/assets/hero-beach';
const ASSET_V = '10';

/** Page path in a language: path('/clubs/robotics', 'en') → '/en/clubs/robotics' */
export const pathFor = (p, lang) => (lang === 'he' ? p : PREFIX[lang] + (p === '/' ? '/' : p));

function icon(name, bg, stroke = '#FFFFFF', size = 84, svg = 48) {
  return `<span class="ico" style="background:${esc(bg)};width:${size}px;height:${size}px;--glow:${esc(bg)}66"><svg width="${svg}" height="${svg}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${esc(stroke)}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.cube}</svg></span>`;
}

/** Absolute image URL for share previews (uploaded images go through the Netlify image CDN at 1200×630). */
function shareImage(src, origin) {
  if (!src) return `${origin}/assets/og-default.jpg`;
  if (src.startsWith('/img/')) return `${origin}/.netlify/images?url=${encodeURIComponent(src)}&w=1200&h=630&fit=cover&fm=jpg&q=80`;
  return new URL(src, origin).href;
}

function head(ctx, { title, desc, path, image, ld }) {
  const { lang, origin, base, noindex } = ctx;
  const canonical = base + pathFor(path, lang);
  const alts = [...LANGS.map((l) => [l, base + pathFor(path, l)]), ['x-default', base + pathFor(path, 'he')]];
  const ogLocale = { he: 'he_IL', en: 'en_US', ru: 'ru_RU' }[lang];
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${DIR[lang]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<link rel="canonical" href="${esc(canonical)}">
${alts.map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${esc(h)}">`).join('\n')}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(t(lang, 'brand'))}">
<meta property="og:locale" content="${ogLocale}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<link rel="icon" type="image/png" href="/assets/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;800&family=Assistant:wght@400;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css?v=${ASSET_V}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>`;
}

function header(ctx, current, path) {
  const { lang } = ctx;
  const P = (p) => pathFor(p, lang);
  const links = [[P('/'), 'nav_home', 'home'], [P('/') + '#clubs', 'nav_clubs', 'clubs'], [P('/schools'), 'nav_schools', 'schools'], [P('/birthdays'), 'nav_birthdays', 'birthdays'], ['#contact', 'nav_contact', 'contact']];
  const nav = links.map(([h, k, id]) => `<a href="${esc(h)}"${id === current ? ' aria-current="page"' : ''}>${esc(t(lang, k))}</a>`).join('');
  const sw = LANGS.map((l) => `<a href="${esc(pathFor(path, l))}" lang="${l}" hreflang="${l}"${l === lang ? ' aria-current="true"' : ''} title="${esc(LANG_LABEL[l])}">${LANG_SHORT[l]}</a>`).join('');
  return `<a class="skip" href="#main">${lang === 'he' ? 'דילוג לתוכן' : lang === 'en' ? 'Skip to content' : 'К содержимому'}</a>
<header class="top"><div class="wrap">
<a class="brand" href="${esc(P('/'))}"><img class="logo" src="/assets/logo-hamama.png" alt="" width="60" height="61"><span><b>${esc(t(lang, 'brand'))}</b><small>${esc(t(lang, 'brand_sub'))}</small></span></a>
<nav class="nav" aria-label="${esc(t(lang, 'nav_label'))}">${nav}</nav>
<nav class="langs" aria-label="${esc(t(lang, 'lang_label'))}">${sw}</nav>
</div></header>`;
}

function footer(ctx, waText) {
  const { lang } = ctx;
  return `<footer class="foot"><div class="wrap">
<div class="partners"><img src="/assets/logo-hamama.png" alt="${esc(t(lang, 'brand'))}"><img src="/assets/matnas-logo.png" alt="${esc(t(lang, 'partners_matnas'))}"><img src="/assets/kiryat-yam-logo.png" alt="${esc(t(lang, 'partners_city'))}"></div>
<p>${esc(t(lang, 'footer_text'))}</p>
</div></footer>
<a class="fab js-wa-fab" href="https://wa.me/" target="_blank" rel="noopener" aria-label="${esc(t(lang, 'fab_label'))}" data-text="${esc(waText)}">${WA_ICON.replace('width="24" height="24"', 'width="32" height="32"').replace('currentColor', '#FFFFFF')}</a>
<script>window.HY=${JSON.stringify({ lang, s: clientStrings(lang), wa: ctx.c.settings.whatsapp || '', days: DAYS[lang] }).replace(/</g, '\\u003c')}</script>
<script src="/assets/site.js?v=${ASSET_V}"></script>
</body>
</html>
`;
}

/** Contact section. kind: general (interest select) | club | birthday */
function contact(ctx, { kind, club, title, intro }) {
  const { lang, c } = ctx;
  const st = c.settings;
  const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(label)}</option>`;
  let pick = '';
  if (kind === 'general') {
    pick = `<label>${esc(t(lang, 'f_interest'))}<select name="clubId">${opt('', t(lang, 'f_general'))}${c.clubs.map((x) => opt(x.id, tx(x.name, lang))).join('')}${opt('birthday', t(lang, 'f_birthday'))}</select></label>`;
  } else if (kind === 'club') {
    pick = `<input type="hidden" name="clubId" value="${esc(club.id)}">`;
  }
  const extra = kind === 'birthday'
    ? `<div class="row2"><label>${esc(t(lang, 'bd_date'))}<input name="eventDate" type="date"></label><label>${esc(t(lang, 'bd_kids'))}<input name="kids" type="number" min="1" max="200" inputmode="numeric"></label></div>
<div class="row2"><label>${esc(t(lang, 'f_age'))} <span>${esc(t(lang, 'f_optional'))}</span><input name="childAge" inputmode="numeric" autocomplete="off"></label><label>${esc(t(lang, 'bd_theme'))}<select name="theme">${opt('', t(lang, 'bd_any'))}${c.clubs.map((x) => opt(tx(x.name, lang), tx(x.name, lang))).join('')}</select></label></div>`
    : `<label>${esc(t(lang, 'f_age'))} <span>${esc(t(lang, 'f_optional'))}</span><input name="childAge" inputmode="numeric" autocomplete="off"></label>`;
  return `<section class="band contact" id="contact"><div class="wrap">
<div>
<h2>${esc(title)}</h2>
<p>${esc(intro)}</p>
<div class="direct">
${st.whatsappDisplay ? `<div>${esc(t(lang, 'direct_wa'))}: <a href="https://wa.me/${esc(st.whatsapp)}" target="_blank" rel="noopener" dir="ltr">${esc(st.whatsappDisplay)}</a></div>` : ''}
${st.email ? `<div>${esc(t(lang, 'direct_mail'))}: <a href="mailto:${esc(st.email)}" dir="ltr">${esc(st.email)}</a></div>` : ''}
</div>
</div>
<form class="cform js-form" data-kind="${kind === 'birthday' ? 'birthday' : 'contact'}" novalidate>
<p hidden><label>website <input name="website" tabindex="-1" autocomplete="off"></label></p>
${pick}
<div class="row2">
<label>${esc(t(lang, 'f_name'))}<input name="name" autocomplete="name" required></label>
<label>${esc(t(lang, 'f_phone'))}<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required dir="ltr"></label>
</div>
${extra}
<label>${esc(t(lang, 'f_message'))} <span>${esc(t(lang, 'f_optional'))}</span><textarea name="message"></textarea></label>
<label class="chk"><input type="checkbox" name="consent" value="1"> ${esc(t(lang, 'f_consent'))}</label>
<div class="sendrow">
<button class="btn btn-mail" type="submit">${MAIL_ICON}${esc(t(lang, 'send_form'))}</button>
<a class="btn btn-wa js-wa" href="https://wa.me/" target="_blank" rel="noopener">${WA_ICON}${esc(t(lang, 'send_wa'))}</a>
</div>
<div class="status" role="status" aria-live="polite"></div>
</form>
</div></section>`;
}

const arrow = (lang) => (lang === 'he' ? '←' : '→');

/* ------------------------------ pages ------------------------------ */

export function homePage(ctx) {
  const { lang, c, origin, base } = ctx;
  const cards = c.clubs.filter((x) => x.home !== false).map((x) => `<a class="card${x.image ? ' has-img' : ''}" href="${esc(pathFor('/clubs/' + x.id, lang))}">${x.image ? `<div class="card-img"><img src="${esc(x.image)}" alt="" loading="lazy" width="640" height="400"><span class="card-badge">${icon(x.icon, x.color, x.stroke, 48, 28)}</span></div>` : icon(x.icon, x.color, x.stroke)}<h3>${esc(tx(x.name, lang))}</h3><p>${esc(tx(x.short, lang))}</p><span class="more">${esc(t(lang, 'more_info'))} ${arrow(lang)}</span></a>`).join('');
  const video = `<video class="bgvid" autoplay muted loop playsinline preload="auto" poster="${VIDEO}-poster.jpg" aria-hidden="true"><source src="${VIDEO}-360.mp4" type="video/mp4" media="(max-width: 700px)"><source src="${VIDEO}-720.mp4" type="video/mp4"></video><div class="shade" aria-hidden="true"></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'EducationalOrganization', name: t(lang, 'brand'), description: t(lang, 'home_desc'), url: base + pathFor('/', lang), logo: `${origin}/assets/logo-hamama.png`, address: { '@type': 'PostalAddress', addressLocality: lang === 'he' ? 'קריית ים' : lang === 'ru' ? 'Кирьят-Ям' : 'Kiryat Yam', addressCountry: 'IL' }, ...(c.settings.email ? { email: c.settings.email } : {}) };
  return head(ctx, { title: `${t(lang, 'brand')} – ${t(lang, 'hero_title')}`, desc: t(lang, 'home_desc'), path: '/', image: shareImage('', origin), ld })
    + `<body data-page="home">` + header(ctx, 'home', '/') + `
<main id="main">
<section class="hero">${video}${SCENE}<div class="wrap">
<div class="txt">
<img class="hero-logo" src="/assets/logo-hamama.png" alt="${esc(t(lang, 'logo_alt'))}" width="150" height="152">
<div class="chip"><i></i>${esc(t(lang, 'hero_chip'))}</div>
<h1>${esc(t(lang, 'hero_title'))}<span>${esc(t(lang, 'brand_full'))}</span></h1>
<p>${esc(t(lang, 'hero_text'))}</p>
<div class="ctas"><a class="btn btn-alt" href="#clubs">${esc(t(lang, 'cta_all'))}</a><a class="btn btn-wa" href="#contact">${WA_ICON}${esc(t(lang, 'cta_talk'))}</a></div>
</div>
</div></section>

<section class="band" id="clubs"><div class="wrap">
<div class="head"><h2>${esc(t(lang, 'clubs_title'))}</h2><p>${esc(t(lang, 'clubs_sub'))}</p></div>
<div class="grid">${cards}</div>
<a class="schools-cta" href="${esc(pathFor('/schools', lang))}"><span><b>${esc(t(lang, 'schools_cta_title'))}</b>${esc(t(lang, 'schools_cta_text'))}</span><span class="btn btn-alt">${esc(t(lang, 'schools_cta_btn'))}</span></a>
</div></section>

<section class="band" style="padding-top:0"><div class="wrap">
<div class="head"><h2>${esc(t(lang, 'why_title'))}</h2></div>
<div class="why">
<div><h3>${esc(t(lang, 'why1_t'))}</h3><p>${esc(t(lang, 'why1_p'))}</p></div>
<div><h3>${esc(t(lang, 'why2_t'))}</h3><p>${esc(t(lang, 'why2_p'))}</p></div>
<div><h3>${esc(t(lang, 'why3_t'))}</h3><p>${esc(t(lang, 'why3_p'))}</p></div>
</div>
</div></section>

<section class="band events"><div class="wrap">
<div><h2>${esc(t(lang, 'events_band_t'))}</h2><p>${esc(t(lang, 'events_band_p'))}</p></div>
<a class="btn btn-mail" href="${esc(pathFor('/birthdays', lang))}">${esc(t(lang, 'events_band_btn'))}</a>
</div></section>
` + contact(ctx, { kind: 'general', title: t(lang, 'contact_home_t'), intro: t(lang, 'contact_home_p') }) + `</main>` + footer(ctx, t(lang, 'wa_general'));
}

function sessionsOf(c, clubId) {
  return c.sessions.filter((s) => s.clubId === clubId).sort((a, b) => a.day - b.day || (a.start || '').localeCompare(b.start || '') || String(a.schoolId).localeCompare(String(b.schoolId)));
}
const schoolName = (c, id, lang) => tx((c.schools.find((s) => s.id === id) || {}).name, lang) || id;
const isCenter = (c, id) => !!(c.schools.find((s) => s.id === id) || {}).center;
const timeOf = (s) => [s.start, s.end].filter(Boolean).join('–');
const when = (s, lang) => [lang === 'he' ? `${t(lang, 'day_word')} ${DAYS.he[s.day]}` : DAYS[lang][s.day], timeOf(s)].filter(Boolean).join(' · ');

/** Sign-up state of a group: approved count, minimum to open, places left. */
function groupStatus(ctx, g) {
  const { lang, c } = ctx;
  const n = (c.counts?.[g.id]?.approved) || 0;
  const full = g.max > 0 && n >= g.max;
  const parts = [`<span class="gs-n">${esc(t(lang, 'reg_count', { n }))}</span>`];
  let bar = '';
  if (g.min > 0) {
    const pct = Math.min(100, Math.round((n / g.min) * 100));
    bar = `<div class="gbar" role="img" aria-label="${esc(t(lang, 'reg_count', { n }) + ' / ' + g.min)}"><i style="width:${pct}%"></i></div>`;
    parts.push(n >= g.min ? `<span class="gs-ok">✓ ${esc(t(lang, 'reg_opens'))}</span>` : `<span class="gs-min">${esc(t(lang, 'reg_missing', { k: g.min - n }))}</span>`);
  }
  if (g.max > 0) parts.push(full ? `<span class="gs-full">${esc(t(lang, 'reg_full'))}</span>` : `<span>${esc(t(lang, 'seats_left', { n: g.max - n }))}</span>`);
  return { full, html: `<div class="gstat">${parts.join('')}</div>${bar}${g.min > 0 ? `<div class="gs-note">${esc(t(lang, 'reg_min', { m: g.min }))}</div>` : ''}` };
}

function regButton(ctx, g, club, full) {
  const { lang, c } = ctx;
  if (g.regOpen === false) return `<span class="tag">${esc(t(lang, 'reg_closed'))}</span>`;
  return `<button type="button" class="btn btn-alt sm js-reg" data-group="${esc(g.id)}" data-club="${esc(club.id)}" data-cname="${esc(tx(club.name, lang))}" data-sname="${esc(schoolName(c, g.schoolId, lang))}" data-when="${esc(when(g, lang))}">${esc(t(lang, full ? 'reg_wait_btn' : 'reg_btn'))}</button>`;
}

/** The club's registration form fields, as a <template> the dialog copies. */
function regTemplate(ctx, club) {
  const { lang } = ctx;
  const req = (f) => (f.required ? ' required' : '');
  const star = (f) => (f.required ? '' : ` <span>${esc(t(lang, 'f_optional'))}</span>`);
  const fields = (club.regFields || []).map((f) => {
    const label = esc(tx(f.label, lang));
    const name = `a_${f.id}`;
    if (f.type === 'checkbox') return `<label class="chk"><input type="checkbox" name="${name}" data-ans="${esc(f.id)}"${req(f)}> ${label}</label>`;
    if (f.type === 'signature') return `<div class="sigfield" data-sig><span class="lbl">${label}${star(f)}</span><div class="sigpad"><canvas tabindex="0" role="img" aria-label="${esc(t(lang, 'sig_area'))}: ${label}"></canvas><button type="button" class="sig-clear">${esc(t(lang, 'sig_clear'))}</button></div><small>${esc(t(lang, 'sig_hint'))}</small><input type="hidden" name="${name}" data-ans="${esc(f.id)}" data-sig-input${req(f)}></div>`;
    if (f.type === 'textarea') return `<label>${label}${star(f)}<textarea name="${name}" data-ans="${esc(f.id)}"${req(f)} style="min-height:70px"></textarea></label>`;
    if (f.type === 'select') {
      const he = f.options?.he || [];
      const shown = (f.options?.[lang] || []).length === he.length ? f.options[lang] : he;
      return `<label>${label}${star(f)}<select name="${name}" data-ans="${esc(f.id)}"${req(f)}><option value="">${esc(t(lang, 'reg_choose'))}</option>${he.map((v, i) => `<option value="${esc(v)}">${esc(shown[i])}</option>`).join('')}</select></label>`;
    }
    const type = ['number', 'date', 'email', 'tel'].includes(f.type) ? f.type : 'text';
    return `<label>${label}${star(f)}<input type="${type}" name="${name}" data-ans="${esc(f.id)}"${req(f)}${type === 'tel' || type === 'email' ? ' dir="ltr"' : ''}></label>`;
  }).join('\n');
  return `<template id="rf-${esc(club.id)}">${fields}</template>`;
}

function regDialog(ctx, clubs) {
  const { lang } = ctx;
  return `${clubs.map((x) => regTemplate(ctx, x)).join('')}
<dialog class="regdlg" id="regdlg" aria-labelledby="regdlg-t">
<form class="cform js-reg-form" novalidate>
<div class="dlg-head"><h2 id="regdlg-t"></h2><button type="button" class="dlg-x js-close" aria-label="${esc(t(lang, 'close'))}">×</button></div>
<p class="dlg-sub"></p>
<p hidden><label>website <input name="website" tabindex="-1" autocomplete="off"></label></p>
<input type="hidden" name="groupId">
<div class="rf-slot"></div>
<div class="row2"><label>${esc(t(lang, 'reg_parent'))}<input name="parentName" autocomplete="name" required></label><label>${esc(t(lang, 'f_phone'))}<input name="phone" type="tel" autocomplete="tel" inputmode="tel" required dir="ltr"></label></div>
<label>${esc(t(lang, 'f_email'))} <span>${esc(t(lang, 'f_optional'))}</span><input name="email" type="email" autocomplete="email" dir="ltr"></label>
<label class="chk"><input type="checkbox" name="consent" value="1"> ${esc(t(lang, 'f_consent'))}</label>
<div class="sendrow"><button class="btn btn-alt" type="submit">${esc(t(lang, 'reg_btn'))}</button><a class="btn btn-wa js-wa" href="https://wa.me/" target="_blank" rel="noopener">${WA_ICON}WhatsApp</a></div>
<div class="status" role="status" aria-live="polite"></div>
</form>
</dialog>`;
}

function groupCard(ctx, g, club, { showClub = false } = {}) {
  const { lang, c } = ctx;
  const st = groupStatus(ctx, g);
  const sn = schoolName(c, g.schoolId, lang);
  const note = tx(g.note, lang);
  return `<article class="sc" data-school="${esc(g.schoolId)}" data-club="${esc(g.clubId)}">
<div class="sc-top">${showClub ? (club.image ? `<img class="sc-thumb" src="${esc(club.image)}" alt="" loading="lazy" width="64" height="64">` : icon(club.icon, club.color, club.stroke, 56, 32)) : ''}<div>${showClub ? `<h3>${esc(tx(club.name, lang))}</h3>` : `<h3>${esc(sn)}</h3>`}<div class="where">${showClub ? esc(isCenter(c, g.schoolId) ? sn : t(lang, 'school_of', { x: sn })) : esc(when(g, lang))}</div></div></div>
${showClub ? `<div class="when"><span>${esc(when(g, lang))}</span>${note ? `<span class="tag">${esc(note)}</span>` : ''}</div>` : note ? `<div class="when"><span class="tag">${esc(note)}</span></div>` : ''}
${tx(g.desc, lang) ? `<p class="sc-desc">${esc(tx(g.desc, lang))}</p>` : ''}
${st.html}
<div class="reg">${regButton(ctx, g, club, st.full)}</div>
${showClub ? `<a class="btn btn-info sm" href="${esc(pathFor('/clubs/' + club.id, lang))}">${esc(t(lang, 'more_info_club'))}</a>` : ''}
</article>`;
}

function shareBox(ctx, club, url) {
  const { lang } = ctx;
  const text = t(lang, 'share_text', { x: tx(club.name, lang) });
  const u = encodeURIComponent(url), tt = encodeURIComponent(text);
  const a = (href, label, cls, svg) => `<a class="sh ${cls}" href="${href}" target="_blank" rel="noopener" aria-label="${esc(label)}" title="${esc(label)}">${svg}</a>`;
  const svg = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="${d}"/></svg>`;
  return `<div class="share"><h2 class="share-t">${esc(t(lang, 'share_t'))}</h2><div class="share-row">
${a(`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, 'WhatsApp', 'sh-wa', WA_ICON.replace(/width="24" height="24"/, 'width="22" height="22"'))}
${a(`https://www.facebook.com/sharer/sharer.php?u=${u}`, 'Facebook', 'sh-fb', svg('M14 8h3V4h-3c-2.8 0-4 1.7-4 4.3V10H7v4h3v8h4v-8h3l1-4h-4V8.6c0-.4.3-.6.7-.6z'))}
${a(`https://t.me/share/url?url=${u}&text=${tt}`, 'Telegram', 'sh-tg', svg('M21.5 3.6 2.9 10.8c-1.2.5-1.2 1.2-.2 1.5l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.4-1.5zM9.2 13.4l8.6-5.4c.4-.3.8-.1.5.2l-7.3 6.6-.3 3.2-1.5-4.6z'))}
${a(`https://twitter.com/intent/tweet?url=${u}&text=${tt}`, 'X', 'sh-x', svg('M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.3l4.4 5.9zm-1.1 16.2h1.7L7.4 4.7H5.6z'))}
<button type="button" class="sh sh-copy js-copy" data-url="${esc(url)}" aria-label="${esc(t(lang, 'share_copy'))}" title="${esc(t(lang, 'share_copy'))}">${svg('M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11z')}</button>
<button type="button" class="sh sh-native js-native" data-url="${esc(url)}" data-text="${esc(text)}" hidden aria-label="${esc(t(lang, 'share_native'))}" title="${esc(t(lang, 'share_native'))}">${svg('M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z')}</button>
</div><p class="copied" role="status" aria-live="polite"></p></div>`;
}

export function clubPage(ctx, club) {
  const { lang, c, origin, base } = ctx;
  const name = tx(club.name, lang);
  const path = '/clubs/' + club.id;
  const url = base + pathFor(path, lang);
  const sess = sessionsOf(c, club.id);
  const ages = tx(club.ages, lang) || t(lang, 'tbu');
  const schedule = tx(club.schedule, lang) || (sess.length ? t(lang, 'see_schools') : t(lang, 'tbu'));
  const price = tx(club.price, lang) || t(lang, 'tbu');
  const title = clip(tx(club.seoTitle, lang) || `${name} – ${t(lang, 'brand')}`, 70);
  const desc = clip(tx(club.seoDescription, lang) || t(lang, 'club_desc', { x: name, s: tx(club.short, lang) }), 170);
  const image = shareImage(club.image, origin);
  const items = tx(club.items, lang) || [];
  const groupsHtml = `<section class="band groups" id="groups"><div class="wrap"><div class="head"><h2>${esc(t(lang, 'groups_t'))}</h2><p>${esc(t(lang, 'groups_p'))}</p></div>${sess.length ? `<div class="sgrid">${sess.map((g) => groupCard(ctx, g, club)).join('')}</div>` : `<p class="empty">${esc(t(lang, 'no_groups'))}</p>`}</div></section>${regDialog(ctx, [club])}`;
  const ld = { '@context': 'https://schema.org', '@type': 'Course', name, description: tx(club.lead, lang) || desc, url, image, inLanguage: lang, provider: { '@type': 'EducationalOrganization', name: t(lang, 'brand'), url: base + pathFor('/', lang) } };
  return head(ctx, { title, desc, path, image, ld })
    + `<body data-page="club" data-club="${esc(club.id)}">` + header(ctx, 'clubs', path) + `
<main id="main">
<section class="band chero">${SEA_STRIP}<div class="wrap" style="display:block">
<nav class="crumbs" aria-label="${esc(t(lang, 'crumbs'))}"><a href="${esc(pathFor('/', lang))}">${esc(t(lang, 'nav_home'))}</a> · <a href="${esc(pathFor('/', lang))}#clubs">${esc(t(lang, 'nav_clubs'))}</a></nav>
<div style="display:flex;align-items:center;gap:28px;flex-wrap:wrap">
${icon(club.icon, club.color, club.stroke, 120, 68)}
<div><h1>${esc(name)}</h1><p>${esc(tx(club.short, lang))}</p></div>
</div>
</div></section>

<section class="band cbody"><div class="wrap">
<div>
${club.image ? `<figure class="cimg"><img src="${esc(club.image)}" alt="${esc(tx(club.imageAlt, lang) || name)}" width="1200" height="675"></figure>` : ''}
<h2>${esc(t(lang, 'about_club'))}</h2>
<p style="margin:0 0 24px;white-space:pre-line">${esc(tx(club.lead, lang))}</p>
${items.length ? `<h2>${esc(t(lang, 'what_we_do'))}</h2><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
<a class="btn btn-alt" href="${sess.length ? '#groups' : '#contact'}">${esc(t(lang, sess.length ? 'reg_btn' : 'trial_btn'))}</a>
${shareBox(ctx, club, url)}
</div>
<aside class="facts" aria-label="${esc(t(lang, 'details'))}">
<div class="ages"><span>${esc(t(lang, 'ages'))}</span><b>${esc(ages)}</b></div>
<h2 style="font-size:24px">${esc(t(lang, 'details'))}</h2>
<dl><dt>${esc(t(lang, 'days_hours'))}</dt><dd>${esc(schedule)}</dd><dt>${esc(t(lang, 'price'))}</dt><dd>${esc(price)}</dd><dt>${esc(t(lang, 'place'))}</dt><dd>${esc(sess.length && sess.some((g) => !isCenter(c, g.schoolId)) ? t(lang, 'place_schools') : t(lang, 'place_default'))}</dd></dl>
<p class="note">${esc(t(lang, 'details_note'))}</p>
</aside>
</div></section>
` + groupsHtml + contact(ctx, { kind: 'club', club, title: t(lang, 'join_t', { x: name }), intro: t(lang, 'join_p') }) + `</main>` + footer(ctx, t(lang, 'wa_club', { x: name }));
}

export function schoolsPage(ctx) {
  const { lang, c, origin } = ctx;
  const rows = c.sessions.filter((g) => !isCenter(c, g.schoolId)).sort((a, b) => a.day - b.day || (a.start || '').localeCompare(b.start || '') || schoolName(c, a.schoolId, lang).localeCompare(schoolName(c, b.schoolId, lang)));
  const clubOf = (id) => c.clubs.find((x) => x.id === id);
  const cards = rows.map((g) => groupCard(ctx, g, clubOf(g.clubId), { showClub: true })).join('');
  const schools = [...new Set(rows.map((s) => s.schoolId))].map((id) => [id, schoolName(c, id, lang)]).sort((a, b) => a[1].localeCompare(b[1]));
  const clubIds = [...new Set(rows.map((s) => s.clubId))];
  const clubs = clubIds.map((id) => [id, tx(clubOf(id).name, lang)]).sort((a, b) => a[1].localeCompare(b[1]));
  const opts = (arr) => arr.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  return head(ctx, { title: `${t(lang, 'schools_t')} – ${t(lang, 'brand')}`, desc: t(lang, 'schools_desc'), path: '/schools', image: shareImage('', origin) })
    + `<body data-page="schools">` + header(ctx, 'schools', '/schools') + `
<main id="main">
<section class="band chero">${SEA_STRIP}<div class="wrap">
${icon('cube', '#22D3EE', '#03141C', 120, 68)}
<div><h1>${esc(t(lang, 'schools_t'))}</h1><p>${esc(t(lang, 'schools_p'))}</p></div>
</div></section>
<section class="band" style="padding-top:40px"><div class="wrap">
<form class="filters" role="search" aria-label="${esc(t(lang, 'filter_label'))}" onsubmit="return false">
<label>${esc(t(lang, 'filter_school'))}<select id="f-school"><option value="">${esc(t(lang, 'all_schools'))}</option>${opts(schools)}</select></label>
<label>${esc(t(lang, 'filter_club'))}<select id="f-club"><option value="">${esc(t(lang, 'all_clubs'))}</option>${opts(clubs)}</select></label>
<button type="button" class="btn btn-mail" id="f-clear">${esc(t(lang, 'clear'))}</button>
</form>
<p class="count" id="f-count" role="status" aria-live="polite">${esc(t(lang, 'count_n', { n: rows.length }))}</p>
<p class="note" style="margin:-8px 0 16px">${esc(t(lang, 'groups_p'))}</p>
<div class="sgrid" id="sgrid">${cards}</div>
<p class="empty" id="f-empty" hidden>${esc(t(lang, 'empty'))}</p>
<p class="note">${esc(t(lang, 'schedule_note'))}</p>
</div></section>
${regDialog(ctx, clubIds.map(clubOf))}
` + contact(ctx, { kind: 'general', title: t(lang, 'contact_home_t'), intro: t(lang, 'schools_p') }) + `</main>` + footer(ctx, t(lang, 'wa_general'));
}

export function birthdaysPage(ctx) {
  const { lang, c, origin } = ctx;
  const b = c.birthdays || {};
  return head(ctx, { title: `${t(lang, 'bd_title')} – ${t(lang, 'brand')}`, desc: t(lang, 'bd_desc'), path: '/birthdays', image: shareImage('', origin) })
    + `<body data-page="birthdays">` + header(ctx, 'birthdays', '/birthdays') + `
<main id="main">
<section class="band chero">${SEA_STRIP}<div class="wrap">
${icon('party', '#FF6B57', '#FFFFFF', 120, 68)}
<div><h1>${esc(t(lang, 'bd_title'))}</h1><p>${esc(t(lang, 'bd_sub'))}</p></div>
</div></section>
<section class="band cbody"><div class="wrap">
<div>
<p style="margin:0 0 24px;font-size:19px;white-space:pre-line">${esc(tx(b.text, lang))}</p>
<h2>${esc(t(lang, 'bd_what'))}</h2>
<ul><li>${esc(t(lang, 'bd_li1'))}</li><li>${esc(t(lang, 'bd_li2'))}</li><li>${esc(t(lang, 'bd_li3'))}</li></ul>
<a class="btn btn-alt" href="#contact">${esc(t(lang, 'bd_check'))}</a>
</div>
<aside class="facts" aria-label="${esc(t(lang, 'details'))}">
<h2 style="font-size:24px">${esc(t(lang, 'details'))}</h2>
<dl><dt>${esc(t(lang, 'bd_capacity'))}</dt><dd>${esc(tx(b.capacity, lang) || t(lang, 'tbu'))}</dd><dt>${esc(t(lang, 'price'))}</dt><dd>${esc(tx(b.price, lang) || t(lang, 'tbu'))}</dd><dt>${esc(t(lang, 'place'))}</dt><dd>${esc(t(lang, 'place_default'))}</dd></dl>
</aside>
</div></section>
` + contact(ctx, { kind: 'birthday', title: t(lang, 'bd_form_t'), intro: t(lang, 'bd_form_p') }) + `</main>` + footer(ctx, t(lang, 'wa_bd'));
}

export function notFoundPage(ctx) {
  const { lang, origin } = ctx;
  return head(ctx, { title: `${t(lang, 'nf_title')} – ${t(lang, 'brand')}`, desc: t(lang, 'nf_text'), path: '/', image: shareImage('', origin) })
    + `<body data-page="404">` + header(ctx, '', '/') + `
<main id="main"><section class="band chero">${SEA_STRIP}<div class="wrap" style="display:block"><h1>${esc(t(lang, 'nf_title'))}</h1><p>${esc(t(lang, 'nf_text'))}</p><p style="margin-top:20px"><a class="btn btn-alt" href="${esc(pathFor('/', lang))}">${esc(t(lang, 'nav_home'))}</a></p></div></section></main>` + footer(ctx, t(lang, 'wa_general'));
}

/** Route a path to a page. Returns { status, html } */
export function renderPath(pathname, ctx0) {
  let lang = 'he';
  let p = pathname.replace(/\/+$/, '') || '/';
  const m = p.match(/^\/(en|ru)(\/.*)?$/);
  if (m) { lang = m[1]; p = m[2] || '/'; }
  const ctx = { ...ctx0, lang };
  if (p === '/' || p === '/index.html') return { status: 200, html: homePage(ctx) };
  if (p === '/schools') return { status: 200, html: schoolsPage(ctx) };
  if (p === '/birthdays') return { status: 200, html: birthdaysPage(ctx) };
  const cm = p.match(/^\/clubs\/([a-z0-9-]+)$/);
  if (cm) {
    const club = ctx.c.clubs.find((x) => x.id === cm[1]);
    if (club) return { status: 200, html: clubPage(ctx, club) };
  }
  return { status: 404, html: notFoundPage(ctx) };
}

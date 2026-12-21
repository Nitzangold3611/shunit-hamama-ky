// node --test tests/  – renders every page in every language and checks the content rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPath } from '../netlify/lib/render.mjs';
import { validateContent } from '../netlify/lib/validate.mjs';
import { publicContent } from '../netlify/lib/store.mjs';
import { SEED } from '../data/seed.mjs';
import { normalize, lessonDates } from '../netlify/lib/model.mjs';
import { can } from '../netlify/lib/users.mjs';

const c = publicContent(normalize(structuredClone(SEED)));
const ctx = { c, origin: 'https://example.org', base: 'https://example.org', noindex: false };
const paths = ['/', '/schools', '/birthdays', ...c.clubs.map((x) => `/clubs/${x.id}`)];

test('every page renders in he/en/ru with SEO tags', () => {
  for (const pre of ['', '/en', '/ru']) {
    for (const p of paths) {
      const { status, html } = renderPath(pre + (p === '/' && pre ? '/' : p), ctx);
      assert.equal(status, 200, pre + p);
      for (const tag of ['<title>', 'name="description"', 'rel="canonical"', 'hreflang="ru"', 'property="og:image"', 'twitter:card']) assert.ok(html.includes(tag), `${pre + p} has ${tag}`);
      assert.ok(!/\{\w+\}/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), `${pre + p} has no unfilled {placeholders}`);
      assert.match(html, new RegExp(`<html lang="${pre ? pre.slice(1) : 'he'}" dir="${pre ? 'ltr' : 'rtl'}"`));
    }
  }
});

test('club pages have share buttons and the club image as share image', () => {
  const { html } = renderPath('/en/clubs/robotics', ctx);
  assert.ok(html.includes('facebook.com/sharer') && html.includes('t.me/share') && html.includes('wa.me/?text='));
  assert.ok(html.includes('og:image" content="https://example.org/assets/club-robotics.jpg"'));
  assert.ok(html.includes('"@type":"Course"'));
});

test('unknown pages are 404', () => {
  assert.equal(renderPath('/clubs/nope', ctx).status, 404);
  assert.equal(renderPath('/ru/whatever', ctx).status, 404);
});

test('noindex on the dev site', () => {
  assert.ok(renderPath('/', { ...ctx, noindex: true }).html.includes('noindex'));
});

test('seed content is valid; bad values are caught', () => {
  assert.deepEqual(validateContent(normalize(structuredClone(SEED))), []);
  const bad = normalize(structuredClone(SEED));
  bad.settings.whatsapp = '050-123';
  bad.clubs[1].id = bad.clubs[0].id;
  bad.sessions[0].day = 7;
  const errs = validateContent(bad).join('\n');
  for (const w of ['וואטסאפ', 'כבר קיימת', 'יום לא תקין']) assert.ok(errs.includes(w), w);
});

test('content is escaped', () => {
  const x = structuredClone(SEED);
  x.clubs[0].name.he = '<script>alert(1)</script>';
  const { html } = renderPath('/clubs/robotics', { ...ctx, c: publicContent(x) });
  assert.ok(!html.includes('<script>alert(1)</script>'));
});

test('groups show sign-up count, minimum and seats left (approved only)', () => {
  const g = c.sessions.find((x) => x.clubId === 'cyber-ai');
  g.min = 5; g.max = 10;
  const { html } = renderPath('/clubs/cyber-ai', { ...ctx, c: { ...c, counts: { [g.id]: { approved: 2, pending: 7 } } } });
  assert.ok(html.includes('2 נרשמו'), 'count of approved');
  assert.ok(html.includes('חסרים עוד 3'), 'missing to minimum');
  assert.ok(html.includes('נותרו 8'), 'seats left');
  assert.ok(html.includes(`id="rf-cyber-ai"`), 'registration form template');
  g.min = 0; g.max = 0;
});

test('teacher ids are not public', () => {
  const full = normalize(structuredClone(SEED));
  full.sessions[0].teacherIds = ['u1'];
  assert.ok(!JSON.stringify(publicContent(full)).includes('teacherIds'));
});

test('normalized seed is valid; bad groups and form fields are rejected', () => {
  const full = normalize(structuredClone(SEED));
  assert.deepEqual(validateContent(full), []);
  const bad = structuredClone(full);
  bad.sessions[0].start = '25:00'; bad.sessions[0].min = 9; bad.sessions[0].max = 3;
  bad.clubs[0].regFields.push({ id: 'x', type: 'select', label: { he: '' }, options: { he: [] } });
  assert.ok(validateContent(bad).length >= 3);
});

test('lesson dates follow the group weekday inside the term', () => {
  const d = lessonDates({ day: 3 }, { start: '2026-09-01', end: '2026-09-30' });
  assert.deepEqual(d, ['2026-09-02', '2026-09-09', '2026-09-16', '2026-09-23', '2026-09-30']);
});

test('roles: coordinator has all but users/settings, teacher only own areas', () => {
  const co = { role: 'coordinator' }, t = { role: 'teacher' }, a = { role: 'admin' };
  assert.ok(can(a, 'users') && can(a, 'settings'));
  assert.ok(can(co, 'regs') && !can(co, 'users') && !can(co, 'settings'));
  assert.ok(can(t, 'hours') && can(t, 'calendar') && !can(t, 'inquiries') && !can(t, 'content'));
});

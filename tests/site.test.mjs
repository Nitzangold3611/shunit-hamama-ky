// node --test tests/  – renders every page in every language and checks the content rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPath } from '../netlify/lib/render.mjs';
import { validateContent } from '../netlify/lib/validate.mjs';
import { publicContent } from '../netlify/lib/store.mjs';
import { SEED } from '../data/seed.mjs';

const c = publicContent(structuredClone(SEED));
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
  assert.deepEqual(validateContent(structuredClone(SEED)), []);
  const bad = structuredClone(SEED);
  bad.settings.whatsapp = '050-123';
  bad.clubs[1].id = bad.clubs[0].id;
  bad.sessions[0].day = 6;
  const errs = validateContent(bad).join('\n');
  for (const w of ['וואטסאפ', 'כבר קיימת', 'יום לא תקין']) assert.ok(errs.includes(w), w);
});

test('content is escaped', () => {
  const x = structuredClone(SEED);
  x.clubs[0].name.he = '<script>alert(1)</script>';
  const { html } = renderPath('/clubs/robotics', { ...ctx, c: publicContent(x) });
  assert.ok(!html.includes('<script>alert(1)</script>'));
});

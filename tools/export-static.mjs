// Static snapshot of every page (he/en/ru) for a quick preview without Netlify:
//   node tools/export-static.mjs OUT_DIR
// Links become relative .html files; forms and the admin need the real (Netlify) site.
import fs from 'node:fs/promises';
import path from 'node:path';
import { renderPath } from '../netlify/lib/render.mjs';
import { publicContent } from '../netlify/lib/store.mjs';
import { SEED } from '../data/seed.mjs';

const OUT = path.resolve(process.argv[2] || 'preview');
const c = publicContent(structuredClone(SEED));
const pages = ['/', '/schools', '/birthdays', ...c.clubs.map((x) => `/clubs/${x.id}`)];
const file = (p) => (p === '/' ? 'index.html' : p.slice(1) + '.html');
for (const lang of ['he', 'en', 'ru']) {
  for (const p of pages) {
    const url = (lang === 'he' ? '' : '/' + lang) + p;
    const { html } = renderPath(url, { c, origin: 'https://preview.example', base: 'https://preview.example', noindex: true });
    const rel = (lang === 'he' ? '' : lang + '/') + file(p);
    const depth = rel.split('/').length - 1;
    const up = depth ? '../'.repeat(depth) : '';
    const out = html.replace(/(href|src|poster)="\/(?!\/)([^"#?]*)([^"]*)"/g, (m, attr, p2, rest) => {
      if (p2.startsWith('assets/') || p2.startsWith('admin')) return `${attr}="${up}${p2}${rest}"`;
      let target = p2 === '' ? 'index.html' : /^(en|ru)\/?$/.test(p2) ? p2.replace(/\/?$/, '/index.html') : p2 + '.html';
      return `${attr}="${up}${target}${rest}"`;
    }).replace(/<source src="([^"]+)" type="video\/mp4" media=[^>]+>/, '')
      .replace('</title>', '</title>\n<meta name="claude:search" content="Preview of the Hamat Yam website: the tech clubs of the Kiryat Yam community center in Hebrew, English and Russian. Club pages with images, ages, school schedules, share buttons and contact forms, on a dark neon beach design.">');
    await fs.mkdir(path.dirname(path.join(OUT, rel)), { recursive: true });
    await fs.writeFile(path.join(OUT, rel), out);
  }
}
await fs.cp(path.resolve('site/assets'), path.join(OUT, 'assets'), { recursive: true });
console.log('exported to', OUT);

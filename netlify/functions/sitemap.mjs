// GET /sitemap.xml – every page in Hebrew / English / Russian with hreflang alternates.
import { loadContent, publicContent, setEnvFromContext } from '../lib/store.mjs';

export default async (req, context) => {
  setEnvFromContext(context);
  const c = publicContent(await loadContent());
  const SITE = (c.settings.siteUrl || new URL(req.url).origin).replace(/\/+$/, '');
  const pages = ['/', '/schools', '/birthdays', ...c.clubs.map((x) => `/clubs/${x.id}`)];
  const at = (u, pre) => `${SITE}${pre}${u === '/' && pre ? '/' : u}`;
  const alts = (u) => [['he', ''], ['en', '/en'], ['ru', '/ru'], ['x-default', '']].map(([l, pre]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${at(u, pre)}"/>`).join('');
  const day = (c.updatedAt || new Date().toISOString()).slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.flatMap((u) => ['', '/en', '/ru'].map((pre) => `  <url><loc>${at(u, pre)}</loc>${alts(u)}<lastmod>${day}</lastmod></url>`)).join('\n')}
</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Netlify-CDN-Cache-Control': 'public, max-age=3600' } });
};
export const config = { path: '/sitemap.xml' };

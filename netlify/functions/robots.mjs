// GET /robots.txt – closed on the dev site, open with the sitemap on production.
import { loadContent, setEnvFromContext, getEnv } from '../lib/store.mjs';

export default async (req, context) => {
  setEnvFromContext(context);
  const c = await loadContent();
  const site = (c.settings?.siteUrl || new URL(req.url).origin).replace(/\/+$/, '');
  const body = getEnv() !== 'production' ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${site}/sitemap.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
export const config = { path: '/robots.txt' };

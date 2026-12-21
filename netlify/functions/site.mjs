// Every public page (Hebrew at /, English at /en/, Russian at /ru/), rendered from the content in Blobs.
import { loadContent, publicContent, setEnvFromContext, getEnv } from '../lib/store.mjs';
import { renderPath } from '../lib/render.mjs';
import { getCounts } from '../lib/registrations.mjs';

export async function renderRequest(url, c) {
  const base = (c.settings.siteUrl || url.origin).replace(/\/+$/, '');
  return renderPath(url.pathname, { c, origin: url.origin, base, noindex: getEnv() !== 'production' });
}

export default async (req, context) => {
  setEnvFromContext(context);
  const url = new URL(req.url);
  // /en and /ru without a slash → with a slash
  if (/^\/(en|ru)$/.test(url.pathname)) return Response.redirect(new URL(url.pathname + '/', url), 301);
  const [content, counts] = await Promise.all([loadContent(), getCounts()]);
  const { status, html } = await renderRequest(url, { ...publicContent(content), counts });
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
      ...(getEnv() !== 'production' ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
    },
  });
};

export const config = { path: ['/', '/schools', '/birthdays', '/clubs/*', '/en', '/en/*', '/ru', '/ru/*'] };

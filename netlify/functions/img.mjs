import { imageStore } from '../lib/store.mjs';

export default async (req, context) => {
  const key = context.params.key;
  if (!/^[a-zA-Z0-9._-]+$/.test(key)) return new Response('Not found', { status: 404 });
  const res = await (await imageStore()).getWithMetadata(key, { type: 'arrayBuffer' });
  if (!res) return new Response('Not found', { status: 404 });
  return new Response(res.data, { headers: { 'Content-Type': res.metadata?.contentType || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' } });
};
export const config = { path: '/img/:key' };

// Data access. All site content is one JSON document ("content") in Netlify Blobs; inquiries are
// separate keys; uploaded images live in their own store. The dev branch keeps its own data.
// For local testing (tools/local-server.mjs) LOCAL_STORE_DIR switches to a simple file store.
import fs from 'node:fs/promises';
import path from 'node:path';
import { SEED } from '../../data/seed.mjs';
import { normalize } from './model.mjs';

const DATA_STORE = 'hy-data';
const IMAGE_STORE = 'hy-images';
const HISTORY_KEEP = 30;

const env = (k) => (globalThis.Netlify?.env?.get?.(k) ?? process.env[k] ?? '').trim();

let currentEnv = 'production';
export function setEnvFromContext(context) {
  const forced = env('DATA_ENV');
  const ctx = context?.deploy?.context || process.env.CONTEXT || '';
  currentEnv = forced || (['branch-deploy', 'deploy-preview', 'dev'].includes(ctx) ? 'dev' : 'production');
  return currentEnv;
}
export const getEnv = () => currentEnv;

/* ---- local file store with the same small API as @netlify/blobs ---- */
function fileStore(name) {
  const root = path.join(env('LOCAL_STORE_DIR'), name);
  const fp = (key) => path.join(root, encodeURIComponent(key));
  return {
    async get(key, opts = {}) {
      try {
        const buf = await fs.readFile(fp(key));
        if (opts.type === 'json') return JSON.parse(buf.toString());
        if (opts.type === 'arrayBuffer') return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        return buf.toString();
      } catch { return null; }
    },
    async getWithMetadata(key, opts = {}) {
      const data = await this.get(key, opts);
      if (data == null) return null;
      const meta = await fs.readFile(fp(key) + '.meta').then((b) => JSON.parse(b.toString())).catch(() => ({}));
      return { data, metadata: meta };
    },
    async setJSON(key, value) { await fs.mkdir(root, { recursive: true }); await fs.writeFile(fp(key), JSON.stringify(value)); },
    async set(key, value, opts = {}) {
      await fs.mkdir(root, { recursive: true });
      await fs.writeFile(fp(key), Buffer.from(value));
      if (opts.metadata) await fs.writeFile(fp(key) + '.meta', JSON.stringify(opts.metadata));
    },
    async delete(key) { await fs.rm(fp(key), { force: true }); await fs.rm(fp(key) + '.meta', { force: true }); },
    async list({ prefix = '' } = {}) {
      const names = await fs.readdir(root).catch(() => []);
      return { blobs: names.filter((n) => !n.endsWith('.meta')).map((n) => ({ key: decodeURIComponent(n) })).filter((b) => b.key.startsWith(prefix)) };
    },
  };
}

async function blobStore(name) {
  if (env('LOCAL_STORE_DIR')) return fileStore(name);
  const { getStore } = await import('@netlify/blobs');
  return getStore({ name, consistency: 'strong' });
}
const dataStoreName = (e = currentEnv) => (e === 'production' ? DATA_STORE : `${DATA_STORE}-${e}`);
export const dataStore = (e) => blobStore(dataStoreName(e));
export const imageStore = () => blobStore(IMAGE_STORE);

/** Full content document. Falls back to the bundled seed until the first save. */
export async function loadContent() {
  const c = await (await dataStore()).get('content', { type: 'json' });
  return normalize(c || structuredClone(SEED));
}

export async function saveContent(content) {
  const s = await dataStore();
  content.version = (content.version || 0) + 1;
  content.updatedAt = new Date().toISOString();
  await s.setJSON('content', content);
  await s.setJSON(`history/${content.updatedAt}-v${content.version}`, content);
  const { blobs } = await s.list({ prefix: 'history/' });
  const old = blobs.map((b) => b.key).sort().slice(0, Math.max(0, blobs.length - HISTORY_KEEP));
  await Promise.all(old.map((k) => s.delete(k)));
  return content;
}

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);

/** What the public pages may see: inactive rows removed, private settings dropped. */
export function publicContent(c) {
  const clubs = c.clubs.filter((x) => x.active !== false).sort(byOrder);
  const ids = new Set(clubs.map((x) => x.id));
  const { notifyEmail, ...settings } = c.settings || {};
  return {
    env: currentEnv,
    version: c.version || 0,
    updatedAt: c.updatedAt || null,
    settings,
    schools: c.schools || [],
    clubs,
    sessions: (c.sessions || []).filter((s) => s.active !== false && ids.has(s.clubId)).map(({ teacherIds, coordinatorId, ...s }) => s),
    birthdays: c.birthdays || {},
  };
}

/* ---------- small JSON documents ---------- */
export async function getDoc(key, fallback) {
  return (await (await dataStore()).get(key, { type: 'json' })) ?? fallback;
}
export async function setDoc(key, value) {
  await (await dataStore()).setJSON(key, value);
  return value;
}

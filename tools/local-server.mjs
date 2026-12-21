// Local test server: static files from site/ + the Netlify functions, with a file-based data store.
//   ADMIN_PASSWORD=test node tools/local-server.mjs   → http://localhost:8888
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.LOCAL_STORE_DIR ||= path.join(ROOT, '.local-store');
process.env.DATA_ENV ||= 'dev';
process.env.ADMIN_PASSWORD ||= 'test';
const PORT = Number(process.env.PORT || 8888);

const FUNCS = ['admin', 'contact', 'register', 'pay', 'site', 'sitemap', 'robots', 'img'];
const routes = [];
for (const f of FUNCS) {
  const mod = await import(path.join(ROOT, 'netlify/functions', f + '.mjs'));
  for (const p of [].concat(mod.config.path)) routes.push({ p, fn: mod.default });
}
function match(p, pathname) {
  const pp = p.split('/'), xs = pathname.split('/');
  const params = {};
  for (let i = 0; i < pp.length; i++) {
    if (pp[i] === '*') return params;
    if (i >= xs.length) return null;
    if (pp[i].startsWith(':')) params[pp[i].slice(1)] = decodeURIComponent(xs[i]);
    else if (pp[i] !== xs[i]) return null;
  }
  return pp.length === xs.length ? params : null;
}
const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    // static first (like Netlify for files that exist), except paths owned by a function
    const owned = routes.find((r) => match(r.p, url.pathname));
    if (!owned || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/admin')) {
      let fp = path.join(ROOT, 'site', decodeURIComponent(url.pathname));
      if (url.pathname.endsWith('/')) fp = path.join(fp, 'index.html');
      try {
        const st = await fs.stat(fp);
        if (st.isFile()) {
          res.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream' });
          return res.end(await fs.readFile(fp));
        }
      } catch {}
    }
    if (!owned) { res.writeHead(404); return res.end('not found'); }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
    const headers = { ...req.headers };
    const request = new Request(url, { method: req.method, headers, body });
    const out = await owned.fn(request, { ip: '127.0.0.1', params: match(owned.p, url.pathname), deploy: { context: 'dev' } });
    const h = {};
    out.headers.forEach((v, k) => { h[k] = v; });
    res.writeHead(out.status, h);
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch (e) {
    console.error(e);
    res.writeHead(500); res.end(String(e.stack || e));
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));

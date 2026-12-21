// Staff session, signed cookie (HMAC-SHA256). Same scheme as Parco and Kids Kingdom.
//   Staff users log in with email + password (users.mjs); ADMIN_PASSWORD alone logs in as the owner.
//   The cookie carries { uid, role }; the API re-reads the user on every request.
import crypto from 'node:crypto';

const COOKIE = 'hy_admin';
const MAX_AGE = 7 * 24 * 60 * 60; // a week, so the admin is not logged out in the middle of work

const env = (k) => (globalThis.Netlify?.env?.get?.(k) ?? process.env[k] ?? '').trim();

function secret() {
  const s = env('SESSION_SECRET') || env('ADMIN_PASSWORD');
  if (!s) throw new Error('ADMIN_PASSWORD is not configured');
  return crypto.createHash('sha256').update('hy-session:' + s).digest();
}
const b64u = (buf) => Buffer.from(buf).toString('base64url');

function sign(payload) {
  const body = b64u(JSON.stringify(payload));
  return `${body}.${b64u(crypto.createHmac('sha256', secret()).update(body).digest())}`;
}
function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const a = Buffer.from(mac);
  const b = Buffer.from(b64u(crypto.createHmac('sha256', secret()).update(body).digest()));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p : null;
  } catch {
    return null;
  }
}
/** signed, expiring links (e.g. a parent's link to the card page) */
export const signLink = (data, days = 30) => sign({ ...data, exp: Math.floor(Date.now() / 1000) + days * 86400 });
export const verifyLink = (token) => verify(token);

const same = (given, real) => {
  if (!real || typeof given !== 'string') return false;
  return crypto.timingSafeEqual(crypto.createHash('sha256').update(given).digest(), crypto.createHash('sha256').update(real).digest());
};

export function checkPassword(given) {
  if (same(given, env('ADMIN_PASSWORD'))) return 'admin';
  return null;
}

export function sessionCookie(req, uid = 'owner') {
  const maxAge = MAX_AGE;
  const token = sign({ uid, exp: Math.floor(Date.now() / 1000) + maxAge });
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}
export const clearCookie = () => `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;

export function getSession(req) {
  const m = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  try {
    return m ? verify(m[1]) : null;
  } catch {
    return null;
  }
}
export const isConfigured = () => !!env('ADMIN_PASSWORD');
export const getEnvVar = env;

// Card on file without charging. The site never sees card numbers: the parent types them on the
// clearing company's secure page, and the company gives back a token the center can charge later.
// Providers plug in here. "demo" shows the flow without any card fields, until a real company is chosen.
import { signLink, verifyLink } from './auth.mjs';

export const PROVIDERS = {
  off: 'כבוי',
  demo: 'מצב הדגמה (בלי חברת סליקה)',
  // cardcom / tranzila / grow: added once the center has an account (terminal number and API keys go in Netlify env vars)
};
export const isOn = (c) => !!PROVIDERS[c?.settings?.payments?.provider] && c.settings.payments.provider !== 'off';
export const wantsCard = (c, club) => isOn(c) && !!club?.requireCard;

/** the link a parent follows to reach the card page (also sent again by staff over WhatsApp) */
export const payLink = (origin, regId, lang = 'he') => `${origin}/pay/start?t=${encodeURIComponent(signLink({ r: regId, k: 'pay' }))}&lang=${lang}`;
export function readLink(token) {
  const p = verifyLink(token);
  return p && p.k === 'pay' ? p.r : null;
}

/** start a "save card, verify, don't charge" session; returns the page to send the parent to */
export async function startSession(c, reg, { origin, token, lang }) {
  const provider = c.settings.payments.provider;
  if (provider === 'demo') return { url: `${origin}/pay/demo?t=${encodeURIComponent(token)}&lang=${lang}` };
  return { error: 'חברת הסליקה עוד לא חוברה' };
}

/** read the provider's answer when the parent comes back; returns what to store on the registration */
export async function readReturn(c, params) {
  const provider = c.settings.payments.provider;
  if (provider === 'demo') {
    return params.get('demo') === 'ok'
      ? { status: 'saved', provider: 'demo', token: 'demo-token', last4: '0000', exp: '' }
      : { status: 'failed', provider: 'demo', error: 'הדמיה של כרטיס שנדחה' };
  }
  return { status: 'failed', provider, error: 'חברת הסליקה עוד לא חוברה' };
}

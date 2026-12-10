// AI translation for the admin: Hebrew site texts → English / Russian, through the Anthropic Messages API.
// The key lives only in the Netlify environment (ANTHROPIC_API_KEY). Nothing is saved here –
// the admin fills the fields, the staff reviews them and saves the content as usual.
const LANGS = { en: 'English', ru: 'Russian' };
const MAX_TEXTS = 150;
const MAX_CHARS = 30000;

export const translateEnabled = () => !!(globalThis.Netlify?.env?.get?.('ANTHROPIC_API_KEY') ?? process.env.ANTHROPIC_API_KEY);

export async function translateTexts(lang, texts) {
  if (!translateEnabled()) return { error: 'התרגום האוטומטי לא מחובר – צריך להגדיר ANTHROPIC_API_KEY ב-Netlify', status: 409 };
  if (!LANGS[lang]) return { error: 'שפה לא נתמכת', status: 400 };
  if (!Array.isArray(texts) || !texts.length) return { error: 'אין טקסטים לתרגום', status: 400 };
  texts = texts.map((x) => String(x ?? '')).slice(0, MAX_TEXTS);
  if (texts.join('').length > MAX_CHARS) return { error: 'יותר מדי טקסט בבת אחת – תרגמו כל מסך בנפרד', status: 413 };

  const system = `You translate website texts of "חממת ים" (Hamat Yam), the tech clubs of the Kiryat Yam community center in Israel (robotics, Minecraft, coding, cyber & AI, 3D design, spoken English, clubs in schools, tech birthday parties), from Hebrew into ${LANGS[lang]}.
Rules:
- Natural, warm, short marketing copy for parents. Not word-for-word.
- The brand name is "${lang === 'en' ? 'Hamat Yam' : 'Хамат Ям'}". School names are transliterated.
- Keep numbers, prices (₪), times, dates, emojis, URLs, phone numbers and e-mail addresses unchanged.
- Keep the exact line structure: the same number of lines, and keep markdown markers at line starts ("## ", "- ") and blank lines.
- Comma-separated lists stay comma-separated with the same number of items.
- Street, city and place names: transliterate (e.g. קריית ים → ${lang === 'en' ? 'Kiryat Yam' : 'Кирьят-Ям'}).
Answer with JSON only: an array of strings, in the same order and the same length as the input array.`;

  let res;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': (globalThis.Netlify?.env?.get?.('ANTHROPIC_API_KEY') ?? process.env.ANTHROPIC_API_KEY), 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 8000,
        system,
        messages: [{ role: 'user', content: JSON.stringify(texts) }],
      }),
    });
  } catch {
    return { error: 'אין חיבור לשירות התרגום' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { error: `שירות התרגום החזיר שגיאה (${res.status})${data?.error?.message ? ': ' + data.error.message : ''}` };
  const out = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  const m = out.match(/\[[\s\S]*\]/);
  let arr;
  try { arr = JSON.parse(m ? m[0] : out); } catch { return { error: 'התשובה של שירות התרגום לא הייתה תקינה – נסו שוב' }; }
  if (!Array.isArray(arr) || arr.length !== texts.length) return { error: 'התשובה של שירות התרגום לא הייתה שלמה – נסו שוב' };
  return { translations: arr.map((x) => String(x ?? '')) };
}

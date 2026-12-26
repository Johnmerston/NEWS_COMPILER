import { createHash } from 'node:crypto';

export type TranslationCache = Map<string, string>;

const NON_LATIN = /[^\u0000-\u024F\u2000-\u206F\u20A0-\u20CF]/;

export const LANGUAGE_NAMES: Record<string, string> = {
  ta: 'Tamil',
  hi: 'Hindi',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  bn: 'Bengali',
  mr: 'Marathi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  ur: 'Urdu',
  or: 'Odia',
};

export function languageName(code: string): string {
  return LANGUAGE_NAMES[code] ?? code.toUpperCase();
}

const SCRIPTS: Array<{ language: string; regex: RegExp }> = [
  { language: 'ta', regex: /[\u0B80-\u0BFF]/ },
  { language: 'hi', regex: /[\u0900-\u097F]/ },
  { language: 'bn', regex: /[\u0980-\u09FF]/ },
  { language: 'pa', regex: /[\u0A00-\u0A7F]/ },
  { language: 'gu', regex: /[\u0A80-\u0AFF]/ },
  { language: 'or', regex: /[\u0B00-\u0B7F]/ },
  { language: 'te', regex: /[\u0C00-\u0C7F]/ },
  { language: 'kn', regex: /[\u0C80-\u0CFF]/ },
  { language: 'ml', regex: /[\u0D00-\u0D7F]/ },
  { language: 'ur', regex: /[\u0600-\u06FF]/ },
];

/**
 * Detect the language of an item from its script, independent of the feed's
 * declared language. Feeds sometimes mix English and Tamil stories.
 */
export function detectScriptLanguage(text: string): string | undefined {
  for (const { language, regex } of SCRIPTS) {
    if (regex.test(text)) return language;
  }
  return undefined;
}

export function needsTranslation(text: string, language: string): boolean {
  if (!text || language === 'en') return false;
  if (language === 'ta') return /[\u0B80-\u0BFF]/.test(text);
  return NON_LATIN.test(text);
}

export function cacheKey(language: string, text: string): string {
  return createHash('sha1').update(`${language}\u0000${text}`).digest('hex');
}

interface BatchResult {
  ok: boolean;
  values?: Array<string | null>;
}

function normalizeSingle(value: unknown): string | null {
  if (typeof value === 'string') return value.trim() || null;
  return null;
}

async function requestBatch(
  endpoint: string,
  texts: string[],
  sourceLang: string,
  targetLang: string,
  fetchImpl: typeof fetch,
): Promise<BatchResult> {
  const body = new URLSearchParams();
  if (endpoint.includes('clients5.google.com')) {
    body.set('client', 'dict-chrome-ex');
  } else {
    body.set('client', 'gtx');
  }
  body.set('sl', sourceLang);
  body.set('tl', targetLang);
  for (const text of texts) body.append('q', text);

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
          accept: 'application/json,text/plain,*/*',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`Translate HTTP ${res.status}`);
      const raw = await res.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new Error('Translate returned non-JSON');
      }
      if (typeof parsed === 'string') {
        if (texts.length === 1) return { ok: true, values: [parsed] };
        throw new Error('Translate returned a single value for a batch');
      }
      if (!Array.isArray(parsed)) throw new Error('Translate returned an unexpected shape');
      // The dict-chrome-ex endpoint wraps each item as [text, detectedLang].
      const values = parsed.map((item) => {
        if (Array.isArray(item)) return normalizeSingle(item[0]);
        return normalizeSingle(item);
      });
      if (values.length !== texts.length) throw new Error(`Translate returned ${values.length} values for ${texts.length} inputs`);
      return { ok: true, values };
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1) ** 2));
    }
  }
  void lastError;
  return { ok: false };
}

const ENDPOINTS = [
  'https://translate.googleapis.com/translate_a/t',
  'https://clients5.google.com/translate_a/t',
];

function withLangQuery(endpoint: string, sourceLang: string, targetLang: string): string {
  return `${endpoint}?sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}`;
}

/**
 * Translate a set of strings to English, consulting and updating the cache.
 * Returns a map of source text -> English text. Strings that cannot be
 * translated are omitted so callers can drop those items rather than publish
 * unreadable copy.
 */
export async function translateTexts(
  texts: string[],
  sourceLang: string,
  cache: TranslationCache,
  fetchImpl: typeof fetch = fetch,
): Promise<Map<string, string>> {
  const unique = [...new Set(texts.filter((t) => t.trim().length > 0))];
  const result = new Map<string, string>();
  const missing: string[] = [];

  for (const text of unique) {
    const key = cacheKey(sourceLang, text);
    const cached = cache.get(key);
    if (typeof cached === 'string' && cached.trim()) result.set(text, cached);
    else missing.push(text);
  }
  if (missing.length === 0) return result;
  if (sourceLang === 'en') {
    for (const text of missing) result.set(text, text);
    return result;
  }

  // Keep POST bodies modest: translation endpoints can reject very large batches.
  const batches: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;
  for (const text of missing) {
    if (current.length >= 12 || (current.length > 0 && currentChars + text.length > 5500)) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(text);
    currentChars += text.length;
  }
  if (current.length) batches.push(current);

  let cursor = 0;
  async function worker() {
    while (cursor < batches.length) {
      const batch = batches[cursor];
      cursor += 1;
      if (!batch) continue;
      let response: BatchResult = { ok: false };
      for (const endpoint of ENDPOINTS) {
        response = await requestBatch(withLangQuery(endpoint, sourceLang, 'en'), batch, sourceLang, 'en', fetchImpl);
        if (response.ok) break;
      }
      if (response.ok && response.values) {
        batch.forEach((source, index) => {
          const translated = response.values?.[index];
          if (translated) {
            result.set(source, translated);
            cache.set(cacheKey(sourceLang, source), translated);
          }
        });
        continue;
      }
      // Last resort: try the strings one by one so one bad string doesn't sink a batch.
      for (const text of batch) {
        let single: BatchResult = { ok: false };
        for (const endpoint of ENDPOINTS) {
          single = await requestBatch(withLangQuery(endpoint, sourceLang, 'en'), [text], sourceLang, 'en', fetchImpl);
          if (single.ok) break;
        }
        const translated = single.ok ? single.values?.[0] : null;
        if (translated) {
          result.set(text, translated);
          cache.set(cacheKey(sourceLang, text), translated);
        }
      }
    }
  }

  await Promise.all([worker(), worker()]);
  return result;
}

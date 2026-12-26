import { describe, expect, it, vi } from 'vitest';
import {
  cacheKey,
  detectScriptLanguage,
  languageName,
  needsTranslation,
  translateTexts,
  type TranslationCache,
} from './translate';

describe('language detection', () => {
  it('detects Indian scripts even when a feed is declared as English', () => {
    expect(detectScriptLanguage('கோவை செய்திகள்')).toBe('ta');
    expect(detectScriptLanguage('दिल्ली समाचार')).toBe('hi');
    expect(detectScriptLanguage('ഇന്നത്തെ വാർത്ത')).toBe('ml');
    expect(detectScriptLanguage('Plain English headline 2026')).toBeUndefined();
  });

  it('only requests translation when non-English script is actually present', () => {
    expect(needsTranslation('Coimbatore to host cycling championship', 'ta')).toBe(false);
    expect(needsTranslation('கோவை உக்கடம் பேருந்து நிலையம்', 'ta')).toBe(true);
    expect(needsTranslation('Plain English', 'en')).toBe(false);
    expect(needsTranslation('दिल्ली समाचार', 'auto')).toBe(true);
  });

  it('maps language codes to readable names', () => {
    expect(languageName('ta')).toBe('Tamil');
    expect(languageName('or')).toBe('Odia');
  });
});

describe('batch translation', () => {
  const tamil = ['கோவை', 'செய்தி'];
  const english = ['Coimbatore', 'news'];

  function fakeFetch(handler: (url: string, body: string) => Response | Promise<Response>) {
    return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const body = typeof init?.body === 'string' ? init.body : '';
      const result = await handler(String(input), body);
      return result;
    }) as unknown as typeof fetch;
  }

  it('translates a batch, fills the cache and does not refetch cached strings', async () => {
    const fetchImpl = fakeFetch(async (_url, body) => {
      const params = new URLSearchParams(body);
      const q = params.getAll('q');
      return new Response(JSON.stringify(q.map((text) => english[tamil.indexOf(text)] ?? text)), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    const cache: TranslationCache = new Map();
    const first = await translateTexts(tamil, 'ta', cache, fetchImpl);
    expect(first.get(tamil[0]!)).toBe('Coimbatore');
    expect(first.get(tamil[1]!)).toBe('news');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(cache.get(cacheKey('ta', tamil[0]!))).toBe('Coimbatore');

    const second = await translateTexts(tamil, 'ta', cache, fetchImpl);
    expect(second.get(tamil[0]!)).toBe('Coimbatore');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('falls back to the second endpoint when the first one fails', async () => {
    let calls = 0;
    const fetchImpl = fakeFetch(async (url, body) => {
      calls += 1;
      if (url.includes('translate.googleapis.com')) return new Response('nope', { status: 503 });
      const q = new URLSearchParams(body).getAll('q');
      return new Response(JSON.stringify(q.map((text) => `EN:${text}`)), { status: 200 });
    });
    const cache: TranslationCache = new Map();
    const result = await translateTexts([tamil[0]!], 'ta', cache, fetchImpl);
    expect(result.get(tamil[0]!)).toBe(`EN:${tamil[0]}`);
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  it('omits strings whose translation cannot be obtained', async () => {
    const fetchImpl = fakeFetch(async () => new Response('down', { status: 500 }));
    const cache: TranslationCache = new Map();
    const result = await translateTexts([tamil[0]!], 'ta', cache, fetchImpl);
    expect(result.size).toBe(0);
    expect(cache.size).toBe(0);
  }, 20000);

  it('treats identical source text as one request even if it appears twice', async () => {
    let seen = 0;
    const fetchImpl = fakeFetch(async (_url, body) => {
      const q = new URLSearchParams(body).getAll('q');
      seen = q.length;
      return new Response(JSON.stringify(q.map(() => 'Coimbatore')), { status: 200 });
    });
    const cache: TranslationCache = new Map();
    const result = await translateTexts([tamil[0]!, tamil[0]!, tamil[0]!], 'ta', cache, fetchImpl);
    expect(seen).toBe(1);
    expect(result.size).toBe(1);
  });
});

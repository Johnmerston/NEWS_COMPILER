import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { decode } from 'html-entities';

export type KindHint = 'analysis' | 'opinion' | 'explainer' | 'live';

export interface ParsedEntry {
  title: string;
  url: string;
  excerpt?: string;
  author?: string;
  publishedAt: string;
  updatedAt?: string;
  image?: string;
  imageCredit?: string;
  categories: string[];
  guid?: string;
  kindHint?: KindHint;
}

export interface ParsedFeed {
  title?: string;
  entries: ParsedEntry[];
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  processEntities: true,
  ignoreDeclaration: true,
  ignorePiTags: true,
});

const MAX_TITLE = 240;
const MAX_EXCERPT = 240;
const MAX_AUTHOR = 70;

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'dclid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'at_medium',
  'at_campaign',
  'at_custom1',
  'at_custom2',
  'at_custom3',
  'at_custom4',
  'traffic_source',
  'ref_src',
  'ref_url',
  'cmpid',
  'outputtype',
]);

const IMAGE_EXT = /\.(?:jpe?g|png|webp|avif|gif)(?:$|[?#])/i;
const PLACEHOLDER_IMAGE = [
  /msid-47529300/i,
  /(?:^|[/_.-])(?:1x1|spacer|pixel|blank|placeholder|default[-_]?image|default[-_]?thumb|transparent)(?:[/_.-]|$)/i,
  /(?:^|[/_.-])(?:site[-_]?logo|fallback[-_]?image|og[-_]?default)(?:[/_.-]|$)/i,
  /doubleclick\.net|\/pixel(?:\.gif)?\b|feedburner\.com\/~r\//i,
];

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

/** Fast-xml-parser gives CDATA as plain strings; handle text nodes and object shapes too. */
function rawText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(rawText).join(' ');
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const preferred = ['#text', '__cdata', '#cdata'];
    for (const key of preferred) {
      if (typeof obj[key] === 'string') return obj[key] as string;
    }
    return '';
  }
  return '';
}

function stripTagsAndDecode(input: string, maxIterations = 3): string {
  let text = input;
  for (let i = 0; i < maxIterations; i += 1) {
    const before = text;
    text = text
      .replace(/<(script|style|iframe|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      // eslint-disable-next-line no-control-regex
      .replace(/<br\s*\/?>|<\/(?:p|div|li|ul|ol|h[1-6]|blockquote|tr|td|th)>/gi, ' ')
      .replace(/<[^>]*>/g, ' ');
    text = decode(text);
    text = text
      .replace(/<(script|style|iframe|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ');
    if (text === before) break;
  }
  return text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > max * 0.55 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s,;:.!?-]+$/, '')}…`;
}

function cleanTitle(raw: string): string {
  let title = stripTagsAndDecode(raw)
    .replace(/^[\s\-–—|:•]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Remove common feed boilerplate suffixes; keep the publisher's wording intact.
  title = title.replace(/\s+(?:[-|–—]\s+)?(?:The Hindu|Times of India|The Indian Express|Hindustan Times|News18|NDTV|DT Next|Deccan Herald|LiveMint|Mint)\s*$/i, '').trim();
  if (title.length > MAX_TITLE) title = truncateAtWord(title, MAX_TITLE);
  return title;
}

const PROMO_CUT =
  /\s*(?:For\s+More\s+Updates|Download\s+(?:our|the)\s+.{0,70}?(?:app|App)|Subscribe\s+(?:now|to\s+our|to\s+the)|SUBSCRIBE\b|WATCH\s+LIVE\b|Watch\s+Live\b|Follow\s+us\s+on|Join\s+(?:our|us)|Also\s+(?:Read|Watch)\b|Click\s+here\s+to|Read\s+More\s*:?|Continue\s+Reading|WhatsApp\s+Channel|Telegram\s+Channel)[\s\S]*$/i;

function stripPromo(text: string): string {
  return text.replace(/https?:\/\/\S+|www\.\S+/gi, ' ').replace(PROMO_CUT, ' ').replace(/\s+/g, ' ').trim();
}

export function cleanExcerpt(rawTitle: string, rawBody: string): string | undefined {
  let body = stripPromo(stripTagsAndDecode(rawBody));
  if (!body) return undefined;
  body = body
    .replace(/^(?:Read more|Continue reading|Click here|Watch:|Video:)\b[:\s-]*/i, '')
    .replace(/^[:\-–—\s]+/, '')
    .trim();
  if (!body) return undefined;

  // Some feeds repeat the headline as the first thing in the description.
  const titleNorm = rawTitle.toLowerCase();
  if (body.toLowerCase().startsWith(titleNorm)) {
    body = body.slice(rawTitle.length).replace(/^[\s\-–—:|.]+/, '').trim();
  }
  if (body.length < 32) return undefined;
  if (body.toLowerCase() === titleNorm) return undefined;
  return truncateAtWord(body, MAX_EXCERPT);
}

export function cleanAuthor(raw: unknown, sourceName?: string): string | undefined {
  const text = stripTagsAndDecode(rawText(raw))
    .replace(/^by\s+/i, '')
    .replace(/\s*[|,]\s*(?:The Hindu|TOI|TNN|PTI|IANS|ANI|Special Arrangement)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text || text.length < 2 || text.length > MAX_AUTHOR) return undefined;
  if (/https?:\/\/|www\.|@/.test(text)) return undefined;
  const lower = text.toLowerCase();
  const generic = [
    'editor',
    'editorial desk',
    'web desk',
    'web team',
    'news desk',
    'online desk',
    'desk',
    'staff',
    'staff reporter',
    'reporter',
    'correspondent',
    'special correspondent',
    'principal correspondent',
    'senior correspondent',
    'bureau',
    'news bureau',
    'pti',
    'ians',
    'ani',
    'tnn',
    'toi',
    'times of india',
    'the hindu',
    'indian express',
    'news18',
    'ndtv',
    'the federal',
    'the south first',
    'dt next bureau',
    'dtn next bureau',
    'dc web desk',
    'dh web desk',
    'web desk',
    'admin',
    'administrator',
    'unknown',
    'guest',
    'guest author',
  ];
  if (generic.includes(lower)) return undefined;
  if (/\b(?:bureau|web desk|news desk|online desk|staff reporter|special correspondent|annual subscription)\b/i.test(text)) return undefined;
  if (sourceName && lower === sourceName.toLowerCase()) return undefined;
  return text;
}

function parseDateValue(value: unknown): Date | null {
  const text = rawText(value).trim();
  if (!text) return null;
  const ts = Date.parse(text);
  if (!Number.isFinite(ts)) return null;
  return new Date(ts);
}

export function cleanUrl(raw: unknown): string | undefined {
  let text = rawText(raw).trim();
  if (!text) return undefined;
  text = text.replace(/&amp;/g, '&').trim();
  if (text.startsWith('//')) text = `https:${text}`;
  if (!/^https?:\/\//i.test(text)) return undefined;
  try {
    const u = new URL(text);
    if (!/^https?:$/.test(u.protocol)) return undefined;
    if (u.protocol === 'http:') u.protocol = 'https:';
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) {
      const lower = key.toLowerCase();
      if (TRACKING_PARAMS.has(lower) || lower.startsWith('utm_')) u.searchParams.delete(key);
    }
    // Some publishers use a `?outputType=amp` parameter; keep other params.
    return u.toString();
  } catch {
    return undefined;
  }
}

function isPlaceholderImage(url: string): boolean {
  return PLACEHOLDER_IMAGE.some((re) => re.test(url));
}

function looksLikeImageUrl(url: string): boolean {
  if (isPlaceholderImage(url)) return false;
  if (IMAGE_EXT.test(url)) return true;
  try {
    const u = new URL(url);
    if (/static\.toiimg\.com$/i.test(u.hostname) && /\/photo\/msid-\d+/i.test(u.pathname) && /imgsize-\d+/i.test(u.pathname)) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Requests a card-sized, compressed rendition from publisher CDNs where their
 * URL schemes support it. Card images render at <= 440 CSS px (full-bleed), so
 * these width caps keep full-resolution originals (sometimes multi-megabyte)
 * off the first paint without dropping any image.
 */
export function upgradeImageUrl(rawUrl: string): string {
  let next = rawUrl.trim();
  if (next.startsWith('//')) next = `https:${next}`;
  if (next.startsWith('http://')) next = `https://${next.slice(7)}`;

  let url: URL;
  try {
    url = new URL(next);
  } catch {
    return next;
  }

  const host = url.hostname.replace(/^www\./i, '').toLowerCase();

  // BBC's feed thumbnails are 240px wide; request the 800px crop for a full-bleed card.
  if (host === 'ichef.bbci.co.uk' || host === 'news.bbcimg.co.uk') {
    const path = url.pathname.replace(/^\/ace\/(standard|ws)\/240\//, '/ace/$1/800/');
    if (path !== url.pathname) {
      url.pathname = path;
      return url.toString();
    }
    return next;
  }

  // NPR's Brightspot image service: cap the resize box and keep WebP quality modest.
  if (host === 'npr.brightspotcdn.com') {
    let changed = false;
    const path = url.pathname.replace(/\/resize\/(\d+)x(\d+)!/, (match, width: string, height: string) => {
      const w = Number(width);
      const h = Number(height);
      if (w <= 1200) return match;
      changed = true;
      return `/resize/1200x${Math.max(1, Math.round((h * 1200) / w))}!`;
    });
    if (changed) {
      url.pathname = path.replace(/\/quality\/\d+\//, '/quality/80/');
      return url.toString();
    }
    return next;
  }

  // Hindustan Times: 1600x900 originals can be swapped for the pre-generated
  // 960x540 card crop; the /logo/ segment belongs only to the 1600x900 path.
  if (host === 'hindustantimes.com' && url.pathname.startsWith('/ht-img/img/')) {
    const path = url.pathname.replace(
      /(\/ht-img\/img\/\d{4}\/\d{2}\/\d{2})\/1600x900\/(?:logo\/)?/,
      '$1/960x540/',
    );
    if (path !== url.pathname) {
      url.pathname = path;
      return url.toString();
    }
    return next;
  }

  // Mint (HT Media): 1600x900 originals -> 960x540 card crop, same /logo/ rule.
  if (host === 'livemint.com' && url.pathname.startsWith('/lm-img/img/')) {
    const path = url.pathname.replace(
      /(\/lm-img\/img\/\d{4}\/\d{2}\/\d{2})\/1600x900\/(?:logo\/)?/,
      '$1/960x540/',
    );
    if (path !== url.pathname) {
      url.pathname = path;
      return url.toString();
    }
    return next;
  }

  // Indian Express images are WordPress Photon originals; ask for a 1000px WebP.
  if (host === 'images.indianexpress.com') {
    url.searchParams.set('w', '1000');
    url.searchParams.set('quality', '65');
    return url.toString();
  }

  // Times Internet (Times of India, Economic Times): CMS photo URLs can be
  // rewritten to the publisher's own 800x450 thumbnail endpoint.
  if (host === 'static.toiimg.com' || host === 'img.etimg.com') {
    const match = /^\/photo\/msid-(\d+)(?:,[^/]*)?\.cms$/i.exec(url.pathname);
    if (match) {
      const id = match[1]!;
      url.pathname = `/thumb/msid-${id},width-800,height-450,resizemode-4/${id}.jpg`;
      return url.toString();
    }
    return next;
  }

  // Samayam / other Times language sites expose width/height on thumbnail URLs.
  if (host === 'static.langimg.com' && url.pathname.includes('/thumb/') && url.searchParams.has('width')) {
    url.searchParams.set('width', '800');
    url.searchParams.set('height', '450');
    return url.toString();
  }

  // Business Standard image service supports on-the-fly fit-and-fill sizing.
  if (host === 'bsmedia.business-standard.com' && /\/(?:full-\d+|full\/)/.test(url.pathname)) {
    url.searchParams.set('im', 'FitAndFill=(826,465)');
    return url.toString();
  }

  // Quintype CDNs (Deccan Herald, DT Next): width-capped AVIF/WebP variants.
  if (host === 'cf-images.assettype.com' || host === 'media.assettype.com') {
    url.searchParams.set('w', '800');
    url.searchParams.set('auto', 'format,compress');
    url.searchParams.set('q', '75');
    return url.toString();
  }

  // Vikatan's Gumlet CDN supports resizing + WebP conversion via query params.
  if (host === 'gumlet.vikatan.com') {
    url.searchParams.set('w', '800');
    url.searchParams.set('format', 'webp');
    url.searchParams.set('q', '75');
    return url.toString();
  }

  // The Hindu / Sportstar 1200px PNG screenshots can be several hundred KB;
  // the publisher's 480px WebP rendition is far lighter for the full-bleed card.
  if ((host === 'th-i.thgim.com' || host === 'ss-i.thgim.com') && /\/alternates\/LANDSCAPE_1200\/.*\.png$/i.test(url.pathname)) {
    url.pathname = url.pathname.replace('/alternates/LANDSCAPE_1200/', '/alternates/LANDSCAPE_480/');
    return url.toString();
  }

  return next;
}

function cleanImageCandidate(raw: unknown): string | undefined {
  let value = rawText(raw).trim();
  if (!value) return undefined;
  value = decode(value).trim();
  return cleanUrl(value);
}

function extractImage(entry: Record<string, unknown>): { image?: string; imageCredit?: string } {
  const medias: unknown[] = [];
  const pushMedia = (v: unknown) => {
    for (const item of asArray(v)) {
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        medias.push(obj);
        if (obj['media:group']) {
          for (const group of asArray(obj['media:group'])) {
            if (group && typeof group === 'object') {
              const g = group as Record<string, unknown>;
              for (const content of asArray(g['media:content'])) medias.push(content);
              for (const thumb of asArray(g['media:thumbnail'])) medias.push(thumb);
            }
          }
        }
        for (const content of asArray(obj['media:content'])) {
          if (content !== obj) medias.push(content);
        }
      }
    }
  };
  pushMedia(entry['media:content']);
  pushMedia(entry['media:thumbnail']);
  pushMedia(entry['media:group']);

  for (const m of medias) {
    if (!m || typeof m !== 'object') continue;
    const obj = m as Record<string, unknown>;
    const rawUrl = obj['@_url'] ?? obj['@_href'];
    const url = cleanImageCandidate(rawUrl);
    if (!url) continue;
    const medium = String(obj['@_medium'] ?? '').toLowerCase();
    const type = String(obj['@_type'] ?? '').toLowerCase();
    if (medium && medium !== 'image') continue;
    if (type && !type.startsWith('image/')) continue;
    if (!medium && !type && !looksLikeImageUrl(url)) continue;
    if (isPlaceholderImage(url)) continue;
    const credit = stripTagsAndDecode(rawText(entry['media:credit'] ?? entry['media:copyright'])) || undefined;
    return { image: upgradeImageUrl(url), imageCredit: credit ? truncateAtWord(credit, 80) : undefined };
  }

  for (const enc of asArray(entry.enclosure)) {
    if (!enc || typeof enc !== 'object') continue;
    const obj = enc as Record<string, unknown>;
    const url = cleanImageCandidate(obj['@_url']);
    if (!url) continue;
    const type = String(obj['@_type'] ?? '').toLowerCase();
    if (type && !type.startsWith('image/')) continue;
    if (!type && !looksLikeImageUrl(url)) continue;
    if (isPlaceholderImage(url)) continue;
    return { image: upgradeImageUrl(url) };
  }

  const html = [rawText(entry['content:encoded']), rawText(entry.description), rawText(entry.content), rawText(entry.summary)].join(' ');
  const imgRe = /<img\b[^>]*?\b(?:data-src|src)\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRe.exec(html))) {
    const url = cleanImageCandidate(match[1]);
    if (!url) continue;
    if (!looksLikeImageUrl(url) && !/image|photo|uploads?|media/i.test(url)) continue;
    if (isPlaceholderImage(url)) continue;
    return { image: upgradeImageUrl(url) };
  }
  return {};
}

function collectCategories(entry: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const key of ['category', 'subject', 'media:keywords']) {
    for (const cat of asArray(entry[key])) {
      if (typeof cat === 'string' || typeof cat === 'number') {
        const value = stripTagsAndDecode(String(cat));
        if (value) out.push(value);
      } else if (cat && typeof cat === 'object') {
        const obj = cat as Record<string, unknown>;
        const value = stripTagsAndDecode(rawText(obj['@_term'] ?? obj['#text'] ?? obj));
        if (value) out.push(value);
      }
    }
  }
  return [...new Set(out)].slice(0, 20);
}

function atomLink(entry: Record<string, unknown>): string | undefined {
  const links = asArray(entry.link);
  let fallback: string | undefined;
  for (const link of links) {
    if (typeof link === 'string') {
      fallback ??= cleanUrl(link);
      continue;
    }
    if (!link || typeof link !== 'object') continue;
    const obj = link as Record<string, unknown>;
    const href = cleanUrl(obj['@_href'] ?? rawText(obj));
    if (!href) continue;
    const rel = String(obj['@_rel'] ?? 'alternate').toLowerCase();
    if (rel === 'alternate' || rel === '') return href;
    if (!fallback) fallback = href;
  }
  return fallback;
}

function rssLink(entry: Record<string, unknown>): string | undefined {
  const direct = cleanUrl(entry.link);
  if (direct) return direct;
  const guid = entry.guid;
  if (guid && typeof guid === 'object') {
    const isPerma = String((guid as Record<string, unknown>)['@_isPermaLink'] ?? '').toLowerCase();
    if (isPerma !== 'false') return cleanUrl((guid as Record<string, unknown>)['#text'] ?? rawText(guid));
  } else if (typeof guid === 'string' && /^https?:\/\//i.test(guid)) {
    return cleanUrl(guid);
  }
  return undefined;
}

function detectKind(title: string, categories: string[]): KindHint | undefined {
  const cats = categories.join(' | ').toLowerCase();
  const t = title.trim();
  if (/^(?:opinion|editorial|commentary|column)\b/i.test(t) || /\|(?:opinion|editorial|commentary|columns?)\b/i.test(t) || /\b(?:opinion|editorial|commentary|columns?)\b/.test(cats)) {
    return 'opinion';
  }
  if (/\bexplained\b/i.test(t) || /\bexplainer\b/.test(cats)) return 'explainer';
  if (/\banalysis\b/i.test(t) || /\banalysis\b/.test(cats)) return 'analysis';
  if (/\blive(?:\s+(?:updates?|blog|coverage))?\b/i.test(t) || /\blive\s*(?:updates?|blog|coverage)\b/.test(cats)) return 'live';
  return undefined;
}

function buildEntry(entry: Record<string, unknown>, isAtom: boolean, sourceTitle?: string): ParsedEntry | null {
  const titleRaw = rawText(entry.title);
  if (!titleRaw) return null;
  const title = cleanTitle(titleRaw);
  if (!title || /^(?:removed|deleted|untitled)$/i.test(title)) return null;

  const rawLink = isAtom ? atomLink(entry) : rssLink(entry);
  if (!rawLink) return null;

  const bodyRaw =
    rawText(entry['content:encoded']) ||
    rawText(entry.description) ||
    rawText(entry.content) ||
    rawText(entry.summary);
  const excerpt = cleanExcerpt(title, bodyRaw);

  const authorRaw = isAtom
    ? asArray(entry.author).map((a) => (a && typeof a === 'object' ? rawText((a as Record<string, unknown>).name) : rawText(a))).filter(Boolean).join(', ')
    : (entry['dc:creator'] ?? entry.author ?? entry['itunes:author'] ?? '');
  const author = cleanAuthor(authorRaw, sourceTitle);

  const published = parseDateValue(entry.pubDate ?? entry.published ?? entry['dc:date'] ?? entry.updated ?? entry['atom:updated']);
  if (!published) return null;
  const updated = parseDateValue(entry.updated ?? entry['atom:updated']);
  const updatedAt = updated && updated.getTime() > published.getTime() + 60000 ? updated.toISOString() : undefined;

  const categories = collectCategories(entry);
  const { image, imageCredit } = extractImage(entry);
  const guidRaw = entry.id ?? entry.guid;
  const guid = typeof guidRaw === 'string' ? guidRaw : rawText(guidRaw) || undefined;
  const kindHint = detectKind(title, categories);

  return {
    title,
    url: rawLink,
    excerpt,
    author,
    publishedAt: published.toISOString(),
    updatedAt,
    image,
    imageCredit,
    categories,
    guid,
    kindHint,
  };
}

/**
 * Parse an RSS 2.0, Atom or RDF feed into normalised entries.
 * Throws when the document is not a recognised feed shape.
 */
export function parseFeed(xml: string, sourceTitle?: string): ParsedFeed {
  const text = xml.replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('Empty feed');
  if (!/<(?:rss|feed|rdf:RDF)\b/i.test(text)) throw new Error('Not an RSS/Atom feed');

  let parsed: Record<string, unknown>;
  try {
    parsed = parser.parse(text) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`XML parse error: ${error instanceof Error ? error.message : String(error)}`);
  }

  const entries: ParsedEntry[] = [];
  let title: string | undefined;

  const rss = parsed.rss as Record<string, unknown> | undefined;
  if (rss) {
    const channel = rss.channel;
    const channels = asArray(channel);
    for (const ch of channels) {
      if (!ch || typeof ch !== 'object') continue;
      const c = ch as Record<string, unknown>;
      title ??= stripTagsAndDecode(rawText(c.title)) || undefined;
      for (const item of asArray(c.item)) {
        if (item && typeof item === 'object') {
          const entry = buildEntry(item as Record<string, unknown>, false, sourceTitle ?? title);
          if (entry) entries.push(entry);
        }
      }
    }
  }

  const feed = parsed.feed as Record<string, unknown> | undefined;
  if (feed) {
    title ??= stripTagsAndDecode(rawText(feed.title)) || undefined;
    for (const entryRaw of asArray(feed.entry)) {
      if (entryRaw && typeof entryRaw === 'object') {
        const entry = buildEntry(entryRaw as Record<string, unknown>, true, sourceTitle ?? title);
        if (entry) entries.push(entry);
      }
    }
  }

  const rdf = parsed['rdf:RDF'] as Record<string, unknown> | undefined;
  if (rdf) {
    for (const item of asArray(rdf.item)) {
      if (item && typeof item === 'object') {
        const entry = buildEntry(item as Record<string, unknown>, false, sourceTitle ?? title);
        if (entry) entries.push(entry);
      }
    }
  }

  if (!rss && !feed && !rdf) throw new Error('Unrecognised feed document');
  return { title, entries };
}

/** Stable short hash used for dedupe keys and story ids. */
export function shortHash(input: string, length = 12): string {
  return createHash('sha1').update(input).digest('hex').slice(0, length);
}

/** A dedupe key that ignores scheme, `www.`, trailing slashes and query order. */
export function urlDedupeKey(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const path = u.pathname.replace(/\/+$/, '') || '/';
    const params = [...u.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b));
    const query = params.map(([k, v]) => `${k}=${v}`).join('&');
    return `${host}${path}${query ? `?${query}` : ''}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

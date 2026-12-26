/**
 * News Compiler ingestion.
 *
 * Fetches every publisher feed in scripts/sources.ts, normalises and translates
 * copy, clusters cross-source coverage, builds edition/channel playlists and
 * writes public/data/news.json for the static PWA.
 *
 * Run: npm run ingest
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type {
  CityInfo,
  FeedHealth,
  GeoScope,
  LanguageCode,
  Playlists,
  RelatedStory,
  Snapshot,
  SourceClass,
  StateInfo,
  Story,
  StoryKind,
  TopicId,
} from '../src/types';
import { SNAPSHOT_VERSION } from '../src/types';
import { cleanExcerpt, parseFeed, shortHash, urlDedupeKey, type ParsedEntry } from './lib/rss';
import { inferTopics, mergeTopics } from './lib/classify';
import { clusterByTitle } from './lib/cluster';
import { detectScriptLanguage, languageName, needsTranslation, translateTexts, type TranslationCache } from './lib/translate';
import { buildPlaylists, sourceQuality, type StoryRecord } from './lib/playlists';
import { CITIES, CITY_BY_ID, DEFAULT_CITY_ID, FEEDS, SOURCE_BY_ID, SOURCES, STATES, type FeedDef } from './sources';

const OUTPUT_PATH = path.resolve(process.cwd(), 'public/data/news.json');
const CACHE_PATH = path.resolve(process.cwd(), '.cache/translations.json');
const FETCH_CONCURRENCY = 10;
const FETCH_TIMEOUT_MS = 18000;
const MAX_FEED_BYTES = 7 * 1024 * 1024;

const SOURCE_CLASS: Record<SourceClass, number> = {
  public: 1.07,
  national: 1.0,
  regional: 0.97,
  local: 0.94,
  specialist: 0.95,
};

interface FeedResult {
  feed: FeedDef;
  ok: boolean;
  error?: string;
  entries: ParsedEntry[];
}

interface WorkItem {
  feed: FeedDef;
  sourceId: string;
  sourceName: string;
  sourceClass: SourceClass;
  title: string;
  originalTitle?: string;
  excerpt?: string;
  author?: string;
  url: string;
  dedupeKey: string;
  image?: string;
  imageCredit?: string;
  publishedAt: string;
  updatedAt?: string;
  kind: StoryKind;
  topics: TopicId[];
  language: LanguageCode;
  translatedFrom?: string;
  scope: GeoScope;
  cityId?: string;
  stateId?: string;
  section: string;
  categories: string[];
}

interface MentionMatcher {
  id: string;
  regex: RegExp;
}

function log(message: string): void {
  process.stdout.write(`${message}\n`);
}

function normaliseForMatch(text: string): string {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMatchers(cities: CityInfo[], states: StateInfo[]): { cities: MentionMatcher[]; states: MentionMatcher[] } {
  const compile = (items: Array<{ id: string; name: string; aliases: string[] }>): MentionMatcher[] =>
    items.map((item) => {
      const names = [...new Set([item.name, ...item.aliases].map(normaliseForMatch).filter(Boolean))].sort((a, b) => b.length - a.length);
      const pattern = names.map((n) => escapeRegExp(n).replace(/\s+/g, '\\s+')).join('|');
      return { id: item.id, regex: new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, 'iu') };
    });
  return { cities: compile(cities), states: compile(states) };
}

function findMentions(text: string, matchers: { cities: MentionMatcher[]; states: MentionMatcher[] }): { cities: Set<string>; states: Set<string> } {
  const normalised = normaliseForMatch(text);
  const cities = new Set<string>();
  const states = new Set<string>();
  for (const m of matchers.cities) if (m.regex.test(normalised)) cities.add(m.id);
  for (const m of matchers.states) if (m.regex.test(normalised)) states.add(m.id);
  return { cities, states };
}

async function mapLimit<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index]!);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

function friendlyError(error: unknown): string {
  if (!(error instanceof Error)) return String(error).slice(0, 140);
  const cause = (error as Error & { cause?: { code?: string; message?: string } }).cause;
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return 'Timed out';
  if (cause?.code) return `Network error (${cause.code})`;
  return (cause?.message || error.message || 'Unknown error').replace(/\s+/g, ' ').slice(0, 140);
}

function isRetryableError(error: unknown): boolean {
  if (error && typeof error === 'object' && 'retryable' in error) return Boolean((error as { retryable?: boolean }).retryable);
  return true;
}

async function fetchFeed(feed: FeedDef, sourceName: string): Promise<FeedResult> {
  let lastError = 'Unknown error';
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(feed.url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; NewsCompiler/1.0)',
          accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5',
          'accept-language': 'en-IN,en;q=0.9,ta;q=0.8',
        },
      });
      if (!res.ok) {
        await res.body?.cancel();
        const err = new Error(`HTTP ${res.status}`) as Error & { retryable?: boolean };
        err.retryable = res.status === 408 || res.status === 425 || res.status === 429 || res.status >= 500;
        throw err;
      }
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.byteLength > MAX_FEED_BYTES) throw new Error(`Feed larger than ${Math.round(MAX_FEED_BYTES / 1024 / 1024)}MB`);
      const text = buffer.toString('utf8');
      if (!/<(?:rss|feed|rdf:RDF)\b/i.test(text.slice(0, 4000))) throw new Error('Not an RSS/Atom feed');
      const parsed = parseFeed(text, sourceName);
      return { feed, ok: true, entries: parsed.entries };
    } catch (error) {
      lastError = friendlyError(error);
      if (!isRetryableError(error) || attempt === 1) break;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  throw new Error(lastError);
}

async function fetchFeedSafe(feed: FeedDef, sourceName: string): Promise<FeedResult> {
  try {
    return await fetchFeed(feed, sourceName);
  } catch (error) {
    return { feed, ok: false, error: friendlyError(error), entries: [] };
  }
}

function sectionFor(feed: FeedDef): { scope: GeoScope; cityId?: string; stateId?: string; section: string } {
  const geo = feed.geo;
  if (geo.scope === 'city') {
    const city = CITY_BY_ID.get(geo.cityId);
    if (!city) throw new Error(`Unknown city ${geo.cityId}`);
    return { scope: 'city', cityId: city.id, stateId: city.stateId, section: city.name };
  }
  if (geo.scope === 'state') {
    const state = STATES.find((s) => s.id === geo.stateId);
    if (!state) throw new Error(`Unknown state ${geo.stateId}`);
    return { scope: 'state', stateId: state.id, section: state.name };
  }
  if (geo.scope === 'national') return { scope: 'national', section: 'India' };
  return { scope: 'world', section: 'World' };
}

async function loadTranslationCache(): Promise<TranslationCache> {
  const cache: TranslationCache = new Map();
  try {
    const raw = JSON.parse(await readFile(CACHE_PATH, 'utf8')) as Record<string, unknown>;
    for (const [key, value] of Object.entries(raw)) {
      if (typeof value === 'string') cache.set(key, value);
    }
  } catch {
    // No cache yet; first run translates fresh copy.
  }
  return cache;
}

async function saveTranslationCache(cache: TranslationCache): Promise<void> {
  if (cache.size === 0) return;
  await mkdir(path.dirname(CACHE_PATH), { recursive: true });
  const object: Record<string, string> = {};
  for (const [key, value] of cache) object[key] = value;
  await writeFile(CACHE_PATH, JSON.stringify(object), 'utf8');
}

function kindFor(feed: FeedDef, entry: ParsedEntry): StoryKind {
  if (feed.kind !== 'report') return feed.kind;
  return entry.kindHint ?? 'report';
}

function cleanTranslated(text: string): string {
  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Low-signal SEO/listicle items that regional feeds carry alongside news
 * (daily price posts, holiday lists, TV-show promo clips, status-image posts).
 * Filtering happens before translation and playlists, never on a per-publisher
 * basis: the same rules apply to every feed.
 */
const JUNK_TITLE: RegExp[] = [
  /\b(?:horoscope|rashifal|numerology)\b/i,
  /^(?:gold|silver) (?:rate|price|prices)\b/i,
  /\b(?:bank|stock market|public) holidays?\b/i,
  /\b(?:WhatsApp|Instagram|Facebook|TikTok) status\b/i,
  /\b(?:HD|full HD|4K) (?:images|wallpapers|photos|status)\b/i,
  /\b(?:viral video|viral post|trending video)\b/i,
  /^Sollath/i,
  /^(?:today|top|latest|morning|evening|night)\s+headlines?\b/i,
  /\b(?:do you know|check it out|full details here)\b/i,
];

function isJunkTitle(title: string): boolean {
  return JUNK_TITLE.some((re) => re.test(title));
}

function leadSortValue(item: WorkItem): number {
  return (
    SOURCE_CLASS[item.sourceClass] +
    (item.image ? 0.08 : 0) +
    (item.excerpt ? 0.04 : 0) +
    (item.author ? 0.02 : 0)
  );
}

async function main(): Promise<void> {
  const started = Date.now();
  const now = new Date();
  const nowMs = now.getTime();
  log(`News Compiler — compiling ${FEEDS.length} feeds from ${SOURCES.length} publishers at ${now.toISOString()}`);

  const cache = await loadTranslationCache();

  // 1. Fetch every feed.
  const fetchedResults = await mapLimit(FEEDS, FETCH_CONCURRENCY, (feed) => fetchFeedSafe(feed, SOURCE_BY_ID.get(feed.sourceId)?.name ?? feed.sourceId));
  const feedHealth: FeedHealth[] = [];
  let rawItems = 0;
  let droppedJunk = 0;

  interface Candidate extends ParsedEntry {
    feed: FeedDef;
    sourceName: string;
    sourceClass: SourceClass;
    publishedAt: string;
    dedupeKey: string;
    originalTitle?: string;
    translatedFrom?: string;
    /** Effective language of this item, detected per item (feeds mix scripts). */
    language?: LanguageCode;
  }

  const candidates: Candidate[] = [];
  const seenUrls = new Set<string>();

  for (const result of fetchedResults) {
    const { feed } = result;
    const source = SOURCE_BY_ID.get(feed.sourceId);
    if (!source) throw new Error(`Unknown source ${feed.sourceId}`);
    if (!result.ok) {
      feedHealth.push({ sourceId: feed.sourceId, label: feed.label, ok: false, count: 0, error: result.error ?? 'Failed' });
      continue;
    }

    const fresh: Array<{ entry: ParsedEntry; ms: number }> = [];
    for (const entry of result.entries) {
      const ts = Date.parse(entry.publishedAt);
      if (!Number.isFinite(ts)) continue;
      if (ts > nowMs + 6 * 3600 * 1000) continue; // clearly bogus future timestamp
      const effectiveMs = Math.min(ts, nowMs);
      const ageHours = (nowMs - effectiveMs) / 3600000;
      if (ageHours > feed.maxAgeHours) continue;
      fresh.push({ entry, ms: effectiveMs });
    }
    fresh.sort((a, b) => b.ms - a.ms);

    let kept = 0;
    const feedSeen = new Set<string>();
    for (const { entry, ms } of fresh) {
      if (kept >= feed.maxItems) break;
      if (isJunkTitle(entry.title)) {
        droppedJunk += 1;
        continue;
      }
      const key = urlDedupeKey(entry.url);
      if (feedSeen.has(key) || seenUrls.has(key)) continue;
      feedSeen.add(key);
      seenUrls.add(key);
      kept += 1;

      const publishedAt = new Date(ms).toISOString();
      let updatedAt: string | undefined;
      if (entry.updatedAt) {
        const uTs = Date.parse(entry.updatedAt);
        if (Number.isFinite(uTs) && uTs > ms + 60000 && uTs <= nowMs + 30 * 60000) {
          updatedAt = new Date(Math.min(uTs, nowMs)).toISOString();
        }
      }
      candidates.push({
        ...entry,
        publishedAt,
        updatedAt,
        dedupeKey: key,
        feed,
        sourceName: source.name,
        sourceClass: source.sourceClass,
      });
    }
    rawItems += kept;
    feedHealth.push({ sourceId: feed.sourceId, label: feed.label, ok: true, count: kept });
  }

  const failedFeeds = feedHealth.filter((f) => !f.ok);
  log(`Feeds: ${feedHealth.length - failedFeeds.length}/${feedHealth.length} responded; ${rawItems} fresh items before translation${droppedJunk ? `; ${droppedJunk} low-value listicle/promo items skipped` : ''}.`);
  if (failedFeeds.length) {
    log(`Unavailable feeds: ${failedFeeds.map((f) => `${f.sourceId}/${f.label} (${f.error ?? 'error'})`).join('; ')}`);
  }
  if (rawItems < 20) throw new Error(`Only ${rawItems} fresh items were fetched; refusing to overwrite the snapshot.`);

  // 2. Translate non-English copy in batches. Language is detected per item,
  //    because some English feeds occasionally carry Tamil stories. Items
  //    whose headline cannot be translated are dropped, never published in an
  //    untranslated language.
  const effectiveLanguage = (item: { title: string; excerpt?: string; feed: FeedDef }): LanguageCode => {
    const detected = detectScriptLanguage(`${item.title} ${item.excerpt ?? ''}`);
    return (detected ?? item.feed.language) as LanguageCode;
  };

  const translationRequests = new Map<string, Set<string>>();
  for (const item of candidates) {
    item.language = effectiveLanguage(item);
    if (item.language === 'en') continue;
    const titleNeeds = needsTranslation(item.title, item.language);
    const excerptNeeds = Boolean(item.excerpt && needsTranslation(item.excerpt, item.language));
    if (!titleNeeds && !excerptNeeds) continue;
    let set = translationRequests.get(item.language);
    if (!set) {
      set = new Set();
      translationRequests.set(item.language, set);
    }
    if (titleNeeds) set.add(item.title);
    if (excerptNeeds && item.excerpt) set.add(item.excerpt);
  }

  const translatedByLang = new Map<string, Map<string, string>>();
  for (const [language, texts] of translationRequests) {
    log(`Translating ${texts.size} strings from ${languageName(language)}…`);
    const result = await translateTexts([...texts], language, cache);
    translatedByLang.set(language, result);
  }
  await saveTranslationCache(cache);

  let skippedTranslation = 0;
  const translatedItems: Candidate[] = [];
  for (const item of candidates) {
    const language = item.language ?? item.feed.language;
    if (!language || language === 'en') {
      translatedItems.push(item);
      continue;
    }
    const titleNeeds = needsTranslation(item.title, language);
    const excerptNeeds = Boolean(item.excerpt && needsTranslation(item.excerpt, language));
    if (!titleNeeds && !excerptNeeds) {
      translatedItems.push(item);
      continue;
    }
    const map = translatedByLang.get(language);
    const originalTitle = item.title;
    let title = item.title;
    let excerpt = item.excerpt;
    let didTranslate = false;
    if (titleNeeds) {
      const translated = map?.get(originalTitle);
      if (!translated) {
        skippedTranslation += 1;
        continue;
      }
      title = cleanTranslated(translated);
      if (!title) {
        skippedTranslation += 1;
        continue;
      }
      didTranslate = true;
    }
    if (excerptNeeds && excerpt) {
      const translatedExcerpt = map?.get(excerpt);
      if (translatedExcerpt) {
        excerpt = cleanExcerpt(title, cleanTranslated(translatedExcerpt));
        didTranslate = true;
      } else {
        excerpt = undefined;
      }
    }
    translatedItems.push({
      ...item,
      title,
      originalTitle: titleNeeds ? originalTitle : item.originalTitle,
      excerpt,
      translatedFrom: didTranslate ? languageName(language) : item.translatedFrom,
      language,
    });
  }
  if (skippedTranslation > 0) log(`Skipped ${skippedTranslation} item(s) whose translation failed.`);

  // 3. Classify every item and give it its place/section. Feed tags are
  //    deliberately ignored here: publisher keyword lists are noisy ("MP",
  //    "information technology" on a bus-terminal story) and mislead desks.
  const workItems: WorkItem[] = translatedItems.map((item) => {
    const { feed } = item;
    const geo = sectionFor(feed);
    const inferred = inferTopics(`${item.title} ${item.excerpt ?? ''}`);
    return {
      feed,
      sourceId: feed.sourceId,
      sourceName: item.sourceName,
      sourceClass: item.sourceClass,
      title: item.title,
      originalTitle: item.originalTitle,
      excerpt: item.excerpt,
      author: item.author,
      url: item.url,
      dedupeKey: item.dedupeKey,
      image: item.image,
      imageCredit: item.imageCredit,
      publishedAt: item.publishedAt,
      updatedAt: item.updatedAt,
      kind: kindFor(feed, item),
      topics: mergeTopics(feed.topics, inferred),
      language: item.language ?? feed.language,
      translatedFrom: item.translatedFrom,
      scope: geo.scope,
      cityId: geo.cityId,
      stateId: geo.stateId,
      section: geo.section,
      categories: item.categories,
    };
  });

  // 4. Cluster cross-source coverage and pick a lead for each event.
  const clusters = clusterByTitle(workItems);
  const usedIds = new Set<string>();
  const records: StoryRecord[] = [];
  const matchers = buildMatchers(CITIES, STATES);

  for (const cluster of clusters) {
    const bestBySource = new Map<string, WorkItem>();
    for (const item of cluster) {
      const current = bestBySource.get(item.sourceId);
      if (!current) {
        bestBySource.set(item.sourceId, item);
        continue;
      }
      const diff = leadSortValue(item) - leadSortValue(current);
      if (diff > 0.0001 || (Math.abs(diff) <= 0.0001 && Date.parse(item.publishedAt) > Date.parse(current.publishedAt))) {
        bestBySource.set(item.sourceId, item);
      }
    }
    const distinct = [...bestBySource.values()].sort((a, b) => {
      const diff = leadSortValue(b) - leadSortValue(a);
      return Math.abs(diff) > 0.0001 ? diff : Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    });
    const lead = distinct[0];
    if (!lead) continue;

    const clusterSize = distinct.length;
    const related: RelatedStory[] = distinct.slice(1, 4).map((item) => ({
      sourceId: item.sourceId,
      title: item.title,
      url: item.url,
      publishedAt: item.publishedAt,
    }));

    const eventAtMs = Math.max(...cluster.map((i) => Date.parse(i.publishedAt)));
    const updatedAtMs = Math.max(
      ...cluster.map((i) => Math.max(Date.parse(i.publishedAt), i.updatedAt ? Date.parse(i.updatedAt) : 0)),
    );

    let image = lead.image;
    let imageCredit = lead.imageCredit;
    if (!image) {
      for (const item of distinct) {
        if (item.image) {
          image = item.image;
          imageCredit = item.imageCredit;
          break;
        }
      }
    }

    let storyId = `s_${shortHash(lead.dedupeKey, 14)}`;
    if (usedIds.has(storyId)) {
      let salt = 1;
      while (usedIds.has(`${storyId}_${salt}`)) salt += 1;
      storyId = `${storyId}_${salt}`;
    }
    usedIds.add(storyId);

    // "Breaking" and "Developing" are reserved for straight hard-news
    // reports. Analysis, explainers, reviews and question-led pieces don't
    // qualify, even if several outlets ran them.
    const analysisLike =
      /\?|\b(?:analysis|explained|explainer|opinion|editorial|decoded|takeaways|what it means|why it matters|lessons|preview|prediction|predictions|review|explained)\b/i.test(
        lead.title,
      );
    const isHardNews =
      (lead.kind === 'report' || lead.kind === 'live') &&
      !analysisLike &&
      (lead.topics.length === 0 || (lead.topics.length === 1 && lead.topics[0] === 'politics'));
    const leadMs = Date.parse(lead.publishedAt);
    const leadAge = Math.max(0, (nowMs - leadMs) / 3600000);
    const eventAge = Math.max(0, (nowMs - eventAtMs) / 3600000);
    const breaking = isHardNews && clusterSize >= 2 && leadAge <= 3.5 && eventAge <= 3.5;
    const developing = isHardNews && clusterSize >= 2 && leadAge <= 10 && eventAge <= 3;

    let updatedAt: string | undefined;
    if (updatedAtMs > Date.parse(lead.publishedAt) + 5 * 60000) {
      updatedAt = new Date(Math.min(updatedAtMs, nowMs)).toISOString();
    } else if (lead.updatedAt && Date.parse(lead.updatedAt) > Date.parse(lead.publishedAt) + 60000) {
      updatedAt = lead.updatedAt;
    }

    const story: Story = {
      id: storyId,
      title: lead.title,
      ...(lead.originalTitle && lead.originalTitle !== lead.title ? { originalTitle: lead.originalTitle } : {}),
      ...(lead.excerpt ? { excerpt: lead.excerpt } : {}),
      url: lead.url,
      sourceId: lead.sourceId,
      ...(lead.author ? { author: lead.author } : {}),
      publishedAt: lead.publishedAt,
      ...(updatedAt ? { updatedAt } : {}),
      ...(image ? { image } : {}),
      ...(image ? { imageCredit: imageCredit ?? lead.sourceName } : {}),
      scope: lead.scope,
      ...(lead.cityId ? { cityId: lead.cityId } : {}),
      ...(lead.stateId ? { stateId: lead.stateId } : {}),
      section: lead.section,
      topics: lead.topics,
      kind: lead.kind,
      ...(lead.translatedFrom ? { translatedFrom: lead.translatedFrom } : {}),
      clusterSize,
      related,
      breaking,
      developing,
    };

    const mentionText = cluster.map((item) => `${item.title} ${item.excerpt ?? ''}`).join(' ');
    const mentions = findMentions(mentionText, matchers);

    records.push({
      story,
      general: lead.feed.general,
      // Rank by when the lead report was published. Later updates are exposed
      // as updatedAt/Developing rather than making an old lead look fresh.
      eventAt: leadMs,
      quality: sourceQuality(lead.sourceClass, story),
      sourceClass: lead.sourceClass,
      mentionsCities: mentions.cities,
      mentionsStates: mentions.states,
    });
  }

  // 5. Build edition and channel playlists, then prune unused stories.
  const { playlists, wire } = buildPlaylists({
    records,
    cities: CITIES,
    states: STATES,
    now: nowMs,
  });

  const referenced = new Set<string>([...wire]);
  const addIds = (ids: string[]) => ids.forEach((id) => referenced.add(id));
  addIds(playlists.india);
  addIds(playlists.world);
  addIds(playlists.cities);
  for (const topic of ['politics', 'markets', 'sports', 'cinema', 'tech'] as TopicId[]) addIds(playlists[topic]);
  for (const ids of Object.values(playlists.top)) addIds(ids);
  for (const ids of Object.values(playlists.local)) addIds(ids);
  for (const ids of Object.values(playlists.state)) addIds(ids);

  const keptRecords = records
    .filter((rec) => referenced.has(rec.story.id))
    .sort((a, b) => b.eventAt - a.eventAt || a.story.id.localeCompare(b.story.id));

  const keptIdSet = new Set(keptRecords.map((r) => r.story.id));
  const prune = (ids: string[] | undefined) => (ids ?? []).filter((id) => keptIdSet.has(id));
  const finalPlaylists: Playlists = {
    top: Object.fromEntries(Object.entries(playlists.top).map(([k, v]) => [k, prune(v)])),
    local: Object.fromEntries(Object.entries(playlists.local).map(([k, v]) => [k, prune(v)])),
    state: Object.fromEntries(Object.entries(playlists.state).map(([k, v]) => [k, prune(v)])),
    india: prune(playlists.india),
    world: prune(playlists.world),
    politics: prune(playlists.politics),
    markets: prune(playlists.markets),
    sports: prune(playlists.sports),
    cinema: prune(playlists.cinema),
    tech: prune(playlists.tech),
    cities: prune(playlists.cities),
  };
  const finalWire = wire.filter((id) => keptIdSet.has(id));

  const stories = keptRecords.map((r) => r.story);

  // 6. Validate before writing. A broken compile must never replace a good snapshot.
  const feedsOk = feedHealth.filter((f) => f.ok).length;
  const defaultTop = finalPlaylists.top[DEFAULT_CITY_ID] ?? [];
  const defaultLocal = finalPlaylists.local[DEFAULT_CITY_ID] ?? [];
  if (feedsOk < 10) throw new Error(`Only ${feedsOk} feeds responded; refusing to overwrite the snapshot.`);
  if (stories.length < 30) throw new Error(`Only ${stories.length} stories survived; refusing to overwrite the snapshot.`);
  if (defaultTop.length < 10 || defaultLocal.length < 5) {
    throw new Error(`Default edition is too thin (top ${defaultTop.length}, local ${defaultLocal.length}); refusing to overwrite.`);
  }

  const snapshot: Snapshot = {
    version: SNAPSHOT_VERSION,
    generatedAt: now.toISOString(),
    defaultCityId: DEFAULT_CITY_ID,
    cities: CITIES,
    states: STATES,
    sources: SOURCES,
    stories,
    playlists: finalPlaylists,
    wire: finalWire,
    feedHealth,
    summary: {
      feedsOk,
      feedsTotal: feedHealth.length,
      rawItems,
      stories: stories.length,
      translated: stories.filter((s) => s.translatedFrom).length,
      clusters: stories.filter((s) => s.clusterSize > 1).length,
    },
  };

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  const json = JSON.stringify(snapshot);
  const tmpPath = `${OUTPUT_PATH}.tmp`;
  await writeFile(tmpPath, json, 'utf8');
  try {
    await rename(tmpPath, OUTPUT_PATH);
  } catch {
    await writeFile(OUTPUT_PATH, json, 'utf8');
  }

  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  const sizeKb = (Buffer.byteLength(json, 'utf8') / 1024).toFixed(0);
  log(
    `Done: ${stories.length} stories (${snapshot.summary.clusters} multi-source clusters, ${snapshot.summary.translated} translated), ` +
      `${defaultTop.length} in Coimbatore For You, ${finalWire.length} on the wire. ` +
      `Snapshot ${sizeKb} KB in ${elapsed}s.`,
  );
}

main().catch((error) => {
  process.stderr.write(`Ingest failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});

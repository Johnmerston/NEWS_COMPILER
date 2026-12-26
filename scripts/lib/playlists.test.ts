import { describe, expect, it } from 'vitest';
import type { SourceClass, Story } from '../../src/types';
import { buildPlaylists, rankRecords, sourceQuality, type StoryRecord } from './playlists';

const baseStory = (over: Partial<Story> = {}): Story => ({
  id: 's_default',
  title: 'Default story',
  url: 'https://example.com/default',
  sourceId: 'the-hindu',
  publishedAt: '2026-12-26T12:00:00.000Z',
  scope: 'city',
  cityId: 'coimbatore',
  stateId: 'tamil-nadu',
  section: 'Coimbatore',
  topics: [],
  kind: 'report',
  clusterSize: 1,
  related: [],
  breaking: false,
  developing: false,
  ...over,
});

const record = (
  id: string,
  over: Partial<Story> = {},
  extra: { sourceClass?: SourceClass; general?: boolean; eventAt?: number; mentionsCities?: string[]; mentionsStates?: string[] } = {},
): StoryRecord => {
  const sourceClass = extra.sourceClass ?? 'national';
  const story = baseStory({
    id,
    title: `Story ${id}`,
    url: `https://example.com/${id}`,
    image: 'https://img.example.com/a.jpg',
    excerpt: 'A publisher-written excerpt that adds context to the story.',
    ...over,
  });
  return {
    story,
    general: extra.general ?? true,
    eventAt: extra.eventAt ?? Date.parse(story.publishedAt),
    quality: sourceQuality(sourceClass, story),
    sourceClass,
    mentionsCities: new Set(extra.mentionsCities ?? []),
    mentionsStates: new Set(extra.mentionsStates ?? []),
  };
};

const NOW = Date.parse('2026-12-26T18:00:00.000Z');
const CITIES = [
  { id: 'coimbatore', name: 'Coimbatore', stateId: 'tamil-nadu', stateName: 'Tamil Nadu', aliases: ['kovai'], lat: 11.02, lon: 76.96, topCity: false },
  { id: 'chennai', name: 'Chennai', stateId: 'tamil-nadu', stateName: 'Tamil Nadu', aliases: ['madras'], lat: 13.08, lon: 80.27, topCity: true },
  { id: 'mumbai', name: 'Mumbai', stateId: 'maharashtra', stateName: 'Maharashtra', aliases: ['bombay'], lat: 19.08, lon: 72.88, topCity: true },
];
const STATES = [
  { id: 'tamil-nadu', name: 'Tamil Nadu', aliases: ['tamil nadu'] },
  { id: 'maharashtra', name: 'Maharashtra', aliases: ['maharashtra'] },
];

describe('ranking and diversity', () => {
  it('caps a single source in the first pass and back-fills later', () => {
    const records = [
      record('a1', { sourceId: 'news18' }),
      record('a2', { sourceId: 'news18' }),
      record('a3', { sourceId: 'news18' }),
      record('b1', { sourceId: 'the-hindu' }),
    ];
    const ranked = rankRecords(records, {
      limit: 4,
      constraints: [{ source: 2 }, { source: Infinity }],
      score: (r) => (r.story.id.startsWith('a') ? 10 : 5),
    });
    // First pass takes two from the dominant source, then the other source, then the third item from the dominant source.
    expect(ranked.map((r) => r.story.id)).toEqual(['a1', 'a2', 'b1', 'a3']);
  });

  it('prefers image/excerpt-rich stories within the same source class', () => {
    const bare = record('bare', { image: undefined, excerpt: undefined });
    const rich = record('rich');
    expect(rich.quality).toBeGreaterThan(bare.quality);
  });
});

describe('building edition playlists', () => {
  const cityStories = [
    record('c1', { title: 'Coimbatore corporation budget', sourceId: 'the-hindu' }),
    record('c2', { title: 'Coimbatore road work', sourceId: 'times-of-india' }),
    record('c3', { title: 'Coimbatore weavers meet', sourceId: 'covai-mail' }, { sourceClass: 'local' }),
    record('m1', { title: 'Mumbai local trains', sourceId: 'times-of-india', cityId: 'mumbai', stateId: 'maharashtra', section: 'Mumbai', scope: 'city' }),
    record('ch1', { title: 'Chennai metro update', sourceId: 'the-hindu', cityId: 'chennai', section: 'Chennai', scope: 'city' }),
    record('n1', { title: 'Parliament passes bill', sourceId: 'indian-express', scope: 'national', cityId: undefined, stateId: undefined, section: 'India' }),
    record('w1', { title: 'World leaders meet', sourceId: 'bbc', scope: 'world', cityId: undefined, stateId: undefined, section: 'World' }, { sourceClass: 'public' }),
    record('mkt1', { title: 'Sensex closes higher', sourceId: 'livemint', scope: 'national', cityId: undefined, stateId: undefined, section: 'India', topics: ['markets'] }, { sourceClass: 'specialist' }),
    record('cin1', { title: 'New Tamil film releases', sourceId: 'vikatan', scope: 'state', cityId: undefined, stateId: 'tamil-nadu', section: 'Tamil Nadu', topics: ['cinema'] }, { sourceClass: 'regional', general: false }),
    record('s1', { title: 'Tamil Nadu man wins marathon', sourceId: 'the-hindu', scope: 'national', cityId: undefined, stateId: undefined, section: 'India', topics: ['sports'] }, { mentionsCities: ['coimbatore'] }),
  ];

  const built = buildPlaylists({ records: cityStories, cities: CITIES, states: STATES, now: NOW });

  it('puts city-scoped stories in the right local editions', () => {
    expect(built.playlists.local.coimbatore).toEqual(expect.arrayContaining(['c1', 'c2', 'c3', 's1']));
    expect(built.playlists.local.coimbatore).not.toContain('m1');
    expect(built.playlists.local.mumbai).toEqual(['m1']);
    expect(built.playlists.local.chennai).toEqual(['ch1']);
  });

  it('keeps dedicated soft-topic feeds out of state and national desks', () => {
    expect(built.playlists.state['tamil-nadu']).not.toContain('cin1');
    expect(built.playlists.state['tamil-nadu']).toEqual(expect.arrayContaining(['c1', 'c2', 'c3']));
    expect(built.playlists.india).not.toContain('mkt1');
    expect(built.playlists.india).toContain('n1');
  });

  it('routes dedicated topic feeds to their topic channels and top cities to Cities', () => {
    expect(built.playlists.cinema).toContain('cin1');
    expect(built.playlists.markets).toContain('mkt1');
    expect(built.playlists.cities).toEqual(expect.arrayContaining(['m1', 'ch1']));
    expect(built.playlists.cities).not.toContain('c1');
  });

  it('builds a non-empty For You deck and live wire', () => {
    expect(built.playlists.top.coimbatore?.length).toBeGreaterThanOrEqual(3);
    expect(built.playlists.top.coimbatore).toContain('c1');
    expect(built.playlists.world).toContain('w1');
    expect(built.wire.length).toBeGreaterThan(0);
    expect(new Set(built.wire).size).toBe(built.wire.length);
  });

  it('never repeats a story id inside a playlist', () => {
    for (const ids of Object.values(built.playlists.top)) expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(built.playlists.local.coimbatore ?? []).size).toBe((built.playlists.local.coimbatore ?? []).length);
  });
});

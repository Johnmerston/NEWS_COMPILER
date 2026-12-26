import type { ChannelId, CityInfo, Playlists, SourceClass, StateInfo, Story, TopicId } from '../../src/types';
import { TOPIC_PRIORITY } from './classify';

export interface StoryRecord {
  story: Story;
  /** True when the lead feed is a general desk (so its geography channel is valid). */
  general: boolean;
  /** Epoch ms of the latest report in the cluster; used for freshness. */
  eventAt: number;
  /** Source-class weight plus small image/excerpt bonuses. */
  quality: number;
  sourceClass: SourceClass;
  mentionsCities: Set<string>;
  mentionsStates: Set<string>;
}

const CLASS_WEIGHT: Record<SourceClass, number> = {
  public: 1.07,
  national: 1.0,
  regional: 0.97,
  local: 0.94,
  specialist: 0.95,
};

export function sourceQuality(sourceClass: SourceClass, story: Pick<Story, 'image' | 'excerpt' | 'author'>): number {
  return (
    CLASS_WEIGHT[sourceClass] +
    (story.image ? 0.05 : 0) +
    (story.excerpt ? 0.025 : 0) +
    (story.author ? 0.015 : 0)
  );
}

export const CHANNEL_LIMITS: Record<ChannelId, number> = {
  top: 34,
  local: 26,
  state: 26,
  india: 30,
  world: 28,
  politics: 28,
  markets: 28,
  sports: 28,
  cinema: 28,
  tech: 26,
  cities: 32,
};

const TOPIC_HALF_LIFE: Record<TopicId, number> = {
  politics: 12,
  markets: 8,
  sports: 14,
  cinema: 18,
  tech: 12,
};

const TOPIC_MAX_AGE: Record<TopicId, number> = {
  politics: 72,
  markets: 48,
  sports: 72,
  cinema: 72,
  tech: 72,
};

const SOFT_TOPICS: TopicId[] = ['markets', 'sports', 'cinema', 'tech'];

function ageHours(eventAt: number, now: number): number {
  return Math.max(0, (now - eventAt) / 3600000);
}

function freshness(eventAt: number, halfLifeHours: number, now: number): number {
  return 0.5 ** (ageHours(eventAt, now) / halfLifeHours);
}

export function baseScore(rec: StoryRecord, halfLifeHours: number, now: number): number {
  const clusterBoost = 1 + Math.min(3, Math.max(0, rec.story.clusterSize - 1)) * 0.08;
  return freshness(rec.eventAt, halfLifeHours, now) * rec.quality * clusterBoost;
}

export function isSoftTopicOnly(story: Story): boolean {
  return story.topics.length > 0 && story.topics.every((t) => SOFT_TOPICS.includes(t));
}

interface Constraint {
  source: number;
  secondary?: number;
}

interface RankOptions {
  score: (rec: StoryRecord) => number;
  limit: number;
  constraints: Constraint[];
  secondaryKey?: (rec: StoryRecord) => string | undefined;
}

/** Score-sorted, then back-filled through progressively looser diversity caps. */
export function rankRecords(records: StoryRecord[], options: RankOptions): StoryRecord[] {
  const sorted = records
    .map((rec) => ({ rec, score: options.score(rec) }))
    .sort((a, b) => b.score - a.score || b.rec.eventAt - a.rec.eventAt || a.rec.story.id.localeCompare(b.rec.story.id));
  const chosen: StoryRecord[] = [];
  const chosenIds = new Set<string>();
  const sourceCounts = new Map<string, number>();
  const secondaryCounts = new Map<string, number>();

  for (const constraint of options.constraints) {
    for (const { rec } of sorted) {
      if (chosen.length >= options.limit) break;
      if (chosenIds.has(rec.story.id)) continue;
      if ((sourceCounts.get(rec.story.sourceId) ?? 0) >= constraint.source) continue;
      const secKey = options.secondaryKey?.(rec);
      if (constraint.secondary !== undefined && secKey) {
        if ((secondaryCounts.get(secKey) ?? 0) >= constraint.secondary) continue;
      }
      chosen.push(rec);
      chosenIds.add(rec.story.id);
      sourceCounts.set(rec.story.sourceId, (sourceCounts.get(rec.story.sourceId) ?? 0) + 1);
      if (secKey) secondaryCounts.set(secKey, (secondaryCounts.get(secKey) ?? 0) + 1);
    }
  }
  return chosen;
}

export interface PlaylistInputs {
  records: StoryRecord[];
  cities: CityInfo[];
  states: StateInfo[];
  now: number;
}

export interface PlaylistResult {
  playlists: Playlists;
  wire: string[];
}

export function buildPlaylists(input: PlaylistInputs): PlaylistResult {
  const { records, cities, states, now } = input;
  const byId = new Map(records.map((r) => [r.story.id, r]));
  const cityById = new Map(cities.map((c) => [c.id, c]));

  const playlists: Playlists = {
    top: {},
    local: {},
    state: {},
    india: [],
    world: [],
    politics: [],
    markets: [],
    sports: [],
    cinema: [],
    tech: [],
    cities: [],
  };

  const ids = (list: StoryRecord[]) => list.map((r) => r.story.id);

  // ---- Local editions -----------------------------------------------------
  for (const city of cities) {
    const candidates = records.filter((rec) => {
      if (!rec.general) return false;
      if (ageHours(rec.eventAt, now) > 72) return false;
      const exact = rec.story.scope === 'city' && rec.story.cityId === city.id;
      const mentioned = rec.story.scope !== 'world' && rec.mentionsCities.has(city.id);
      return exact || mentioned;
    });
    playlists.local[city.id] = ids(
      rankRecords(candidates, {
        limit: CHANNEL_LIMITS.local,
        constraints: [{ source: 2 }, { source: 4 }, { source: Infinity }],
        score: (rec) => {
          const exact = rec.story.scope === 'city' && rec.story.cityId === city.id;
          let boost = exact ? 1.22 : 0.86;
          if (rec.sourceClass === 'local') boost *= 1.12;
          else if (rec.sourceClass === 'regional') boost *= 1.05;
          else if (rec.sourceClass === 'specialist') boost *= 0.95;
          return baseScore(rec, 18, now) * boost;
        },
      }),
    );
  }

  // ---- State editions -----------------------------------------------------
  for (const state of states) {
    const candidates = records.filter((rec) => {
      if (!rec.general) return false;
      if (ageHours(rec.eventAt, now) > 72) return false;
      const exact = rec.story.stateId === state.id;
      const mentioned = rec.story.scope !== 'world' && rec.mentionsStates.has(state.id);
      return exact || mentioned;
    });
    playlists.state[state.id] = ids(
      rankRecords(candidates, {
        limit: CHANNEL_LIMITS.state,
        constraints: [{ source: 3 }, { source: 5 }, { source: Infinity }],
        score: (rec) => {
          const exact = rec.story.stateId === state.id;
          let boost = exact ? 1.14 : 0.86;
          if (rec.story.scope === 'state') boost *= 1.04;
          return baseScore(rec, 18, now) * boost;
        },
      }),
    );
  }

  // ---- Top Indian cities --------------------------------------------------
  {
    const topCityIds = new Set(cities.filter((c) => c.topCity).map((c) => c.id));
    const candidates = records.filter(
      (rec) =>
        rec.general &&
        rec.story.scope === 'city' &&
        rec.story.cityId !== undefined &&
        topCityIds.has(rec.story.cityId) &&
        ageHours(rec.eventAt, now) <= 72,
    );
    playlists.cities = ids(
      rankRecords(candidates, {
        limit: CHANNEL_LIMITS.cities,
        constraints: [
          { source: 2, secondary: 4 },
          { source: 4, secondary: 8 },
          { source: Infinity },
        ],
        secondaryKey: (rec) => rec.story.cityId,
        score: (rec) => baseScore(rec, 16, now),
      }),
    );
  }

  // ---- India --------------------------------------------------------------
  {
    const candidates = records.filter(
      (rec) =>
        rec.general &&
        rec.story.scope === 'national' &&
        ageHours(rec.eventAt, now) <= 60 &&
        !isSoftTopicOnly(rec.story),
    );
    playlists.india = ids(
      rankRecords(candidates, {
        limit: CHANNEL_LIMITS.india,
        constraints: [{ source: 2 }, { source: 4 }, { source: Infinity }],
        score: (rec) => baseScore(rec, 12, now),
      }),
    );
  }

  // ---- World --------------------------------------------------------------
  {
    const candidates = records.filter(
      (rec) =>
        rec.general &&
        rec.story.scope === 'world' &&
        ageHours(rec.eventAt, now) <= 48 &&
        !isSoftTopicOnly(rec.story),
    );
    playlists.world = ids(
      rankRecords(candidates, {
        limit: CHANNEL_LIMITS.world,
        constraints: [{ source: 2 }, { source: 4 }, { source: Infinity }],
        score: (rec) => baseScore(rec, 10, now),
      }),
    );
  }

  // ---- Dedicated topic channels ------------------------------------------
  for (const topic of TOPIC_PRIORITY) {
    const candidates = records.filter(
      (rec) => rec.story.topics.includes(topic) && ageHours(rec.eventAt, now) <= TOPIC_MAX_AGE[topic],
    );
    playlists[topic] = ids(
      rankRecords(candidates, {
        limit: CHANNEL_LIMITS[topic],
        constraints: [{ source: 2 }, { source: 4 }, { source: Infinity }],
        score: (rec) => baseScore(rec, TOPIC_HALF_LIFE[topic], now),
      }),
    );
  }

  // ---- For You (per edition) ---------------------------------------------
  const wireCandidatesForTop = records.filter((rec) => rec.story.kind !== 'opinion' && !isSoftTopicOnly(rec.story));

  for (const city of cities) {
    const editionLists: Record<string, string[]> = {
      local: playlists.local[city.id] ?? [],
      state: playlists.state[city.stateId] ?? [],
      india: playlists.india,
      world: playlists.world,
      cities: playlists.cities,
      politics: playlists.politics,
      markets: playlists.markets,
      sports: playlists.sports,
      cinema: playlists.cinema,
      tech: playlists.tech,
    };
    const pools: Array<[string, number]> = [
      ['local', 7],
      ['state', 5],
      ['india', 6],
      ['world', 4],
      ['cities', 2],
      ['politics', 1],
      ['markets', 1],
      ['sports', 1],
      ['cinema', 1],
      ['tech', 1],
    ];

    const selected = new Set<string>();
    const sourceCounts = new Map<string, number>();
    const limit = CHANNEL_LIMITS.top;

    for (const [channel, quota] of pools) {
      let remaining = quota;
      for (const id of editionLists[channel] ?? []) {
        if (remaining <= 0) break;
        if (selected.has(id)) continue;
        const rec = byId.get(id);
        if (!rec) continue;
        if ((sourceCounts.get(rec.story.sourceId) ?? 0) >= 2) continue;
        selected.add(id);
        sourceCounts.set(rec.story.sourceId, (sourceCounts.get(rec.story.sourceId) ?? 0) + 1);
        remaining -= 1;
      }
    }

    // Build the fill pool from every playlist the edition can draw on.
    const poolIds = new Set<string>();
    for (const list of Object.values(editionLists)) for (const id of list) poolIds.add(id);
    const fillPool = [...poolIds]
      .map((id) => byId.get(id))
      .filter((r): r is StoryRecord => Boolean(r));

    // A few extra hard-news records that might not have made a channel yet.
    for (const rec of wireCandidatesForTop) {
      if (selected.size >= limit) break;
      if (poolIds.has(rec.story.id)) continue;
      poolIds.add(rec.story.id);
      fillPool.push(rec);
    }

    const scoreTop = (rec: StoryRecord): number => {
      const s = rec.story;
      let geo = 1;
      if (s.scope === 'city' && s.cityId === city.id) geo = 1.35;
      else if (s.scope !== 'world' && rec.mentionsCities.has(city.id)) geo = 1.28;
      else if (s.stateId === city.stateId) geo = 1.16;
      else if (s.scope !== 'world' && rec.mentionsStates.has(city.stateId)) geo = 1.12;
      else if (s.scope === 'city' && s.cityId && cityById.get(s.cityId)?.topCity) geo = 1.06;
      else if (s.scope === 'national') geo = 1.08;
      else if (s.scope === 'world') geo = 1.03;
      // For You should lead with hard, place-relevant news. Soft-desk picks
      // (sport, cinema, markets, tech) still appear, but lower in the deck.
      const softPenalty = isSoftTopicOnly(s) ? 0.72 : 1;
      return baseScore(rec, 16, now) * geo * softPenalty;
    };

    const fillSorted = fillPool
      .filter((rec) => !selected.has(rec.story.id))
      .map((rec) => ({ rec, score: scoreTop(rec) }))
      .sort((a, b) => b.score - a.score);
    const fillCaps = [3, Infinity];
    for (const cap of fillCaps) {
      for (const { rec } of fillSorted) {
        if (selected.size >= limit) break;
        if (selected.has(rec.story.id)) continue;
        if ((sourceCounts.get(rec.story.sourceId) ?? 0) >= cap) continue;
        selected.add(rec.story.id);
        sourceCounts.set(rec.story.sourceId, (sourceCounts.get(rec.story.sourceId) ?? 0) + 1);
      }
    }

    const ordered = [...selected]
      .map((id) => byId.get(id))
      .filter((r): r is StoryRecord => Boolean(r))
      .sort((a, b) => scoreTop(b) - scoreTop(a) || b.eventAt - a.eventAt)
      .map((r) => r.story.id);
    playlists.top[city.id] = ordered;
  }

  // ---- Live wire ----------------------------------------------------------
  const wire = buildWire(records, now);

  return { playlists, wire };
}

function buildWire(records: StoryRecord[], now: number): string[] {
  const nonOpinion = records.filter((rec) => rec.story.kind !== 'opinion');
  const hardRecent = nonOpinion.filter(
    (rec) => ageHours(rec.eventAt, now) <= 10 && !isSoftTopicOnly(rec.story),
  );
  const recent = nonOpinion.filter((rec) => ageHours(rec.eventAt, now) <= 18);
  let pool = hardRecent;
  if (pool.length < 3) pool = recent.length >= 3 ? recent : nonOpinion;

  const score = (rec: StoryRecord): number => {
    const scopeBoost: Record<string, number> = { city: 1.08, state: 1.06, national: 1.1, world: 1.04 };
    const breakingBoost = rec.story.breaking ? 1.25 : 1;
    return freshness(rec.eventAt, 5, now) * rec.quality * (1 + Math.min(3, rec.story.clusterSize - 1) * 0.12) * (scopeBoost[rec.story.scope] ?? 1) * breakingBoost;
  };

  const ranked = rankRecords(pool, {
    limit: 8,
    constraints: [{ source: 1 }, { source: 2 }, { source: Infinity }],
    score,
  });
  return ranked.map((r) => r.story.id);
}

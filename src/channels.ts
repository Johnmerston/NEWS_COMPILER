import type { ChannelId, CityInfo, Snapshot, SourceClass, Story, TopicId } from './types';

export interface ChannelMeta {
  id: ChannelId;
  title: string;
  /** Short label used in the bottom rail when not edition-dependent. */
  rail: string;
  description: string;
  accent: string;
}

/**
 * Vertical channel order. Swiping up moves forward through this list.
 */
export const CHANNELS: ChannelMeta[] = [
  {
    id: 'top',
    title: 'For You',
    rail: 'For You',
    description: 'Your city, state, India and the world, balanced in one deck.',
    accent: '#ff6a3d',
  },
  {
    id: 'local',
    title: 'Local',
    rail: 'Local',
    description: 'Reporting from your city and the stories that mention it.',
    accent: '#ff8a4c',
  },
  {
    id: 'state',
    title: 'State',
    rail: 'State',
    description: 'Politics, policy and reporting from across your state.',
    accent: '#f3c14b',
  },
  {
    id: 'india',
    title: 'India',
    rail: 'India',
    description: 'National reporting from the country’s newsrooms.',
    accent: '#7ed7a0',
  },
  {
    id: 'world',
    title: 'World',
    rail: 'World',
    description: 'International reporting, diplomacy, conflict and climate.',
    accent: '#6fb7ff',
  },
  {
    id: 'politics',
    title: 'Politics',
    rail: 'Politics',
    description: 'Elections, policy, Parliament and power.',
    accent: '#f08d8d',
  },
  {
    id: 'markets',
    title: 'Markets',
    rail: 'Markets',
    description: 'Markets, business and the economy.',
    accent: '#a6e36f',
  },
  {
    id: 'sports',
    title: 'Sport',
    rail: 'Sport',
    description: 'Cricket, football, championships and the athletes behind them.',
    accent: '#62d5f2',
  },
  {
    id: 'cinema',
    title: 'Cinema',
    rail: 'Cinema',
    description: 'Film, streaming and entertainment from Tamil, India and beyond.',
    accent: '#ff9bcf',
  },
  {
    id: 'tech',
    title: 'Sci & Tech',
    rail: 'Sci & Tech',
    description: 'Technology, space, research and science.',
    accent: '#bfa8ff',
  },
  {
    id: 'cities',
    title: 'Cities',
    rail: 'Cities',
    description: 'What India’s biggest cities are reading right now.',
    accent: '#e8d8ff',
  },
];

export const CHANNEL_BY_ID = Object.fromEntries(CHANNELS.map((c) => [c.id, c])) as Record<
  ChannelId,
  ChannelMeta
>;

export const TOPIC_IDS: TopicId[] = ['politics', 'markets', 'sports', 'cinema', 'tech'];

export const TOPIC_LABELS: Record<TopicId, string> = {
  politics: 'Politics',
  markets: 'Markets',
  sports: 'Sport',
  cinema: 'Cinema',
  tech: 'Sci & Tech',
};

export const SOURCE_CLASS_LABELS: Record<SourceClass, string> = {
  public: 'Public broadcaster',
  national: 'National publisher',
  regional: 'Regional publisher',
  local: 'Local publisher',
  specialist: 'Specialist publisher',
};

export const KIND_LABELS: Record<string, string> = {
  report: 'Report',
  analysis: 'Analysis',
  opinion: 'Opinion',
  explainer: 'Explainer',
  live: 'Live coverage',
};

export interface ResolvedChannels {
  counts: Record<ChannelId, number>;
  playlists: Record<ChannelId, Story[]>;
}

/**
 * Materialise the playlists for an edition into ordered Story objects.
 */
export function resolveChannels(snapshot: Snapshot, city: CityInfo): ResolvedChannels {
  const byId = new Map(snapshot.stories.map((s) => [s.id, s]));
  const p = snapshot.playlists;

  const lists: Record<ChannelId, string[]> = {
    top: p.top[city.id] ?? [],
    local: p.local[city.id] ?? [],
    state: p.state[city.stateId] ?? [],
    india: p.india,
    world: p.world,
    politics: p.politics,
    markets: p.markets,
    sports: p.sports,
    cinema: p.cinema,
    tech: p.tech,
    cities: p.cities,
  };

  const playlists = {} as Record<ChannelId, Story[]>;
  const counts = {} as Record<ChannelId, number>;
  for (const channel of CHANNELS) {
    const stories: Story[] = [];
    const seen = new Set<string>();
    for (const id of lists[channel.id] ?? []) {
      if (seen.has(id)) continue;
      const story = byId.get(id);
      if (story) {
        seen.add(id);
        stories.push(story);
      }
    }
    playlists[channel.id] = stories;
    counts[channel.id] = stories.length;
  }
  return { counts, playlists };
}

/**
 * Label shown in the bottom rail. Local and State are edition-aware.
 */
export function railLabel(channelId: ChannelId, city: CityInfo): string {
  if (channelId === 'local') return city.name;
  if (channelId === 'state') return city.stateName;
  return CHANNEL_BY_ID[channelId].rail;
}

/**
 * Full title used in sheets and accessible labels.
 */
export function channelTitle(channelId: ChannelId, city: CityInfo): string {
  switch (channelId) {
    case 'local':
      return `Local · ${city.name}`;
    case 'state':
      return `State · ${city.stateName}`;
    default:
      return CHANNEL_BY_ID[channelId].title;
  }
}

export function channelDescription(channelId: ChannelId, city: CityInfo): string {
  switch (channelId) {
    case 'local':
      return `Reporting from ${city.name}, its bureaus and the stories that mention the city.`;
    case 'state':
      return `Politics, policy and reporting from across ${city.stateName}.`;
    default:
      return CHANNEL_BY_ID[channelId].description;
  }
}

function primaryTopic(story: Story): TopicId | undefined {
  return TOPIC_IDS.find((t) => story.topics.includes(t));
}

/**
 * The small uppercase place/section label in the top-left of a card.
 */
export function kickerFor(channelId: ChannelId, story: Story, city: CityInfo): string {
  const topic = primaryTopic(story);
  const meta = CHANNEL_BY_ID[channelId];

  if (channelId === 'local') return `${city.name} · Local`;
  if (channelId === 'cities') return `${story.section} · Cities`;

  if (TOPIC_IDS.includes(channelId as TopicId)) {
    const place =
      (story.scope === 'city' || story.scope === 'state') &&
      story.section.toLowerCase() !== city.stateName.toLowerCase() &&
      channelId !== 'politics'
        ? ` · ${story.section}`
        : '';
    return `${meta.title}${place}`;
  }

  if (channelId === 'state') {
    return topic ? `${city.stateName} · ${TOPIC_LABELS[topic]}` : city.stateName;
  }

  if (channelId === 'india') {
    return topic ? `India · ${TOPIC_LABELS[topic]}` : 'India';
  }

  if (channelId === 'world') {
    return topic ? `World · ${TOPIC_LABELS[topic]}` : 'World';
  }

  // For You / Top
  if (story.scope === 'city') return topic && topic !== 'politics' ? `${story.section} · ${TOPIC_LABELS[topic]}` : story.section;
  if (story.scope === 'state') return topic ? `${story.section} · ${TOPIC_LABELS[topic]}` : story.section;
  return topic ? `${story.section} · ${TOPIC_LABELS[topic]}` : story.section;
}

export function channelAccent(channelId: ChannelId): string {
  return CHANNEL_BY_ID[channelId].accent;
}

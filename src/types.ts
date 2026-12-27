/**
 * Shared contracts between the feed compiler (scripts/) and the PWA (src/).
 * Keep this file free of Node- or DOM-only imports.
 */

export type TopicId = 'politics' | 'markets' | 'sports' | 'cinema' | 'tech';

export type ChannelId =
  | 'top'
  | 'local'
  | 'state'
  | 'india'
  | 'world'
  | TopicId
  | 'cities';

export type GeoScope = 'city' | 'state' | 'national' | 'world';

export type SourceClass = 'public' | 'national' | 'regional' | 'local' | 'specialist';

export type StoryKind = 'report' | 'analysis' | 'opinion' | 'explainer' | 'live';

export type LanguageCode =
  | 'en'
  | 'ta'
  | 'hi'
  | 'te'
  | 'ml'
  | 'kn'
  | 'bn'
  | 'mr'
  | 'gu'
  | 'pa'
  | 'ur'
  | 'or';

export interface SourceInfo {
  id: string;
  name: string;
  homepage: string;
  /** One line on what the desk covers. */
  description: string;
  ownership: string;
  sourceClass: SourceClass;
  /** Solid colour used for the fallback initials tile when a publisher logo fails to load. */
  color: string;
}

export interface CityInfo {
  id: string;
  name: string;
  stateId: string;
  stateName: string;
  aliases: string[];
  lat: number;
  lon: number;
  /** True for the major cities that feed the national "Cities" channel. */
  topCity: boolean;
}

export interface StateInfo {
  id: string;
  name: string;
  aliases: string[];
}

export interface RelatedStory {
  sourceId: string;
  title: string;
  url: string;
  publishedAt: string;
}

export interface Story {
  id: string;
  title: string;
  /** Present only when the headline was translated; kept for provenance. */
  originalTitle?: string;
  excerpt?: string;
  url: string;
  sourceId: string;
  author?: string;
  publishedAt: string;
  updatedAt?: string;
  image?: string;
  imageCredit?: string;
  scope: GeoScope;
  cityId?: string;
  stateId?: string;
  /** Display label for the place: "Coimbatore", "Tamil Nadu", "India", "World". */
  section: string;
  topics: TopicId[];
  kind: StoryKind;
  /** Human-readable source language when the copy was machine-translated. */
  translatedFrom?: string;
  /** Number of distinct publishers matched to this event, including the lead. */
  clusterSize: number;
  /** Up to three other publishers covering the same event. */
  related: RelatedStory[];
  breaking: boolean;
  developing: boolean;
}

export interface FeedHealth {
  sourceId: string;
  label: string;
  ok: boolean;
  count: number;
  error?: string;
}

export interface Playlists {
  top: Record<string, string[]>;
  local: Record<string, string[]>;
  state: Record<string, string[]>;
  india: string[];
  world: string[];
  politics: string[];
  markets: string[];
  sports: string[];
  cinema: string[];
  tech: string[];
  cities: string[];
}

export interface SnapshotSummary {
  feedsOk: number;
  feedsTotal: number;
  rawItems: number;
  stories: number;
  translated: number;
  clusters: number;
}

export interface Snapshot {
  version: number;
  generatedAt: string;
  defaultCityId: string;
  cities: CityInfo[];
  states: StateInfo[];
  sources: SourceInfo[];
  stories: Story[];
  playlists: Playlists;
  /** Story ids for the top-of-screen live wire, newest/most significant first. */
  wire: string[];
  feedHealth: FeedHealth[];
  summary: SnapshotSummary;
}

export const SNAPSHOT_VERSION = 1;

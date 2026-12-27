import type { ChannelId, CityInfo, SourceInfo, Story, TopicId } from '../types';
import { TOPIC_IDS, TOPIC_LABELS } from '../channels';

export interface GeocodeLike {
  city?: string | null;
  locality?: string | null;
  principalSubdivision?: string | null;
  countryCode?: string | null;
  countryName?: string | null;
  localityInfo?: {
    administrative?: Array<{
      name?: string;
      description?: string;
      adminLevel?: number;
    }>;
  };
}

export interface LocationState {
  editionId: string;
  source: 'default' | 'manual' | 'gps';
  /** The place the phone reported, shown even when it does not match an edition. */
  detectedCity?: string;
  detectedState?: string;
  detectedCountryCode?: string;
  /** False when GPS worked but no dedicated city edition exists for that place. */
  matched: boolean;
  /** True when the chosen edition is the nearest supported city, not an exact place match. */
  nearestFallback?: boolean;
  /** Approximate distance to the nearest supported edition, in km. */
  distanceKm?: number;
}

export function normalisePlace(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

export function defaultLocation(cities: CityInfo[], defaultCityId: string): LocationState {
  return { editionId: cities.some((c) => c.id === defaultCityId) ? defaultCityId : cities[0]?.id ?? '', source: 'default', matched: true };
}

export function findCityByName(cities: CityInfo[], ...names: Array<string | null | undefined>): CityInfo | undefined {
  for (const raw of names) {
    if (!raw) continue;
    const candidate = normalisePlace(raw);
    if (!candidate) continue;
    const match = cities.find((city) => {
      const options = [city.name, ...city.aliases];
      return options.some((alias) => {
        const norm = normalisePlace(alias);
        return norm === candidate || (norm.length >= 4 && (candidate === norm || candidate === `${norm}city`));
      });
    });
    if (match) return match;
  }
  return undefined;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function nearestCity(cities: CityInfo[], lat: number, lon: number, maxKm = 60): CityInfo | undefined {
  let best: CityInfo | undefined;
  let bestDistance = Infinity;
  for (const city of cities) {
    const d = haversineKm(lat, lon, city.lat, city.lon);
    if (d < bestDistance) {
      best = city;
      bestDistance = d;
    }
  }
  return best && bestDistance <= maxKm ? best : undefined;
}

/**
 * Map a reverse-geocoded place to one of our supported city editions.
 * Unsupported places fall back to the default edition and are flagged honestly.
 */
export function resolveLocationFromGeocode(
  cities: CityInfo[],
  defaultCityId: string,
  geocode: GeocodeLike | null,
  coords?: { latitude: number; longitude: number },
): LocationState {
  const fallback = defaultLocation(cities, defaultCityId);
  if (!geocode) {
    if (coords) {
      const near = nearestCity(cities, coords.latitude, coords.longitude);
      if (near) {
        return { editionId: near.id, source: 'gps', matched: true, detectedCity: near.name, detectedState: near.stateName };
      }
    }
    return { editionId: fallback.editionId, source: 'gps', matched: false };
  }

  const detectedCity = geocode.city || geocode.locality || undefined;
  const detectedState = geocode.principalSubdivision || undefined;
  const detectedCountryCode = geocode.countryCode || undefined;

  const admin = geocode.localityInfo?.administrative ?? [];
  const adminCityNames = admin
    .filter((a) => /city|municipal|town|urban|district/i.test(a.description ?? '') || a.adminLevel === 6)
    .map((a) => a.name);

  const city = findCityByName(cities, detectedCity, geocode.locality, ...adminCityNames);
  if (city) {
    return {
      editionId: city.id,
      source: 'gps',
      detectedCity: detectedCity ?? city.name,
      detectedState: detectedState ?? city.stateName,
      detectedCountryCode,
      matched: true,
    };
  }

  // If the geocoder could not name a city at all, coordinates can still put
  // us within range of a supported edition.
  if (!detectedCity && coords) {
    const near = nearestCity(cities, coords.latitude, coords.longitude, 50);
    if (near) {
      return {
        editionId: near.id,
        source: 'gps',
        detectedCity: near.name,
        detectedState: near.stateName,
        detectedCountryCode,
        matched: true,
      };
    }
  }

  // A named place without its own edition can still use the nearest supported
  // city if it is genuinely nearby (within ~120 km), but stays marked unmatched
  // and is labelled as a nearest-edition fallback in the location sheet.
  if (coords) {
    const near = nearestCity(cities, coords.latitude, coords.longitude, 120);
    if (near) {
      return {
        editionId: near.id,
        source: 'gps',
        detectedCity,
        detectedState,
        detectedCountryCode,
        matched: false,
        nearestFallback: true,
        distanceKm: Math.max(1, Math.round(haversineKm(coords.latitude, coords.longitude, near.lat, near.lon))),
      };
    }
  }

  return {
    editionId: fallback.editionId,
    source: 'gps',
    detectedCity,
    detectedState,
    detectedCountryCode,
    matched: false,
  };
}

export function locationMessage(location: LocationState, cities: CityInfo[]): string | null {
  if (location.matched || location.source !== 'gps') return null;
  const edition = cities.find((c) => c.id === location.editionId);
  const detected = [location.detectedCity, location.detectedState].filter(Boolean).join(', ');
  if (location.nearestFallback && edition) {
    const away = location.distanceKm ? ` (~${location.distanceKm} km away)` : '';
    return detected
      ? `No dedicated city edition for ${detected} yet. Showing the nearest supported edition: ${edition.name}${away}.`
      : `Showing the nearest supported edition: ${edition.name}${away}.`;
  }
  if (detected) {
    return `No dedicated city edition for ${detected} yet. You’re seeing ${edition?.name ?? 'the default edition'}${edition ? `, ${edition.stateName}` : ''}.`;
  }
  return `We couldn’t match your location to a city edition. You’re seeing ${edition?.name ?? 'the default edition'}.`;
}

export function formatRelativeTime(iso: string, now: number): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diff = Math.max(0, now - ts);
  const sec = Math.floor(diff / 1000);
  if (sec < 45) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${Math.max(1, min)}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  const date = new Date(ts);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatAbsoluteTime(iso: string, timeZone = 'Asia/Kolkata'): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  return new Date(ts).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  });
}

export function storyAgeHours(iso: string, now: number): number {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, (now - ts) / 3600000);
}

export function primaryTopicOf(topics: TopicId[]): TopicId | undefined {
  return TOPIC_IDS.find((t) => topics.includes(t));
}

export function topicText(topics: TopicId[]): string {
  return topics.map((t) => TOPIC_LABELS[t]).join(' · ');
}

/** Initials used inside source monograms. */
export function sourceInitials(name: string): string {
  const cleaned = name.replace(/\(.*?\)/g, '').trim();
  const words = cleaned.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

export function sourceMap(sources: SourceInfo[]): Map<string, SourceInfo> {
  return new Map(sources.map((s) => [s.id, s]));
}

export function findSourceForStory(story: Story, sources: SourceInfo[]): SourceInfo | undefined {
  return sources.find((s) => s.id === story.sourceId);
}

// Re-export for convenience in UI modules
export type { ChannelId };

export function findWireStories(snapshotStoryIds: string[], byId: Map<string, Story>): Story[] {
  return snapshotStoryIds.map((id) => byId.get(id)).filter((s): s is Story => Boolean(s));
}

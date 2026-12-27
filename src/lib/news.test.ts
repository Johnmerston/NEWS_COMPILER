import { describe, expect, it } from 'vitest';
import type { CityInfo, Story } from '../types';
import {
  defaultLocation,
  findCityByName,
  formatRelativeTime,
  locationMessage,
  resolveLocationFromGeocode,
  storyAgeHours,
} from './news';

const CITIES: CityInfo[] = [
  { id: 'coimbatore', name: 'Coimbatore', stateId: 'tamil-nadu', stateName: 'Tamil Nadu', aliases: ['kovai'], lat: 11.0168, lon: 76.9558, topCity: false },
  { id: 'chennai', name: 'Chennai', stateId: 'tamil-nadu', stateName: 'Tamil Nadu', aliases: ['madras'], lat: 13.0827, lon: 80.2707, topCity: true },
  { id: 'mumbai', name: 'Mumbai', stateId: 'maharashtra', stateName: 'Maharashtra', aliases: ['bombay'], lat: 19.076, lon: 72.8777, topCity: true },
  { id: 'delhi', name: 'Delhi', stateId: 'delhi', stateName: 'Delhi', aliases: ['new delhi'], lat: 28.6139, lon: 77.209, topCity: true },
];

describe('location resolution', () => {
  it('falls back to the default city when there is no stored location', () => {
    expect(defaultLocation(CITIES, 'coimbatore')).toEqual({
      editionId: 'coimbatore',
      source: 'default',
      matched: true,
    });
  });

  it('matches city names and aliases case-insensitively', () => {
    expect(findCityByName(CITIES, '  bOmBaY ')?.id).toBe('mumbai');
    expect(findCityByName(CITIES, 'New Delhi')?.id).toBe('delhi');
    expect(findCityByName(CITIES, 'Kovai')?.id).toBe('coimbatore');
    expect(findCityByName(CITIES, 'Tiruppur')).toBeUndefined();
  });

  it('maps a Coimbatore reverse-geocode to the Coimbatore edition', () => {
    const loc = resolveLocationFromGeocode(CITIES, 'coimbatore', {
      city: 'Coimbatore',
      locality: 'Coimbatore',
      principalSubdivision: 'Tamil Nadu',
      countryCode: 'IN',
    });
    expect(loc).toMatchObject({ editionId: 'coimbatore', source: 'gps', matched: true, detectedCity: 'Coimbatore' });
    expect(locationMessage(loc, CITIES)).toBeNull();
  });

  it('marks a nearby unsupported city as a nearest-edition fallback, not an exact match', () => {
    const loc = resolveLocationFromGeocode(
      CITIES,
      'coimbatore',
      { city: 'Tiruppur', locality: 'Tiruppur', principalSubdivision: 'Tamil Nadu', countryCode: 'IN' },
      { latitude: 11.1085, longitude: 77.3411 }, // ~40km from Coimbatore
    );
    expect(loc).toMatchObject({
      editionId: 'coimbatore',
      source: 'gps',
      matched: false,
      detectedCity: 'Tiruppur',
      nearestFallback: true,
    });
    expect(loc.distanceKm).toBeGreaterThan(30);
    expect(loc.distanceKm).toBeLessThan(50);
    const note = locationMessage(loc, CITIES);
    expect(note).toContain('Tiruppur');
    expect(note).toContain('nearest supported edition');
    expect(note).toContain('Coimbatore');
    expect(note).toContain('km away');
  });

  it('keeps a far unsupported city on the default edition with an honest note', () => {
    const loc = resolveLocationFromGeocode(
      CITIES,
      'coimbatore',
      { city: 'Srinagar', principalSubdivision: 'Jammu and Kashmir', countryCode: 'IN' },
      { latitude: 34.0837, longitude: 74.7973 },
    );
    expect(loc).toMatchObject({ editionId: 'coimbatore', source: 'gps', matched: false, detectedCity: 'Srinagar' });
    expect(loc.nearestFallback).toBeUndefined();
    expect(locationMessage(loc, CITIES)).toContain('No dedicated city edition for Srinagar');
  });

  it('matches an edge-of-city locality listed in administrative info', () => {
    const loc = resolveLocationFromGeocode(CITIES, 'coimbatore', {
      city: 'Thiruvanmiyur',
      locality: 'Thiruvanmiyur',
      principalSubdivision: 'Tamil Nadu',
      countryCode: 'IN',
      localityInfo: {
        administrative: [{ name: 'Chennai', description: 'city in Tamil Nadu, India', adminLevel: 6 }],
      },
    });
    expect(loc).toMatchObject({ editionId: 'chennai', matched: true });
  });

  it('uses coordinates only when the geocoder could not name a city', () => {
    const loc = resolveLocationFromGeocode(
      CITIES,
      'coimbatore',
      { city: null, locality: null, principalSubdivision: null, countryCode: 'IN' },
      { latitude: 19.05, longitude: 72.88 },
    );
    expect(loc).toMatchObject({ editionId: 'mumbai', matched: true });
  });

  it('falls back for places outside India', () => {
    const loc = resolveLocationFromGeocode(CITIES, 'coimbatore', {
      city: 'London',
      principalSubdivision: 'England',
      countryCode: 'GB',
    });
    expect(loc).toMatchObject({ editionId: 'coimbatore', matched: false, detectedCity: 'London' });
    expect(locationMessage(loc, CITIES)).toContain('No dedicated city edition');
  });
});

describe('time helpers', () => {
  const now = Date.parse('2026-12-26T18:00:00.000Z');

  it('formats recent times in reader-friendly units', () => {
    expect(formatRelativeTime('2026-12-26T17:59:50.000Z', now)).toBe('just now');
    expect(formatRelativeTime('2026-12-26T17:45:00.000Z', now)).toBe('15m ago');
    expect(formatRelativeTime('2026-12-26T15:00:00.000Z', now)).toBe('3h ago');
    expect(formatRelativeTime('2026-12-24T18:00:00.000Z', now)).toBe('2d ago');
    expect(formatRelativeTime('not-a-date', now)).toBe('');
  });

  it('clamps future publish times to zero age', () => {
    const story = { publishedAt: '2026-12-26T19:00:00.000Z' } as Story;
    expect(storyAgeHours(story.publishedAt, now)).toBe(0);
  });
});

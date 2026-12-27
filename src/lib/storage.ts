import type { ChannelId } from '../types';
import { CHANNEL_BY_ID } from '../channels';
import type { LocationState } from './news';

export const STORAGE_KEY = 'news-compiler:v1';

export interface PersistedState {
  location: LocationState | null;
  channelId: ChannelId;
  storyByChannel: Partial<Record<ChannelId, string>>;
  onboarded: boolean;
}

export function defaultPersisted(): PersistedState {
  return { location: null, channelId: 'top', storyByChannel: {}, onboarded: false };
}

function isChannelId(value: unknown): value is ChannelId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CHANNEL_BY_ID, value);
}

function isLocationState(value: unknown): value is LocationState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (typeof v.editionId !== 'string' || !v.editionId) return false;
  if (v.source !== 'default' && v.source !== 'manual' && v.source !== 'gps') return false;
  if (typeof v.matched !== 'boolean') return false;
  if (v.nearestFallback !== undefined && typeof v.nearestFallback !== 'boolean') return false;
  if (v.distanceKm !== undefined && (typeof v.distanceKm !== 'number' || !Number.isFinite(v.distanceKm))) return false;
  if (v.detectedCity !== undefined && typeof v.detectedCity !== 'string') return false;
  if (v.detectedState !== undefined && typeof v.detectedState !== 'string') return false;
  if (v.detectedCountryCode !== undefined && typeof v.detectedCountryCode !== 'string') return false;
  return true;
}

export function readPersisted(): PersistedState {
  const fallback = defaultPersisted();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const p = parsed as Record<string, unknown>;
    const channelId = isChannelId(p.channelId) ? p.channelId : 'top';
    const storyByChannel: Partial<Record<ChannelId, string>> = {};
    if (p.storyByChannel && typeof p.storyByChannel === 'object') {
      for (const [key, value] of Object.entries(p.storyByChannel as Record<string, unknown>)) {
        if (isChannelId(key) && typeof value === 'string') storyByChannel[key] = value;
      }
    }
    return {
      location: isLocationState(p.location) ? p.location : null,
      channelId,
      storyByChannel,
      onboarded: p.onboarded === true,
    };
  } catch {
    return fallback;
  }
}

export function writePersisted(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode / storage full: the app still works for this session.
  }
}

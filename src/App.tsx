import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { RefreshCw, WifiOff } from 'lucide-react';
import type { ChannelId, Snapshot, Story } from './types';
import { SNAPSHOT_VERSION } from './types';
import { CHANNELS, channelTitle, resolveChannels, type ResolvedChannels } from './channels';
import {
  defaultLocation,
  locationMessage,
  resolveLocationFromGeocode,
  type GeocodeLike,
  type LocationState,
} from './lib/news';
import { readPersisted, writePersisted, type PersistedState } from './lib/storage';
import type { Direction, NavDirection } from './lib/gesture';
import { installIosStandaloneHeight } from './lib/viewport';
import { TopBar } from './components/TopBar';
import { WireTicker } from './components/WireTicker';
import { Deck, type NavTarget } from './components/Deck';
import { ChannelRail } from './components/ChannelRail';
import type { SheetState } from './components/Sheets';
import { Onboarding } from './components/Onboarding';
import { BrandMark } from './components/BrandMark';

// Sheets, their icons and share utilities are only needed when a sheet opens;
// keeping that code out of the initial bundle cuts unused JavaScript on first paint.
const Sheets = lazy(() => import('./components/Sheets').then((module) => ({ default: module.Sheets })));

const STALE_AFTER_MS = 90 * 60 * 1000;
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const SNAPSHOT_URL = `${import.meta.env.BASE_URL}data/news.json`;

declare global {
  interface Window {
    /** Snapshot request started by the inline bootstrap in index.html. */
    __newsBoot?: Promise<unknown> | null;
  }
}

function validSnapshot(data: unknown): data is Snapshot {
  if (!data || typeof data !== 'object') return false;
  const s = data as Partial<Snapshot>;
  return (
    s.version === SNAPSHOT_VERSION &&
    typeof s.generatedAt === 'string' &&
    typeof s.defaultCityId === 'string' &&
    Array.isArray(s.cities) &&
    Array.isArray(s.states) &&
    Array.isArray(s.sources) &&
    Array.isArray(s.stories) &&
    Array.isArray(s.wire) &&
    Array.isArray(s.feedHealth) &&
    Boolean(s.playlists) &&
    typeof s.summary === 'object' &&
    s.summary !== null
  );
}

/** Store a snapshot fetched before the service worker controlled the page, so
 *  the very first visit is already available offline without a second fetch. */
function seedSnapshotCache(data: Snapshot): void {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    void window.caches
      .open('news-data')
      .then((cache) =>
        cache.put(
          SNAPSHOT_URL,
          new Response(JSON.stringify(data), {
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }),
        ),
      )
      .catch(() => {
        /* Storage may be blocked in private mode; the next online load retries. */
      });
  } catch {
    /* Older browsers without Cache Storage still work online. */
  }
}

function RotateGate() {
  return (
    <div className="rotate-gate" role="status" aria-live="polite">
      <div className="rotate-gate-inner">
        <BrandMark size={40} />
        <p className="rotate-kicker">STRICTLY PORTRAIT</p>
        <h2>Turn your phone upright.</h2>
        <p>News Compiler is a one-screen, one-hand deck. Rotate back to keep swiping.</p>
      </div>
    </div>
  );
}

export default function App() {
  const initialRef = useRef<PersistedState | null>(null);
  if (initialRef.current === null) initialRef.current = readPersisted();
  const initial = initialRef.current;

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [location, setLocation] = useState<LocationState | null>(initial.location);
  const [channelId, setChannelId] = useState<ChannelId>(initial.channelId);
  const [storyByChannel, setStoryByChannel] = useState<Partial<Record<ChannelId, string>>>(initial.storyByChannel);
  const [onboarded, setOnboarded] = useState<boolean>(initial.onboarded);
  const [navDirection, setNavDirection] = useState<NavDirection>('jump');
  const [sheet, setSheet] = useState<SheetState>(null);
  const [sheetsLoaded, setSheetsLoaded] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  // Load the snapshot once, then quietly refresh on resume and every five minutes.
  useEffect(() => {
    let cancelled = false;
    let firstLoad = true;
    let lastSnapshotAt = 0;
    // Re-sync after mount too: an offline event can fire between first render
    // and effect attachment when reloading straight into an offline state.
    setOnline(navigator.onLine);

    const load = async (isInitial: boolean) => {
      if (isInitial) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        let data: unknown = null;
        if (isInitial && typeof window !== 'undefined' && window.__newsBoot) {
          data = await window.__newsBoot.catch(() => null);
        }
        if (!validSnapshot(data)) {
          const res = await fetch(SNAPSHOT_URL, { cache: 'no-cache' });
          if (!res.ok) throw new Error(`The news snapshot returned HTTP ${res.status}.`);
          data = await res.json();
        }
        if (!validSnapshot(data)) throw new Error('The news snapshot format was not recognised.');
        if (cancelled) return;
        lastSnapshotAt = Date.now();
        // If the worker does not control this page yet, the boot fetch bypassed
        // its runtime route; seed the same network-first cache ourselves.
        if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) seedSnapshotCache(data);
        setSnapshot(data);
        setLoadError(null);
      } catch (error) {
        if (cancelled) return;
        if (isInitial) {
          setLoadError(error instanceof Error ? error.message : 'Could not load the news snapshot.');
        }
      } finally {
        if (isInitial && !cancelled) {
          setLoading(false);
          firstLoad = false;
        }
      }
    };

    void load(firstLoad);

    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(false);
    };
    const onOnline = () => {
      setOnline(true);
      void load(false);
    };
    const onOffline = () => setOnline(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(false);
    }, REFRESH_INTERVAL_MS);

    // Once the service worker is in control, make sure the network-first
    // snapshot cache is warm. A worker claiming a page that just loaded a fresh
    // boot snapshot does not need to download the same JSON again (we seeded the
    // cache above); a later worker update still triggers a quiet refresh.
    const justLoadedSnapshot = () => lastSnapshotAt > 0 && Date.now() - lastSnapshotAt < 8_000;
    const onControllerChange = () => {
      if (!cancelled && !firstLoad && !justLoadedSnapshot()) void load(false);
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Once the service worker is in control, fetch once more so the
    // network-first runtime cache holds the snapshot for offline use. A newly
    // activated worker (autoUpdate) also triggers a fresh, silent fetch.
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
      void navigator.serviceWorker.ready.then(() => {
        if (!cancelled && !firstLoad && navigator.serviceWorker.controller && !justLoadedSnapshot()) void load(false);
      });
    }

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      }
    };
  }, [reloadTick]);

  // iOS Home Screen apps: let the overflowing 100vh root trigger WebKit's
  // full-screen re-measure, then pin the layout to the settled height.
  useEffect(() => installIosStandaloneHeight(), []);

  // Keep the lazy Sheets module mounted after its first open so closing still
  // plays AnimatePresence's exit animation.
  useEffect(() => {
    if (sheet) setSheetsLoaded(true);
  }, [sheet]);

  // Keep relative times honest while the app stays open.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const effectiveLocation = useMemo<LocationState | null>(() => {
    if (!snapshot) return location;
    if (location && snapshot.cities.some((c) => c.id === location.editionId)) return location;
    return defaultLocation(snapshot.cities, snapshot.defaultCityId);
  }, [snapshot, location]);

  const edition = useMemo(() => {
    if (!snapshot || !effectiveLocation) return undefined;
    return snapshot.cities.find((c) => c.id === effectiveLocation.editionId) ?? snapshot.cities[0];
  }, [snapshot, effectiveLocation]);

  const resolved = useMemo<ResolvedChannels | null>(() => {
    if (!snapshot || !edition) return null;
    return resolveChannels(snapshot, edition);
  }, [snapshot, edition]);

  const safeChannelId: ChannelId = CHANNELS.some((c) => c.id === channelId) ? channelId : 'top';
  const currentStories: Story[] = resolved?.playlists[safeChannelId] ?? [];
  const savedStoryId = storyByChannel[safeChannelId];
  const foundIndex = savedStoryId ? currentStories.findIndex((s) => s.id === savedStoryId) : 0;
  const currentStoryIndex = foundIndex >= 0 ? Math.min(foundIndex, Math.max(0, currentStories.length - 1)) : 0;
  const currentStory = currentStories[currentStoryIndex];

  const storyIndices = useMemo<Partial<Record<ChannelId, number>>>(() => {
    const out: Partial<Record<ChannelId, number>> = {};
    if (!resolved) return out;
    for (const channel of CHANNELS) {
      const list = resolved.playlists[channel.id] ?? [];
      if (list.length === 0) {
        out[channel.id] = 0;
        continue;
      }
      const saved = storyByChannel[channel.id];
      const idx = saved ? list.findIndex((s) => s.id === saved) : 0;
      out[channel.id] = idx >= 0 ? Math.min(idx, list.length - 1) : 0;
    }
    return out;
  }, [resolved, storyByChannel]);

  const storyById = useMemo(() => new Map((snapshot?.stories ?? []).map((s) => [s.id, s])), [snapshot]);
  const wireStories = useMemo<Story[]>(() => {
    if (!snapshot) return [];
    return snapshot.wire.map((id) => storyById.get(id)).filter((s): s is Story => Boolean(s));
  }, [snapshot, storyById]);

  // Persist only browsing state and preference flags; no coordinates.
  useEffect(() => {
    if (!snapshot || !effectiveLocation) return;
    writePersisted({
      location: effectiveLocation,
      channelId: safeChannelId,
      storyByChannel,
      onboarded,
    });
  }, [snapshot, effectiveLocation, safeChannelId, storyByChannel, onboarded]);

  const closeSheet = useCallback(() => setSheet(null), []);

  const navigateTo = useCallback(
    (target: NavTarget, direction: Direction | 'jump') => {
      setNavDirection(direction);
      setChannelId(target.channelId);
      const targetStory = resolved?.playlists[target.channelId]?.[target.storyIndex];
      if (targetStory) {
        setStoryByChannel((previous) => ({ ...previous, [target.channelId]: targetStory.id }));
      }
    },
    [resolved],
  );

  const handleSelectChannel = useCallback(
    (targetChannelId: ChannelId, closeAfter = false) => {
      if (closeAfter) setSheet(null);
      if (!resolved) return;
      const currentChannelIndex = CHANNELS.findIndex((c) => c.id === safeChannelId);
      const targetChannelIndex = CHANNELS.findIndex((c) => c.id === targetChannelId);
      if (targetChannelIndex < 0) return;
      if (targetChannelId === safeChannelId) return;
      const list = resolved.playlists[targetChannelId] ?? [];
      const targetIndex = Math.min(storyIndices[targetChannelId] ?? 0, Math.max(0, list.length - 1));
      const direction: Direction = targetChannelIndex > currentChannelIndex ? 'up' : 'down';
      navigateTo({ channelId: targetChannelId, storyIndex: targetIndex }, direction);
    },
    [navigateTo, resolved, safeChannelId, storyIndices],
  );

  const handleHome = useCallback(() => {
    if (!resolved) return;
    navigateTo({ channelId: 'top', storyIndex: 0 }, 'jump');
  }, [navigateTo, resolved]);

  // Explicit "refresh" / back-to-start action: clear every saved channel
  // position and return to the first story of For You.
  const handleStartFresh = useCallback(() => {
    setStoryByChannel({});
    setChannelId('top');
    setNavDirection('jump');
  }, []);

  const applyLocation = useCallback(
    (next: LocationState, closeAfter: boolean) => {
      const previousEditionId = effectiveLocation?.editionId;
      setLocation(next);
      setLocateError(null);
      if (next.editionId !== previousEditionId) {
        // A new edition has a different deck: start at the top of For You.
        setStoryByChannel({});
        setChannelId('top');
        setNavDirection('jump');
      }
      if (closeAfter) setSheet(null);
    },
    [effectiveLocation],
  );

  const handleSelectEdition = useCallback(
    (cityId: string) => {
      applyLocation({ editionId: cityId, source: 'manual', matched: true }, true);
    },
    [applyLocation],
  );

  const handleUseLocation = useCallback(async () => {
    if (!snapshot) return;
    setLocateError(null);
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocateError('Location is not available in this browser. Pick your city below.');
      return;
    }
    setLocating(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 12_000,
          maximumAge: 5 * 60 * 1000,
        });
      });

      let geocode: GeocodeLike | null = null;
      try {
        const lat = position.coords.latitude.toFixed(4);
        const lon = position.coords.longitude.toFixed(4);
        const geocodeUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
        const res = await fetch(geocodeUrl, { signal: AbortSignal.timeout(8_000) });
        if (res.ok) geocode = (await res.json()) as GeocodeLike;
      } catch {
        geocode = null;
      }

      const next = resolveLocationFromGeocode(snapshot.cities, snapshot.defaultCityId, geocode, {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
      applyLocation(next, next.matched);
    } catch (error) {
      const geoError = error as Partial<GeolocationPositionError> | undefined;
      if (geoError?.code === 1) {
        setLocateError('Location permission was denied. Pick your city below, or allow location for this site in Settings.');
      } else if (geoError?.code === 3) {
        setLocateError('Your phone took too long to find a location. Try again, or pick your city below.');
      } else if (typeof geoError?.code === 'number') {
        setLocateError('Your phone could not get a location fix. Try again, or pick your city below.');
      } else {
        setLocateError('Your phone could not get a location fix. Pick your city below.');
      }
    } finally {
      setLocating(false);
    }
  }, [applyLocation, snapshot]);

  const showOnboarding = !onboarded;
  const sheetOpen = sheet !== null;
  const stale = snapshot ? now - Date.parse(snapshot.generatedAt) > STALE_AFTER_MS : false;
  const locationNote = snapshot && effectiveLocation ? locationMessage(effectiveLocation, snapshot.cities) : null;

  let liveAnnouncement = '';
  if (snapshot && edition) {
    const sourceName = currentStory
      ? snapshot.sources.find((s) => s.id === currentStory.sourceId)?.name ?? 'the original source'
      : '';
    liveAnnouncement = currentStory
      ? `${channelTitle(safeChannelId, edition)}. Story ${currentStoryIndex + 1} of ${currentStories.length}: ${currentStory.title}. ${sourceName}.`
      : `${channelTitle(safeChannelId, edition)} has no fresh stories in this snapshot. Swipe for another section.`;
  }

  return (
    <>
      <div className={`app ${showOnboarding ? 'is-locked' : ''}`}>
        {!showOnboarding &&
          (!snapshot || !resolved || !edition || !effectiveLocation ? (
          <div className="boot" role="status" aria-live="polite">
            <div className="boot-inner">
              <div className="boot-brand">
                <BrandMark size={42} />
                <span>NEWS COMPILER</span>
              </div>
              {loadError && !loading ? (
                <>
                  <WifiOff size={26} strokeWidth={1.8} aria-hidden="true" />
                  <h1 className="boot-title">Couldn’t load the deck.</h1>
                  <p className="boot-copy">{loadError}</p>
                  <p className="boot-sub">
                    If you are offline, open the app once while online so the last snapshot can be saved on your phone.
                  </p>
                  <button type="button" className="btn btn--primary" onClick={() => setReloadTick((n) => n + 1)}>
                    <RefreshCw size={16} strokeWidth={2.3} aria-hidden="true" />
                    Try again
                  </button>
                </>
              ) : (
                <>
                  <span className="boot-loader" aria-hidden="true" />
                  <h1 className="boot-title">Compiling the deck…</h1>
                  <p className="boot-copy">Fetching the latest publisher feed snapshot.</p>
                </>
              )}
            </div>
          </div>
          ) : (
            <>
              <div className="app-main" inert={sheetOpen ? true : undefined}>
                  <TopBar
                    edition={edition}
                    location={effectiveLocation}
                    onOpenLocation={() => {
                      setLocateError(null);
                      setSheet({ type: 'location' });
                    }}
                    onOpenAbout={() => setSheet({ type: 'about' })}
                    onHome={handleHome}
                    onRefresh={handleStartFresh}
                  />
                  <WireTicker
                    wireStories={wireStories}
                    snapshot={snapshot}
                    now={now}
                    online={online}
                    stale={stale}
                    onOpen={() => setSheet({ type: 'wire' })}
                  />
                  <Deck
                    playlists={resolved.playlists}
                    channelId={safeChannelId}
                    storyIndex={currentStoryIndex}
                    storyIndices={storyIndices}
                    edition={edition}
                    snapshot={snapshot}
                    now={now}
                    imagesEnabled
                    navDirection={navDirection}
                    keyboardEnabled={!sheetOpen}
                    onNavigate={navigateTo}
                    onOpenStorySheet={(story) => setSheet({ type: 'story', story, channelId: safeChannelId })}
                  />
                  <ChannelRail
                    channelId={safeChannelId}
                    storyNumber={currentStories.length ? currentStoryIndex + 1 : 0}
                    storyCount={currentStories.length}
                    edition={edition}
                    counts={resolved.counts}
                    onOpenChannels={() => setSheet({ type: 'channels' })}
                    onSelectChannel={(id) => handleSelectChannel(id)}
                  />
                  <div className="sr-only" aria-live="polite" aria-atomic="true">
                    {liveAnnouncement}
                  </div>
                </div>

                {sheetsLoaded && (
                  <Suspense fallback={null}>
                    <Sheets
                      sheet={sheet}
                      currentChannelId={safeChannelId}
                      snapshot={snapshot}
                      edition={edition}
                      location={effectiveLocation}
                      resolved={resolved}
                      wireStories={wireStories}
                      now={now}
                      online={online}
                      locating={locating}
                      locateError={locateError}
                      onClose={closeSheet}
                      onUseLocation={() => void handleUseLocation()}
                      onSelectEdition={handleSelectEdition}
                      onSelectChannel={(id) => handleSelectChannel(id, true)}
                      locationNote={locationNote}
                    />
                  </Suspense>
                )}
            </>
          ))}

        <AnimatePresence>
          {showOnboarding && <Onboarding onDismiss={() => setOnboarded(true)} />}
        </AnimatePresence>
      </div>
      <RotateGate />
    </>
  );
}

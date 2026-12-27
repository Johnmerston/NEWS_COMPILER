import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Clock3,
  ExternalLink,
  LoaderCircle,
  MapPin,
  Navigation,
  RefreshCw,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ChannelId, CityInfo, Snapshot, SourceClass, Story } from '../types';
import {
  CHANNELS,
  KIND_LABELS,
  SOURCE_CLASS_LABELS,
  channelDescription,
  channelTitle,
  kickerFor,
  railLabel,
  type ResolvedChannels,
} from '../channels';
import { formatAbsoluteTime, formatRelativeTime, type LocationState } from '../lib/news';
import { SourceBadge } from './StoryCard';

export type SheetState =
  | { type: 'location' }
  | { type: 'channels' }
  | { type: 'wire' }
  | { type: 'about' }
  | { type: 'story'; story: Story; channelId: ChannelId }
  | null;

export interface SheetsProps {
  sheet: SheetState;
  currentChannelId: ChannelId;
  snapshot: Snapshot;
  edition: CityInfo;
  location: LocationState;
  resolved: ResolvedChannels;
  wireStories: Story[];
  now: number;
  online: boolean;
  locating: boolean;
  locateError: string | null;
  locationNote: string | null;
  onClose: () => void;
  onUseLocation: () => void;
  onSelectEdition: (cityId: string) => void;
  onSelectChannel: (channelId: ChannelId) => void;
}

const TRUST_RULES: Array<{ title: string; body: string }> = [
  {
    title: 'Publisher feeds only',
    body: 'No WhatsApp or Instagram forwards, no user-submitted rumours, no scraping full articles. Every card comes from a newsroom’s own RSS/Atom feed.',
  },
  {
    title: 'Attribution on every card',
    body: 'Headlines and excerpts stay as the publisher wrote them. We link out to the original and never ask an AI to rewrite the news.',
  },
  {
    title: 'Corroboration is shown, not assumed',
    body: '“3 sources” means three publishers were matched to the same event. Single-source stories stay labelled single-source. Matching is deliberately conservative.',
  },
  {
    title: 'Translation is labelled',
    body: 'Tamil and other-language copy is machine-translated into English. Story details keep the original headline so you can check the wording.',
  },
  {
    title: 'Breaking is time-boxed',
    body: 'The live wire favours recent hard-news clusters and independent coverage. Social posts never enter it. No push notifications are sent.',
  },
  {
    title: 'No account, no tracking, no feed bubble',
    body: 'The deck is compiled from fixed desks and a place-based blend. Location is used once to choose an edition; coordinates are not stored by this app.',
  },
];

const SOURCE_CLASS_ORDER: SourceClass[] = ['national', 'regional', 'local', 'public', 'specialist'];

const LANG_ATTR: Record<string, string> = {
  Tamil: 'ta',
  Hindi: 'hi',
  Telugu: 'te',
  Malayalam: 'ml',
  Kannada: 'kn',
  Bengali: 'bn',
  Marathi: 'mr',
  Gujarati: 'gu',
  Punjabi: 'pa',
  Urdu: 'ur',
  Odia: 'or',
};

function SheetHeader({
  kicker,
  title,
  onClose,
}: {
  kicker: string;
  title: string;
  onClose: () => void;
}) {
  return (
    <header className="sheet-head">
      <div className="sheet-head-text">
        <p className="sheet-kicker">{kicker}</p>
        <h2 id="sheet-title" className="sheet-title">
          {title}
        </h2>
      </div>
      <button type="button" className="icon-btn sheet-close" aria-label="Close" onClick={onClose} autoFocus>
        <X size={18} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </header>
  );
}

function SheetLayer({
  sheet,
  currentChannelId,
  snapshot,
  edition,
  location,
  resolved,
  wireStories,
  now,
  locating,
  locateError,
  locationNote,
  onClose,
  onUseLocation,
  onSelectEdition,
  onSelectChannel,
}: SheetsProps & { sheet: NonNullable<SheetState> }) {
  const reduceMotion = useReducedMotion() ?? false;
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const previous = document.activeElement;
    restoreFocusRef.current = previous instanceof HTMLElement ? previous : null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const nodes = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0);
      if (nodes.length === 0) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === panel || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const previousEl = restoreFocusRef.current;
      if (previousEl?.isConnected) previousEl.focus({ preventScroll: true });
    };
  }, [onClose]);

  let content: React.ReactNode;
  if (sheet.type === 'story') {
    content = (
      <StorySheetContent
        story={sheet.story}
        channelId={sheet.channelId}
        snapshot={snapshot}
        edition={edition}
        now={now}
        onClose={onClose}
      />
    );
  } else if (sheet.type === 'channels') {
    content = (
      <ChannelsSheetContent
        resolved={resolved}
        edition={edition}
        currentChannelId={currentChannelId}
        onClose={onClose}
        onSelectChannel={onSelectChannel}
      />
    );
  } else if (sheet.type === 'location') {
    content = (
      <LocationSheetContent
        snapshot={snapshot}
        edition={edition}
        location={location}
        locating={locating}
        locateError={locateError}
        locationNote={locationNote}
        onClose={onClose}
        onUseLocation={onUseLocation}
        onSelectEdition={onSelectEdition}
      />
    );
  } else if (sheet.type === 'wire') {
    content = <WireSheetContent wireStories={wireStories} snapshot={snapshot} now={now} onClose={onClose} />;
  } else {
    content = <AboutSheetContent snapshot={snapshot} now={now} onClose={onClose} />;
  }

  return (
    <motion.div
      className="sheet-layer"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <motion.div
        ref={panelRef}
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
        initial={reduceMotion ? false : { y: '100%' }}
        animate={{ y: 0 }}
        exit={reduceMotion ? undefined : { y: '100%' }}
        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 40, mass: 0.9 }}
      >
        {content}
      </motion.div>
    </motion.div>
  );
}

export function Sheets(props: SheetsProps) {
  const { sheet } = props;
  const key = sheet ? (sheet.type === 'story' ? `story:${sheet.story.id}` : sheet.type) : 'none';
  return (
    <AnimatePresence>
      {sheet && <SheetLayer key={key} {...props} sheet={sheet} />}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* Story provenance                                                            */
/* -------------------------------------------------------------------------- */

function StorySheetContent({
  story,
  channelId,
  snapshot,
  edition,
  now,
  onClose,
}: {
  story: Story;
  channelId: ChannelId;
  snapshot: Snapshot;
  edition: CityInfo;
  now: number;
  onClose: () => void;
}) {
  const [shareNote, setShareNote] = useState<string | null>(null);
  const source = snapshot.sources.find((s) => s.id === story.sourceId);
  const sourceName = source?.name ?? 'Original source';
  const kicker = kickerFor(channelId, story, edition);
  const publishedRel = formatRelativeTime(story.publishedAt, now);
  const updatedRel = story.updatedAt ? formatRelativeTime(story.updatedAt, now) : null;

  const handleShare = async () => {
    const shareData = {
      title: story.title,
      text: `${story.title} — ${sourceName}`,
      url: story.url,
    };
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(shareData);
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(story.url);
        setShareNote('Source link copied');
      } else {
        setShareNote('Sharing is not available in this browser.');
      }
    } catch (error) {
      if ((error as DOMException | undefined)?.name === 'AbortError') return;
      try {
        await navigator.clipboard?.writeText(story.url);
        setShareNote('Source link copied');
      } catch {
        setShareNote('Could not share automatically.');
      }
    }
  };

  const timeline = [
    {
      sourceId: story.sourceId,
      title: story.title,
      url: story.url,
      publishedAt: story.publishedAt,
      lead: true,
    },
    ...story.related.map((r) => ({ ...r, lead: false })),
  ];

  return (
    <>
      <SheetHeader kicker="STORY PROVENANCE" title="Source & coverage" onClose={onClose} />
      <div className="sheet-body">
        <p className="sheet-section-label">{kicker}</p>
        <h3 className="sheet-headline">{story.title}</h3>

        <div className="sheet-pills">
          {story.breaking && (
            <span className="chip chip--breaking">
              <span className="pulse-dot" aria-hidden="true" />
              Breaking
            </span>
          )}
          {!story.breaking && story.developing && (
            <span className="chip chip--developing">
              <span className="pulse-dot pulse-dot--soft" aria-hidden="true" />
              Developing
            </span>
          )}
          {story.kind !== 'report' && <span className="chip">{KIND_LABELS[story.kind] ?? story.kind}</span>}
          {story.clusterSize > 1 && (
            <span className="chip">
              {story.clusterSize} publishers matched
            </span>
          )}
          {story.translatedFrom && (
            <span className="chip">
              <span className="translate-glyph" aria-hidden="true">
                அ→A
              </span>
              Machine-translated from {story.translatedFrom}
            </span>
          )}
        </div>

        {story.translatedFrom && story.originalTitle && (
          <section className="original-block" lang={LANG_ATTR[story.translatedFrom] ?? 'und'}>
            <p className="sheet-label">Original headline · {story.translatedFrom}</p>
            <p className="original-title">{story.originalTitle}</p>
            <p className="translation-note">
              The card shows a machine translation. The original wording is preserved here so you can check it against
              the source.
            </p>
          </section>
        )}

        <section className="provenance-card" aria-label="Publisher">
          <div className="provenance-top">
            <SourceBadge source={source} />
            <div className="provenance-name">
              <strong>{sourceName}</strong>
              <span>{source ? SOURCE_CLASS_LABELS[source.sourceClass] : 'Publisher'}</span>
            </div>
          </div>
          {source && <p className="provenance-desc">{source.description}</p>}
          {source && <p className="provenance-owner">Owned by {source.ownership}</p>}
          <a className="btn btn--paper btn--full" href={story.url} target="_blank" rel="noopener noreferrer">
            Open at {sourceName}
            <ArrowUpRight size={16} strokeWidth={2.4} aria-hidden="true" />
          </a>
        </section>

        <dl className="meta-grid">
          <div>
            <dt>Published</dt>
            <dd>
              {publishedRel || 'Recently'}
              <span>{formatAbsoluteTime(story.publishedAt)}</span>
            </dd>
          </div>
          {story.updatedAt && (
            <div>
              <dt>Updated</dt>
              <dd>
                {updatedRel}
                <span>{formatAbsoluteTime(story.updatedAt)}</span>
              </dd>
            </div>
          )}
          {story.author && (
            <div>
              <dt>Byline</dt>
              <dd>{story.author}</dd>
            </div>
          )}
          <div>
            <dt>Section</dt>
            <dd>{railLabel(channelId, edition)}</dd>
          </div>
        </dl>

        <section className="sheet-section" aria-label="Coverage timeline">
          <div className="section-heading-row">
            <h3 className="sheet-h3">Coverage timeline</h3>
            <span className="sheet-count">
              {story.clusterSize} {story.clusterSize === 1 ? 'publisher' : 'publishers'}
            </span>
          </div>
          {story.clusterSize === 1 ? (
            <p className="sheet-note">
              Only one publisher in this snapshot is matched to this story. Headlines are clustered conservatively;
              different wording can keep coverage separate.
            </p>
          ) : (
            <p className="sheet-note">
              These publishers covered the same event in this snapshot. Matching uses headline similarity and a 36-hour
              window — it is a reading aid, not an endorsement.
            </p>
          )}
          <ol className="timeline">
            {timeline.map((item, index) => {
              const itemSource = snapshot.sources.find((s) => s.id === item.sourceId);
              return (
                <li key={`${item.sourceId}-${index}`} className={`timeline-item ${item.lead ? 'is-lead' : ''}`}>
                  <span className="timeline-marker" aria-hidden="true" />
                  <div className="timeline-content">
                    <div className="timeline-meta">
                      <span className="timeline-source">
                        <SourceBadge source={itemSource} />
                        {itemSource?.name ?? item.sourceId}
                      </span>
                      <span className="timeline-time">
                        {formatRelativeTime(item.publishedAt, now) || 'Recently'}
                        {item.lead ? ' · card source' : ''}
                      </span>
                    </div>
                    <a
                      className="timeline-title"
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {item.title}
                    </a>
                  </div>
                </li>
              );
            })}
          </ol>
          {story.clusterSize > story.related.length + 1 && (
            <p className="sheet-note">
              Showing {story.related.length + 1} of {story.clusterSize} matched publishers. The rest are in the same
              cluster but not listed here.
            </p>
          )}
        </section>

        <section className="why-block">
          <h3 className="sheet-h3">Why this story is here</h3>
          <p>
            Filed under <strong>{channelTitle(channelId, edition)}</strong> from {sourceName}’s feed. The compiler ranks
            by freshness, place relevance, source diversity and corroboration. No AI summary was written for this card.
          </p>
          {story.image && (
            <p className="why-fine">Image via {story.imageCredit ?? sourceName}. Feeds without a usable image fall back to a designed text card.</p>
          )}
        </section>

        <div className="sheet-actions">
          <button type="button" className="btn btn--ghost" onClick={handleShare}>
            <Share2 size={15} strokeWidth={2.3} aria-hidden="true" />
            Share source link
          </button>
          <a className="btn btn--ghost" href={story.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={15} strokeWidth={2.3} aria-hidden="true" />
            Open original
          </a>
        </div>
        {shareNote && (
          <p className="sheet-note share-note" role="status">
            {shareNote}
          </p>
        )}
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Channels                                                                    */
/* -------------------------------------------------------------------------- */

function ChannelsSheetContent({
  resolved,
  edition,
  currentChannelId,
  onClose,
  onSelectChannel,
}: {
  resolved: ResolvedChannels;
  edition: CityInfo;
  currentChannelId: ChannelId | null;
  onClose: () => void;
  onSelectChannel: (channelId: ChannelId) => void;
}) {
  return (
    <>
      <SheetHeader kicker="SECTIONS" title="Channels" onClose={onClose} />
      <div className="sheet-body">
        <p className="sheet-intro">
          Swipe up or down on the deck to move between sections. Tap one to jump.
          <span className="sheet-hint">↑ next section · ↓ previous</span>
        </p>
        <ol className="channel-list">
          {CHANNELS.map((channel, index) => {
            const count = resolved.counts[channel.id] ?? 0;
            const active = currentChannelId === channel.id;
            return (
              <li key={channel.id}>
                <button
                  type="button"
                  className={`channel-row ${active ? 'is-active' : ''}`}
                  onClick={() => onSelectChannel(channel.id)}
                  aria-label={`${channelTitle(channel.id, edition)}, ${count} stories`}
                >
                  <span className="channel-row-num" aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="channel-row-accent" style={{ backgroundColor: channel.accent }} aria-hidden="true" />
                  <span className="channel-row-text">
                    <span className="channel-row-title">
                      {channelTitle(channel.id, edition)}
                      <span className="channel-row-count">{count}</span>
                      {active && (
                        <Check className="channel-row-check" size={15} strokeWidth={2.8} aria-hidden="true" />
                      )}
                    </span>
                    <span className="channel-row-desc">{channelDescription(channel.id, edition)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Location & editions                                                         */
/* -------------------------------------------------------------------------- */

function LocationSheetContent({
  snapshot,
  edition,
  location,
  locating,
  locateError,
  locationNote,
  onClose,
  onUseLocation,
  onSelectEdition,
}: {
  snapshot: Snapshot;
  edition: CityInfo;
  location: LocationState;
  locating: boolean;
  locateError: string | null;
  locationNote: string | null;
  onClose: () => void;
  onUseLocation: () => void;
  onSelectEdition: (cityId: string) => void;
}) {
  const state = location;
  const detected = [state.detectedCity, state.detectedState].filter(Boolean).join(', ');
  const sourceLabel =
    state.source === 'gps'
      ? state.matched
        ? `Matched from GPS${detected ? ` · ${detected}` : ''}`
        : state.nearestFallback
          ? `Nearest supported edition from GPS${detected ? ` · ${detected}` : ''}${state.distanceKm ? ` (~${state.distanceKm} km)` : ''}`
          : `GPS${detected ? ` · ${detected}` : ''} — no dedicated city edition`
      : state.source === 'manual'
        ? 'Chosen manually'
        : 'Default launch edition';

  const groups = snapshot.states
    .map((s) => ({ state: s, cities: snapshot.cities.filter((c) => c.stateId === s.id) }))
    .filter((g) => g.cities.length > 0);

  return (
    <>
      <SheetHeader kicker="YOUR EDITION" title="Location" onClose={onClose} />
      <div className="sheet-body">
        <div className="current-edition">
          <span className="current-edition-icon" aria-hidden="true">
            <MapPin size={18} strokeWidth={2.3} />
          </span>
          <div>
            <p className="current-edition-name">
              {edition.name}, <span>{edition.stateName}</span>
            </p>
            <p className="current-edition-source">{sourceLabel}</p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn--primary btn--full location-btn"
          onClick={onUseLocation}
          disabled={locating}
        >
          {locating ? (
            <LoaderCircle size={17} className="spin" aria-hidden="true" />
          ) : (
            <Navigation size={16} strokeWidth={2.4} aria-hidden="true" />
          )}
          {locating ? 'Finding your city…' : 'Use my location'}
        </button>
        {locationNote && (
          <p className="sheet-alert sheet-alert--info" role="status">
            <AlertCircle size={15} strokeWidth={2.3} aria-hidden="true" />
            <span>{locationNote}</span>
          </p>
        )}
        {locateError && (
          <p className="sheet-alert" role="alert">
            <AlertCircle size={15} strokeWidth={2.3} aria-hidden="true" />
            <span>{locateError}</span>
          </p>
        )}
        <p className="privacy-note">
          Location is requested only when you tap the button. Your phone’s coordinates are sent to a reverse-geocoding
          service to identify the city; this app stores only the chosen edition, not your coordinates.
        </p>

        <div className="sheet-divider" role="separator">
          <span>or pick an edition</span>
        </div>

        <div className="edition-groups">
          {groups.map(({ state: st, cities }) => (
            <section key={st.id} className="edition-group" aria-label={st.name}>
              <h3 className="edition-state">{st.name}</h3>
              <div className="edition-grid">
                {cities.map((city) => {
                  const active = city.id === edition.id;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      className={`edition-chip ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => onSelectEdition(city.id)}
                    >
                      <span>{city.name}</span>
                      {active && <Check size={14} strokeWidth={2.8} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
        <p className="sheet-note edition-note">
          City editions are available where the compiler has a dedicated local or city feed. If GPS finds a place with
          no edition yet, the deck stays on Coimbatore and tells you so.
        </p>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Live wire                                                                   */
/* -------------------------------------------------------------------------- */

function WireSheetContent({
  wireStories,
  snapshot,
  now,
  onClose,
}: {
  wireStories: Story[];
  snapshot: Snapshot;
  now: number;
  onClose: () => void;
}) {
  const sourceById = new Map(snapshot.sources.map((s) => [s.id, s]));
  const latest = wireStories.length ? formatRelativeTime(snapshot.generatedAt, now) : null;
  return (
    <>
      <SheetHeader kicker="TOP OF THE TICKER" title="Live wire" onClose={onClose} />
      <div className="sheet-body">
        <p className="sheet-intro">
          Recent hard-news signals from the latest snapshot{latest ? `, compiled ${latest}` : ''}. Each headline opens
          the publisher’s own report.
        </p>
        {wireStories.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">The wire is quiet in this snapshot.</p>
            <p>No recent hard-news items passed the wire rules. Swipe through For You for the latest stories.</p>
          </div>
        ) : (
          <ol className="wire-list">
            {wireStories.map((story) => {
              const source = sourceById.get(story.sourceId);
              return (
                <li key={story.id}>
                  <a
                    className="wire-row"
                    href={story.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${story.breaking ? 'Breaking. ' : ''}${story.title}. ${source?.name ?? 'Source'}, ${formatRelativeTime(story.publishedAt, now)}. Opens the publisher in a new tab.`}
                  >
                    <span className="wire-row-meta">
                      <SourceBadge source={source} />
                      <span className="wire-row-source">{source?.name ?? 'Source'}</span>
                      <span className="wire-row-time">{formatRelativeTime(story.publishedAt, now)}</span>
                      {story.breaking && (
                        <span className="chip chip--breaking wire-row-chip">
                          <span className="pulse-dot" aria-hidden="true" />
                          Breaking
                        </span>
                      )}
                      {!story.breaking && story.developing && (
                        <span className="chip wire-row-chip">
                          <span className="pulse-dot pulse-dot--soft" aria-hidden="true" />
                          Developing
                        </span>
                      )}
                      <ArrowUpRight className="wire-row-arrow" size={16} strokeWidth={2.3} aria-hidden="true" />
                    </span>
                    <span className="wire-row-title">{story.title}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        )}
        <p className="sheet-note">
          “Breaking” marks a recent hard-news cluster with at least two matched publishers. Other wire items are recent
          reporting worth knowing about. The wire is rebuilt with each compiler run; nothing is pushed to your phone.
        </p>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* About & sources                                                             */
/* -------------------------------------------------------------------------- */

function AboutSheetContent({
  snapshot,
  now,
  onClose,
}: {
  snapshot: Snapshot;
  now: number;
  onClose: () => void;
}) {
  const { summary } = snapshot;
  const compiledRel = formatRelativeTime(snapshot.generatedAt, now);
  const compiledAbs = formatAbsoluteTime(snapshot.generatedAt);
  const healthBySource = new Map<string, { ok: number; total: number }>();
  for (const feed of snapshot.feedHealth) {
    const entry = healthBySource.get(feed.sourceId) ?? { ok: 0, total: 0 };
    entry.total += 1;
    if (feed.ok) entry.ok += 1;
    healthBySource.set(feed.sourceId, entry);
  }
  const failedFeeds = snapshot.feedHealth.filter((f) => !f.ok);
  const sourceById = new Map(snapshot.sources.map((s) => [s.id, s.name]));
  const sourceId = 'news-compiler-source-note';

  return (
    <>
      <SheetHeader kicker="ABOUT" title="How this is compiled" onClose={onClose} />
      <div className="sheet-body">
        <p className="sheet-intro about-lede">
          A one-screen news deck compiled from newsroom feeds. No forwards, no doomscroll, no AI-written spin. Built for
          Coimbatore first; it follows you to other city editions when it can.
        </p>

        <section className="stat-grid" aria-label="Snapshot statistics">
          <div className="stat-tile">
            <span className="stat-value">
              {summary.feedsOk}
              <small>/{summary.feedsTotal}</small>
            </span>
            <span className="stat-label">feeds responded</span>
          </div>
          <div className="stat-tile">
            <span className="stat-value">{summary.stories}</span>
            <span className="stat-label">stories in snapshot</span>
          </div>
          <div className="stat-tile">
            <span className="stat-value">{summary.clusters}</span>
            <span className="stat-label">multi-source clusters</span>
          </div>
          <div className="stat-tile">
            <span className="stat-value">{summary.translated}</span>
            <span className="stat-label">translated stories</span>
          </div>
        </section>

        <div className="compiled-row">
          <span className={`compiled-dot ${compiledRel.includes('just now') || /^[0-9]+m/.test(compiledRel) ? 'is-fresh' : 'is-aged'}`} aria-hidden="true" />
          <div>
            <p className="compiled-title">Snapshot compiled {compiledRel || 'recently'}</p>
            <p className="compiled-sub">{compiledAbs} · rebuilt in the cloud about every 15 minutes</p>
          </div>
        </div>
        <div className="about-actions">
          <button type="button" className="btn btn--ghost" onClick={() => window.location.reload()}>
            <RefreshCw size={14} strokeWidth={2.3} aria-hidden="true" />
            Reload app
          </button>
          <a
            className="btn btn--ghost"
            href="https://github.com/Johnmerston/NEWS_COMPILER"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={14} strokeWidth={2.3} aria-hidden="true" />
            Source code
          </a>
        </div>
        <p className="sheet-note">
          Scheduled rebuilds can be delayed by GitHub. The ticker label changes to STALE when the snapshot is more than
          90 minutes old, and SAVED when you are offline. Reloading fetches the newest published snapshot.
        </p>

        <section className="sheet-section" aria-label="Trust rules">
          <h3 className="sheet-h3">
            <ShieldCheck size={16} strokeWidth={2.3} aria-hidden="true" />
            Trust rules
          </h3>
          <ol className="rules-list">
            {TRUST_RULES.map((rule, index) => (
              <li key={rule.title}>
                <span className="rule-num" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <strong>{rule.title}</strong>
                  <p>{rule.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {failedFeeds.length > 0 && (
          <section className="sheet-section" aria-label="Feed issues">
            <h3 className="sheet-h3">
              <AlertCircle size={16} strokeWidth={2.3} aria-hidden="true" />
              Feeds that did not respond in this compile
            </h3>
            <ul className="issue-list">
              {failedFeeds.map((feed, index) => (
                <li key={`${feed.sourceId}-${feed.label}-${index}`}>
                  <strong>{sourceById.get(feed.sourceId) ?? feed.sourceId}</strong> · {feed.label}
                  <span>{feed.error ?? 'No response'}</span>
                </li>
              ))}
            </ul>
            <p className="sheet-note">
              One failed feed does not take the deck down. The remaining publishers still compile, and the next run
              tries again.
            </p>
          </section>
        )}

        <section className="sheet-section" aria-label="Publishers">
          <div className="section-heading-row">
            <h3 className="sheet-h3">Publishers in this compiler</h3>
            <span className="sheet-count">{snapshot.sources.length} sources</span>
          </div>
          <p className="sheet-note">
            A deliberately small registry of established newsrooms. Local bureaus, regional language desks,
            national dailies, public broadcasters and specialist desks all pass through the same feed pipeline.
          </p>
          {SOURCE_CLASS_ORDER.map((sourceClass) => {
            const list = snapshot.sources.filter((s) => s.sourceClass === sourceClass);
            if (list.length === 0) return null;
            return (
              <div key={sourceClass} className="source-group">
                <h4 className="source-group-title">{SOURCE_CLASS_LABELS[sourceClass]}</h4>
                <ul className="source-list">
                  {list.map((source) => {
                    const health = healthBySource.get(source.id) ?? { ok: 0, total: 0 };
                    const allOk = health.total > 0 && health.ok === health.total;
                    return (
                      <li key={source.id} className="source-card" id={source.id === 'the-hindu' ? sourceId : undefined}>
                        <div className="source-card-head">
                          <SourceBadge source={source} />
                          <div className="source-card-name">
                            <strong>{source.name}</strong>
                            <span>
                              {health.ok}/{health.total} feeds responding
                            </span>
                          </div>
                          <span className={`feed-pill ${allOk ? 'is-ok' : 'is-partial'}`}>
                            {allOk ? 'OK' : health.ok === 0 ? 'DOWN' : 'PARTIAL'}
                          </span>
                        </div>
                        <p className="source-card-desc">{source.description}</p>
                        <p className="source-card-owner">{source.ownership}</p>
                        <a
                          className="source-card-link"
                          href={source.homepage}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Visit {source.name}
                          <ArrowUpRight size={13} strokeWidth={2.4} aria-hidden="true" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>

        <section className="sheet-section fine-print" aria-label="Limits and privacy">
          <h3 className="sheet-h3">
            <Clock3 size={16} strokeWidth={2.3} aria-hidden="true" />
            Limits & privacy
          </h3>
          <p>
            News Compiler is an independent reader built on publishers’ public feeds. It is not affiliated with any
            publisher; headlines, excerpts and images remain theirs, and links send you to their sites. Some feeds omit
            images or excerpts, and some stories are paywalled.
          </p>
          <p>
            Translation uses a machine-translation service and can be imperfect, especially for headlines. No account,
            analytics or advertising is included. Local preferences stay in this browser. No push notifications are
            requested or sent.
          </p>
          <p>
            On iPhone, the full-screen status-bar handling changed on 27 Dec 2026. If you added the Home Screen icon
            before then and the top edge looks blurred or the bottom sits short, remove the icon and add it again to let
            iOS capture the new mode.
          </p>
          <p className="version-line">Snapshot format v{snapshot.version} · {summary.rawItems} fresh items compiled</p>
        </section>
      </div>
    </>
  );
}

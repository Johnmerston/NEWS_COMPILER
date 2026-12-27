import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowUpRight, Info } from 'lucide-react';
import type { ChannelId, CityInfo, Snapshot, SourceInfo, Story } from '../types';
import {
  CHANNELS,
  KIND_LABELS,
  channelAccent,
  channelTitle,
  kickerFor,
  railLabel,
} from '../channels';
import { formatRelativeTime, sourceInitials } from '../lib/news';
import { STORY_PALETTES } from '../palettes';

export interface StoryCardProps {
  story: Story;
  channelId: ChannelId;
  edition: CityInfo;
  snapshot: Snapshot;
  now: number;
  /** False while onboarding covers the deck; hero images wait until dismissed. */
  imagesEnabled?: boolean;
  /** False for transition ghosts: no focusable elements, no entrance animation. */
  interactive?: boolean;
  animate?: boolean;
  onOpenStory?: (story: Story) => void;
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function titleSizeClass(title: string): 'short' | 'medium' | 'long' {
  if (title.length <= 52) return 'short';
  if (title.length <= 94) return 'medium';
  return 'long';
}

function timeLabel(story: Story, now: number): string {
  const published = Date.parse(story.publishedAt);
  const updated = story.updatedAt ? Date.parse(story.updatedAt) : NaN;
  if (Number.isFinite(updated) && updated > published + 5 * 60 * 1000) {
    return `Updated ${formatRelativeTime(story.updatedAt as string, now)}`;
  }
  return formatRelativeTime(story.publishedAt, now) || 'Recently';
}

const LOGO_BASE = `${import.meta.env.BASE_URL}logos/`;

function SourceMark({ source, size = 'md' }: { source?: SourceInfo; size?: 'sm' | 'md' }) {
  const [logoFailed, setLogoFailed] = useState(false);
  useEffect(() => {
    setLogoFailed(false);
  }, [source?.id]);

  const baseClass = `source-mark source-mark--${size}`;

  if (source && !logoFailed) {
    return (
      <span className={`${baseClass} has-logo`} aria-hidden="true">
        <img
          className="source-logo"
          src={`${LOGO_BASE}${source.id}.webp`}
          alt=""
          width={128}
          height={128}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setLogoFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`${baseClass} is-initials`}
      style={{ backgroundColor: source?.color ?? '#b3261e' }}
      aria-hidden="true"
    >
      {sourceInitials(source?.name ?? '?')}
    </span>
  );
}

export function SourceBadge({ source }: { source?: SourceInfo }) {
  return <SourceMark source={source} size="sm" />;
}

export function StoryCard({
  story,
  channelId,
  edition,
  snapshot,
  now,
  imagesEnabled = true,
  interactive = true,
  animate = true,
  onOpenStory,
}: StoryCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => {
    setImageFailed(false);
  }, [story.id]);

  const source = snapshot.sources.find((s) => s.id === story.sourceId);
  const sourceName = source?.name ?? 'Original source';
  const channelIndex = CHANNELS.findIndex((c) => c.id === channelId);
  const accent = channelAccent(channelId);
  const kicker = kickerFor(channelId, story, edition);
  const palette = STORY_PALETTES[hashString(story.id) % STORY_PALETTES.length] ?? STORY_PALETTES[0]!;
  const showImage = Boolean(story.image) && !imageFailed && imagesEnabled;
  const sizeClass = titleSizeClass(story.title);
  const time = timeLabel(story, now);
  const animClass = animate ? 'reveal' : 'no-anim';
  const openStory = () => onOpenStory?.(story);
  const styleVars = {
    '--pal-1': palette[0],
    '--pal-2': palette[1],
    '--pal-3': palette[2],
    '--accent': accent,
  } as CSSProperties;
  const delay = (ms: number) => ({ '--delay': `${ms}ms` }) as CSSProperties;

  const statusChip =
    story.breaking ? (
      <span className="chip chip--breaking">
        <span className="pulse-dot" aria-hidden="true" />
        Breaking
      </span>
    ) : story.developing ? (
      <span className="chip chip--developing">
        <span className="pulse-dot pulse-dot--soft" aria-hidden="true" />
        Developing
      </span>
    ) : null;

  const kindChip =
    story.kind !== 'report' ? <span className="chip">{KIND_LABELS[story.kind] ?? story.kind}</span> : null;

  const clusterLabel = `${story.clusterSize} sources`;
  const clusterContent = (
    <>
      <span className="source-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {clusterLabel}
    </>
  );

  const translatedChipContent = (
    <>
      <span className="translate-glyph" aria-hidden="true">
        அ→A
      </span>
      Translated from {story.translatedFrom}
    </>
  );

  const chips: ReactNode[] = [];
  if (statusChip) chips.push(<span key="status">{statusChip}</span>);
  if (kindChip) chips.push(<span key="kind">{kindChip}</span>);
  if (story.clusterSize > 1) {
    chips.push(
      interactive ? (
        <button key="cluster" type="button" className="chip chip--action" onClick={openStory}>
          {clusterContent}
        </button>
      ) : (
        <span key="cluster" className="chip">
          {clusterContent}
        </span>
      ),
    );
  }
  if (story.translatedFrom) {
    chips.push(
      interactive ? (
        <button
          key="translated"
          type="button"
          className="chip chip--action"
          onClick={openStory}
          aria-label={`Translated from ${story.translatedFrom}. Open story details to see the original headline.`}
        >
          {translatedChipContent}
        </button>
      ) : (
        <span key="translated" className="chip">
          {translatedChipContent}
        </span>
      ),
    );
  }

  const sourceInfo = (
    <>
      <SourceMark source={source} />
      <span className="source-text">
        <span className="source-name">{sourceName}</span>
        <span className="source-time">{time}</span>
      </span>
      <span className="source-cta">
        <span className="source-cta-label">Read at source</span>
        <ArrowUpRight size={15} strokeWidth={2.4} aria-hidden="true" />
      </span>
    </>
  );

  return (
    <article
      className={`story-card ${showImage ? 'has-image' : 'no-image'} ${animClass}`}
      style={styleVars}
      aria-label={`${kicker}: ${story.title}. ${sourceName}, ${time}.`}
      aria-hidden={interactive ? undefined : true}
    >
      {showImage ? (
        <>
          <img
            className="card-image"
            src={story.image}
            alt=""
            width={1200}
            height={800}
            draggable={false}
            decoding="async"
            loading="eager"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
          />
          <div className="card-scrim" aria-hidden="true" />
          <div className="card-grain" aria-hidden="true" />
        </>
      ) : (
        <div className="card-fallback" aria-hidden="true">
          <span className="fallback-orb" />
          <span className="fallback-index">{String(channelIndex + 1).padStart(2, '0')}</span>
          <span className="fallback-lines" />
          <span className="fallback-grain" />
        </div>
      )}

      <div className="card-content">
        <div className="card-top">
          <span className="card-kicker">
            <span className="kicker-dot" aria-hidden="true" />
            <span>{kicker}</span>
          </span>
          {interactive ? (
            <button
              type="button"
              className="card-info"
              aria-label="Story details, sources and original headline"
              onClick={openStory}
            >
              <Info size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : (
            <span className="card-info" aria-hidden="true">
              <Info size={16} strokeWidth={2.2} />
            </span>
          )}
        </div>

        <div className="card-body">
          {chips.length > 0 && (
            <div className={`chips ${animClass}`} style={delay(20)}>
              {chips}
            </div>
          )}

          <h1
            className={`headline headline--${sizeClass} ${animClass}`}
            style={delay(70)}
          >
            {story.title}
          </h1>

          {story.excerpt && (
            <p className={`excerpt ${animClass}`} style={delay(140)}>
              {story.excerpt}
            </p>
          )}

          {story.author && (
            <p className={`byline ${animClass}`} style={delay(180)}>
              By {story.author}
            </p>
          )}

          {interactive ? (
            <a
              className={`source-row ${animClass}`}
              style={delay(210)}
              href={story.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Read the full story at ${sourceName}. Opens the original source in a new tab.`}
            >
              {sourceInfo}
            </a>
          ) : (
            <div className={`source-row ${animClass}`}>{sourceInfo}</div>
          )}
        </div>
      </div>
    </article>
  );
}

export interface EmptyCardProps {
  channelId: ChannelId;
  edition: CityInfo;
  animate?: boolean;
}

export function EmptyStoryCard({ channelId, edition, animate = true }: EmptyCardProps) {
  const channelIndex = CHANNELS.findIndex((c) => c.id === channelId);
  const label = railLabel(channelId, edition);
  const styleVars = {
    '--pal-1': '#b09a84',
    '--pal-2': '#2c241e',
    '--pal-3': '#0c0907',
    '--accent': channelAccent(channelId),
  } as CSSProperties;
  return (
    <article className={`story-card no-image empty-card ${animate ? 'reveal' : 'no-anim'}`} style={styleVars}>
      <div className="card-fallback" aria-hidden="true">
        <span className="fallback-orb" />
        <span className="fallback-index">{String(channelIndex + 1).padStart(2, '0')}</span>
        <span className="fallback-lines" />
        <span className="fallback-grain" />
      </div>
      <div className="card-content">
        <div className="card-top">
          <span className="card-kicker">
            <span className="kicker-dot" aria-hidden="true" />
            <span>{channelTitle(channelId, edition)}</span>
          </span>
        </div>
        <div className="card-body">
          <p className="empty-eyebrow">ALL CAUGHT UP</p>
          <h1 className="headline headline--medium">Nothing new in {label} in this snapshot.</h1>
          <p className="empty-copy">
            This section has no fresh stories right now. Swipe up for the next channel, or down to go back.
          </p>
        </div>
      </div>
    </article>
  );
}

import type { CSSProperties } from 'react';
import type { Snapshot, Story } from '../types';

interface WireTickerProps {
  wireStories: Story[];
  snapshot: Snapshot;
  now: number;
  online: boolean;
  stale: boolean;
  onOpen: () => void;
}

interface TickerLine {
  key: string;
  text: string;
  breaking: boolean;
}

function buildLines(wireStories: Story[], snapshot: Snapshot): TickerLine[] {
  const sourceNames = new Map(snapshot.sources.map((s) => [s.id, s.name]));
  return wireStories.slice(0, 7).map((story) => ({
    key: story.id,
    breaking: story.breaking,
    text: `${story.breaking ? 'Breaking · ' : ''}${story.title} — ${sourceNames.get(story.sourceId) ?? 'Source'}`,
  }));
}

function TickerSet({ lines, duplicate = false }: { lines: TickerLine[]; duplicate?: boolean }) {
  return (
    <span className="ticker-set" aria-hidden={duplicate ? 'true' : undefined}>
      {lines.map((line) => (
        <span className={`ticker-item ${line.breaking ? 'is-breaking' : ''}`} key={line.key}>
          <span className="ticker-text">{line.text}</span>
          <span className="ticker-sep" aria-hidden="true">
            ◆
          </span>
        </span>
      ))}
    </span>
  );
}

export function WireTicker({ wireStories, snapshot, now, online, stale, onOpen }: WireTickerProps) {
  const lines = buildLines(wireStories, snapshot);
  const mode = !online ? 'saved' : stale ? 'stale' : 'live';
  const label = mode === 'saved' ? 'SAVED' : mode === 'stale' ? 'STALE' : 'LIVE';
  const totalChars = lines.reduce((sum, line) => sum + line.text.length, 0);
  const duration = Math.max(32, Math.min(90, totalChars / 8.5));
  const trackStyle = { '--ticker-duration': `${duration}s` } as CSSProperties;
  const newest = wireStories[0] ? Date.parse(wireStories[0].publishedAt) : NaN;
  const wireAgeMin = Number.isFinite(newest) ? Math.max(0, Math.round((now - newest) / 60000)) : null;

  return (
    <button
      type="button"
      className={`wire wire--${mode}`}
      onClick={onOpen}
      aria-label={
        lines.length
          ? `${label} wire. ${lines.length} headlines. Latest item ${wireAgeMin ?? 0} minutes old. Open the live wire.`
          : 'Live wire is quiet. Open the live wire.'
      }
    >
      <span className="wire-label">
        <span className="wire-dot" aria-hidden="true" />
        <span>{label}</span>
      </span>
      <span className="wire-window">
        {lines.length > 0 ? (
          <span className="ticker-track" style={trackStyle}>
            <TickerSet lines={lines} />
            <span className="ticker-dup">
              <TickerSet lines={lines} duplicate />
            </span>
          </span>
        ) : (
          <span className="ticker-empty">The wire is quiet — swipe through For You for the latest.</span>
        )}
      </span>
    </button>
  );
}

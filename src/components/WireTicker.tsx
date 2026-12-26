import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useReducedMotion } from 'motion/react';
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

function TickerItems({ lines }: { lines: TickerLine[] }) {
  return (
    <>
      {lines.map((line) => (
        <span className={`ticker-item ${line.breaking ? 'is-breaking' : ''}`} key={line.key}>
          <span className="ticker-text">{line.text}</span>
          <span className="ticker-sep" aria-hidden="true">
            ◆
          </span>
        </span>
      ))}
    </>
  );
}

export function WireTicker({ wireStories, snapshot, now, online, stale, onOpen }: WireTickerProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const lines = useMemo(() => buildLines(wireStories, snapshot), [wireStories, snapshot]);
  const linesKey = lines.map((line) => line.key).join('|');

  const trackRef = useRef<HTMLSpanElement>(null);
  const firstSetRef = useRef<HTMLSpanElement>(null);
  const offsetRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [linesKey]);

  // Normal motion: a requestAnimationFrame marquee. Driving the transform from
  // JS (instead of a CSS animation on a flex child) is reliable in iOS Safari
  // and standalone web apps, and doesn't pause on sticky :hover states.
  useEffect(() => {
    if (reduceMotion || lines.length === 0) return;
    const track = trackRef.current;
    const firstSet = firstSetRef.current;
    if (!track || !firstSet) return;

    let raf = 0;
    let last = 0;
    let setWidth = 0;
    offsetRef.current = 0;
    track.style.transform = 'translate3d(0, 0, 0)';

    const measure = () => {
      setWidth = firstSet.getBoundingClientRect().width;
    };
    measure();

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(firstSet);
    }
    window.addEventListener('resize', measure);

    const SPEED_PX_PER_SECOND = 38;
    const tick = (stamp: number) => {
      if (!last) last = stamp;
      const delta = Math.min(64, Math.max(0, stamp - last));
      last = stamp;
      if (setWidth > 0) {
        offsetRef.current = (offsetRef.current + (SPEED_PX_PER_SECOND * delta) / 1000) % setWidth;
        track.style.transform = `translate3d(${(-offsetRef.current).toFixed(2)}px, 0, 0)`;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [reduceMotion, linesKey, lines.length]);

  // Reduced motion: no continuous scroll, but the wire still advances through
  // headlines one at a time instead of sitting frozen on the first item.
  useEffect(() => {
    if (!reduceMotion || lines.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % lines.length);
    }, 5200);
    return () => window.clearInterval(interval);
  }, [reduceMotion, lines.length, linesKey]);

  const mode = !online ? 'saved' : stale ? 'stale' : 'live';
  const label = mode === 'saved' ? 'SAVED' : mode === 'stale' ? 'STALE' : 'LIVE';
  const newest = wireStories[0] ? Date.parse(wireStories[0].publishedAt) : NaN;
  const wireAgeMin = Number.isFinite(newest) ? Math.max(0, Math.round((now - newest) / 60000)) : null;
  const activeLine = lines[Math.min(activeIndex, Math.max(0, lines.length - 1))];

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <div
      className={`wire wire--${mode}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={handleKeyDown}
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
      <span className="wire-window" aria-hidden={lines.length > 0 ? 'true' : undefined}>
        {lines.length === 0 ? (
          <span className="ticker-empty">The wire is quiet — swipe through For You for the latest.</span>
        ) : reduceMotion ? (
          <span className="ticker-static" key={activeLine?.key ?? activeIndex}>
            {activeLine?.text}
          </span>
        ) : (
          <span className="ticker-track" ref={trackRef}>
            <span className="ticker-set" ref={firstSetRef}>
              <TickerItems lines={lines} />
            </span>
            <span className="ticker-set">
              <TickerItems lines={lines} />
            </span>
          </span>
        )}
      </span>
    </div>
  );
}

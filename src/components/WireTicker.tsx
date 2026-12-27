import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useReducedMotion } from 'motion/react';
import type { Snapshot, Story } from '../types';
import {
  computeTickerCopies,
  easeTickerSpeed,
  TICKER_SPEED_PX_PER_SECOND,
  wrapTickerOffset,
} from '../lib/ticker';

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
  const linesKey = useMemo(() => lines.map((line) => `${line.key}:${line.text}`).join('|'), [lines]);

  const [copies, setCopies] = useState(2);
  const [activeIndex, setActiveIndex] = useState(0);
  const windowRef = useRef<HTMLSpanElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const firstSetRef = useRef<HTMLSpanElement>(null);
  const cycleWidthRef = useRef(0);
  const offsetRef = useRef(0);
  const pausedRef = useRef(false);

  useEffect(() => {
    setActiveIndex(0);
  }, [linesKey]);

  // Measure one headline set and the visible window, then keep enough identical
  // copies on the track to cover the window at every phase of the loop. This
  // adapts to short wires, font loading and viewport resizes without resetting
  // the scroll position.
  useLayoutEffect(() => {
    if (reduceMotion || lines.length === 0) return;
    const firstSet = firstSetRef.current;
    const viewport = windowRef.current;
    if (!firstSet || !viewport) return;

    let disposed = false;
    const measure = () => {
      if (disposed) return;
      const width = firstSet.getBoundingClientRect().width;
      cycleWidthRef.current = width;
      offsetRef.current = wrapTickerOffset(offsetRef.current, width);
      const nextCopies = computeTickerCopies(width, viewport.clientWidth);
      setCopies((previous) => (previous === nextCopies ? previous : nextCopies));
    };

    measure();

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(firstSet);
      observer.observe(viewport);
    }
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);

    try {
      void document.fonts?.ready.then(() => {
        if (!disposed) measure();
      });
    } catch {
      // Older WebKit: ResizeObserver/window resize still handle font swaps.
    }

    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [reduceMotion, lines.length, linesKey]);

  // Normal motion: a requestAnimationFrame marquee driven in pixels. The offset
  // wraps at exactly one set width, where the next identical copy sits, so the
  // loop has no visible seam. Speed is distance/time (not frame-based), eases
  // in after a pause and is capped against huge frame gaps to avoid jumps.
  useEffect(() => {
    if (reduceMotion || lines.length === 0) return;
    const track = trackRef.current;
    if (!track) return;

    let raf = 0;
    let last = 0;
    let speed = 0;
    offsetRef.current = 0;
    track.style.transform = 'translate3d(0, 0, 0)';

    const tick = (stamp: number) => {
      if (!last) last = stamp;
      const delta = Math.min(200, Math.max(0, stamp - last));
      last = stamp;

      if (pausedRef.current || document.visibilityState === 'hidden') {
        speed = 0;
        raf = window.requestAnimationFrame(tick);
        return;
      }

      const cycleWidth = cycleWidthRef.current;
      if (cycleWidth <= 0) {
        raf = window.requestAnimationFrame(tick);
        return;
      }

      speed = easeTickerSpeed(speed, TICKER_SPEED_PX_PER_SECOND, delta);
      offsetRef.current = wrapTickerOffset(offsetRef.current + (speed * delta) / 1000, cycleWidth);
      track.style.transform = `translate3d(${(-offsetRef.current).toFixed(2)}px, 0, 0)`;
      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [reduceMotion, lines.length, linesKey]);

  // Reduced motion: no continuous scroll, but the wire still advances through
  // headlines one at a time instead of sitting frozen on the first item.
  useEffect(() => {
    if (!reduceMotion || lines.length < 2) return;
    const interval = window.setInterval(() => {
      if (!pausedRef.current) setActiveIndex((index) => (index + 1) % lines.length);
    }, 5200);
    return () => window.clearInterval(interval);
  }, [reduceMotion, lines.length, linesKey]);

  const pauseTicker = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pausedRef.current = true;
  };
  const resumeTicker = () => {
    pausedRef.current = false;
  };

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
      onPointerDown={pauseTicker}
      onPointerUp={resumeTicker}
      onPointerCancel={resumeTicker}
      onPointerLeave={resumeTicker}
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
      <span ref={windowRef} className="wire-window" aria-hidden={lines.length > 0 ? 'true' : undefined}>
        {lines.length === 0 ? (
          <span className="ticker-empty">The wire is quiet — swipe through For You for the latest.</span>
        ) : reduceMotion ? (
          <span className="ticker-static" key={activeLine?.key ?? activeIndex}>
            {activeLine?.text}
          </span>
        ) : (
          <span className="ticker-track" ref={trackRef}>
            {Array.from({ length: copies }, (_, index) => (
              <span
                className="ticker-set"
                key={index}
                ref={index === 0 ? firstSetRef : undefined}
                aria-hidden={index > 0 ? 'true' : undefined}
              >
                <TickerItems lines={lines} />
              </span>
            ))}
          </span>
        )}
      </span>
    </div>
  );
}

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { animate, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ChannelId, CityInfo, Snapshot, Story } from '../types';
import { CHANNELS } from '../channels';
import {
  axisLock,
  clamp,
  directionFromDrag,
  distanceThreshold,
  dragRotation,
  rubberBand,
  shouldCommitDrag,
  TAP_CANCEL_SLOP,
  type Direction,
  type DragAxis,
  type NavDirection,
} from '../lib/gesture';
import { EmptyStoryCard, StoryCard } from './StoryCard';
import { STORY_PALETTES } from '../palettes';

export interface NavTarget {
  channelId: ChannelId;
  storyIndex: number;
}

interface DeckProps {
  playlists: Record<ChannelId, Story[]>;
  channelId: ChannelId;
  storyIndex: number;
  storyIndices: Partial<Record<ChannelId, number>>;
  edition: CityInfo;
  snapshot: Snapshot;
  now: number;
  /** False while onboarding covers the deck, so hero images are not fetched behind it. */
  imagesEnabled: boolean;
  navDirection: NavDirection;
  keyboardEnabled: boolean;
  onNavigate: (target: NavTarget, direction: Direction) => void;
  onOpenStorySheet: (story: Story) => void;
}

interface DragSession {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastT: number;
  vx: number;
  vy: number;
  axis: DragAxis | null;
  moved: boolean;
  width: number;
  height: number;
}

interface DragIntent {
  axis: DragAxis;
  direction: Direction;
  hasTarget: boolean;
}

interface Ghost {
  key: string;
  story?: Story;
  channelId: ChannelId;
  startX: number;
  startY: number;
  startRotate: number;
  exitX: number;
  exitY: number;
  exitRotate: number;
  direction: Direction;
}

function paletteFor(id: string | undefined): readonly [string, string, string] {
  const source = id ?? 'underlay';
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) hash = (hash * 31 + source.charCodeAt(i)) | 0;
  return STORY_PALETTES[Math.abs(hash) % STORY_PALETTES.length]!;
}

function DeckUnderlay({ story, loadImage }: { story?: Story; loadImage: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [story?.id]);
  const palette = paletteFor(story?.id);
  const style = {
    background: `linear-gradient(155deg, ${palette[0]} 0%, ${palette[1]} 58%, ${palette[2]} 100%)`,
  } as CSSProperties;
  return (
    <div className="deck-underlay" aria-hidden="true">
      <div className="underlay-fill" style={style} />
      {loadImage && story?.image && !failed && (
        <img
          className="underlay-image"
          src={story.image}
          alt=""
          width={960}
          height={540}
          draggable={false}
          decoding="async"
          fetchPriority="low"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
      <div className="underlay-shade" />
    </div>
  );
}

export function Deck({
  playlists,
  channelId,
  storyIndex,
  storyIndices,
  edition,
  snapshot,
  now,
  imagesEnabled,
  navDirection,
  keyboardEnabled,
  onNavigate,
  onOpenStorySheet,
}: DeckProps) {
  const reduceMotion = useReducedMotion() ?? false;
  const deckRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<DragSession | null>(null);
  const intentRef = useRef<DragIntent | null>(null);
  const suppressClickRef = useRef(false);
  const resetClickTimer = useRef<number | null>(null);
  const springControlsRef = useRef<AnimationPlaybackControls[]>([]);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useMotionValue(0);
  const [intent, setIntent] = useState<DragIntent | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  // The next-story underlay image is only requested once the reader actually
  // interacts with the deck (or navigates with keys / arrows), not on first paint.
  const [underlayReady, setUnderlayReady] = useState(false);

  const stateRef = useRef({ playlists, channelId, storyIndex, storyIndices });
  stateRef.current = { playlists, channelId, storyIndex, storyIndices };
  const ghostRef = useRef<Ghost | null>(null);
  ghostRef.current = ghost;

  const currentStories = playlists[channelId] ?? [];
  const story: Story | undefined = currentStories[storyIndex];

  const resolveTarget = useCallback((direction: Direction): NavTarget | null => {
    const current = stateRef.current;
    if (direction === 'next' || direction === 'prev') {
      const stories = current.playlists[current.channelId] ?? [];
      const nextIndex = current.storyIndex + (direction === 'next' ? 1 : -1);
      if (nextIndex < 0 || nextIndex >= stories.length) return null;
      return { channelId: current.channelId, storyIndex: nextIndex };
    }

    const channelIndex = CHANNELS.findIndex((c) => c.id === current.channelId);
    if (channelIndex < 0) return null;
    const step = direction === 'up' ? 1 : -1;
    for (let i = channelIndex + step; i >= 0 && i < CHANNELS.length; i += step) {
      const candidate = CHANNELS[i]!;
      const stories = current.playlists[candidate.id] ?? [];
      if (stories.length === 0) continue;
      const savedIndex = current.storyIndices[candidate.id] ?? 0;
      return { channelId: candidate.id, storyIndex: clamp(savedIndex, 0, stories.length - 1) };
    }
    return null;
  }, []);

  const stopSprings = () => {
    for (const control of springControlsRef.current) control.stop();
    springControlsRef.current = [];
  };

  const bounceBack = (axis: DragAxis, velocity: number) => {
    stopSprings();
    // Overdamped, short spring: returns cleanly without a long wobble, using
    // only a damped share of the release velocity so it stays subtle.
    const common = { type: 'spring' as const, stiffness: 520, damping: 42, mass: 0.7, restDelta: 0.5, restSpeed: 10 };
    springControlsRef.current = [
      animate(x, 0, { ...common, velocity: axis === 'x' ? velocity * 0.72 : 0 }),
      animate(y, 0, { ...common, velocity: axis === 'y' ? velocity * 0.72 : 0 }),
      animate(rotate, 0, common),
    ];
  };

  const scheduleClickReset = () => {
    if (resetClickTimer.current !== null) window.clearTimeout(resetClickTimer.current);
    resetClickTimer.current = window.setTimeout(() => {
      suppressClickRef.current = false;
      resetClickTimer.current = null;
    }, 90);
  };

  const commitNavigation = useCallback(
    (
      direction: Direction,
      target: NavTarget,
      start: { x: number; y: number; rotate: number; width: number; height: number },
    ) => {
      const current = stateRef.current;
      const oldChannelId = current.channelId;
      const oldStory = current.playlists[oldChannelId]?.[current.storyIndex];
      const currentGhost = ghostRef.current;

      setIntent(null);
      intentRef.current = null;
      x.set(0);
      y.set(0);
      rotate.set(0);

      if (reduceMotion) {
        setGhost(null);
        onNavigate(target, direction);
        return;
      }

      const travelX = start.width + 64;
      const travelY = start.height + 64;
      let exitX = 0;
      let exitY = 0;
      let exitRotate = start.rotate;
      // Keep the outgoing tilt small; it should feel like a card sliding away,
      // not a spinning panel.
      if (direction === 'next') {
        exitX = -travelX;
        exitRotate = -2.2;
      } else if (direction === 'prev') {
        exitX = travelX;
        exitRotate = 2.2;
      } else if (direction === 'up') {
        exitY = -travelY;
        exitRotate = clamp(start.rotate, -1.2, 1.2);
      } else {
        exitY = travelY;
        exitRotate = clamp(start.rotate, -1.2, 1.2);
      }

      if (!currentGhost) {
        setGhost({
          key: `${oldChannelId}:${oldStory?.id ?? 'empty'}:${performance.now()}`,
          story: oldStory,
          channelId: oldChannelId,
          startX: start.x,
          startY: start.y,
          startRotate: start.rotate,
          exitX,
          exitY,
          exitRotate,
          direction,
        });
      }
      onNavigate(target, direction);
    },
    [onNavigate, reduceMotion, rotate, x, y],
  );

  const goDirection = useCallback(
    (direction: Direction) => {
      if (ghostRef.current) return;
      const target = resolveTarget(direction);
      if (!target) return;
      setUnderlayReady(true);
      stopSprings();
      const rect = deckRef.current?.getBoundingClientRect();
      commitNavigation(direction, target, {
        x: x.get(),
        y: y.get(),
        rotate: rotate.get(),
        width: rect?.width || 400,
        height: rect?.height || 720,
      });
    },
    [commitNavigation, resolveTarget, rotate, x, y],
  );
  const goDirectionRef = useRef(goDirection);
  goDirectionRef.current = goDirection;

  // Keyboard controls: arrows mirror the swipe gestures.
  useEffect(() => {
    if (!keyboardEnabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;
      const map: Record<string, Direction> = {
        ArrowRight: 'next',
        ArrowLeft: 'prev',
        ArrowUp: 'up',
        ArrowDown: 'down',
      };
      const direction = map[event.key];
      if (!direction) return;
      event.preventDefault();
      goDirectionRef.current(direction);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardEnabled]);

  // Clean up timers / spring animations on unmount.
  useEffect(() => {
    return () => {
      if (resetClickTimer.current !== null) window.clearTimeout(resetClickTimer.current);
      for (const control of springControlsRef.current) control.stop();
    };
  }, []);

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // Ignore a second finger while a drag session is already active.
    if (sessionRef.current) return;
    setUnderlayReady(true);
    stopSprings();
    // A new touch cancels any pending click-reset timer from the previous swipe.
    if (resetClickTimer.current !== null) {
      window.clearTimeout(resetClickTimer.current);
      resetClickTimer.current = null;
    }
    x.set(0);
    y.set(0);
    rotate.set(0);
    suppressClickRef.current = false;
    const rect = deckRef.current?.getBoundingClientRect();
    const nowMs = performance.now();
    const session: DragSession = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastT: nowMs,
      vx: 0,
      vy: 0,
      axis: null,
      moved: false,
      width: rect?.width || 400,
      height: rect?.height || 720,
    };
    sessionRef.current = session;
    deckRef.current?.classList.add('is-dragging');

    const updateIntent = (next: DragIntent | null) => {
      const previous = intentRef.current;
      if (
        previous?.axis === next?.axis &&
        previous?.direction === next?.direction &&
        previous?.hasTarget === next?.hasTarget
      ) {
        return;
      }
      intentRef.current = next;
      setIntent(next);
    };

    const sample = (clientX: number, clientY: number) => {
      const stamp = performance.now();
      const dt = Math.max(1, stamp - session.lastT);
      const instVx = ((clientX - session.lastX) / dt) * 1000;
      const instVy = ((clientY - session.lastY) / dt) * 1000;
      // Time-aware smoothing: a normal 60fps sample blends gently, while a
      // finger that stopped moving decays the stored velocity almost to zero
      // before release (so a paused drag cannot trigger a stale flick).
      const blend = 1 - Math.exp(-dt / 65);
      session.vx += (instVx - session.vx) * blend;
      session.vy += (instVy - session.vy) * blend;
      session.lastX = clientX;
      session.lastY = clientY;
      session.lastT = stamp;
    };

    const onMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== session.pointerId) return;
      const dx = moveEvent.clientX - session.startX;
      const dy = moveEvent.clientY - session.startY;
      sample(moveEvent.clientX, moveEvent.clientY);

      // Suppress the following click once the finger has moved beyond tap
      // jitter, even if the movement stayed perfectly diagonal and did not
      // lock an axis yet. Releasing within 8px still behaves like a wobbly tap.
      if (!suppressClickRef.current && dx * dx + dy * dy >= TAP_CANCEL_SLOP * TAP_CANCEL_SLOP) {
        suppressClickRef.current = true;
      }

      if (!session.axis) {
        const lock = axisLock(dx, dy);
        if (!lock) return;
        session.axis = lock;
        session.moved = true;
      }
      moveEvent.preventDefault();

      const direction = directionFromDrag(session.axis, session.axis === 'x' ? dx : dy);
      if (!direction) return;
      const target = resolveTarget(direction);
      const hasTarget = Boolean(target);
      updateIntent({ axis: session.axis, direction, hasTarget });

      if (session.axis === 'x') {
        const raw = dx;
        // 1:1 tracking with the finger while a target exists.
        x.set(hasTarget ? raw : rubberBand(raw));
        y.set(0);
        rotate.set(dragRotation(raw, session.width, hasTarget));
      } else {
        const raw = dy;
        // 1:1 tracking with the finger while a target exists.
        y.set(hasTarget ? raw : rubberBand(raw));
        x.set(0);
        rotate.set(0);
      }
    };

    let onWindowBlur: (() => void) | undefined;
    const detach = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (onWindowBlur) window.removeEventListener('blur', onWindowBlur);
      deckRef.current?.classList.remove('is-dragging');
    };

    const onUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== session.pointerId) return;
      detach();
      sessionRef.current = null;
      updateIntent(null);
      sample(upEvent.clientX, upEvent.clientY);

      if (!session.axis) {
        // No axis locked: if the pointer wandered beyond tap slop (for example
        // a perfectly diagonal drag), swallow the synthetic click; otherwise
        // let links/buttons receive their click normally.
        if (suppressClickRef.current) scheduleClickReset();
        deckRef.current?.classList.remove('is-dragging');
        return;
      }

      const axis = session.axis;
      const raw = axis === 'x' ? upEvent.clientX - session.startX : upEvent.clientY - session.startY;
      const velocity = axis === 'x' ? session.vx : session.vy;
      const direction = directionFromDrag(axis, raw);
      const directTarget = direction ? resolveTarget(direction) : null;
      const threshold = distanceThreshold(axis, session.width, session.height);

      scheduleClickReset();

      if (direction && directTarget && shouldCommitDrag({ axis, offset: raw, velocity, threshold })) {
        commitNavigation(direction, directTarget, {
          x: x.get(),
          y: y.get(),
          rotate: rotate.get(),
          width: session.width,
          height: session.height,
        });
      } else {
        bounceBack(axis, velocity);
      }
    };

    const cancelDrag = () => {
      detach();
      sessionRef.current = null;
      updateIntent(null);
      suppressClickRef.current = false;
      bounceBack(session.axis ?? 'x', 0);
    };

    const onCancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== session.pointerId) return;
      cancelDrag();
    };

    onWindowBlur = cancelDrag;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onWindowBlur);
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClickRef.current = false;
  };

  const canGo = (direction: Direction) => Boolean(resolveTarget(direction));
  const previewTarget = intent?.hasTarget ? resolveTarget(intent.direction) : (resolveTarget('next') ?? resolveTarget('up'));
  const previewStory =
    previewTarget !== null ? playlists[previewTarget.channelId]?.[previewTarget.storyIndex] : undefined;

  const cardKey = `${channelId}:${story?.id ?? 'empty'}`;
  const enterWidth = deckRef.current?.clientWidth || 400;
  const enterHeight = deckRef.current?.clientHeight || 720;
  const enterInitial = reduceMotion
    ? false
    : navDirection === 'next'
      ? { x: enterWidth + 28, y: 0, scale: 0.985, opacity: 1 }
      : navDirection === 'prev'
        ? { x: -(enterWidth + 28), y: 0, scale: 0.985, opacity: 1 }
        : navDirection === 'up'
          ? { x: 0, y: enterHeight + 28, scale: 0.985, opacity: 1 }
          : navDirection === 'down'
            ? { x: 0, y: -(enterHeight + 28), scale: 0.985, opacity: 1 }
            : { x: 0, y: 0, scale: 0.975, opacity: 0 };
  const enterTransition =
    navDirection === 'jump'
      ? { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const }
      : { type: 'spring' as const, stiffness: 430, damping: 35, mass: 0.8 };

  return (
    <div className="deck-area">
      <div
        ref={deckRef}
        className="deck"
        data-axis={intent?.axis}
        onClickCapture={handleClickCapture}
      >
        <DeckUnderlay story={previewStory} loadImage={underlayReady && imagesEnabled} />

        <motion.div
          key={cardKey}
          className="card-enter"
          initial={enterInitial}
          animate={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          transition={enterTransition}
        >
          <motion.div className="card-drag" style={{ x, y, rotate }} onPointerDown={beginDrag}>
            {story ? (
              <StoryCard
                story={story}
                channelId={channelId}
                edition={edition}
                snapshot={snapshot}
                now={now}
                imagesEnabled={imagesEnabled}
                interactive
                animate
                onOpenStory={onOpenStorySheet}
              />
            ) : (
              <EmptyStoryCard channelId={channelId} edition={edition} animate />
            )}
          </motion.div>
        </motion.div>

        {ghost && (
          <motion.div
            key={ghost.key}
            className="card-ghost"
            initial={{ x: ghost.startX, y: ghost.startY, rotate: ghost.startRotate }}
            animate={{ x: ghost.exitX, y: ghost.exitY, rotate: ghost.exitRotate, scale: 0.985, opacity: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={() => {
              setGhost((current) => (current?.key === ghost.key ? null : current));
            }}
            aria-hidden="true"
          >
            {ghost.story ? (
              <StoryCard
                story={ghost.story}
                channelId={ghost.channelId}
                edition={edition}
                snapshot={snapshot}
                now={now}
                imagesEnabled={imagesEnabled}
                interactive={false}
                animate={false}
              />
            ) : (
              <EmptyStoryCard channelId={ghost.channelId} edition={edition} animate={false} />
            )}
          </motion.div>
        )}

        <div className="edge-controls">
          <button
            type="button"
            className="edge-btn edge-btn--prev"
            aria-label="Previous story"
            disabled={!canGo('prev') || Boolean(ghost)}
            onClick={() => goDirection('prev')}
          >
            <ChevronLeft size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="edge-btn edge-btn--next"
            aria-label="Next story"
            disabled={!canGo('next') || Boolean(ghost)}
            onClick={() => goDirection('next')}
          >
            <ChevronRight size={20} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

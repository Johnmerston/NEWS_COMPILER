export type Direction = 'next' | 'prev' | 'up' | 'down';
export type NavDirection = Direction | 'jump';
export type DragAxis = 'x' | 'y';

/** Lock an axis once movement is deliberate, even for slightly diagonal gestures. */
export const AXIS_LOCK_SLOP = 5;
export const AXIS_LOCK_RATIO = 1.05;

/** Movement below this is still treated as a tap; links/buttons stay clickable. */
export const TAP_CANCEL_SLOP = 8;

/** A quick flick can commit after this much aligned travel. */
export const FLICK_VELOCITY = 380;
export const MIN_FLICK_DISTANCE = 16;

/** Tighter edge resistance and flatter rotation than the first build. */
export const RUBBER_BAND_LIMIT = 42;
export const RUBBER_BAND_FACTOR = 0.22;
export const MAX_DRAG_ROTATION = 2.2;
export const MAX_EDGE_ROTATION = 0.8;

export interface CommitInput {
  axis: DragAxis;
  /** Current offset along the locked axis, in px. */
  offset: number;
  /** Signed velocity along the locked axis, in px/s. */
  velocity: number;
  /** Distance threshold in px for a deliberate drag. */
  threshold: number;
  flickVelocity?: number;
  minFlickDistance?: number;
}

/**
 * Decide whether a released drag should commit to a navigation.
 * - A deliberate drag past `threshold` commits, unless the user is clearly
 *   flicking back toward the starting point from just past the threshold.
 * - A shorter gesture commits only as a genuinely fast flick in the SAME
 *   direction as the drag. This avoids tap jitter and direction-change traps.
 */
export function shouldCommitDrag({
  offset,
  velocity,
  threshold,
  flickVelocity = FLICK_VELOCITY,
  minFlickDistance = MIN_FLICK_DISTANCE,
}: CommitInput): boolean {
  const distance = Math.abs(offset);
  const speed = Math.abs(velocity);
  const aligned = offset !== 0 && velocity !== 0 && Math.sign(offset) === Math.sign(velocity);

  if (distance >= threshold) {
    const flickingBack = !aligned && speed >= flickVelocity * 1.4 && distance < threshold * 1.35;
    return !flickingBack;
  }
  return distance >= minFlickDistance && speed >= flickVelocity && aligned;
}

/** Per-axis commit distance: 15% of a card width or 9.5% of its height (clamped). */
export function distanceThreshold(axis: DragAxis, width: number, height: number): number {
  if (axis === 'x') return clamp(width * 0.15, 44, 64);
  return clamp(height * 0.095, 42, 58);
}

/** Map a drag axis + signed offset to a deck direction. */
export function directionFromDrag(axis: DragAxis, offset: number): Direction | null {
  if (Math.abs(offset) < 1) return null;
  if (axis === 'x') return offset < 0 ? 'next' : 'prev';
  return offset < 0 ? 'up' : 'down';
}

export function isHorizontal(direction: Direction): boolean {
  return direction === 'next' || direction === 'prev';
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Edge resistance when there is no next/previous card. The tighter 42px limit
 * and 0.22 factor keep the card close to the finger without letting it fly.
 */
export function rubberBand(offset: number, limit = RUBBER_BAND_LIMIT): number {
  const sign = Math.sign(offset);
  return sign * Math.min(limit, Math.abs(offset) * RUBBER_BAND_FACTOR);
}

/** Subtle card tilt that flattens out toward the edges. */
export function dragRotation(offset: number, width: number, hasTarget: boolean): number {
  if (!Number.isFinite(offset) || !Number.isFinite(width) || width <= 0) return 0;
  const ratio = offset / width;
  return hasTarget
    ? clamp(ratio * 4.2, -MAX_DRAG_ROTATION, MAX_DRAG_ROTATION)
    : clamp(ratio * 1.4, -MAX_EDGE_ROTATION, MAX_EDGE_ROTATION);
}

/**
 * Lock to the dominant direction with only a 5% dominance margin so slightly
 * diagonal swipes start following the finger immediately. Once locked, the
 * caller never switches axes mid-gesture.
 */
export function axisLock(dx: number, dy: number, slop = AXIS_LOCK_SLOP): DragAxis | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < slop && ay < slop) return null;
  if (ax >= ay * AXIS_LOCK_RATIO) return 'x';
  if (ay >= ax * AXIS_LOCK_RATIO) return 'y';
  return null;
}

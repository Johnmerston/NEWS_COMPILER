export type Direction = 'next' | 'prev' | 'up' | 'down';
export type NavDirection = Direction | 'jump';
export type DragAxis = 'x' | 'y';

export interface CommitInput {
  axis: DragAxis;
  /** Current offset along the locked axis, in px. */
  offset: number;
  /** Velocity along the locked axis, in px/s. */
  velocity: number;
  threshold: number;
}

/** Decide whether a released drag should commit to a navigation. */
export function shouldCommitDrag({ offset, velocity, threshold }: CommitInput): boolean {
  if (Math.abs(offset) >= threshold) return true;
  return Math.abs(velocity) >= 540 && Math.abs(offset) >= 16;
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

/** Rubber-band resistance used when swiping past the first or last card. */
export function rubberBand(offset: number, limit = 64): number {
  const sign = Math.sign(offset);
  return sign * Math.min(limit, Math.abs(offset) * 0.26);
}

export function axisLock(dx: number, dy: number, slop = 9): DragAxis | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < slop && ay < slop) return null;
  if (ax >= ay * 1.15) return 'x';
  if (ay >= ax * 1.15) return 'y';
  return null;
}

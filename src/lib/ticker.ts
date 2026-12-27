/** Pixels per second for the live-wire marquee. */
export const TICKER_SPEED_PX_PER_SECOND = 38;

export const TICKER_MIN_COPIES = 2;
export const TICKER_MAX_COPIES = 40;

/**
 * How many identical headline sets are needed so the window is always covered
 * while the track scrolls through one cycle [0, setWidth).
 *
 * At the end of a cycle the visible window reaches setWidth + viewportWidth
 * into the track, so copies * setWidth must be at least that. A small safety
 * allowance avoids sub-pixel seams between copies.
 */
export function computeTickerCopies(setWidth: number, viewportWidth: number): number {
  if (!Number.isFinite(setWidth) || setWidth <= 0) return TICKER_MIN_COPIES;
  const viewport = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  const required = Math.ceil((setWidth + viewport + 2) / setWidth);
  return Math.min(TICKER_MAX_COPIES, Math.max(TICKER_MIN_COPIES, required));
}

/** Keep the phase inside one headline-set cycle, including negative input. */
export function wrapTickerOffset(offset: number, cycleWidth: number): number {
  if (!Number.isFinite(offset) || !Number.isFinite(cycleWidth) || cycleWidth <= 0) return 0;
  const wrapped = offset % cycleWidth;
  return wrapped < 0 ? wrapped + cycleWidth : wrapped;
}

/** Ease-in speed used when the ticker starts or resumes after a press. */
export function easeTickerSpeed(current: number, target: number, deltaMs: number): number {
  if (deltaMs <= 0) return current;
  const blend = Math.min(1, deltaMs / 140);
  const next = current + (target - current) * blend;
  return Math.abs(target - next) < 0.05 ? target : next;
}

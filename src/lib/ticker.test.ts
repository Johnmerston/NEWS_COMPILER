import { describe, expect, it } from 'vitest';
import {
  computeTickerCopies,
  easeTickerSpeed,
  TICKER_MAX_COPIES,
  TICKER_SPEED_PX_PER_SECOND,
  wrapTickerOffset,
} from './ticker';

describe('ticker copy count', () => {
  it('duplicates short headline sets enough times to cover the window through the whole cycle', () => {
    expect(computeTickerCopies(120, 390)).toBe(5);
    expect(computeTickerCopies(80, 390)).toBe(6);
    expect(computeTickerCopies(40, 320)).toBe(10);
  });

  it('uses only two copies for long headline sets', () => {
    expect(computeTickerCopies(1800, 390)).toBe(2);
    expect(computeTickerCopies(6000, 430)).toBe(2);
  });

  it('always covers the visible window at the end of a cycle for every width pair', () => {
    for (let setWidth = 24; setWidth <= 900; setWidth += 12) {
      for (const viewport of [280, 320, 360, 375, 390, 430, 520]) {
        const copies = computeTickerCopies(setWidth, viewport);
        expect(copies).toBeGreaterThanOrEqual(2);
        expect(copies * setWidth).toBeGreaterThanOrEqual(setWidth + viewport + 1);
      }
    }
  });

  it('changes copy count when the viewport or set width changes, without returning zero', () => {
    expect(computeTickerCopies(180, 320)).toBeLessThan(computeTickerCopies(180, 430));
    expect(computeTickerCopies(40, 390)).toBeLessThanOrEqual(computeTickerCopies(20, 390));
    expect(computeTickerCopies(0, 390)).toBe(2);
    expect(computeTickerCopies(Number.NaN, 390)).toBe(2);
    expect(computeTickerCopies(1, 390)).toBeLessThanOrEqual(TICKER_MAX_COPIES);
  });
});

describe('ticker offset wrapping', () => {
  it('stays inside one cycle and wraps cleanly at cycle boundaries', () => {
    expect(wrapTickerOffset(0, 500)).toBe(0);
    expect(wrapTickerOffset(499.5, 500)).toBe(499.5);
    expect(wrapTickerOffset(500, 500)).toBe(0);
    expect(wrapTickerOffset(1003, 500)).toBe(3);
    expect(wrapTickerOffset(-5, 500)).toBe(495);
    expect(wrapTickerOffset(-1005, 500)).toBe(495);
    expect(wrapTickerOffset(10, 0)).toBe(0);
  });

  it('never produces NaN for invalid input', () => {
    expect(wrapTickerOffset(Number.NaN, 400)).toBe(0);
    expect(wrapTickerOffset(10, Number.NaN)).toBe(0);
  });
});

describe('ticker speed easing', () => {
  it('ramps in from a pause toward the configured speed per second', () => {
    const start = easeTickerSpeed(0, TICKER_SPEED_PX_PER_SECOND, 16);
    expect(start).toBeGreaterThan(0);
    expect(start).toBeLessThan(TICKER_SPEED_PX_PER_SECOND);

    let speed = 0;
    for (let i = 0; i < 45; i += 1) speed = easeTickerSpeed(speed, TICKER_SPEED_PX_PER_SECOND, 16);
    expect(speed).toBeCloseTo(TICKER_SPEED_PX_PER_SECOND, 0);
  });

  it('handles zero and long frame gaps without exceeding the target', () => {
    expect(easeTickerSpeed(12, 38, 0)).toBe(12);
    expect(easeTickerSpeed(0, 38, 1000)).toBe(38);
    expect(easeTickerSpeed(38, 0, 16)).toBeLessThan(38);
    expect(easeTickerSpeed(38, 0, 1000)).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import {
  axisLock,
  directionFromDrag,
  distanceThreshold,
  dragRotation,
  FLICK_VELOCITY,
  MAX_DRAG_ROTATION,
  MAX_EDGE_ROTATION,
  MIN_FLICK_DISTANCE,
  RUBBER_BAND_LIMIT,
  rubberBand,
  shouldCommitDrag,
} from './gesture';

describe('gesture helpers', () => {
  it('commits deliberately shorter drags once past the reduced threshold', () => {
    // 370px-wide card: threshold is ~55.5px (was ~89px).
    const threshold = distanceThreshold('x', 370, 694);
    expect(threshold).toBeCloseTo(55.5, 5);
    expect(shouldCommitDrag({ axis: 'x', offset: -56, velocity: 0, threshold })).toBe(true);
    expect(shouldCommitDrag({ axis: 'x', offset: -45, velocity: 0, threshold })).toBe(false);

    // 694px-tall card: threshold is 58px (was ~104px).
    const vertical = distanceThreshold('y', 370, 694);
    expect(vertical).toBe(58);
    expect(shouldCommitDrag({ axis: 'y', offset: 59, velocity: 0, threshold: vertical })).toBe(true);
  });

  it('clamps commit thresholds on very small and very large cards', () => {
    expect(distanceThreshold('x', 280, 500)).toBe(44);
    expect(distanceThreshold('x', 800, 900)).toBe(64);
    expect(distanceThreshold('y', 320, 420)).toBe(42);
    expect(distanceThreshold('y', 500, 900)).toBe(58);
  });

  it('commits a short, quick, direction-aligned flick', () => {
    expect(FLICK_VELOCITY).toBe(380);
    expect(shouldCommitDrag({ axis: 'x', offset: -24, velocity: -520, threshold: 56 })).toBe(true);
    expect(shouldCommitDrag({ axis: 'y', offset: 20, velocity: 700, threshold: 58 })).toBe(true);
    expect(MIN_FLICK_DISTANCE).toBe(16);
    expect(shouldCommitDrag({ axis: 'x', offset: -15, velocity: -800, threshold: 56 })).toBe(false);
  });

  it('rejects stale, slow, opposing or tap-sized velocities', () => {
    // Tap jitter / too slow.
    expect(shouldCommitDrag({ axis: 'x', offset: -20, velocity: -300, threshold: 56 })).toBe(false);
    // Offset left, but the final flick is to the right: no navigation.
    expect(shouldCommitDrag({ axis: 'x', offset: -24, velocity: 700, threshold: 56 })).toBe(false);
    // Almost-zero fast tap.
    expect(shouldCommitDrag({ axis: 'x', offset: -8, velocity: -900, threshold: 56 })).toBe(false);
    // Drag just past threshold but a hard flick back toward the origin.
    expect(shouldCommitDrag({ axis: 'x', offset: -58, velocity: 900, threshold: 56 })).toBe(false);
    // Well past the threshold still commits despite a later soft direction change.
    expect(shouldCommitDrag({ axis: 'x', offset: -120, velocity: 300, threshold: 56 })).toBe(true);
  });

  it('maps drag axes and signs to deck directions', () => {
    expect(directionFromDrag('x', -40)).toBe('next');
    expect(directionFromDrag('x', 40)).toBe('prev');
    expect(directionFromDrag('y', -40)).toBe('up');
    expect(directionFromDrag('y', 40)).toBe('down');
    expect(directionFromDrag('x', 0)).toBeNull();
  });

  it('locks early and tolerates slight diagonal impulse', () => {
    expect(axisLock(4, 3)).toBeNull();
    expect(axisLock(5, 0)).toBe('x');
    expect(axisLock(0, 5)).toBe('y');
    expect(axisLock(20, 18)).toBe('x'); // 20 >= 18 * 1.05 (was rejected at 1.15)
    expect(axisLock(18, 20)).toBe('y');
    expect(axisLock(20, 20)).toBeNull(); // perfectly diagonal waits for a hint
  });

  it('keeps edge rubber-banding tight and rotation subtle', () => {
    expect(RUBBER_BAND_LIMIT).toBe(42);
    expect(rubberBand(-200)).toBeCloseTo(-42, 5);
    expect(rubberBand(10000)).toBe(42);
    expect(rubberBand(-10000)).toBe(-42);
    expect(rubberBand(10)).toBeCloseTo(2.2, 5);

    expect(dragRotation(-200, 400, true)).toBeCloseTo(-2.1, 5);
    expect(dragRotation(-1000, 400, true)).toBe(-MAX_DRAG_ROTATION);
    expect(MAX_DRAG_ROTATION).toBeLessThanOrEqual(2.5);
    expect(dragRotation(1000, 400, false)).toBe(MAX_EDGE_ROTATION);
    expect(Math.abs(MAX_EDGE_ROTATION)).toBeLessThan(1);
  });
});

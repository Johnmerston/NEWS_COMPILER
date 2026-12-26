import { describe, expect, it } from 'vitest';
import { axisLock, directionFromDrag, rubberBand, shouldCommitDrag } from './gesture';

describe('gesture helpers', () => {
  it('commits once the distance threshold is crossed', () => {
    expect(shouldCommitDrag({ axis: 'x', offset: -90, velocity: 0, threshold: 84 })).toBe(true);
    expect(shouldCommitDrag({ axis: 'x', offset: -40, velocity: 0, threshold: 84 })).toBe(false);
  });

  it('commits a fast flick even below the distance threshold', () => {
    expect(shouldCommitDrag({ axis: 'x', offset: -24, velocity: -620, threshold: 84 })).toBe(true);
    expect(shouldCommitDrag({ axis: 'y', offset: 22, velocity: 700, threshold: 96 })).toBe(true);
  });

  it('does not commit an almost-zero fast tap', () => {
    expect(shouldCommitDrag({ axis: 'x', offset: -8, velocity: -900, threshold: 84 })).toBe(false);
  });

  it('maps drag axes and signs to deck directions', () => {
    expect(directionFromDrag('x', -40)).toBe('next');
    expect(directionFromDrag('x', 40)).toBe('prev');
    expect(directionFromDrag('y', -40)).toBe('up');
    expect(directionFromDrag('y', 40)).toBe('down');
    expect(directionFromDrag('x', 0)).toBeNull();
  });

  it('locks an axis only once movement is clear and dominant', () => {
    expect(axisLock(4, 3)).toBeNull();
    expect(axisLock(30, 8)).toBe('x');
    expect(axisLock(8, 30)).toBe('y');
    expect(axisLock(20, 20)).toBeNull();
    expect(axisLock(30, 20)).toBe('x');
  });

  it('resists dragging past the ends of the deck', () => {
    expect(rubberBand(-200)).toBeCloseTo(-52, 5);
    expect(rubberBand(10000)).toBe(64);
    expect(rubberBand(-10000)).toBe(-64);
    expect(rubberBand(10)).toBeCloseTo(2.6, 5);
  });
});

import { describe, expect, it } from 'vitest';
import { isIosStandalone } from './viewport';

describe('iOS standalone detection', () => {
  it('detects iPhone and iPad Home Screen web apps', () => {
    expect(isIosStandalone({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', standalone: true })).toBe(true);
    expect(
      isIosStandalone({
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        platform: 'MacIntel',
        maxTouchPoints: 5,
        displayModeStandalone: true,
      }),
    ).toBe(true);
  });

  it('does not tag a normal Safari tab or non-Apple devices', () => {
    expect(isIosStandalone({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe(false);
    expect(isIosStandalone({ userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/131 Mobile', standalone: true })).toBe(false);
    expect(isIosStandalone({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', platform: 'MacIntel', maxTouchPoints: 0, standalone: true })).toBe(false);
  });
});

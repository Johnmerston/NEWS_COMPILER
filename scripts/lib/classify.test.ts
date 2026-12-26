import { describe, expect, it } from 'vitest';
import { inferTopics, mergeTopics } from './classify';

describe('topic classification', () => {
  it('recognises clear politics, markets, sport, cinema and tech stories', () => {
    expect(inferTopics('Goa Assembly Elections 2027: Congress releases first list of 11 candidates')).toContain('politics');
    expect(inferTopics('Sensex rallies 600 points as banks and IT stocks gain')).toContain('markets');
    expect(inferTopics('India beat Australia by five wickets in first T20')).toContain('sports');
    expect(inferTopics('Shah Rukh Khan film crosses Rs 460 crore at box office')).toContain('cinema');
    expect(inferTopics('ISRO completes test of reusable launch vehicle')).toContain('tech');
  });

  it('does not misclassify common newsroom false positives', () => {
    expect(inferTopics('Boxing Day sales off to steady start, early data suggests')).not.toContain('sports');
    expect(inferTopics('Two rowdysheeters held over double murder; two hacked to death')).not.toContain('tech');
    expect(inferTopics('Govt transfers 4 IPS officers; Sanjay Agarwal new intel chief')).not.toContain('tech');
    expect(inferTopics('Key accused in Mahadev betting app case remanded in CBI custody')).not.toContain('tech');
    expect(inferTopics('World Hindu Congress releases documentary on fertility rates')).not.toContain('politics');
    expect(inferTopics('CPI(M) leader accuses education secretary of pursuing RSS agenda')).not.toContain('markets');
    expect(inferTopics("Karnataka Anganwadi workers call off protest after Chief Minister's assurance on Budget")).toContain('politics');
    expect(inferTopics("Karnataka Anganwadi workers call off protest after Chief Minister's assurance on Budget")).toContain('markets');
    expect(inferTopics('Woman shares health update about her husband after surgery')).not.toContain('markets');
  });

  it('recognises market stories when CPI means inflation data, not a party', () => {
    expect(inferTopics('Retail inflation eases as CPI falls to 4.2% in November')).toContain('markets');
    expect(inferTopics('Wholesale price index inflation rises slightly')).toContain('markets');
  });

  it('recognises science and cyber stories without flagging geopolitics drones', () => {
    expect(inferTopics('Rajasthan government websites hit by ransomware attack')).toContain('tech');
    expect(inferTopics('Scientists 3D-print spheres that collect water from fog')).toContain('tech');
    expect(inferTopics('Seven killed in Houthi drone strike on school in Yemen')).not.toContain('tech');
  });

  it('keeps dedicated desk topics first when merging inferred topics', () => {
    expect(mergeTopics(['markets'], ['politics', 'tech'])).toEqual(['markets', 'politics', 'tech']);
    expect(mergeTopics(['cinema'], ['politics', 'cinema'])).toEqual(['cinema', 'politics']);
    expect(mergeTopics([], ['tech', 'politics'])).toEqual(['politics', 'tech']);
  });
});

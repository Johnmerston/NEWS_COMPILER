export interface ClusterInput {
  title: string;
  publishedAt: string;
  kind: string;
  sourceId: string;
}

const STOPWORDS = new Set(
  [
    'a',
    'an',
    'the',
    'and',
    'or',
    'but',
    'of',
    'to',
    'in',
    'on',
    'at',
    'for',
    'with',
    'from',
    'by',
    'as',
    'is',
    'are',
    'was',
    'were',
    'be',
    'been',
    'being',
    'has',
    'have',
    'had',
    'will',
    'would',
    'can',
    'could',
    'may',
    'might',
    'should',
    'this',
    'that',
    'these',
    'those',
    'it',
    'its',
    'their',
    'his',
    'her',
    'he',
    'she',
    'they',
    'we',
    'you',
    'i',
    'not',
    'no',
    'after',
    'before',
    'over',
    'under',
    'into',
    'out',
    'up',
    'down',
    'off',
    'about',
    'amid',
    'amidst',
    'against',
    'between',
    'during',
    'than',
    'then',
    'so',
    'if',
    'while',
    'when',
    'where',
    'who',
    'whom',
    'which',
    'what',
    'how',
    'why',
    'also',
    'more',
    'most',
    'new',
    'latest',
    'top',
    'today',
    'live',
    'updates',
    'update',
    'breaking',
    'watch',
    'video',
    'videos',
    'photos',
    'photo',
    'news',
    'read',
    'full',
    'here',
    'says',
    'say',
    'said',
    'told',
    'added',
    'according',
    'reports',
    'report',
    'exclusive',
    'just',
    'now',
    'via',
    'vs',
    'versus',
    'year',
    'years',
    'day',
    'days',
    'week',
    'weeks',
    'month',
    'months',
    'today',
    'yesterday',
    'tomorrow',
  ].map((word) => word),
);

function lightStem(token: string): string {
  if (/^\d+$/.test(token)) return token;
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 4 && token.endsWith('es') && /(?:ch|sh|x|z|ss)es$/.test(token)) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss') && !token.endsWith('us') && !token.endsWith('is')) {
    return token.slice(0, -1);
  }
  return token;
}

/** Extract significant, lightly stemmed title tokens. */
export function titleTokens(title: string): Set<string> {
  const cleaned = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const tokens = new Set<string>();
  for (const raw of cleaned.split(/\s+/)) {
    if (!raw) continue;
    if (/^\d+$/.test(raw)) {
      if (raw.length <= 4) tokens.add(raw);
      continue;
    }
    if (raw.length < 3 || STOPWORDS.has(raw)) continue;
    tokens.add(lightStem(raw));
  }
  return tokens;
}

function numericTokens(tokens: Set<string>): string[] {
  return [...tokens].filter((token) => /^\d+$/.test(token));
}

// Tokens are lightly stemmed by titleTokens() before these are compared.
const OPPOSITES: Array<[string, string]> = [
  ['rise', 'fall'],
  ['rise', 'decline'],
  ['gain', 'loss'],
  ['gain', 'fall'],
  ['surge', 'plunge'],
  ['jump', 'fall'],
  ['up', 'down'],
  ['higher', 'lower'],
  ['high', 'low'],
  ['above', 'below'],
  ['increase', 'decrease'],
  ['win', 'lose'],
  ['won', 'lost'],
  ['victory', 'defeat'],
  ['buy', 'sell'],
  ['bullish', 'bearish'],
  ['open', 'close'],
  ['hike', 'cut'],
  ['profit', 'loss'],
  ['surplus', 'deficit'],
  ['appreciation', 'depreciation'],
  ['strong', 'weak'],
];

export interface Similarity {
  shared: number;
  union: number;
  jaccard: number;
  containment: number;
  numericConflict: boolean;
  /** Headlines point in opposite directions ("prices rise" vs "prices fall"). */
  oppositeConflict: boolean;
}

export function titleSimilarity(a: Set<string>, b: Set<string>): Similarity {
  if (a.size === 0 || b.size === 0) {
    return {
      shared: 0,
      union: a.size + b.size,
      jaccard: 0,
      containment: 0,
      numericConflict: false,
      oppositeConflict: false,
    };
  }
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  const union = a.size + b.size - shared;
  const jaccard = shared / union;
  const containment = shared / Math.min(a.size, b.size);
  const an = numericTokens(a);
  const bn = numericTokens(b);
  const numericConflict = an.length > 0 && bn.length > 0 && !an.some((n) => bn.includes(n));
  const oppositeConflict = OPPOSITES.some(([x, y]) => (a.has(x) && b.has(y)) || (a.has(y) && b.has(x)));
  return { shared, union, jaccard, containment, numericConflict, oppositeConflict };
}

export function titlesMatch(a: Set<string>, b: Set<string>): boolean {
  const sim = titleSimilarity(a, b);
  if (sim.numericConflict || sim.oppositeConflict) return false;
  if (sim.shared >= 3 && sim.jaccard >= 0.42 && sim.containment >= 0.55) return true;
  if (sim.shared >= 2 && sim.union <= 5 && sim.jaccard >= 0.6) return true;
  return false;
}

interface WorkingCluster<T> {
  items: T[];
  tokenSets: Set<string>[];
  minTime: number;
  maxTime: number;
  opinion: boolean;
}

export interface ClusterOptions {
  maxGapHours?: number;
}

/**
 * Group items whose headlines describe the same event. High precision by
 * design: if two headlines are not clearly about the same thing, they remain
 * separate stories rather than being falsely presented as corroboration.
 */
export function clusterByTitle<T extends ClusterInput>(items: T[], options: ClusterOptions = {}): T[][] {
  const maxGapMs = (options.maxGapHours ?? 36) * 3600 * 1000;
  const sorted = [...items].sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));

  const clusters: WorkingCluster<T>[] = [];
  const index = new Map<string, Set<number>>();

  for (const item of sorted) {
    const tokens = titleTokens(item.title);
    const time = Date.parse(item.publishedAt);
    const opinion = item.kind === 'opinion';
    const candidates = new Map<number, number>();
    for (const token of tokens) {
      const bucket = index.get(token);
      if (!bucket) continue;
      for (const idx of bucket) candidates.set(idx, (candidates.get(idx) ?? 0) + 1);
    }

    let bestIdx = -1;
    let bestScore = -1;
    for (const [idx, shared] of candidates) {
      if (shared < 2) continue;
      const cluster = clusters[idx]!;
      if (cluster.opinion !== opinion) continue;
      if (time < cluster.minTime - maxGapMs || time > cluster.maxTime + maxGapMs) continue;
      for (const memberTokens of cluster.tokenSets) {
        if (!titlesMatch(tokens, memberTokens)) continue;
        const sim = titleSimilarity(tokens, memberTokens);
        const score = sim.jaccard + sim.containment * 0.25;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = idx;
        }
      }
    }

    if (bestIdx >= 0) {
      const cluster = clusters[bestIdx]!;
      cluster.items.push(item);
      cluster.tokenSets.push(tokens);
      cluster.minTime = Math.min(cluster.minTime, time);
      cluster.maxTime = Math.max(cluster.maxTime, time);
      for (const token of tokens) {
        let bucket = index.get(token);
        if (!bucket) {
          bucket = new Set();
          index.set(token, bucket);
        }
        bucket.add(bestIdx);
      }
    } else {
      const idx = clusters.length;
      clusters.push({ items: [item], tokenSets: [tokens], minTime: time, maxTime: time, opinion });
      for (const token of tokens) {
        let bucket = index.get(token);
        if (!bucket) {
          bucket = new Set();
          index.set(token, bucket);
        }
        bucket.add(idx);
      }
    }
  }

  return clusters.map((c) => c.items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)));
}

import { describe, expect, it } from 'vitest';
import { clusterByTitle, titleSimilarity, titlesMatch, titleTokens } from './cluster';

interface Item {
  title: string;
  publishedAt: string;
  kind: string;
  sourceId: string;
}

const item = (title: string, sourceId: string, minutes: number, kind = 'report'): Item => ({
  title,
  sourceId,
  kind,
  publishedAt: new Date(Date.parse('2026-12-26T16:00:00Z') + minutes * 60000).toISOString(),
});

describe('title tokens', () => {
  it('drops stopwords and lightly stems plurals', () => {
    const tokens = titleTokens('Two women killed in the Coimbatore lake after arrests');
    expect(tokens.has('women')).toBe(true);
    expect(tokens.has('killed')).toBe(true);
    expect(tokens.has('coimbatore')).toBe(true);
    expect(tokens.has('arrest')).toBe(true);
    expect(tokens.has('the')).toBe(false);
    expect(tokens.has('after')).toBe(false);
  });
});

describe('title matching', () => {
  it('matches near-identical headlines while rejecting opposite claims', () => {
    const a = titleTokens('Coimbatore hosting National Road Cycling Championships after 37 years');
    const b = titleTokens('Coimbatore to host National Road Cycling Championships after 37 years');
    expect(titlesMatch(a, b)).toBe(true);

    const rise = titleTokens('Gold prices rise in Coimbatore on December 26');
    const fall = titleTokens('Gold prices fall in Coimbatore on December 26');
    expect(titlesMatch(rise, fall)).toBe(false);
    expect(titleSimilarity(rise, fall).oppositeConflict).toBe(true);
  });

  it('rejects headlines with conflicting numbers', () => {
    const a = titleTokens('India beat Australia by 5 wickets in first T20');
    const b = titleTokens('India beat Australia by 7 wickets in first T20');
    expect(titlesMatch(a, b)).toBe(false);
    expect(titleSimilarity(a, b).numericConflict).toBe(true);
  });

  it('does not merge unrelated stories in the same sport', () => {
    const a = titleTokens('Six-try Bristol beat Newcastle to go top of Prem');
    const b = titleTokens('Garnacho wants to leave Villa in January - Emery');
    expect(titlesMatch(a, b)).toBe(false);
  });
});

describe('cross-source clustering', () => {
  it('groups matching coverage from different publishers into one cluster', () => {
    const clusters = clusterByTitle([
      item('Coimbatore hosting National Road Cycling Championships after 37 years', 'toi', 0),
      item('Four Coimbatore youth drown in Bhavani river near Attappadi', 'hindu', 5),
      item('Coimbatore to host National Road Cycling Championships after 37 years', 'hindu', 12),
      item('Coimbatore hosting National Road Cycling Championships after 37 years', 'covai', 20),
    ]);
    expect(clusters).toHaveLength(2);
    const cycling = clusters.find((c) => c[0]!.title.includes('Cycling'))!;
    expect(cycling).toHaveLength(3);
    expect(new Set(cycling.map((c) => c.sourceId)).size).toBe(3);
  });

  it('never uses opinion pieces as corroboration for news reports', () => {
    const title = 'Why the new bus terminal matters for Coimbatore';
    const clusters = clusterByTitle([
      item(title, 'a', 0, 'report'),
      item(title, 'b', 10, 'opinion'),
    ]);
    expect(clusters).toHaveLength(2);
  });

  it('keeps conflicting-direction market headlines apart', () => {
    const clusters = clusterByTitle([
      item('Gold prices rise in Coimbatore on December 26', 'a', 0),
      item('Gold prices fall in Coimbatore on December 26', 'b', 8),
    ]);
    expect(clusters).toHaveLength(2);
  });

  it('separates stories more than 36 hours apart', () => {
    const clusters = clusterByTitle([
      item('Coimbatore hosting National Road Cycling Championships after 37 years', 'a', 0),
      item('Coimbatore to host National Road Cycling Championships after 37 years', 'b', 60 * 40),
    ]);
    expect(clusters).toHaveLength(2);
  });
});

import { describe, expect, it } from 'vitest';
import { cleanAuthor, cleanUrl, parseFeed, urlDedupeKey } from './rss';

const RSS_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
  <title>Coimbatore test feed</title>
  <item>
    <title><![CDATA[Coimbatore hosting cycling championship - The Hindu]]></title>
    <link>https://example.com/news/cycling?utm_source=rss&amp;id=7&amp;fbclid=abc#top</link>
    <description><![CDATA[<p>Short <b>summary</b> about the event with enough words to pass.</p><p>Read More</p>]]></description>
    <pubDate>Sat, 26 Dec 2026 21:11:38 +0530</pubDate>
    <dc:creator><![CDATA[By Jane Doe]]></dc:creator>
    <category><![CDATA[Coimbatore]]></category>
    <media:content url="https://img.example.com/a.jpg" medium="image" width="1200"/>
    <media:credit>PTI</media:credit>
  </item>
  <item>
    <title>Explained: Why the city bus terminal is still empty</title>
    <link>https://example.com/news/terminal</link>
    <description>Explainer text that is long enough to become an excerpt for this test item.</description>
    <pubDate>Sat, 26 Dec 2026 20:00:00 +0530</pubDate>
    <dc:creator>Web Desk</dc:creator>
    <enclosure url="https://static.toiimg.com/photo/msid-47529300.cms" type="image/jpeg"/>
  </item>
  <item>
    <title>Story with a plain HTML summary</title>
    <link>https://example.com/news/html-summary</link>
    <description><![CDATA[<p>An &amp;ldquo;important&amp;rdquo; update &amp;mdash; with &lt;em&gt;markup&lt;/em&gt; in the summary that must be cleaned.</p>]]></description>
    <pubDate>Sat, 26 Dec 2026 19:00:00 +0530</pubDate>
  </item>
  <item>
    <title>Missing date should be ignored</title>
    <link>https://example.com/news/no-date</link>
    <description>No date here but enough words to otherwise be a valid item.</description>
  </item>
</channel>
</rss>`;

const ATOM_SAMPLE = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom test feed</title>
  <entry>
    <title>Atom story about a lake restoration project</title>
    <link rel="alternate" href="https://example.org/news/lake?utm_medium=feed"/>
    <summary>Summary text long enough to survive excerpt cleanup in this Atom fixture.</summary>
    <published>2026-12-26T10:00:00Z</published>
    <updated>2026-12-26T11:00:00Z</updated>
    <author><name>Atom Author</name></author>
    <category term="India"/>
  </entry>
</feed>`;

describe('feed parsing', () => {
  const parsed = parseFeed(RSS_SAMPLE, 'Test Source');

  it('parses RSS items, cleans CDATA, tags and publisher suffixes', () => {
    expect(parsed.title).toBe('Coimbatore test feed');
    expect(parsed.entries).toHaveLength(3);
    const first = parsed.entries[0]!;
    expect(first.title).toBe('Coimbatore hosting cycling championship');
    expect(first.url).toBe('https://example.com/news/cycling?id=7');
    expect(first.author).toBe('Jane Doe');
    expect(first.excerpt).toBe('Short summary about the event with enough words to pass.');
    expect(first.categories).toEqual(['Coimbatore']);
    expect(first.image).toBe('https://img.example.com/a.jpg');
    expect(first.imageCredit).toBe('PTI');
    expect(first.publishedAt).toBe('2026-12-26T15:41:38.000Z');
  });

  it('drops placeholder images and generic author labels', () => {
    const second = parsed.entries[1]!;
    expect(second.author).toBeUndefined();
    expect(second.image).toBeUndefined();
    expect(second.kindHint).toBe('explainer');
  });

  it('decodes entities and strips nested markup from summaries', () => {
    const third = parsed.entries[2]!;
    expect(third.excerpt).toContain('An “important” update — with markup in the summary');
    expect(third.excerpt).not.toContain('<em>');
    expect(third.author).toBeUndefined();
  });

  it('parses Atom entries including updates, authors and alternate links', () => {
    const atom = parseFeed(ATOM_SAMPLE);
    expect(atom.entries).toHaveLength(1);
    const entry = atom.entries[0]!;
    expect(entry.title).toBe('Atom story about a lake restoration project');
    expect(entry.url).toBe('https://example.org/news/lake');
    expect(entry.author).toBe('Atom Author');
    expect(entry.updatedAt).toBe('2026-12-26T11:00:00.000Z');
    expect(entry.excerpt).toContain('Summary text long enough');
  });

  it('rejects empty or non-feed documents', () => {
    expect(() => parseFeed('')).toThrow(/Empty feed/);
    expect(() => parseFeed('<html><body>Not a feed</body></html>')).toThrow(/Not an RSS\/Atom feed/);
  });
});

describe('url and author cleanup', () => {
  it('strips tracking parameters and normalises schemes and fragments', () => {
    expect(cleanUrl('http://www.example.com/a/?utm_campaign=x&keep=1&at_medium=rss#section')).toBe(
      'https://www.example.com/a/?keep=1',
    );
    expect(cleanUrl('javascript:alert(1)')).toBeUndefined();
    expect(cleanUrl('not a url')).toBeUndefined();
  });

  it('builds dedupe keys that ignore www, scheme, trailing slash and query order', () => {
    expect(urlDedupeKey('https://www.Example.com/Path/?b=2&a=1')).toBe(
      urlDedupeKey('http://example.com/Path?a=1&b=2'),
    );
    expect(urlDedupeKey('https://example.com/Path')).toBe(urlDedupeKey('https://example.com/Path/'));
    expect(urlDedupeKey('https://example.com/a')).not.toBe(urlDedupeKey('https://example.com/b'));
  });

  it('filters obvious desk bylines but keeps named reporters', () => {
    expect(cleanAuthor('By Jane Doe', 'The Hindu')).toBe('Jane Doe');
    expect(cleanAuthor('  R. Smith  ', 'The Hindu')).toBe('R. Smith');
    expect(cleanAuthor('Web Desk', 'News18')).toBeUndefined();
    expect(cleanAuthor('Special Correspondent', 'The Hindu')).toBeUndefined();
    expect(cleanAuthor('The Hindu', 'The Hindu')).toBeUndefined();
    expect(cleanAuthor('https://example.com/author', 'News18')).toBeUndefined();
    expect(cleanAuthor('Staff Reporter', 'Test')).toBeUndefined();
  });
});

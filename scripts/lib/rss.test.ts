import { describe, expect, it } from 'vitest';
import { cleanAuthor, cleanUrl, parseFeed, upgradeImageUrl, urlDedupeKey } from './rss';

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

describe('image URL size caps', () => {
  it('upgrades BBC feed thumbnails to the 800px crop', () => {
    expect(upgradeImageUrl('https://ichef.bbci.co.uk/ace/standard/240/cpsprodpb/a/live/x.jpg')).toBe(
      'https://ichef.bbci.co.uk/ace/standard/800/cpsprodpb/a/live/x.jpg',
    );
  });

  it('caps NPR Brightspot resizes while preserving the remote source query', () => {
    const out = upgradeImageUrl(
      'https://npr.brightspotcdn.com/dims3/default/strip/false/crop/5616x3744+0+0/resize/5616x3744!/quality/85/format/webp/?url=https%3A%2F%2Fnpr-production-npr.s3.amazonaws.com%2Fbrightspot%2Fa.jpg',
    );
    expect(out).toContain('/resize/1200x800!/quality/80/format/webp/');
    expect(out).toContain('url=https%3A%2F%2Fnpr-production-npr.s3.amazonaws.com%2Fbrightspot%2Fa.jpg');
    expect(upgradeImageUrl('https://npr.brightspotcdn.com/dims3/default/resize/800x533!/quality/85/a.jpg')).toBe(
      'https://npr.brightspotcdn.com/dims3/default/resize/800x533!/quality/85/a.jpg',
    );
  });

  it('swaps Hindustan Times and Mint 1600x900 originals for their 960x540 card crops', () => {
    expect(
      upgradeImageUrl('https://www.hindustantimes.com/ht-img/img/2026/12/27/1600x900/logo/im-1_2_3.jpg'),
    ).toBe('https://www.hindustantimes.com/ht-img/img/2026/12/27/960x540/im-1_2_3.jpg');
    expect(
      upgradeImageUrl('https://www.livemint.com/lm-img/img/2026/12/27/1600x900/logo/Tesla_1_2.png'),
    ).toBe('https://www.livemint.com/lm-img/img/2026/12/27/960x540/Tesla_1_2.png');
  });

  it('caps Indian Express images at 1000px quality 65 and Business Standard at 826x465', () => {
    expect(upgradeImageUrl('https://images.indianexpress.com/2026/11/photo.jpg')).toBe(
      'https://images.indianexpress.com/2026/11/photo.jpg?w=1000&quality=65',
    );
    expect(
      upgradeImageUrl('https://bsmedia.business-standard.com/_media/bs/img/article/default/1261226/full-126122600546.jpg'),
    ).toBe(
      'https://bsmedia.business-standard.com/_media/bs/img/article/default/1261226/full-126122600546.jpg?im=FitAndFill%3D%28826%2C465%29',
    );
  });

  it('rewrites Times Internet photo URLs to the 800x450 thumbnail endpoint', () => {
    expect(upgradeImageUrl('https://static.toiimg.com/photo/msid-137060945,imgsize-805910.cms')).toBe(
      'https://static.toiimg.com/thumb/msid-137060945,width-800,height-450,resizemode-4/137060945.jpg',
    );
    expect(upgradeImageUrl('https://img.etimg.com/photo/msid-137074847,imgsize-5913254.cms')).toBe(
      'https://img.etimg.com/thumb/msid-137074847,width-800,height-450,resizemode-4/137074847.jpg',
    );
    const lang = upgradeImageUrl('https://static.langimg.com/tml/thumb/137036204/story.jpg?imgsize=2475580&width=1600&height=900&resizemode=75');
    expect(lang).toContain('width=800');
    expect(lang).toContain('height=450');
    expect(lang).toContain('resizemode=75');
  });

  it('adds resize params for Quintype and Gumlet image CDNs', () => {
    const quintype = upgradeImageUrl('https://cf-images.assettype.com/deccanherald/2026-12-27/a/photo.jpg');
    expect(quintype).toContain('w=800');
    expect(quintype).toContain('auto=format%2Ccompress');
    expect(quintype).toContain('q=75');
    expect(upgradeImageUrl('https://gumlet.vikatan.com/vikatan/2026-12-26/a/photo.jpg')).toBe(
      'https://gumlet.vikatan.com/vikatan/2026-12-26/a/photo.jpg?w=800&format=webp&q=75',
    );
  });

  it('uses the 480px rendition only for heavy Hindu PNG screenshots and leaves others untouched', () => {
    expect(
      upgradeImageUrl(
        'https://th-i.thgim.com/public/news/national/wqcatn/article71858964.ece/alternates/LANDSCAPE_1200/Screenshot%202026-12-26%20164402.png',
      ),
    ).toContain('/alternates/LANDSCAPE_480/');
    expect(
      upgradeImageUrl('https://th-i.thgim.com/public/incoming/tl8csg/article71861305.ece/alternates/LANDSCAPE_1200/photo.jpg'),
    ).toBe('https://th-i.thgim.com/public/incoming/tl8csg/article71861305.ece/alternates/LANDSCAPE_1200/photo.jpg');
    expect(upgradeImageUrl('http://img.example.com/a.jpg')).toBe('https://img.example.com/a.jpg');
    expect(upgradeImageUrl('https://unknown.example.com/a.jpg?x=1')).toBe('https://unknown.example.com/a.jpg?x=1');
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

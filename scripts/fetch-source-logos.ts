/**
 * Downloads each publisher's own logo / favicon and normalises it into a
 * 128×128 WebP at public/logos/<source-id>.webp.
 *
 * The generated files are committed, so builds and deploys never need the
 * network for publisher marks. Run this only when refreshing logos:
 *
 *   npm run logos
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const LOGOS_DIR = path.join(ROOT, 'public', 'logos');
const TILE = 128;

const favicon = (domain: string): string => `https://www.google.com/s2/favicons?domain=${domain}&sz=256`;

/** Public logo sources for every publisher in scripts/sources.ts, in registry order. */
const LOGO_SOURCES: Array<{ id: string; name: string; url: string }> = [
  { id: 'the-hindu', name: 'The Hindu', url: favicon('thehindu.com') },
  { id: 'indian-express', name: 'The Indian Express', url: favicon('indianexpress.com') },
  { id: 'times-of-india', name: 'The Times of India', url: favicon('timesofindia.indiatimes.com') },
  { id: 'hindustan-times', name: 'Hindustan Times', url: favicon('hindustantimes.com') },
  { id: 'news18', name: 'News18', url: favicon('news18.com') },
  { id: 'ndtv', name: 'NDTV', url: 'https://www.ndtv.com/estatic/static/images/pwa/256x256.png' },
  { id: 'the-federal', name: 'The Federal', url: 'https://thefederal.com/images/icons/icon-512x512.png' },
  { id: 'the-south-first', name: 'The South First', url: favicon('thesouthfirst.com') },
  { id: 'bbc', name: 'BBC News', url: favicon('bbc.co.uk') },
  { id: 'npr', name: 'NPR', url: favicon('npr.org') },
  { id: 'aljazeera', name: 'Al Jazeera', url: favicon('aljazeera.com') },
  { id: 'livemint', name: 'Mint', url: favicon('livemint.com') },
  { id: 'business-standard', name: 'Business Standard', url: favicon('business-standard.com') },
  { id: 'economic-times', name: 'The Economic Times', url: favicon('economictimes.indiatimes.com') },
  { id: 'sportstar', name: 'Sportstar', url: favicon('sportstar.thehindu.com') },
  { id: 'espncricinfo', name: 'ESPNcricinfo', url: favicon('espncricinfo.com') },
  { id: 'vikatan', name: 'Vikatan', url: favicon('vikatan.com') },
  { id: 'abp-tamil', name: 'ABP Tamil', url: 'https://tamil.abplive.com/images/logo192x192.png' },
  { id: 'samayam-tamil', name: 'Samayam Tamil', url: favicon('tamil.samayam.com') },
  { id: 'news18-tamil', name: 'News18 Tamil', url: favicon('tamil.news18.com') },
  { id: 'oneindia-tamil', name: 'Oneindia Tamil', url: favicon('tamil.oneindia.com') },
  { id: 'dt-next', name: 'DT Next', url: favicon('dtnext.in') },
  { id: 'deccan-herald', name: 'Deccan Herald', url: favicon('deccanherald.com') },
  { id: 'covai-mail', name: 'Covai Mail', url: favicon('covaimail.com') },
];

async function fetchLogo(entry: { id: string; name: string; url: string }): Promise<Buffer> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(entry.url, {
        headers: {
          'user-agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36',
          accept: 'image/avif,image/webp,image/png,image/svg+xml,image/*,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      return await sharp(buf, { failOn: 'none' })
        .resize(TILE, TILE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 },
          kernel: 'lanczos3',
        })
        .webp({ quality: 86, alphaQuality: 100, effort: 6 })
        .toBuffer();
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
    }
  }
  throw new Error(`Could not fetch logo for ${entry.id}: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
}

async function main(): Promise<void> {
  await mkdir(LOGOS_DIR, { recursive: true });
  const results = await Promise.all(
    LOGO_SOURCES.map(async (entry) => {
      const logo = await fetchLogo(entry);
      await writeFile(path.join(LOGOS_DIR, `${entry.id}.webp`), logo);
      return `${entry.id}.webp: ${logo.length} bytes (${entry.name})`;
    }),
  );

  await writeFile(
    path.join(LOGOS_DIR, 'README.txt'),
    'Publisher logos / favicons fetched from each publisher’s own site or public favicon endpoint ' +
      'by scripts/fetch-source-logos.ts (npm run logos) and normalised to 128×128 WebP. ' +
      'They remain the trademarks of their respective publishers and are shown only to identify the source.\n',
    'utf8',
  );

  process.stdout.write(`Fetched ${results.length} publisher logos\n${results.join('\n')}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});

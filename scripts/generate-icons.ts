/**
 * Generates every favicon / PWA icon from design/icon-source.jpg.
 *
 * The source artwork is a flattened 1254×1254 JPEG with a white outer field.
 * We mask only that outer field (a fitted rounded rectangle matching the pastel
 * squircle edge), un-premultiply the anti-aliased border pixels so there is no
 * white fringe on dark browser chrome, then export transparent favicons and
 * opaque full-bleed variants for iOS / maskable use.
 *
 * Run: npm run icons
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SOURCE_PATH = path.join(ROOT, 'design', 'icon-source.jpg');
const PUBLIC_DIR = path.join(ROOT, 'public');
const ICONS_DIR = path.join(PUBLIC_DIR, 'icons');

/** Bounds and corner radius of the artwork's pastel rounded square in source pixels. */
const ART = { x0: 55.5, y0: 60.0, x1: 1194.5, y1: 1203.0, radius: 302 };
/** Centred square crop around the artwork (includes a few transparent edge pixels). */
const CROP = { left: 50, top: 57, size: 1150 };
const DARK_BACKDROP = '#0a0a0c';

function alphaAt(x: number, y: number): number {
  const cx = (ART.x0 + ART.x1) / 2;
  const cy = (ART.y0 + ART.y1) / 2;
  const hx = (ART.x1 - ART.x0) / 2;
  const hy = (ART.y1 - ART.y0) / 2;
  const px = x + 0.5 - cx;
  const py = y + 0.5 - cy;
  const qx = Math.abs(px) - hx + ART.radius;
  const qy = Math.abs(py) - hy + ART.radius;
  const distance = Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - ART.radius;
  return Math.max(0, Math.min(1, 0.5 - distance));
}

async function buildMaskedSquare(): Promise<Buffer> {
  const { data, info } = await sharp(SOURCE_PATH).raw().toBuffer({ resolveWithObject: true });
  const width = info.width;
  const height = info.height;
  const channels = info.channels;
  const rgba = Buffer.alloc(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const src = (y * width + x) * channels;
      const dst = (y * width + x) * 4;
      const alpha = alphaAt(x, y);
      if (alpha <= 0) continue;

      let r = data[src] ?? 0;
      let g = data[src + 1] ?? 0;
      let b = data[src + 2] ?? 0;

      // The JPEG's outer field is (254,254,254). At partially transparent edge
      // pixels, remove that white contribution so resampling does not leave a
      // pale rim around the icon on dark surfaces.
      if (alpha < 1) {
        const backdrop = 254;
        r = Math.max(0, Math.min(255, Math.round((r - (1 - alpha) * backdrop) / alpha)));
        g = Math.max(0, Math.min(255, Math.round((g - (1 - alpha) * backdrop) / alpha)));
        b = Math.max(0, Math.min(255, Math.round((b - (1 - alpha) * backdrop) / alpha)));
      }

      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = Math.round(alpha * 255);
    }
  }

  const masked = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return sharp(masked)
    .extract({ left: CROP.left, top: CROP.top, width: CROP.size, height: CROP.size })
    .png()
    .toBuffer();
}

/** PNG-in-ICO container (supported by every browser that reads ICO). */
function buildIco(images: Array<{ size: number; png: Buffer }>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries: Buffer[] = [];
  let offset = 6 + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)]);
}

function faviconSvg(png: Buffer): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="News Compiler">
  <image width="128" height="128" href="data:image/png;base64,${png.toString('base64')}" />
</svg>
`;
}

async function main(): Promise<void> {
  await mkdir(ICONS_DIR, { recursive: true });
  const square = await buildMaskedSquare();

  const pngAt = (size: number) =>
    sharp(square).resize(size, size, { kernel: 'lanczos3', fit: 'fill' }).png({ compressionLevel: 9 }).toBuffer();

  const [p16, p32, p48, p128, p192, p512] = await Promise.all(
    [16, 32, 48, 128, 192, 512].map((size) => pngAt(size)),
  );

  // Transparent favicons / bookmark icons: outer white field removed, pastel
  // rounded-square plus newspaper card preserved.
  await writeFile(path.join(PUBLIC_DIR, 'favicon-16.png'), p16!);
  await writeFile(path.join(PUBLIC_DIR, 'favicon-32.png'), p32!);
  await writeFile(path.join(PUBLIC_DIR, 'favicon.ico'), buildIco([
    { size: 16, png: p16! },
    { size: 32, png: p32! },
    { size: 48, png: p48! },
  ]));
  await writeFile(path.join(PUBLIC_DIR, 'favicon.svg'), faviconSvg(p128!), 'utf8');

  // PWA "any" icons are transparent so their rounded corners show the surface.
  await writeFile(path.join(ICONS_DIR, 'icon-192.png'), p192!);
  await writeFile(path.join(ICONS_DIR, 'icon-512.png'), p512!);

  // iOS touch icons and maskable icons should not rely on transparency. Put the
  // artwork on the app's ink backdrop so there is never a white corner.
  const appleTouch = await sharp({
    create: { width: 180, height: 180, channels: 3, background: DARK_BACKDROP },
  })
    .composite([{ input: await sharp(square).resize(172, 172, { kernel: 'lanczos3' }).png().toBuffer(), left: 4, top: 4 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), appleTouch);

  const maskable = await sharp({
    create: { width: 512, height: 512, channels: 3, background: DARK_BACKDROP },
  })
    .composite([{ input: await sharp(square).resize(420, 420, { kernel: 'lanczos3' }).png().toBuffer(), left: 46, top: 46 }])
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(path.join(ICONS_DIR, 'icon-maskable-512.png'), maskable);

  await writeFile(
    path.join(ICONS_DIR, 'README.txt'),
    'Generated by scripts/generate-icons.ts via npm run icons from design/icon-source.jpg. ' +
      'Favicons and purpose="any" icons are transparent outside the pastel rounded square; ' +
      'apple-touch-icon and maskable icon use an opaque ink backdrop.\n',
    'utf8',
  );

  const sizes = await Promise.all(
    ['favicon-16.png', 'favicon-32.png', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'].map(
      async (file) => `${file}: ${(await readFile(path.join(PUBLIC_DIR, file))).length} bytes`,
    ),
  );
  process.stdout.write(`Generated icons from design/icon-source.jpg\n${sizes.join('\n')}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});

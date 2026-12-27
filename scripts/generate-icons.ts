/**
 * Generates every favicon / PWA icon from design/icon-source.jpg.
 *
 * The source artwork is a flattened 1254×1254 JPEG with a white outer field.
 * We grade its soft pastel palette into the site's high-alert newsroom palette
 * (deep red field, ink masthead, newsprint paper, breaking-red rules, hazard
 * amber accents), mask only the outer white field along a fitted rounded
 * rectangle, un-premultiply the anti-aliased border pixels, and export
 * transparent favicons plus opaque full-bleed variants for iOS / maskable use.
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

/** Bounds and corner radius of the artwork's rounded square in source pixels. */
const ART = { x0: 55.5, y0: 60.0, x1: 1194.5, y1: 1203.0, radius: 302 };
/** Centred square crop around the artwork (includes a few transparent edge pixels). */
const CROP = { left: 50, top: 57, size: 1150 };
const DARK_BACKDROP = '#07080a';

/** Geometry (source pixels) of the newspaper sheet in the artwork. */
const FRONT_PAGE = { x0: 224, y0: 200, x1: 987, y1: 1042, rad: 58 };
const FOLD_CREASE = 630; // front page top-right corner is cut by x - y <= 630
const BACK_PAGE = { x0: 868, y0: 245, x1: 1028, y1: 1012, rad: 80 };
const ARTICLE_IMAGE = { x0: 284, y0: 503, x1: 620, y1: 701, rad: 28 };
const AMBER_BLOCK = { x0: 731, y0: 731, x1: 945, y1: 883, rad: 25 };

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function rgb2hsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

function hsv2rgb(h: number, s: number, v: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

interface RoundRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  rad: number;
}

function sdRoundRect(x: number, y: number, rect: RoundRect): number {
  const cx = (rect.x0 + rect.x1) / 2;
  const cy = (rect.y0 + rect.y1) / 2;
  const hx = (rect.x1 - rect.x0) / 2;
  const hy = (rect.y1 - rect.y0) / 2;
  const qx = Math.abs(x - cx) - hx + rect.rad;
  const qy = Math.abs(y - cy) - hy + rect.rad;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - rect.rad;
}

const rectCoverage = (x: number, y: number, rect: RoundRect): number => clamp(0.5 - sdRoundRect(x, y, rect));

/** Newsprint, text bars and masthead ink: continuous tone map from the source. */
function paperTone(s: number, v: number): [number, number, number] {
  const vt = 0.06 + 0.915 * Math.pow(clamp((v - 0.42) / 0.57), 1.45);
  const st = clamp(0.05 + s * 0.62, 0.03, 0.3);
  const ht = 38 - clamp(s, 0, 0.3) * 85;
  return hsv2rgb(ht, st, vt);
}

const mixed = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [
  Math.round(lerp(a[0]!, b[0]!, t)),
  Math.round(lerp(a[1]!, b[1]!, t)),
  Math.round(lerp(a[2]!, b[2]!, t)),
];

function cardColor(
  x: number,
  y: number,
  h: number,
  s: number,
  v: number,
  waveW: number,
): [number, number, number] {
  const imageA = rectCoverage(x, y, ARTICLE_IMAGE);
  if (imageA > 0) {
    // Amber-gold sky over deep red dunes, keeping the ridge smooth.
    const tx = clamp((x - ARTICLE_IMAGE.x0) / (ARTICLE_IMAGE.x1 - ARTICLE_IMAGE.x0));
    const sky = hsv2rgb(46 - 16 * tx, clamp(0.72 + s * 0.4, 0.5, 0.9), clamp(0.86 + (v - 0.94) * 1.2, 0.84, 0.995));
    const wave = hsv2rgb(357, clamp(0.78 + (s - 0.25) * 0.5, 0.74, 0.92), clamp(0.58 + (v - 0.87) * 1.1, 0.5, 0.84));
    const paper = paperTone(s, v);
    return mixed(paper, mixed(sky, wave, waveW), imageA);
  }

  const amberA = rectCoverage(x, y, AMBER_BLOCK);
  if (amberA > 0) {
    const amber = hsv2rgb(41, clamp(s * 2.8, 0.02, 0.96), clamp(v * 0.985, 0.85, 0.995));
    const paper = paperTone(s, v);
    return mixed(paper, amber, amberA);
  }

  const base = paperTone(s, v);
  // Saturated blue rules in the source become alert red.
  const isBlueHue = h >= 190 && h <= 262;
  const blueWeight = isBlueHue ? smoothstep(0.33, 0.52, s) * smoothstep(0.62, 0.8, v) : 0;
  if (blueWeight <= 0) return base;
  const red = hsv2rgb(1.5, 0.82 + clamp(s - 0.5, 0, 0.4) * 0.15, clamp(v * 0.94, 0.5, 0.93));
  return mixed(base, red, blueWeight);
}

/** Deep alert-red field: vermilion top-left, crimson right, near-black maroon base. */
function background(x: number, y: number, r: number, g: number, b: number): [number, number, number] {
  const nx = clamp((x - 60) / (1195 - 60));
  const ny = clamp((y - 62) / (1203 - 62));
  const vBase = lerp(lerp(0.9, 0.74, nx), lerp(0.52, 0.17, nx), ny);
  const hBase = 11 - 17 * nx + 5 * ny;
  const sBase = 0.84 - 0.06 * nx;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  // Original lighting averages ~0.86; keep soft bevel highlights and shadows.
  const light = (lum - 0.86) * 0.62;
  return hsv2rgb(hBase, sBase, clamp(vBase + light, 0.05, 0.97));
}

const ART_RECT: RoundRect = { x0: ART.x0, y0: ART.y0, x1: ART.x1, y1: ART.y1, rad: ART.radius };

function alphaAt(x: number, y: number): number {
  return clamp(0.5 - sdRoundRect(x + 0.5, y + 0.5, ART_RECT));
}

function unblendOuterWhite(value: number, alpha: number): number {
  // The source JPEG blends the squircle edge into a (254,254,254) white field.
  return Math.max(0, Math.min(255, Math.round((value - (1 - alpha) * 254) / alpha)));
}

/**
 * Grades the artwork into the alert palette and returns a transparent square
 * icon (cropped and anti-aliased at the squircle edge) as a PNG buffer.
 */
async function buildAlertIconSquare(): Promise<Buffer> {
  const { data, info } = await sharp(SOURCE_PATH).raw().toBuffer({ resolveWithObject: true });
  const width = info.width;
  const height = info.height;
  const channels = info.channels;

  // Precompute a slightly blurred blue-wave mask for the article image so the
  // ridge between the amber sky and red dunes stays clean across JPEG noise.
  const waveRaw = new Float32Array(width * height);
  for (let y = ARTICLE_IMAGE.y0 - 4; y <= ARTICLE_IMAGE.y1 + 4; y += 1) {
    for (let x = ARTICLE_IMAGE.x0 - 4; x <= ARTICLE_IMAGE.x1 + 4; x += 1) {
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const i = (y * width + x) * channels;
      const [h, s, v] = rgb2hsv(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      const blueish = h >= 190 && h <= 270 ? 1 : 0;
      waveRaw[y * width + x] = blueish * smoothstep(0.15, 0.27, s) * (1 - smoothstep(0.925, 0.955, v));
    }
  }
  const waveBlur = new Float32Array(width * height);
  for (let y = ARTICLE_IMAGE.y0 - 4; y <= ARTICLE_IMAGE.y1 + 4; y += 1) {
    for (let x = ARTICLE_IMAGE.x0 - 4; x <= ARTICLE_IMAGE.x1 + 4; x += 1) {
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      let sum = 0;
      let count = 0;
      for (let dy = -3; dy <= 3; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          sum += waveRaw[yy * width + xx] ?? 0;
          count += 1;
        }
      }
      waveBlur[y * width + x] = sum / count;
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = alphaAt(x, y);
      if (alpha <= 0) continue;

      const src = (y * width + x) * channels;
      const dst = (y * width + x) * 4;
      let r = data[src] ?? 0;
      let g = data[src + 1] ?? 0;
      let b = data[src + 2] ?? 0;
      if (alpha < 1) {
        // Recover the unblended artwork colour before grading so anti-aliased
        // edge pixels do not carry a pale fringe on dark surfaces.
        r = unblendOuterWhite(r, alpha);
        g = unblendOuterWhite(g, alpha);
        b = unblendOuterWhite(b, alpha);
      }

      const [h, s, v] = rgb2hsv(r, g, b);
      const cx = x + 0.5;
      const cy = y + 0.5;
      const frontSd = Math.max(sdRoundRect(cx, cy, FRONT_PAGE), (cx - cy - FOLD_CREASE) / Math.SQRT2);
      const paperMask = Math.max(clamp(0.5 - frontSd), rectCoverage(cx, cy, BACK_PAGE));
      const card = cardColor(cx, cy, h, s, v, waveBlur[y * width + x] ?? 0);
      const field = background(cx, cy, r, g, b);
      const out = paperMask <= 0 ? field : paperMask >= 1 ? card : mixed(field, card, paperMask);

      rgba[dst] = out[0];
      rgba[dst + 1] = out[1];
      rgba[dst + 2] = out[2];
      rgba[dst + 3] = Math.round(alpha * 255);
    }
  }

  const graded = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return sharp(graded)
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
  const square = await buildAlertIconSquare();

  const pngAt = (size: number) =>
    sharp(square).resize(size, size, { kernel: 'lanczos3', fit: 'fill' }).png({ compressionLevel: 9 }).toBuffer();

  const [p16, p32, p48, p128, p192, p512] = await Promise.all(
    [16, 32, 48, 128, 192, 512].map((size) => pngAt(size)),
  );

  // Transparent favicons / bookmark icons: outer white field removed, graded
  // alert-red squircle plus newsprint card preserved.
  await writeFile(path.join(PUBLIC_DIR, 'favicon-16.png'), p16!);
  await writeFile(path.join(PUBLIC_DIR, 'favicon-32.png'), p32!);
  await writeFile(
    path.join(PUBLIC_DIR, 'favicon.ico'),
    buildIco([
      { size: 16, png: p16! },
      { size: 32, png: p32! },
      { size: 48, png: p48! },
    ]),
  );
  await writeFile(path.join(PUBLIC_DIR, 'favicon.svg'), faviconSvg(p128!), 'utf8');

  // PWA "any" icons are transparent so their rounded corners show the surface.
  await writeFile(path.join(ICONS_DIR, 'icon-192.png'), p192!);
  await writeFile(path.join(ICONS_DIR, 'icon-512.png'), p512!);

  // iOS touch icons and maskable icons should not rely on transparency. Put the
  // artwork on the app's ink backdrop so there is never a white corner.
  const appleTouch = await sharp({
    create: { width: 180, height: 180, channels: 3, background: DARK_BACKDROP },
  })
    .composite([
      { input: await sharp(square).resize(172, 172, { kernel: 'lanczos3' }).png().toBuffer(), left: 4, top: 4 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), appleTouch);

  const maskable = await sharp({
    create: { width: 512, height: 512, channels: 3, background: DARK_BACKDROP },
  })
    .composite([
      { input: await sharp(square).resize(420, 420, { kernel: 'lanczos3' }).png().toBuffer(), left: 46, top: 46 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(path.join(ICONS_DIR, 'icon-maskable-512.png'), maskable);

  await writeFile(
    path.join(ICONS_DIR, 'README.txt'),
    'Generated by scripts/generate-icons.ts via npm run icons from design/icon-source.jpg. ' +
      'The artwork is graded into the alert red / newsprint / amber palette. ' +
      'Favicons and purpose="any" icons are transparent outside the rounded square; ' +
      'apple-touch-icon and maskable icon use an opaque ink backdrop.\n',
    'utf8',
  );

  const sizes = await Promise.all(
    [
      'favicon-16.png',
      'favicon-32.png',
      'favicon.ico',
      'favicon.svg',
      'apple-touch-icon.png',
      'icons/icon-192.png',
      'icons/icon-512.png',
      'icons/icon-maskable-512.png',
    ].map(async (file) => `${file}: ${(await readFile(path.join(PUBLIC_DIR, file))).length} bytes`),
  );
  process.stdout.write(`Generated icons from design/icon-source.jpg\n${sizes.join('\n')}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});

/**
 * Shared vector geometry for the News Compiler brand mark.
 * Used by the React <BrandMark /> component and by scripts/generate-icons.ts
 * so the in-app mark and every favicon / PWA icon never drift apart.
 */
export type BrandMarkShape =
  | {
      type: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      rx: number;
      fill: string;
      fillOpacity?: number;
    }
  | { type: 'path'; d: string; fill: string; fillOpacity?: number };

export const BRAND_MARK_VIEWBOX = '0 0 64 64';

export const BRAND_MARK_SHAPES: readonly BrandMarkShape[] = [
  { type: 'rect', x: 0, y: 0, width: 64, height: 64, rx: 17, fill: '#d9221c' },
  {
    type: 'path',
    d: 'M0 42C16 55 45 50 64 28V47C64 56.4 56.4 64 47 64H17C7.6 64 0 56.4 0 47V42Z',
    fill: '#5b0b0b',
    fillOpacity: 0.72,
  },
  { type: 'rect', x: 14, y: 11, width: 36, height: 42, rx: 5.5, fill: '#f7f1e6' },
  { type: 'rect', x: 20, y: 17, width: 24, height: 5.6, rx: 1.6, fill: '#17100f' },
  { type: 'rect', x: 20, y: 25.6, width: 24, height: 3, rx: 1.5, fill: '#ff3b30' },
  { type: 'rect', x: 20, y: 32, width: 12, height: 2.8, rx: 1.4, fill: '#8b776c' },
  { type: 'rect', x: 35, y: 31.5, width: 9, height: 9.5, rx: 2.2, fill: '#ffb000' },
  { type: 'rect', x: 20, y: 38, width: 12, height: 2.8, rx: 1.4, fill: '#8b776c' },
  { type: 'rect', x: 20, y: 44, width: 15, height: 3, rx: 1.5, fill: '#ff3b30' },
];

const opacityAttr = (value: number | undefined): string =>
  value === undefined ? '' : ` fill-opacity="${value}"`;

/** Raw SVG shape markup for the 64×64 viewBox (no outer <svg> wrapper). */
export function brandMarkInnerSvg(): string {
  return BRAND_MARK_SHAPES.map((shape) => {
    if (shape.type === 'rect') {
      return `<rect x="${shape.x}" y="${shape.y}" width="${shape.width}" height="${shape.height}" rx="${shape.rx}" fill="${shape.fill}"${opacityAttr(shape.fillOpacity)}/>`;
    }
    return `<path d="${shape.d}" fill="${shape.fill}"${opacityAttr(shape.fillOpacity)}/>`;
  }).join('');
}

/** Standalone SVG document for favicons / rasterising. */
export function brandMarkSvgDocument(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BRAND_MARK_VIEWBOX}" role="img" aria-label="News Compiler"><title>News Compiler</title>${brandMarkInnerSvg()}</svg>\n`;
}

// Safari refuses a canvas above 16.7 megapixels, and every result passes through one.
export const MAX_OUTPUT_PIXELS = 4096 * 4096;
export const MODEL_SCALE = 4;

export type Scale = 2 | 4;

export function scaleFor(width: number, height: number): Scale | null {
  const pixels = width * height;
  if (pixels * 16 <= MAX_OUTPUT_PIXELS) return 4;
  if (pixels * 4 <= MAX_OUTPUT_PIXELS) return 2;
  return null;
}

export type Tile = { x: number; y: number; width: number; height: number; padX: number; padY: number; padWidth: number; padHeight: number };

/** Core tiles cover the image once; each reads a padded area so the model sees context across the seam. */
export function tiles(width: number, height: number, size: number, pad: number): Tile[] {
  const list: Tile[] = [];
  for (let y = 0; y < height; y += size) {
    for (let x = 0; x < width; x += size) {
      const w = Math.min(size, width - x);
      const h = Math.min(size, height - y);
      const padX = Math.max(0, x - pad);
      const padY = Math.max(0, y - pad);
      list.push({
        x,
        y,
        width: w,
        height: h,
        padX,
        padY,
        padWidth: Math.min(width, x + w + pad) - padX,
        padHeight: Math.min(height, y + h + pad) - padY,
      });
    }
  }
  return list;
}

const KEEP = new Set(['image/jpeg', 'image/webp']);

export const outputType = (input: string) => (KEEP.has(input) ? input : 'image/png');

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };

export function outputName(name: string, type: string) {
  const base = name.replace(/\.[^./\\]*$/, '') || 'image';
  return `${base}-pumped.${EXTENSIONS[outputType(type)]}`;
}

const LABELS: Record<string, string> = { 'image/jpeg': 'JPEG', 'image/webp': 'WebP', 'image/png': 'PNG' };

export const formatLabel = (type: string) => LABELS[outputType(type)];

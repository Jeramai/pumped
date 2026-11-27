import type { Stage } from '@/lib/formats';

const ERROR_MESSAGES: Record<string, string> = {
  too_large: 'This file is larger than 25 MB.',
  unsupported_image: 'Use a PNG, JPEG, WebP, GIF, BMP or AVIF image.',
  timeout: 'This took too long. Check your connection and try again.',
  sample: 'Could not load the sample. Try again.',
  too_big: 'This image is already large. Use one up to 4 megapixels.',
};

export function errorMessage(code: string): string {
  return ERROR_MESSAGES[code] ?? 'We could not upscale this image. Try another image.';
}

export function stageLabel(stage: Stage | null): string {
  if (stage === 'download') return 'Loading the model';
  if (stage === 'upscale') return 'Upscaling';
  return 'Starting';
}

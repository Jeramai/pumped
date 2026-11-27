export const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp', 'image/avif'];
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export type Stage = 'download' | 'upscale';

export type WorkerRequest = { bytes: ArrayBuffer; type: string } | { warm: true };

export type WorkerEvent =
  | { type: 'progress'; stage: Stage; percent: number | null }
  | { type: 'result'; bytes: ArrayBuffer; mime: string; width: number; height: number; scale: number }
  | { type: 'error'; code: string };

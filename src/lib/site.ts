// The deploy sets both; a GitHub project page serves the site under /<repo>.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN ?? 'http://localhost:3000';
export const SITE_URL = `${SITE_ORIGIN}${BASE_PATH}`;

export const SITE_NAME = 'Pumped';
export const SITE_TITLE = 'Pumped: upscale any image to 4× in your browser';
export const SITE_DESCRIPTION =
  'Upscale a photo to 4× its size with AI, in your browser. Free, with no upload, no account and no watermark.';

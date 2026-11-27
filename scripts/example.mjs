import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import * as ort from 'onnxruntime-web';

const SAMPLE = 'dog';
const CROP = { x: 50, y: 30, width: 300, height: 158 };
const SHOT = { file: 'src/app/opengraph-image.jpg', width: 1200, height: 630 };

const web = new URL('../', import.meta.url);
const jpg = readFileSync(new URL(`public/samples/${SAMPLE}.jpg`, web));
const model = readFileSync(new URL('public/models/realesr-general-x4v3.onnx', web));

const browser = await chromium.launch();
const page = await browser.newPage();
const source = `data:image/jpeg;base64,${jpg.toString('base64')}`;
const load = `(src) => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src; })`;

const rgba = await page.evaluate(
  async ({ source, crop, load }) => {
    const img = await eval(load)(source);
    const canvas = new OffscreenCanvas(crop.width, crop.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, -crop.x, -crop.y);
    return Array.from(ctx.getImageData(0, 0, crop.width, crop.height).data);
  },
  { source, crop: CROP, load },
);

const { width, height } = CROP;
const plane = width * height;
const input = new Float32Array(3 * plane);
for (let i = 0; i < plane; i++) for (let c = 0; c < 3; c++) input[c * plane + i] = rgba[i * 4 + c] / 255;
const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
const result = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, height, width]) });
const output = result[session.outputNames[0]].data;
const [outWidth, outHeight] = [width * 4, height * 4];
const outPlane = outWidth * outHeight;
const upscaled = new Array(outPlane * 4);
for (let i = 0; i < outPlane; i++) {
  for (let c = 0; c < 3; c++) upscaled[i * 4 + c] = Math.round(Math.min(1, Math.max(0, output[c * outPlane + i])) * 255);
  upscaled[i * 4 + 3] = 255;
}

const url = await page.evaluate(
  async ({ source, crop, upscaled, outWidth, outHeight, shot, load }) => {
    const img = await eval(load)(source);
    const canvas = document.createElement('canvas');
    canvas.width = shot.width;
    canvas.height = shot.height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, outWidth, outHeight);
    const sharp = new OffscreenCanvas(outWidth, outHeight);
    sharp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(upscaled), outWidth, outHeight), 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(shot.width / 2, 0, shot.width / 2, shot.height);
    ctx.clip();
    ctx.drawImage(sharp, 0, 0);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(shot.width / 2 - 2, 0, 4, shot.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  },
  { source, crop: CROP, upscaled, outWidth, outHeight, shot: SHOT, load },
);
writeFileSync(new URL(SHOT.file, web), Buffer.from(url.split(',')[1], 'base64'));
await browser.close();

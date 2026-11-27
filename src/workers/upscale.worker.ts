import * as ort from 'onnxruntime-web/webgpu';
import type { WorkerEvent, WorkerRequest } from '@/lib/formats';
import { hasGpu } from '@/lib/gpu';
import { MODEL_SCALE, outputType, scaleFor, tiles, type Tile } from '@/lib/plan';
import { BASE_PATH } from '@/lib/site';

const MODEL_URL = `${BASE_PATH}/models/realesr-general-x4v3.onnx`;
const TILE = 512;
// The model sees about 17 px around each pixel, so this much context hides the tile seams.
const PAD = 16;
const JPEG_QUALITY = 0.92;

// The default of 4 threads left half the speed unused in tests; half the cores leaves room for a second worker.
ort.env.wasm.numThreads = Math.min(8, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
ort.env.wasm.wasmPaths = {
  mjs: new URL('onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs', import.meta.url).href,
  wasm: new URL('onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm', import.meta.url).href,
};

function post(event: WorkerEvent, transfer: Transferable[] = []) {
  self.postMessage(event, { transfer });
}

let downloaded = 0;

async function fetchModel() {
  const response = await fetch(new URL(MODEL_URL, self.location.origin));
  if (!response.ok || !response.body) throw new Error('model');
  const total = Number(response.headers.get('content-length')) || 0;
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (const reader = response.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (total) {
      downloaded = Math.round((loaded / total) * 100);
      post({ type: 'progress', stage: 'download', percent: downloaded });
    }
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

async function load() {
  const model = await fetchModel();
  if (await hasGpu()) {
    try {
      return await ort.InferenceSession.create(model, { executionProviders: ['webgpu'] });
    } catch {
      // A GPU can still fail to build the session; the CPU path always works.
    }
  }
  return ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
}

let session: Promise<ort.InferenceSession> | null = null;
let ready = false;

function loaded() {
  session ??= load().then(
    (value) => {
      ready = true;
      return value;
    },
    (error) => {
      session = null;
      throw error;
    },
  );
  return session;
}

function pixels(bitmap: ImageBitmap, width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height).data;
}

function input(source: Uint8ClampedArray, width: number, tile: Tile) {
  const { padX, padY, padWidth: w, padHeight: h } = tile;
  const plane = w * h;
  const data = new Float32Array(3 * plane);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = ((padY + y) * width + padX + x) * 4;
      const to = y * w + x;
      data[to] = source[from] / 255;
      data[plane + to] = source[from + 1] / 255;
      data[2 * plane + to] = source[from + 2] / 255;
    }
  }
  return new ort.Tensor('float32', data, [1, 3, h, w]);
}

// Writes the tile's core into the result; at 2x each output pixel averages a 2x2 block of the 4x output.
function place(output: Float32Array, tile: Tile, target: Uint8ClampedArray, targetWidth: number, scale: number) {
  const step = MODEL_SCALE / scale;
  const outWidth = tile.padWidth * MODEL_SCALE;
  const plane = outWidth * tile.padHeight * MODEL_SCALE;
  const offsetX = (tile.x - tile.padX) * MODEL_SCALE;
  const offsetY = (tile.y - tile.padY) * MODEL_SCALE;
  const area = step * step;
  for (let y = 0; y < tile.height * scale; y++) {
    for (let x = 0; x < tile.width * scale; x++) {
      const to = ((tile.y * scale + y) * targetWidth + tile.x * scale + x) * 4;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = 0; dy < step; dy++) {
          const row = c * plane + (offsetY + y * step + dy) * outWidth + offsetX + x * step;
          for (let dx = 0; dx < step; dx++) sum += output[row + dx];
        }
        target[to + c] = (sum / area) * 255;
      }
    }
  }
}

async function upscale(bytes: ArrayBuffer, type: string) {
  const bitmap = await createImageBitmap(new Blob([bytes], { type }), { premultiplyAlpha: 'none' }).catch(() => {
    throw new Error('unsupported_image');
  });
  const { width, height } = bitmap;
  const scale = scaleFor(width, height);
  if (!scale) throw new Error('too_big');
  const model = await loaded();
  post({ type: 'progress', stage: 'upscale', percent: 0 });

  const source = pixels(bitmap, width, height);
  const outWidth = width * scale;
  const outHeight = height * scale;
  // The model draws colour only; a smooth resize of the alpha keeps a cutout's edges.
  const hasAlpha = source.some((value, index) => index % 4 === 3 && value < 255);
  const target = hasAlpha ? pixels(bitmap, outWidth, outHeight) : new Uint8ClampedArray(outWidth * outHeight * 4).fill(255);
  bitmap.close();

  const list = tiles(width, height, TILE, PAD);
  for (const [index, tile] of list.entries()) {
    const feeds = { [model.inputNames[0]]: input(source, width, tile) };
    const result = await model.run(feeds);
    const output = result[model.outputNames[0]];
    place(output.data as Float32Array, tile, target, outWidth, scale);
    output.dispose();
    post({ type: 'progress', stage: 'upscale', percent: Math.round(((index + 1) / list.length) * 100) });
  }

  const canvas = new OffscreenCanvas(outWidth, outHeight);
  canvas.getContext('2d')?.putImageData(new ImageData(target, outWidth, outHeight), 0, 0);
  const mime = outputType(type);
  const blob = await canvas.convertToBlob({ type: mime, quality: JPEG_QUALITY });
  return { bytes: await blob.arrayBuffer(), mime, width: outWidth, height: outHeight, scale };
}

const KNOWN = new Set(['unsupported_image', 'too_big']);

self.onmessage = async ({ data }: MessageEvent<WorkerRequest>) => {
  if (!('bytes' in data)) {
    loaded().catch(() => {});
    return;
  }
  try {
    // A job that arrives during a warm-up load picks up its progress from here.
    if (!ready) post({ type: 'progress', stage: 'download', percent: downloaded });
    const result = await upscale(data.bytes, data.type);
    post({ type: 'result', ...result }, [result.bytes]);
  } catch (error) {
    const code = error instanceof Error && KNOWN.has(error.message) ? error.message : 'failed';
    post({ type: 'error', code });
  }
};

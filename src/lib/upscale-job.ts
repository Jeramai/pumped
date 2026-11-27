import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES, type Stage, type WorkerEvent, type WorkerRequest } from '@/lib/formats';
import { hasGpu } from '@/lib/gpu';

// The first run downloads the model, so only a job whose progress stops is ended.
const STALL_TIMEOUT_MS = 90_000;

export type Progress = { stage: Stage; percent: number | null };
export type JobResult = { blob: Blob; width: number; height: number; scale: number };

export class JobError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export function fileProblem(file: File) {
  if (file.type && !ACCEPTED_TYPES.includes(file.type)) return 'unsupported_image';
  if (file.size > MAX_UPLOAD_BYTES) return 'too_large';
  return null;
}

export function newWorker() {
  return new Worker(new URL('../workers/upscale.worker.ts', import.meta.url), { type: 'module' });
}

// Each worker runs its own model on its own threads; a third worker gained little in Lifted's tests.
export function poolSize() {
  const cores = navigator.hardwareConcurrency || 2;
  const gigabytes = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? (cores >= 8 ? 8 : 4);
  return Math.max(1, Math.min(2, Math.floor(cores / 4), Math.floor(gigabytes / 4)));
}

// The primary worker serves both flows and stays loaded between them.
let shared: Worker | null = null;
// An idle worker keeps its WebAssembly memory at its peak; only a stopped worker gives it back.
const IDLE_MS = 60_000;
let idleTimer = 0;

function idleSoon() {
  clearTimeout(idleTimer);
  idleTimer = window.setTimeout(dropWorker, IDLE_MS);
}

export function sharedWorker() {
  shared ??= newWorker();
  return shared;
}

export const workerStarted = () => shared !== null;

let gpu: Promise<boolean> | null = null;
export function fastGpu() {
  gpu ??= hasGpu();
  return gpu;
}

// A CPU page that is not isolated yet waits, so the isolation reload can still run first.
export async function warmUp() {
  if (shared || !(crossOriginIsolated || (await fastGpu()))) return;
  const request: WorkerRequest = { warm: true };
  sharedWorker().postMessage(request);
  idleSoon();
}

export function dropWorker() {
  clearTimeout(idleTimer);
  shared?.terminate();
  shared = null;
}

export function runJob(worker: Worker, file: File, onProgress: (progress: Progress) => void): Promise<JobResult> {
  const primary = worker === shared;
  if (primary) clearTimeout(idleTimer);
  return new Promise((resolve, reject) => {
    let timer = setTimeout(() => reject(new JobError('timeout')), STALL_TIMEOUT_MS);
    const settle = () => {
      clearTimeout(timer);
      if (primary && worker === shared) idleSoon();
    };

    worker.onerror = () => {
      settle();
      reject(new JobError('failed'));
    };
    worker.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
      if (data.type === 'progress') {
        clearTimeout(timer);
        timer = setTimeout(() => reject(new JobError('timeout')), STALL_TIMEOUT_MS);
        onProgress(data);
        return;
      }
      settle();
      if (data.type === 'error') return reject(new JobError(data.code));
      resolve({ blob: new Blob([data.bytes], { type: data.mime }), width: data.width, height: data.height, scale: data.scale });
    };

    file.arrayBuffer().then(
      (bytes) => {
        const request: WorkerRequest = { bytes, type: file.type };
        worker.postMessage(request, [request.bytes]);
      },
      () => {
        settle();
        reject(new JobError('failed'));
      },
    );
  });
}

export function jobErrorCode(error: unknown) {
  return error instanceof JobError ? error.code : 'failed';
}

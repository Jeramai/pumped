'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/lib/messages';
import { dropWorker, fileProblem, jobErrorCode, newWorker, poolSize, runJob, sharedWorker } from '@/lib/upscale-job';
import { outputName } from '@/lib/plan';
import { thumbnail } from '@/lib/thumbnail';
import { uniqueNames, zip } from '@/lib/zip';

export const MAX_BULK_FILES = 100;
// The same file fails the same way again for these codes, so they get no retry and keep the worker.
const FINAL_ERRORS = new Set(['unsupported_image', 'too_large', 'too_big']);

export type BulkItem = {
  id: number;
  file: File;
  previewUrl: string;
  thumbUrl: string | null;
  status: 'queued' | 'working' | 'done' | 'error';
  result: { blob: Blob; url: string; thumbUrl: string; width: number; height: number; scale: number } | null;
  error: string | null;
  retryable: boolean;
};

// Extra workers start after the first result, so the model downloads once and they read it from the cache.
type Run = { pending: number[]; runners: number; warm: boolean; primaryBusy: boolean; extras: Set<Worker> };

function revoke(items: BulkItem[]) {
  for (const item of items) {
    URL.revokeObjectURL(item.previewUrl);
    if (item.thumbUrl) URL.revokeObjectURL(item.thumbUrl);
    if (item.result) {
      URL.revokeObjectURL(item.result.url);
      URL.revokeObjectURL(item.result.thumbUrl);
    }
  }
}

export function useBulkUpscale() {
  const [items, setItems] = useState<BulkItem[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [loading, setLoading] = useState<number | null>(null);
  const itemsRef = useRef(items);
  const runRef = useRef<Run | null>(null);

  const patch = useCallback((id: number, change: Partial<BulkItem>) => {
    itemsRef.current = itemsRef.current.map((item) => (item.id === id ? { ...item, ...change } : item));
    setItems(itemsRef.current);
  }, []);

  const stop = useCallback(() => {
    const run = runRef.current;
    if (!run) return;
    runRef.current = null;
    if (run.primaryBusy) dropWorker();
    run.extras.forEach((worker) => worker.terminate());
    run.extras.clear();
    setLoading(null);
  }, []);

  const runner = useCallback(
    async function work(run: Run, extra: boolean) {
      run.runners += 1;
      const current = () => runRef.current === run;
      let own: Worker | null = null;
      const worker = () => {
        if (!extra) return sharedWorker();
        if (!own) {
          own = newWorker();
          run.extras.add(own);
        }
        return own;
      };
      const release = () => {
        if (!own) return;
        own.terminate();
        run.extras.delete(own);
        own = null;
      };

      for (let id = run.pending.shift(); id !== undefined && current(); id = run.pending.shift()) {
        const file = itemsRef.current.find((item) => item.id === id)?.file;
        if (!file) continue;
        const jobId = id;
        patch(jobId, { status: 'working' });
        if (!extra) run.primaryBusy = true;
        try {
          const result = await runJob(worker(), file, ({ stage, percent }) => {
            if (current() && !run.warm && !extra && stage === 'download') setLoading(percent ?? 0);
          });
          const url = URL.createObjectURL(result.blob);
          const thumbUrl = await thumbnail(result.blob).catch(() => url);
          if (!current()) {
            URL.revokeObjectURL(url);
            URL.revokeObjectURL(thumbUrl);
            return;
          }
          patch(jobId, { status: 'done', result: { ...result, url, thumbUrl } });
          if (!run.warm) {
            run.warm = true;
            setLoading(null);
            while (run.runners < poolSize() && run.pending.length > 0) void work(run, true);
          }
        } catch (error) {
          if (!current()) return;
          const code = jobErrorCode(error);
          const final = FINAL_ERRORS.has(code);
          if (!final && extra) release();
          if (!final && !extra) dropWorker();
          if (!run.warm) setLoading(null);
          patch(jobId, { status: 'error', error: errorMessage(code), retryable: !final });
        } finally {
          if (!extra) run.primaryBusy = false;
        }
      }
      release();
      run.runners -= 1;
    },
    [patch],
  );

  // One at a time: each decode holds a full photo for a moment.
  const thumbs = useCallback(
    async (run: Run) => {
      for (const { id, file, previewUrl } of itemsRef.current) {
        const url = await thumbnail(file).catch(() => previewUrl);
        if (runRef.current !== run) return URL.revokeObjectURL(url);
        patch(id, { thumbUrl: url });
      }
    },
    [patch],
  );

  const reset = useCallback(() => {
    stop();
    revoke(itemsRef.current);
    itemsRef.current = [];
    setItems([]);
    setSkipped(0);
  }, [stop]);

  const start = useCallback(
    (files: File[]) => {
      reset();
      setSkipped(Math.max(0, files.length - MAX_BULK_FILES));
      itemsRef.current = files.slice(0, MAX_BULK_FILES).map((file, id) => {
        const problem = fileProblem(file);
        return {
          id,
          file,
          previewUrl: URL.createObjectURL(file),
          thumbUrl: null,
          status: problem ? 'error' : 'queued',
          result: null,
          error: problem && errorMessage(problem),
          retryable: false,
        };
      });
      setItems(itemsRef.current);
      const pending = itemsRef.current.filter((item) => item.status === 'queued').map((item) => item.id);
      const run: Run = { pending, runners: 0, warm: false, primaryBusy: false, extras: new Set() };
      runRef.current = run;
      void runner(run, false);
      void thumbs(run);
    },
    [reset, runner, thumbs],
  );

  const retry = useCallback(
    (id: number) => {
      const run = runRef.current;
      const item = itemsRef.current.find((entry) => entry.id === id);
      if (!run || !item?.retryable) return;
      patch(id, { status: 'queued', error: null, retryable: false });
      run.pending.push(id);
      if (run.runners === 0) void runner(run, false);
    },
    [patch, runner],
  );

  const archive = useCallback(() => {
    const done = itemsRef.current.flatMap(({ file, result }) => (result ? [{ file, result }] : []));
    const names = uniqueNames(done.map(({ file }) => outputName(file.name, file.type)));
    return zip(done.map(({ result }, index) => ({ name: names[index], data: result.blob })));
  }, []);

  useEffect(
    () => () => {
      stop();
      revoke(itemsRef.current);
    },
    [stop],
  );

  return { items, skipped, loading, start, reset, retry, archive };
}

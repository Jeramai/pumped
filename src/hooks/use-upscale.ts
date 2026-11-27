'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Stage } from '@/lib/formats';
import { errorMessage } from '@/lib/messages';
import { dropWorker, fileProblem, jobErrorCode, runJob, sharedWorker } from '@/lib/upscale-job';

export type UpscaleState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'working'; file: File; previewUrl: string; stage: Stage | null; percent: number | null }
  | { status: 'done'; file: File; previewUrl: string; result: Blob; resultUrl: string; width: number; height: number; scale: number };

function revoke(state: UpscaleState) {
  if (state.status === 'working' || state.status === 'done') URL.revokeObjectURL(state.previewUrl);
  if (state.status === 'done') URL.revokeObjectURL(state.resultUrl);
}

export function useUpscale() {
  const [state, setState] = useState<UpscaleState>({ status: 'idle' });
  const stateRef = useRef(state);
  const jobRef = useRef<object | null>(null);

  const update = useCallback((next: UpscaleState) => {
    if (stateRef.current !== next) revoke(stateRef.current);
    stateRef.current = next;
    setState(next);
  }, []);

  // A cancelled job ends its worker; the next one loads the cached model again.
  const stop = useCallback(() => {
    if (!jobRef.current) return;
    jobRef.current = null;
    dropWorker();
  }, []);

  const reset = useCallback(() => {
    stop();
    update({ status: 'idle' });
  }, [stop, update]);

  const fail = useCallback(
    (code: string) => {
      stop();
      update({ status: 'error', message: errorMessage(code) });
    },
    [stop, update],
  );

  const start = useCallback(
    async (file: File) => {
      stop();
      const problem = fileProblem(file);
      if (problem) return update({ status: 'error', message: errorMessage(problem) });

      const previewUrl = URL.createObjectURL(file);
      update({ status: 'working', file, previewUrl, stage: null, percent: null });
      const job = {};
      jobRef.current = job;
      const current = () => jobRef.current === job;

      try {
        const result = await runJob(sharedWorker(), file, ({ stage, percent }) => {
          const working = stateRef.current;
          if (!current() || working.status !== 'working') return;
          stateRef.current = { ...working, stage, percent };
          setState(stateRef.current);
        });
        if (!current()) return;
        jobRef.current = null;
        stateRef.current = {
          status: 'done',
          file,
          previewUrl,
          result: result.blob,
          resultUrl: URL.createObjectURL(result.blob),
          width: result.width,
          height: result.height,
          scale: result.scale,
        };
        setState(stateRef.current);
      } catch (error) {
        if (!current()) return;
        stop();
        update({ status: 'error', message: errorMessage(jobErrorCode(error)) });
      }
    },
    [stop, update],
  );

  useEffect(
    () => () => {
      stop();
      revoke(stateRef.current);
    },
    [stop],
  );

  return { state, start, reset, fail };
}

'use client';

import { ArrowCounterClockwiseIcon, DownloadSimpleIcon } from '@phosphor-icons/react';
import { useEffect } from 'react';
import { BulkView } from '@/components/bulk-view';
import { CompareViewer } from '@/components/compare-viewer';
import { LoupeHero } from '@/components/loupe-hero';
import { ProgressCard } from '@/components/progress-card';
import { SampleRow } from '@/components/sample-row';
import { UploadCard } from '@/components/upload-card';
import { useBulkUpscale } from '@/hooks/use-bulk-upscale';
import { useUpscale } from '@/hooks/use-upscale';
import { useWindowFiles } from '@/hooks/use-window-files';
import { formatLabel, outputName } from '@/lib/plan';
import { warmUp } from '@/lib/upscale-job';

export function Upscaler() {
  const { state, start, reset, fail } = useUpscale();
  const bulk = useBulkUpscale();
  const inBulk = bulk.items.length > 0;
  const acceptsFiles = !inBulk && (state.status === 'idle' || state.status === 'error');
  const onFiles = (files: File[]) => {
    if (files.length === 1) return start(files[0]);
    reset();
    bulk.start(files);
  };
  const dragging = useWindowFiles(onFiles, acceptsFiles);
  useEffect(() => {
    if (dragging) void warmUp();
  }, [dragging]);

  return (
    <main id="main" aria-label="Upscale an image" className="gutter screen">
      {acceptsFiles && (
        <>
          <LoupeHero />
          <div className="touch-none" />
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h1 className="display-title">
              Upscale any image
              <br />
              to 4× the size
            </h1>
            <div className="flex flex-wrap items-end gap-4" onPointerEnter={warmUp} onFocus={warmUp}>
              <SampleRow onFile={start} onError={() => fail('sample')} />
              <UploadCard error={state.status === 'error' ? state.message : null} onFiles={onFiles} />
            </div>
          </div>
        </>
      )}

      {!acceptsFiles && <h1 className="sr-only">Upscale any image to 4× the size</h1>}

      {state.status === 'working' && (
        <ProgressCard previewUrl={state.previewUrl} stage={state.stage} percent={state.percent} onCancel={reset} />
      )}

      {inBulk && (
        <BulkView
          items={bulk.items}
          skipped={bulk.skipped}
          loading={bulk.loading}
          archive={bulk.archive}
          onRetry={bulk.retry}
          onReset={bulk.reset}
        />
      )}

      {state.status === 'done' && (
        <>
          <CompareViewer
            originalUrl={state.previewUrl}
            resultUrl={state.resultUrl}
            width={state.width}
            height={state.height}
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button type="button" className="btn btn-ghost" onClick={reset}>
              <ArrowCounterClockwiseIcon size={20} weight="bold" aria-hidden />
              <span className="max-sm:sr-only">New image</span>
            </button>
            <a href={state.resultUrl} download={outputName(state.file.name, state.file.type)} className="btn btn-primary">
              <DownloadSimpleIcon size={20} weight="bold" aria-hidden />
              Download {formatLabel(state.result.type)}
            </a>
          </div>
        </>
      )}

      <p role="status" className="sr-only">
        {state.status === 'done' ? `Upscaled ${state.scale}×. The image is ready to download.` : ''}
      </p>

      {dragging && (
        <div className="drop-overlay" aria-hidden>
          <span>Drop to upscale</span>
        </div>
      )}
    </main>
  );
}

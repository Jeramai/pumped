'use client';

import {
  ArrowCounterClockwiseIcon,
  ArrowLeftIcon,
  CaretLeftIcon,
  CaretRightIcon,
  DownloadSimpleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { CompareViewer } from '@/components/compare-viewer';
import { MAX_BULK_FILES, type BulkItem } from '@/hooks/use-bulk-upscale';
import { formatLabel, outputName } from '@/lib/plan';
import { stageLabel } from '@/lib/messages';

const ZIP_NAME = 'pumped.zip';

type Props = {
  items: BulkItem[];
  skipped: number;
  loading: number | null;
  archive: () => Promise<Blob>;
  onRetry: (id: number) => void;
  onReset: () => void;
};

const thumbId = (id: number) => `bulk-thumb-${id}`;

// While the model loads, no image is being worked on yet, so every tile shows the same waiting state.
const waiting = (status: BulkItem['status']) => (status === 'working' ? 'queued' : status);

function Thumb({ item, onOpen }: { item: BulkItem; onOpen: () => void }) {
  const src = item.result?.thumbUrl ?? item.thumbUrl;
  const image = src && (
    <Image src={src} alt="" fill unoptimized className={item.result ? 'object-contain' : 'tracing object-contain'} />
  );
  if (item.result) {
    return (
      <button
        type="button"
        id={thumbId(item.id)}
        className="bulk-thumb checker"
        aria-label={`Open ${item.file.name}`}
        onClick={onOpen}
      >
        {image}
      </button>
    );
  }
  return (
    <div className="bulk-thumb">
      {image}
      {item.status === 'working' && (
        <progress className="bar" aria-label={`Upscaling ${item.file.name}`} />
      )}
      {item.status === 'error' && <WarningCircleIcon size={28} weight="bold" aria-hidden />}
    </div>
  );
}

function save(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = ZIP_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function BulkView({ items, skipped, loading, archive, onRetry, onReset }: Props) {
  const [openId, setOpenId] = useState<number | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const removed = items.filter((item) => item.result);
  const index = removed.findIndex((item) => item.id === openId);
  const opened = removed[index];

  const openViewer = (id: number) => {
    setOpenId(id);
    requestAnimationFrame(() => back.current?.focus());
  };
  const closeViewer = (id: number) => {
    setOpenId(null);
    requestAnimationFrame(() => document.getElementById(thumbId(id))?.focus());
  };
  const step = (delta: number) => setOpenId(removed[(index + delta + removed.length) % removed.length].id);

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (event) => {
      if (!opened || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') closeViewer(opened.id);
      else if (event.target instanceof HTMLInputElement || removed.length < 2) return;
      else if (event.key === 'ArrowLeft') step(-1);
      else if (event.key === 'ArrowRight') step(1);
      else return;
      event.preventDefault();
    };
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [zipping, setZipping] = useState(false);
  const [failed, setFailed] = useState(false);
  const finished = items.filter((item) => item.status === 'done' || item.status === 'error').length;
  const running = finished < items.length;

  const download = async () => {
    setZipping(true);
    setFailed(false);
    try {
      save(await archive());
    } catch {
      setFailed(true);
    } finally {
      setZipping(false);
    }
  };

  return (
    <>
      {opened?.result && (
        <CompareViewer
          key={opened.id}
          originalUrl={opened.previewUrl}
          resultUrl={opened.result.url}
          width={opened.result.width}
          height={opened.result.height}
        >
          {removed.length > 1 && (
            <div role="group" aria-label={opened.file.name} className="image-nav">
              <button type="button" aria-label="Previous image" aria-keyshortcuts="ArrowLeft" onClick={() => step(-1)}>
                <CaretLeftIcon size={18} weight="bold" aria-hidden />
              </button>
              <span className="font-mono text-sm font-medium tabular-nums">
                {index + 1}/{removed.length}
              </span>
              <button type="button" aria-label="Next image" aria-keyshortcuts="ArrowRight" onClick={() => step(1)}>
                <CaretRightIcon size={18} weight="bold" aria-hidden />
              </button>
            </div>
          )}
        </CompareViewer>
      )}

      <ul className="bulk-grid" aria-label="Images" hidden={Boolean(opened)}>
        {items.map((item) => {
          const shown = loading === null ? item : { ...item, status: waiting(item.status) };
          return (
            <li key={item.id} className="bulk-tile" data-status={shown.status}>
              <Thumb item={shown} onOpen={() => openViewer(item.id)} />
              <p className="truncate text-sm font-medium" title={item.file.name}>
                {item.file.name}
              </p>
              {item.error && <p className="text-sm text-danger">{item.error}</p>}
              {item.retryable && (
                <button type="button" className="btn btn-outline btn-small self-start" onClick={() => onRetry(item.id)}>
                  Try again
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-4">
        {loading !== null && (
          <p className="flex justify-between text-sm font-medium">
            <span>{stageLabel('download')}</span>
            <span className="font-mono tabular-nums">{loading}%</span>
          </p>
        )}
        {loading !== null ? (
          <progress className="bar" aria-label={stageLabel('download')} max={100} value={loading} />
        ) : (
          running && <progress className="bar" aria-label="Images done" max={items.length} value={finished} />
        )}
        {skipped > 0 && (
          <p className="text-end text-sm font-medium text-muted">
            Only the first {MAX_BULK_FILES} of {MAX_BULK_FILES + skipped} images.
          </p>
        )}
        {failed && (
          <p role="alert" className="flex items-center justify-end gap-2 text-sm font-medium text-danger">
            <WarningCircleIcon size={16} weight="bold" aria-hidden />
            Could not make the ZIP. Try again.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {opened ? (
            <button
              ref={back}
              type="button"
              className="btn btn-ghost"
              aria-keyshortcuts="Escape"
              onClick={() => closeViewer(opened.id)}
            >
              <ArrowLeftIcon size={20} weight="bold" aria-hidden />
              <span className="max-sm:sr-only">All images</span>
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={onReset}>
              <ArrowCounterClockwiseIcon size={20} weight="bold" aria-hidden />
              <span className="max-sm:sr-only">New images</span>
            </button>
          )}
          <div className="ms-auto flex items-center gap-4">
            {!opened && (
              <p aria-hidden className="font-mono text-sm font-medium text-muted tabular-nums max-sm:hidden">
                {removed.length}/{items.length}
              </p>
            )}
            <p role="status" className="sr-only">
              {running ? '' : `${removed.length} of ${items.length} images upscaled.`}
            </p>
            {opened?.result ? (
              <a href={opened.result.url} download={outputName(opened.file.name, opened.file.type)} className="btn btn-primary">
                <DownloadSimpleIcon size={20} weight="bold" aria-hidden />
                Download {formatLabel(opened.result.blob.type)}
              </a>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={running || zipping || removed.length === 0}
                onClick={download}
              >
                <DownloadSimpleIcon size={20} weight="bold" aria-hidden />
                {zipping ? 'Packing' : 'Download ZIP'}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

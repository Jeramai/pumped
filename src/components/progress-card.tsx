'use client';

import Image from 'next/image';
import type { Stage } from '@/lib/formats';
import { stageLabel } from '@/lib/messages';

type Props = {
  previewUrl: string;
  stage: Stage | null;
  percent: number | null;
  onCancel: () => void;
};

export function ProgressCard({ previewUrl, stage, percent, onCancel }: Props) {
  return (
    <>
      <div className="scan">
        <Image src={previewUrl} alt="" fill unoptimized className="tracing object-contain" />
      </div>
      <div className="flex flex-col gap-4">
        <progress
          className="bar"
          aria-labelledby="progress-label"
          max={100}
          {...(percent === null ? {} : { value: percent })}
        />
        <div className="flex items-end justify-between gap-6">
          <p id="progress-label" className="display-title">
            {stageLabel(stage)}
            <span className="ms-4 font-mono text-base font-medium tracking-normal text-muted tabular-nums">
              {percent === null ? '' : `${percent}%`}
            </span>
          </p>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </>
  );
}

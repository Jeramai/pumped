'use client';

import { WarningCircleIcon } from '@phosphor-icons/react';
import { useRef } from 'react';
import { pickFiles } from '@/lib/collect-files';
import { ACCEPTED_TYPES } from '@/lib/formats';

type Props = {
  error: string | null;
  onFiles: (files: File[]) => void;
};

export function UploadCard({ error, onFiles }: Props) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col items-end gap-3">
      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm font-medium text-danger">
          <WarningCircleIcon size={16} weight="bold" aria-hidden />
          {error}
        </p>
      )}
      <button type="button" className="btn btn-primary" onClick={() => input.current?.click()}>
        Upload image
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPTED_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-label="Upload image"
        onChange={(event) => {
          const files = pickFiles(Array.from(event.target.files ?? []));
          event.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
}

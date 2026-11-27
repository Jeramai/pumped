'use client';

import Image from 'next/image';
import { BASE_PATH } from '@/lib/site';

const SAMPLES = [
  { file: 'portrait.jpg', alt: 'A smiling man with headphones on a busy street' },
  { file: 'dog.jpg', alt: 'A golden labrador' },
  { file: 'chair.jpg', alt: 'A carved wooden chair with a green seat' },
  { file: 'plant.jpg', alt: 'A plant in a red pot' },
];

type Props = {
  onFile: (file: File) => void;
  onError: () => void;
};

export function SampleRow({ onFile, onError }: Props) {
  const pick = async (name: string) => {
    try {
      const res = await fetch(`${BASE_PATH}/samples/${name}`);
      if (!res.ok) throw new Error(`Sample request failed: ${res.status}`);
      const blob = await res.blob();
      onFile(new File([blob], name, { type: blob.type }));
    } catch {
      onError();
    }
  };

  return (
    <div role="group" aria-label="Samples" className="samples">
      {SAMPLES.map(({ file, alt }) => (
        <button key={file} type="button" onClick={() => pick(file)} title={alt}>
          <Image src={`${BASE_PATH}/samples/thumbs/${file}`} alt={alt} width={44} height={44} className="size-full object-cover" />
        </button>
      ))}
    </div>
  );
}

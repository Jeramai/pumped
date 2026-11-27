'use client';

import { CornersInIcon, MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from '@phosphor-icons/react';
import Image from 'next/image';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';

const ZOOMS = [1, 2, 4, 8];
const ZOOM_KEYS: Record<string, number | null> = { '+': 1, '=': 1, '-': -1, _: -1, '0': null };

type Props = {
  originalUrl: string;
  resultUrl: string;
  width: number;
  height: number;
  children?: ReactNode;
};

export function CompareViewer({ originalUrl, resultUrl, width, height, children }: Props) {
  const [position, setPosition] = useState(50);
  const [step, setStep] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const center = useRef<[number, number] | null>(null);

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el || !center.current) return;
    const [cx, cy] = center.current;
    el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2;
    el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2;
    center.current = null;
  }, [step]);

  const zoomTo = (next: number) => {
    const el = viewport.current;
    if (el) {
      center.current = [
        (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth,
        (el.scrollTop + el.clientHeight / 2) / el.scrollHeight,
      ];
    }
    setStep(Math.min(ZOOMS.length - 1, Math.max(0, next)));
  };

  const zoomBy = useRef<(delta: number | null) => void>(() => {});
  useEffect(() => {
    zoomBy.current = (delta) => zoomTo(delta === null ? 0 : step + delta);
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (!(event.key in ZOOM_KEYS)) return;
      event.preventDefault();
      zoomBy.current(ZOOM_KEYS[event.key]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition(Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100)));
  };

  const style = {
    '--pos': `${position}%`,
    '--ratio': width / height,
    '--zoom': ZOOMS[step],
  } as CSSProperties;

  return (
    <div className="viewer" style={style}>
      <div ref={viewport} className="viewport">
        <div
          ref={stage}
          className="stage checker"
          style={{ aspectRatio: `${width} / ${height}` }}
          onPointerDown={(event) => {
            if (event.pointerType !== 'mouse' || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            moveTo(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) moveTo(event);
          }}
        >
          <Image src={originalUrl} alt="Original image" fill unoptimized draggable={false} className="original-layer" />
          <Image src={resultUrl} alt="Upscaled image" fill unoptimized draggable={false} className="result-layer" />
          <span className="divider" aria-hidden />
          <span className="chip left-3">Original</span>
          <span className="chip right-3">Upscaled</span>
          <input
            type="range"
            className="compare-range"
            min={0}
            max={100}
            step={0.5}
            value={position}
            aria-label="Compare original and upscaled image"
            aria-valuetext={`${Math.round(position)}% original`}
            onChange={(event) => setPosition(Number(event.target.value))}
          />
        </div>
      </div>
      <div className="viewer-frame">
        <div role="group" aria-label="Zoom" className="zoom-controls">
          {step > 0 && (
            <button type="button" aria-label="Fit to screen" aria-keyshortcuts="0" onClick={() => zoomTo(0)}>
              <CornersInIcon size={18} weight="bold" aria-hidden />
            </button>
          )}
          <button
            type="button"
            aria-label="Zoom out"
            aria-keyshortcuts="-"
            disabled={step === 0}
            onClick={() => zoomTo(step - 1)}
          >
            <MagnifyingGlassMinusIcon size={18} weight="bold" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            aria-keyshortcuts="+"
            disabled={step === ZOOMS.length - 1}
            onClick={() => zoomTo(step + 1)}
          >
            <MagnifyingGlassPlusIcon size={18} weight="bold" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

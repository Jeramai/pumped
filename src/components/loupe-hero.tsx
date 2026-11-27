'use client';

import { useEffect, useRef } from 'react';

type Point = [number, number];

type Geometry = {
  k: number;
  at: (x: number, y: number) => Point;
  center: Point;
  radius: number;
};

const INK = '#0a0a0a';
const ACCENT = '#ff4f1a';
const SCALE = 4;

function geometry(width: number, height: number): Geometry {
  const k = Math.min(width * 0.7, height * 0.66) / 22;
  const ox = width / 2 - 12 * k;
  const oy = height * 0.44 - 12 * k;
  const at = (x: number, y: number): Point => [ox + x * k, oy + y * k];
  return { k, at, center: at(12, 12), radius: 6.5 * k };
}

function drawScene(ctx: CanvasRenderingContext2D, g: Geometry) {
  const [x0, y0] = g.at(2, 2);
  const size = 20 * g.k;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x0, y0, size, size, g.k);
  ctx.clip();
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(x0, y0, size, size);
  ctx.fillStyle = INK;
  const step = Math.max(7, g.k * 0.7);
  for (let row = 0, y = y0; y < y0 + size + step; row++, y += step * 0.87) {
    for (let x = x0 + (row % 2) * (step / 2); x < x0 + size + step; x += step) {
      const u = (x - x0) / size;
      const v = (y - y0) / size;
      const tone = Math.min(0.6, Math.max(0.04, 0.08 + 0.35 * v + 0.12 * u + 0.1 * Math.sin(u * 7 + v * 4)));
      ctx.beginPath();
      ctx.arc(x, y, (step / 2) * Math.sqrt(tone), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(...g.center, g.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function LoupeHero() {
  const root = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLCanvasElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const readout = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = root.current;
    const artCanvas = art.current;
    const lensCanvas = lens.current;
    if (!host || !artCanvas || !lensCanvas) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sharp = document.createElement('canvas');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let g: Geometry | null = null;
    let pointer: Point = [0, 0];
    let idle = true;
    let resumeTimer = 0;
    let frame = 0;

    const layout = () => {
      width = host.clientWidth;
      height = host.clientHeight;
      if (!width || !height) return;
      dpr = Math.min(devicePixelRatio || 1, 2);
      for (const canvas of [artCanvas, lensCanvas, sharp]) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      g = geometry(width, height);
      const sharpCtx = sharp.getContext('2d');
      const ctx = artCanvas.getContext('2d');
      if (!sharpCtx || !ctx) return;
      sharpCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawScene(sharpCtx, g);

      // The page shows the scene at a quarter of its resolution; the lens shows it sharp.
      const block = Math.max(8, Math.round(g.k * 0.9 * dpr));
      const small = document.createElement('canvas');
      small.width = Math.ceil(sharp.width / block);
      small.height = Math.ceil(sharp.height / block);
      const smallCtx = small.getContext('2d');
      if (!smallCtx) return;
      smallCtx.imageSmoothingQuality = 'high';
      smallCtx.drawImage(sharp, 0, 0, small.width, small.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, artCanvas.width, artCanvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, small.width * block, small.height * block);
    };

    const render = (time: number) => {
      frame = requestAnimationFrame(render);
      const ctx = lensCanvas.getContext('2d');
      if (!g || !ctx) return;
      const [cx, cy] = g.center;
      if (idle) {
        const angle = reduced ? -0.5 : 0.9 * Math.sin(time / 2400) - 0.3;
        pointer = [cx + g.radius * Math.cos(angle), cy + g.radius * Math.sin(angle)];
      }
      const [x, y] = pointer;
      const r = Math.max(70, Math.min(150, Math.min(width, height) * 0.17));

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, lensCanvas.width, lensCanvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.drawImage(sharp, 0, 0, width, height);
      ctx.restore();

      ctx.lineWidth = 2;
      ctx.strokeStyle = ACCENT;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();

      if (readout.current) {
        const pad = (n: number) => String(Math.max(0, Math.round(n * SCALE))).padStart(4, '0');
        readout.current.textContent = `X ${pad(x)} · Y ${pad(y)} · ${SCALE}×`;
      }
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' && event.buttons === 0) return;
      const rect = host.getBoundingClientRect();
      pointer = [event.clientX - rect.left, event.clientY - rect.top];
      idle = false;
      clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        idle = true;
      }, 1600);
    };

    const observer = new ResizeObserver(layout);
    observer.observe(host);
    layout();
    frame = requestAnimationFrame(render);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', move);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
    };
  }, []);

  return (
    <div ref={root} className="loupe" aria-hidden>
      <canvas ref={art} />
      <canvas ref={lens} />
      <span ref={readout} className="readout" />
    </div>
  );
}

'use client';

import { useEffect } from 'react';
import { fastGpu, workerStarted } from '@/lib/upscale-job';
import { BASE_PATH } from '@/lib/site';

const RELOADED = 'pumped-isolation-reload';

function reloadOnce() {
  try {
    if (sessionStorage.getItem(RELOADED)) return;
    sessionStorage.setItem(RELOADED, '1');
  } catch {
    return;
  }
  location.reload();
}

// The worker adds the isolation headers for threads; GPU inference gains nothing from them, so it skips the reload.
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const container = navigator.serviceWorker;
    const isolate = async () => {
      if (crossOriginIsolated || (await fastGpu()) || workerStarted()) return;
      reloadOnce();
    };
    const register = () => container.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` }).catch(() => {});
    container.addEventListener('controllerchange', isolate);
    if (container.controller) void isolate();
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    return () => {
      container.removeEventListener('controllerchange', isolate);
      window.removeEventListener('load', register);
    };
  }, []);
  return null;
}

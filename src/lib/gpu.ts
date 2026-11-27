type Adapter = { info?: { isFallbackAdapter?: boolean } };
type Gpu = { requestAdapter(): Promise<Adapter | null> };

// A fallback adapter is a software rasterizer, slower than WebAssembly on the CPU.
export async function hasGpu() {
  if (typeof navigator === 'undefined') return false;
  const gpu = (navigator as Navigator & { gpu?: Gpu }).gpu;
  const adapter = await gpu?.requestAdapter().catch(() => null);
  return Boolean(adapter && !adapter.info?.isFallbackAdapter);
}

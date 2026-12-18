/** Only exact zero earns 100. Compare records by raw error. */
export function score(error: number, scale: number): number {
  if (!Number.isFinite(error) || error < 0 || !Number.isFinite(scale) || scale <= 0)
    throw new RangeError('Invalid error or scale');
  if (error === 0) return 100;
  return Math.min(99.99, Math.max(0, 100 * (1 - error / scale)));
}

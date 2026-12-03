export const focalLimits = { min: 12, max: 200 } as const;
export function frameHeight(aspect: number) { return aspect >= 1 ? 36 / aspect : 36; }
export function framingFov(focalLength: number, aspect: number) {
  const focal = Number.isFinite(focalLength) ? Math.min(focalLimits.max, Math.max(focalLimits.min, focalLength)) : 35;
  const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  return 2 * Math.atan(frameHeight(ratio) / (2 * focal)) * 180 / Math.PI;
}

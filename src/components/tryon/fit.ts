export type Point = { x: number; y: number; z?: number };
export type Fit = { x: number; y: number; w: number; angle: number; yaw: number; pitch: number };
export const DEFAULT_FIT: Fit = { x: .5, y: .42, w: .5, angle: 0, yaw: 0, pitch: 0 };
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
export function fitFromLandmarks(pts: Point[], aspect: number): Fit | null {
  const a = pts[33]; const b = pts[263]; const bridge = pts[168]; const nose = pts[1];
  if (!a || !b || aspect <= 0) return null;
  const dx = (b.x - a.x) * aspect; const dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  if (distance < .01) return null;
  const yaw = clamp(Math.atan2((a.z ?? 0) - (b.z ?? 0), b.x - a.x), .85);
  const pitch = nose ? clamp(((nose.y - (a.y + b.y) / 2) / distance - .58) * .9, .45) : 0;
  return { x: bridge?.x ?? (a.x + b.x) / 2, y: (a.y + b.y) / 2 + distance * .04, w: distance / aspect * 1.52, angle: Math.atan2(dy, dx), yaw, pitch };
}
export function smoothFit(prev: Fit, next: Fit): Fit {
  const blend = (a: number, b: number) => a + (b - a) * .45;
  return { x: blend(prev.x,next.x), y: blend(prev.y,next.y), w: blend(prev.w,next.w), angle: blend(prev.angle,next.angle), yaw: blend(prev.yaw,next.yaw), pitch: blend(prev.pitch,next.pitch) };
}
export const FP = 1000;
export const TICKS_PER_SECOND = 20;
export const TICK_MS = 1000 / TICKS_PER_SECOND;

export interface Point {
  x: number;
  y: number;
}

export function tileCenter(x: number, y: number): Point {
  return { x: x * FP + FP / 2, y: y * FP + FP / 2 };
}

export function squaredDistance(a: Point, b: Point): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

export function integerSqrt(value: number): number {
  if (value < 2) return value;
  let root = value;
  let next = Math.floor((root + 1) / 2);
  while (next < root) {
    root = next;
    next = Math.floor((root + Math.floor(value / root)) / 2);
  }
  return root;
}

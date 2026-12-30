/* Small maths helpers, a seeded random generator and a few browser checks. */

/** an element that index.html is known to contain */
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`index.html has no #${id}`);
  return el as T;
}

export const TAU = Math.PI * 2,
  { sin, cos, min, max, abs, hypot, atan2, exp, sqrt } = Math;
export const clamp = (v: number, a: number, b: number) => max(a, min(b, v)),
  lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - exp(-k * dt));
export const angDiff = (a: number, b: number) => atan2(sin(b - a), cos(b - a));
let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const rr = (a: number, b: number) => a + (b - a) * rnd();
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = matchMedia('(pointer: coarse)').matches;

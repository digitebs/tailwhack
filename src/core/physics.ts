/* Colliders and floor queries. */
import type { IsleShape, Solid, SolidBase, SolidOf, SolidShape, SolidState } from '../types';
import { hypot, TAU, atan2, cos, abs, sin, max } from './util';

export const solids: Solid[] = [];
export function solid<S extends SolidShape>(o: S & SolidBase & Partial<SolidState>): SolidOf<S> {
  const s: SolidOf<S> = { on: true, bot: -5, dx: 0, dy: 0, dz: 0, ...o };
  solids.push(s as Solid);
  return s;
}
/* fold a point into one wedge of an n-sided island: u = distance past the edge line, v = distance along it */
export function polyFold(c: SolidOf<IsleShape>, x: number, z: number) {
  const dx = x - c.x,
    dz = z - c.z,
    d = hypot(dx, dz),
    w = TAU / c.n,
    face = (Math.floor((atan2(dz, dx) - c.rot) / w) + 0.5) * w + c.rot,
    a = atan2(dz, dx) - face;
  return { u: d * cos(a) - c.r * cos(w / 2), v: abs(d * sin(a)), half: c.r * sin(w / 2), face };
}
/* how far (x,z) lies outside a collider's footprint; negative when inside */
export function outside(c: Solid, x: number, z: number) {
  if (c.shape === 'isle') {
    const f = polyFold(c, x, z);
    return f.v <= f.half ? f.u : hypot(f.u, f.v - f.half);
  }
  if (c.shape === 'round') return hypot(x - c.x, z - c.z) - c.r;
  const qx = abs(x - c.x) - c.hx,
    qz = abs(z - c.z) - c.hz;
  return qx < 0 && qz < 0 ? max(qx, qz) : hypot(max(qx, 0), max(qz, 0));
}
export function floorAt(x: number, z: number, y = 1e9, pad = 0) {
  let top = -99;
  for (const c of solids) if (c.on && !c.prop && c.top <= y && c.top > top && outside(c, x, z) < pad) top = c.top;
  return top;
}

/* Ordinary enemies: where they live and how they behave. */
import type { Foe, FoeKind, FoeModel } from '../types';
import '../world/level';
import { rnd, max, hypot, abs, TAU, cos, sin, atan2, angDiff, exp } from '../core/util';
import { RAD } from '../config';
import { scene } from '../core/engine';
import { floorAt } from '../core/physics';
import { sfx } from '../core/audio';
import { burst } from '../core/particles';
import { P, G } from '../state';
import { crabModel, spikyModel, buzzModel } from './monsters';
import { defeat, hurt } from './player';

export const foes: Foe[] = [];
const MODELS: Record<FoeKind, () => FoeModel> = { crab: crabModel, spiky: spikyModel, buzz: buzzModel };
function foe(kind: FoeKind, x: number, z: number, rad: number, fly = 0) {
  const model = MODELS[kind](),
    y = floorAt(x, z) > 0 ? floorAt(x, z) + fly : fly;
  scene.add(model.g);
  foes.push({
    ...model,
    kind,
    hx: x,
    hy: y,
    hz: z,
    rad,
    r: 0.62,
    h: kind === 'spiky' ? 1.1 : 1,
    x,
    y,
    z,
    yaw: rnd() * 6,
    dead: 0,
    flat: false,
    vx: 0,
    vy: 0,
    vz: 0,
    tx: x,
    tz: z,
    t: rnd() * 5,
  });
}
foe('crab', 5.6, -8, 3);
foe('crab', -3, -14, 3.4);
foe('crab', 1, -45, 5);
foe('spiky', 9, -47, 4);
foe('crab', -8, -48.4, 3);
foe('spiky', 1.4, -53.6, 3.6);
foe('buzz', 2, -66, 2.4, 0.9);
foe('crab', 4.4, -77, 3.4);
foe('spiky', 0.5, -78, 3.6);
foe('buzz', 2, -103, 4, 1);
foe('spiky', 3.4, -104.6, 3.4);
foe('spiky', 30, -105.5, 3.2);
foe('crab', 31, -117, 2.8);
foe('buzz', 28.6, -116.6, 2.6, 1);

export function updateFoes(dt: number) {
  for (const e of foes) {
    e.t += dt;
    const g = e.g;
    if (e.dead) {
      if (e.dead > 5) continue;
      e.dead += dt;
      if (e.flat) g.scale.set(1.3, max(0.05, 0.25 - e.dead * 0.3), 1.3);
      else {
        e.vy -= 26 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        g.rotation.x += dt * 16;
        g.rotation.z += dt * 11;
      }
      if (e.dead > 0.75) {
        burst(e.x, e.y + 0.4, e.z, 12, ['#fff', '#ffe08a'], { sp: 3, up: 4, size: 0.18 });
        g.visible = false;
        e.dead = 9;
      }
      g.position.set(e.x, e.y, e.z);
      continue;
    }
    const pd = hypot(P.x - e.x, P.z - e.z);
    g.visible = pd < 62; // too far off to matter, skip drawing
    const chase = pd < 6.5 && abs(P.y - e.y) < 2.5 && hypot(P.x - e.hx, P.z - e.hz) < e.rad + 1.2 && G.mode === 'play';
    if (chase) {
      e.tx = P.x;
      e.tz = P.z;
    } else if (hypot(e.tx - e.x, e.tz - e.z) < 0.3 || e.t > 4) {
      const a = Math.random() * TAU,
        q = Math.random() * e.rad;
      e.tx = e.hx + cos(a) * q;
      e.tz = e.hz + sin(a) * q;
      e.t = 0;
    }
    const a = atan2(e.tx - e.x, e.tz - e.z),
      sp = (chase ? { crab: 3, spiky: 2.3, buzz: 2.6 }[e.kind] : 1.3) * dt;
    e.yaw += angDiff(e.yaw, a) * (1 - exp(-6 * dt));
    e.x += sin(e.yaw) * sp;
    e.z += cos(e.yaw) * sp;
    const hd = hypot(e.x - e.hx, e.z - e.hz);
    if (hd > e.rad) {
      e.x = e.hx + ((e.x - e.hx) / hd) * e.rad;
      e.z = e.hz + ((e.z - e.hz) / hd) * e.rad;
    }
    const w = G.clock * (chase ? 16 : 9);
    e.y = e.kind === 'buzz' ? e.hy + sin(G.clock * 2.2 + e.hx) * 0.45 : e.hy;
    g.position.set(e.x, e.y + (e.kind === 'buzz' ? 0 : abs(sin(w)) * 0.06), e.z);
    g.rotation.set(0, e.yaw + (e.kind === 'crab' ? sin(w * 0.5) * 0.25 : 0), 0);
    e.legs.forEach((l, i) => (l.position.y = (e.kind === 'crab' ? 0.2 : 0.13) + max(0, sin(w + i * 2)) * 0.1));
    e.wings.forEach((w, i) => (w.pivot.rotation.z = w.side * (sin(G.clock * 55 + i) * 0.5 + 0.15)));
    if (pd < e.r + RAD && P.y < e.y + e.h && P.y + 1.4 > e.y && G.wipe < 0) {
      if (P.vy < -1 && P.y > e.y + e.h * 0.4 && e.kind !== 'spiky') {
        defeat(e, false);
        P.vy = 10.5;
        P.jumped = false;
        P.lift = true;
        sfx.boing();
      } else hurt(e.x, e.z);
    }
  }
}

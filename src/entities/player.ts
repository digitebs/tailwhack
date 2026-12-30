/* Player movement, collision, the tail whack and taking damage. */
import type { Crate, Foe, MoveInput, Solid } from '../types';
import * as THREE from 'three';
import { Mesh } from 'three';
import { atan2, sin, cos, $, hypot, max, damp, angDiff, exp, clamp, abs } from '../core/util';
import {
  MAX_HEARTS,
  SPEED,
  JUMP,
  AIR_LIFT,
  WHACK_TIME,
  GRAV_DOWN,
  GRAV_UP,
  STEP,
  TALL,
  RAD,
  BOUNCE,
  WHACK_REACH,
} from '../config';
import { scene } from '../core/engine';
import { solids, outside, polyFold } from '../core/physics';
import { sfx } from '../core/audio';
import { burst, DUST, WATER, WOOD } from '../core/particles';
import { P, G, cam } from '../state';
import { cps, crates, boulder, eggs, totem, gems } from '../world/props';
import { makeDino } from './dino';
import { foes } from './foes';
import { boss, resetBoss } from './boss';
import { glow, ring, spray } from '../core/spectacle';
import { hud, toast } from '../ui/hud';

export const hero = makeDino();
scene.add(hero.root);

export const blob = new Mesh(
  new THREE.CircleGeometry(0.64, 8).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: '#1b1028',
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  }),
);
scene.add(blob);

export function hurt(fromX: number, fromZ: number, power = 8) {
  if (P.inv > 0 || G.mode !== 'play' || G.wipe >= 0) return;
  P.hearts--;
  P.inv = 1.5;
  P.lock = 0.28;
  P.whack = -1;
  const a = atan2(P.x - fromX, P.z - fromZ);
  P.vx = sin(a) * power;
  P.vz = cos(a) * power;
  P.vy = 7;
  P.ground = null;
  P.jumped = false;
  G.shake = 0.35;
  sfx.hurt();
  burst(P.x, P.y + 1, P.z, 10, ['#ff3f4e', '#fff3d6']);
  hud();
  if (P.hearts <= 0) respawn();
}
function respawn() {
  if (G.wipe >= 0) return;
  G.wipe = 0;
  G.fell = false;
  $('wipe').classList.add('on');
}
export function place(i: number) {
  const c = cps[i];
  Object.assign(P, {
    x: c.x,
    y: c.y + 0.05,
    z: c.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: c.yaw,
    ground: null,
    whack: -1,
    lock: 0,
    inv: 1,
    buf: 0,
    wbuf: 0,
  });
  if (P.hearts <= 0) P.hearts = MAX_HEARTS;
  Object.assign(cam, { yaw: c.yaw, pitch: 0.34, free: 0, tx: P.x, ty: P.y + 1.3, tz: P.z });
  if (!boss.dead && boss.state !== 'dying') resetBoss(); // a beaten boss stays beaten
  hud();
}
export function updatePlayer(dt: number, inp: MoveInput) {
  const f = [sin(cam.yaw), cos(cam.yaw)],
    wx = f[0] * inp.y - f[1] * inp.x,
    wz = f[1] * inp.y + f[0] * inp.x,
    mag = hypot(wx, wz);
  for (const k of ['buf', 'wbuf', 'cool', 'inv', 'lock', 'coy'] as const) P[k] = max(0, P[k] - dt);
  if (P.lock <= 0) {
    const a = P.ground ? 15 : 7;
    P.vx = damp(P.vx, wx * SPEED, a, dt);
    P.vz = damp(P.vz, wz * SPEED, a, dt);
  }
  const old = P.yaw;
  if (mag > 0.1 && P.lock <= 0) P.yaw += angDiff(P.yaw, atan2(wx, wz)) * (1 - exp(-13 * dt));
  P.turn = damp(P.turn, clamp(angDiff(old, P.yaw) / max(dt, 1e-3), -9, 9), 10, dt);

  if (P.ground) {
    P.coy = 0.12;
    P.lift = true;
  }
  if (P.buf > 0 && P.coy > 0) {
    P.vy = JUMP;
    P.buf = P.coy = 0;
    P.ground = null;
    P.jumped = true;
    hero.st.sv = 3.4;
    sfx.jump();
    burst(P.x, P.y + 0.1, P.z, 6, DUST, { sp: 2.4, up: 1.6, size: 0.13, life: 0.45, grav: 2 });
  }
  if (P.wbuf > 0 && P.whack < 0 && P.cool <= 0) {
    P.whack = 0;
    P.wbuf = 0;
    P.hit.clear();
    sfx.whack();
    if (!P.ground && P.lift) {
      P.lift = false;
      P.vy = max(P.vy, AIR_LIFT);
      P.jumped = false;
    }
  }
  if (P.whack >= 0) {
    P.whack += dt / WHACK_TIME;
    if (P.whack < 0.85) strike();
    if (P.whack >= 1) {
      P.whack = -1;
      P.cool = 0.06;
    }
  }

  const c0 = P.ground;
  if (c0) {
    P.x += c0.dx;
    P.y += c0.dy;
    P.z += c0.dz;
  }
  const n = Math.ceil(dt * 100),
    h = dt / n;
  let fall = 0;
  for (let i = 0; i < n; i++) {
    const g = P.vy < 0 ? GRAV_DOWN : P.jumped && !inp.hold ? GRAV_UP * 2.3 : GRAV_UP;
    P.vy = max(-24, P.vy - g * h);
    fall = P.vy;
    const py = P.y;
    P.x += P.vx * h;
    P.z += P.vz * h;
    for (const c of solids) {
      if (!c.on || P.y >= c.top - STEP || P.y + TALL <= c.bot) continue;
      const o = outside(c, P.x, P.z);
      if (o >= RAD) continue;
      if (c.shape === 'isle') {
        const q = polyFold(c, P.x, P.z),
          a = q.v <= q.half ? q.face : atan2(P.z - c.z, P.x - c.x);
        P.x += cos(a) * (RAD - o);
        P.z += sin(a) * (RAD - o);
      } else if (c.shape === 'round') {
        const d = hypot(P.x - c.x, P.z - c.z) || 1e-3,
          k = (c.r + RAD) / d;
        P.x = c.x + (P.x - c.x) * k;
        P.z = c.z + (P.z - c.z) * k;
      } else {
        const nx = clamp(P.x, c.x - c.hx, c.x + c.hx),
          nz = clamp(P.z, c.z - c.hz, c.z + c.hz),
          dx = P.x - nx,
          dz = P.z - nz,
          d = hypot(dx, dz);
        if (d > 1e-4) {
          P.x = nx + (dx / d) * RAD;
          P.z = nz + (dz / d) * RAD;
        } else if (c.hx - abs(P.x - c.x) < c.hz - abs(P.z - c.z)) P.x = c.x + Math.sign(P.x - c.x || 1) * (c.hx + RAD);
        else P.z = c.z + Math.sign(P.z - c.z || 1) * (c.hz + RAD);
      }
    }
    P.y += P.vy * h;
    let best: Solid | null = null;
    for (const c of solids) {
      if (!c.on) continue;
      const o = outside(c, P.x, P.z);
      if (P.vy > 0 && c.bot > 0 && o < RAD * 0.7 && P.y + TALL > c.bot && py + TALL <= c.bot + 0.15) {
        P.vy = 0;
        P.y = c.bot - TALL;
      }
      if (
        P.vy <= 0 &&
        o < 0.24 &&
        py >= c.top - STEP - 0.02 &&
        P.y <= c.top + (P.ground ? 0.16 : 0) &&
        (!best || c.top > best.top)
      )
        best = c;
    }
    if (best) {
      P.y = best.top;
      if (best.bounce) {
        P.vy = BOUNCE;
        P.ground = null;
        P.jumped = false;
        P.lift = true;
        P.coy = 0;
        best.bounce.v = -9;
        hero.st.sv = 5;
        sfx.boing();
        burst(P.x, P.y, P.z, 10, ['#ff8fae', '#fff3d6'], { sp: 3, up: 3 });
      } else {
        if (!P.ground && fall < -6) {
          hero.st.sv = max(-5.5, fall * 0.3);
          sfx.land();
          burst(P.x, P.y + 0.08, P.z, 7, DUST, { sp: 3, up: 1.2, size: 0.13, life: 0.45, grav: 2 });
        }
        P.ground = best;
        P.vy = 0;
        P.jumped = false;
      }
    } else P.ground = null;
  }
  if (P.ground && mag > 0.6 && Math.random() < dt * 9)
    burst(P.x - sin(P.yaw) * 0.3, P.y + 0.06, P.z - cos(P.yaw) * 0.3, 1, DUST, {
      sp: 0.8,
      up: 1.2,
      size: 0.12,
      life: 0.45,
      grav: 1,
    });
  if (P.y < 0.1 && G.wipe < 0) {
    burst(P.x, 0.2, P.z, 26, WATER, { sp: 4, up: 9, size: 0.2, life: 0.9 });
    sfx.splash();
    P.hearts--;
    hud();
    respawn();
  }
}
function impact(x: number, y: number, z: number) {
  G.stop = 0.06;
  G.shake = max(G.shake, 0.22);
  sfx.hit();
  burst(x, y, z, 8, ['#fff', '#ffd84a'], { sp: 6, up: 5, size: 0.12, life: 0.35 });
}
function strike() {
  const near = (o: { x: number; y: number; z: number }, r: number, h = 1.8) =>
    !P.hit.has(o) && hypot(o.x - P.x, o.z - P.z) < WHACK_REACH + r && P.y < o.y + h && P.y + 1.7 > o.y;
  for (const e of foes)
    if (!e.dead && near(e, 0.5)) {
      P.hit.add(e);
      defeat(e, true);
    }
  for (const c of crates)
    if (c.on && near(c, 0.45)) {
      P.hit.add(c);
      smash(c);
      impact(c.x, c.y + 0.7, c.z);
    }
  if (boulder.hp > 0 && near(boulder, 1)) {
    P.hit.add(boulder);
    boulder.hp--;
    impact(boulder.x, boulder.y + 1, boulder.z);
    burst(boulder.x, boulder.y + 1, boulder.z, boulder.hp ? 8 : 26, ['#9b8580', '#b7a29c', '#6e5a58'], {
      sp: 6,
      up: 7,
      size: 0.26,
    });
    if (!boulder.hp) {
      boulder.g.visible = boulder.s.on = false;
      eggs[3].locked = false;
    }
  }
  if (!totem.on && near(totem, 0.7)) {
    P.hit.add(totem);
    totem.on = true;
    totem.t = 0;
    impact(totem.x, totem.y + 1.4, totem.z);
    sfx.boom();
    toast('The causeway is rising!');
  }
  const b = boss;
  if (b.active && near(b, 1.7, 3)) {
    P.hit.add(b);
    const a = atan2(P.x - b.x, P.z - b.z);
    if (b.state === 'dizzy') {
      b.hp--;
      b.state = b.hp ? 'ouch' : 'dying';
      b.t = 0;
      b.flash = 0.3;
      impact(b.x + sin(a) * 1.8, b.y + 1.5, b.z + cos(a) * 1.8);
      G.shake = 0.5;
      if (b.hp) burst(b.x, b.y + 2, b.z, 20, ['#5d4c69', '#ff7a1f', '#443650'], { sp: 7, up: 8, size: 0.25 });
      else {
        /* the last whack lands in slow motion */
        const p = new THREE.Vector3(b.x + sin(a) * 1.8, b.y + 1.6, b.z + cos(a) * 1.8);
        G.stop = 0.45;
        G.shake = 0.8;
        glow(p, '#fff4d0', 9, 0.35);
        ring(p, '#ffd84a', 6, 0.5, 0, 1.1);
        spray(p, 50, ['#ffd84a', '#fff3c4', '#ff7a1f'], 17, 0.08, 0.8);
      }
      sfx.roar();
      hud();
    } else if (b.state !== 'dying') {
      sfx.clang();
      P.vx = sin(a) * 9;
      P.vz = cos(a) * 9;
      P.lock = 0.2;
      if (!b.told) {
        b.told = true;
        toast('Too tough! Dodge the charge, then whack when dizzy.', 3.5);
      }
    }
  }
}
function smash(c: Crate) {
  c.on = c.s.on = c.m.visible = false;
  burst(c.x, c.y + 0.6, c.z, 16, WOOD, { sp: 5, up: 6, size: 0.2 });
  gems
    .filter(g => g.crate === c && !g.got)
    .forEach((g, i) =>
      Object.assign(g, {
        x: c.x,
        y: c.y + 0.8,
        z: c.z,
        vy: 7,
        vx: cos(i * 2.1 + 1) * 2.4,
        vz: sin(i * 2.1 + 1) * 2.4,
        floor: c.y + 0.6,
      }),
    );
}
export function defeat(e: Foe, hit: boolean) {
  const a = atan2(e.x - P.x, e.z - P.z);
  e.dead = 0.001;
  e.vx = hit ? sin(a) * 15 : 0;
  e.vz = hit ? cos(a) * 15 : 0;
  e.vy = hit ? 9 : 0;
  e.flat = !hit;
  impact(e.x, e.y + 0.6, e.z);
}

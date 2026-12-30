/* Cragback: a small state machine (roar, aim, charge, dizzy, leap). */
import type { BossState } from '../types';
import * as THREE from 'three';
import { Mesh, Vector3 as V3 } from 'three';
import { hypot, atan2, angDiff, exp, sin, cos, max, min, damp, rr, abs } from '../core/util';
import { scene } from '../core/engine';
import { sfx } from '../core/audio';
import { burst } from '../core/particles';
import { crackRays, explode, fireball, gather, glow, ring, shine, spray, twinkle } from '../core/spectacle';
import { P, G } from '../state';
import { ARENA } from '../world/level';
import { nest, lastEgg } from '../world/props';
import { bossModel, dizzyStars } from './monsters';
import { hurt } from './player';
import { hud, toast } from '../ui/hud';
import { win } from '../flow';

/** seconds from the last whack to the explosion */
const DEATH = 2.3;
export const boss = {
  ...bossModel(),
  stars: dizzyStars(),
  active: false,
  dead: false,
  hp: 3,
  state: 'sleep' as BossState,
  t: 0,
  x: 7,
  z: -147,
  y: ARENA.top,
  yaw: 0.3,
  vx: 0,
  vz: 0,
  hop: 0,
  flash: 0,
  /** the "too tough" hint has been shown */
  told: false,
};
scene.add(boss.g);
boss.stars.position.set(0, 2.75, 2.35); // circling the horns, clear of the crag
boss.stars.scale.setScalar(1.15);
boss.g.add(boss.stars);
const wave = {
  on: false,
  r: 0,
  x: 0,
  z: 0,
  m: new Mesh(
    new THREE.TorusGeometry(1, 0.06, 4, 16).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffb84a' }),
  ),
};
wave.m.visible = false;
scene.add(wave.m);

const at = new V3(); // scratch

export function resetBoss() {
  Object.assign(boss, { active: false, dead: false, hp: 3, state: 'sleep', t: 0, x: 7, z: -147, yaw: 0.3, hop: 0 });
  boss.g.visible = true;
  boss.g.scale.setScalar(1);
  wave.on = false;
  crackRays(at, 0, 0);
  shine(at, 0, 0, 0, 0);
}
export function updateBoss(dt: number) {
  const b = boss,
    g = b.g;
  b.t += dt;
  b.flash -= dt;
  const pd = hypot(P.x - b.x, P.z - b.z),
    toP = atan2(P.x - b.x, P.z - b.z),
    rage = 3 - b.hp;
  let gait = 0,
    shakeX = 0;
  const go = (s: BossState) => {
    b.state = s;
    b.t = 0;
  };
  if (b.active && b.state !== 'dying' && G.mode === 'play' && hypot(P.x - ARENA.x, P.z - ARENA.z) > 22) {
    resetBoss();
    hud();
  } // walked away: the fight starts over
  if (!b.dead) {
    if (b.state === 'sleep') {
      if (P.ground === ARENA && hypot(P.x - ARENA.x, P.z - ARENA.z) < 11.6 && G.mode === 'play') {
        b.active = true;
        go('roar');
        sfx.roar();
        G.shake = 0.6;
        hud();
        toast('Cragback! Dodge the charge, then whack when dizzy.', 3.5);
      }
    } else if (b.state === 'roar') {
      b.yaw += angDiff(b.yaw, toP) * (1 - exp(-6 * dt));
      shakeX = sin(b.t * 60) * 0.06;
      if (b.t > 1.3) go('aim');
    } else if (b.state === 'aim') {
      b.yaw += angDiff(b.yaw, toP) * (1 - exp(-7 * dt));
      gait = 14;
      if (Math.random() < dt * 22)
        burst(b.x - sin(b.yaw) * 1.4, b.y + 0.1, b.z - cos(b.yaw) * 1.4, 2, ['#8d7388', '#6a5570'], {
          sp: 3,
          up: 3,
          size: 0.24,
        });
      if (b.t > 1.15 - rage * 0.2) {
        go('charge');
        sfx.roar();
      }
    } else if (b.state === 'charge') {
      const sp = 13 + rage * 2.2;
      b.x += sin(b.yaw) * sp * dt;
      b.z += cos(b.yaw) * sp * dt;
      gait = 26;
      if (Math.random() < dt * 40) burst(b.x, b.y + 0.1, b.z, 1, ['#8d7388'], { sp: 2, up: 3, size: 0.28 });
      const d = hypot(b.x - ARENA.x, b.z - ARENA.z);
      if (d > 10.2) {
        b.x = ARENA.x + ((b.x - ARENA.x) / d) * 10.2;
        b.z = ARENA.z + ((b.z - ARENA.z) / d) * 10.2;
        if (b.t > 0.25) {
          go('dizzy');
          sfx.boom();
          G.shake = 0.55;
          burst(b.x, b.y + 1, b.z, 22, ['#5d4c69', '#443650', '#ff7a1f'], { sp: 6, up: 7, size: 0.26 });
        }
      }
    } else if (b.state === 'dizzy') {
      shakeX = sin(b.t * 5) * 0.12;
      if (b.t > 3 - rage * 0.3) go(rage ? 'leap' : 'aim');
    } else if (b.state === 'ouch') {
      shakeX = sin(b.t * 50) * 0.1;
      if (b.t > 0.8) go('leap');
    } else if (b.state === 'leap') {
      const k = b.t / 0.95;
      b.hop = max(0, sin(min(k, 1) * Math.PI) * 4.5);
      b.x = damp(b.x, ARENA.x, 3.2, dt);
      b.z = damp(b.z, ARENA.z, 3.2, dt);
      b.yaw += angDiff(b.yaw, toP) * (1 - exp(-5 * dt));
      if (k >= 1) {
        b.hop = 0;
        go('aim');
        Object.assign(wave, { on: true, r: 1.5, x: b.x, z: b.z });
        sfx.boom();
        G.shake = 0.6;
        burst(b.x, b.y + 0.2, b.z, 24, ['#ffb84a', '#6a5570'], { sp: 8, up: 4, size: 0.22 });
      }
    } else if (b.state === 'dying') {
      /* lifts off the ground, cracks open with light, then swells, shrinks and blows up */
      const k = min(1, b.t / DEATH),
        squeeze = max(0, (k - 0.88) / 0.12);
      shakeX = sin(b.t * 60) * (0.05 + k * 0.16);
      b.hop = 1.5 * k * k;
      b.yaw += dt * k * 2.5;
      g.scale.setScalar((1 + k * 0.14 + sin(b.t * 22) * 0.035 * k) * (1 - squeeze * 0.55));
      at.set(b.x, b.y + b.hop + 1.3, b.z);
      crackRays(at, k, G.clock);
      G.shake = max(G.shake, 0.12 + k * 0.3);
      if (!squeeze && Math.random() < dt * (3 + k * 11)) {
        const p = at.clone().add(new V3(rr(-1.5, 1.5), rr(-0.7, 1.2), rr(-1.7, 1.7)));
        fireball(p, 4, 0.7, 0.42, 0.7);
        glow(p, '#ffb03a', 3.4, 0.3);
        spray(p, 9, ['#ffd84a', '#ff7a1f'], 11, 0.06, 0.6);
      }
      if (k > 0.55 && Math.random() < dt * 50) gather(at, 2, 5.5, '#ffd84a');
      if (b.t > DEATH) {
        b.dead = true;
        b.active = false;
        b.t = b.hop = 0;
        g.visible = false;
        crackRays(at, 0, 0);
        explode(at, b.y);
        sfx.boom();
        sfx.egg();
        G.shake = 1;
        burst(b.x, b.y + 2, b.z, 9, ['#5b4a6b', '#4a3b5a', '#6d5a7c', '#b23a48'], {
          sp: 13,
          up: 15,
          size: 0.75,
          life: 1.8,
          grav: 20,
        });
        toast('Cragback is beaten. Fetch the egg!', 5);
        hud();
      }
    }
    if (b.active && pd < 2.3 && P.y < b.y + b.hop + 2.2 && P.y + 1.4 > b.y + b.hop) {
      if (b.state === 'charge' || (b.state === 'leap' && b.hop < 1.5 && b.t > 0.5)) hurt(b.x, b.z, 12);
      else if (b.state !== 'dying' && b.hop < 1) {
        P.x = b.x + sin(toP) * 2.3;
        P.z = b.z + cos(toP) * 2.3;
      }
    }
  }
  g.visible = !b.dead && pd < 90;
  const w = G.clock * gait;
  g.position.set(b.x + shakeX, b.y + b.hop + (gait ? abs(sin(w)) * 0.1 : sin(G.clock * 1.6) * 0.03), b.z);
  g.rotation.set(b.state === 'charge' ? 0.1 : 0, b.yaw, b.state === 'dizzy' ? sin(b.t * 5) * 0.09 : 0);
  b.legs.forEach((l, i) => (l.rotation.x = gait ? sin(w + (i % 3 ? Math.PI : 0)) * 0.55 : 0));
  b.head.rotation.set(
    b.state === 'sleep' ? 0.35 : b.state === 'roar' ? -0.4 : b.state === 'aim' ? 0.25 : 0,
    0,
    b.state === 'dizzy' ? sin(b.t * 6) * 0.25 : 0,
  );
  const gape = { sleep: 0.04, roar: 0.6, aim: 0.15, charge: 0.45, dizzy: 0.35, ouch: 0.6, leap: 0.3, dying: 0.6 }[
    b.state
  ];
  b.jaw.rotation.x = damp(b.jaw.rotation.x, gape, 12, dt);
  b.tail.rotation.y = sin(G.clock * (gait ? 9 : 1.8)) * (gait ? 0.35 : 0.2);
  b.stars.visible = b.state === 'dizzy';
  b.stars.rotation.y = G.clock * 4;
  if (wave.on) {
    wave.r += 9.5 * dt;
    const d = hypot(P.x - wave.x, P.z - wave.z);
    if (abs(d - wave.r) < 0.45 && P.y < ARENA.top + 0.5) hurt(wave.x, wave.z, 9);
    if (wave.r > 13) wave.on = false;
  }
  wave.m.visible = wave.on;
  wave.m.position.set(wave.x, ARENA.top + 0.18, wave.z);
  wave.m.scale.set(wave.r, 3.4, wave.r);
  nest.visible = b.dead;
  if (b.dead && G.mode !== 'win') {
    if (b.t >= 0.12 && b.t - dt < 0.12 && pd < 40) G.stop = 0.2; // hold on the fireball at its brightest
    /* the nest springs up out of the smoke, lit so it is easy to find */
    const k = min(1, max(0, (b.t - 0.7) / 0.6)),
      pop = k < 1 ? 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2 : 1; // overshoots, then settles
    if (b.t >= 0.7 && b.t - dt < 0.7 && pd < 40) {
      at.set(nest.position.x, ARENA.top + 0.15, nest.position.z);
      ring(at, '#ffd84a', 5, 0.8);
      spray(at, 30, ['#ffd84a', '#fff3c4'], 9, 0.06, 0.9, 1.2);
    }
    nest.scale.setScalar(max(0.001, pop));
    nest.rotation.y += dt * 0.4;
    lastEgg.position.y = 0.95 + sin(G.clock * 2.4) * 0.07;
    at.set(nest.position.x, ARENA.top + lastEgg.position.y, nest.position.z);
    const lit = pd < 90 ? k : 0;
    shine(at, ARENA.top, lit, lit * 0.45, G.clock);
    if (lit && Math.random() < dt * 9) twinkle(at);
    if (G.mode === 'play' && b.t > 1.4 && hypot(P.x - 7, P.z + 141) < 2 && P.ground) win();
  }
}

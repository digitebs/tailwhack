/* Things to touch: checkpoints, amber, crates, eggs, platforms, mushrooms, the totem and the nest. */
import type { BoxShape, Checkpoint, Crate, Egg, Gem, Mover, MoverKind, Spring, Totem } from '../types';
import * as THREE from 'three';
import { Group, Mesh, Vector3 as V3 } from 'three';
import { lerp, sin, cos, sqrt, TAU, rr, clamp, exp, hypot, min, abs, damp } from '../core/util';
import { EGGCOL, MAX_HEARTS } from '../config';
import { scene } from '../core/engine';
import { fuse, part, SHAPES, BONE, M, batch, at } from '../core/shapes';
import { floorAt, solid } from '../core/physics';
import { snd, sfx } from '../core/audio';
import { burst, WATER, tmp } from '../core/particles';
import { G, P } from '../state';
import { ARENA } from './level';
import { makeDino } from '../entities/dino';
import { toast, hud } from '../ui/hud';

/* checkpoints */
export const cps = [
  [0, 2, 0],
  [0, -37.6, 1],
  [2, -73, 1],
  [30, -103.5, 1],
  [30, -114, 1],
].map(([x, z, hasFlag], i): Checkpoint => {
  const g = new Group(),
    y = floorAt(x, z),
    side = hasFlag ? 2.1 : 0;
  g.position.set(x + side, y, z);
  g.visible = !!hasFlag;
  scene.add(g);
  part(g, SHAPES.cyl, BONE, [0, 1.2, 0], [0.07, 2.4, 0.07]);
  for (const s of [-1, 1]) part(g, SHAPES.ico, BONE, [s * 0.1, 2.45, 0], [0.14, 0.14, 0.12]);
  part(g, SHAPES.rock, M('#a08c86', { flatShading: true }), [0, 0.1, 0], [0.35, 0.22, 0.35]);
  fuse(g);
  const flag = part(g, SHAPES.box, M('#7a6f86'), [0.5, 0.75, 0], [0.95, 0.55, 0.05]);
  return { x, y, z, i, yaw: i === 4 ? Math.PI + 0.3 : Math.PI, pole: g, flag };
});

/* amber */
export const gems: Gem[] = [];
const gem = (x: number, z: number, h = 0.75, y = floorAt(x, z)) =>
  gems.push({ x, y: y + h, z, hx: x, hy: y + h, hz: z, got: false, crate: null, vx: 0, vz: 0, floor: 0 });
const row = (x: number, z: number, x2: number, z2: number, n: number, h?: number) => {
  for (let i = 0; i < n; i++) gem(lerp(x, x2, i / (n - 1)), lerp(z, z2, i / (n - 1)), h);
};
row(1, -3, 4.4, -8, 4);
row(-0.4, -12, -2, -18, 4);
gem(-2, -23.5);
gem(1.5, -27.5);
gem(-0.5, -32);
gem(-0.25, -25.5, 4.2, 0);
gem(0.5, -29.8, 4.9, 0);
row(0, -39, 0, -46, 4);
row(6, -45, 12.6, -47.4, 4);
gem(17, -47, 5.6, 0);
row(-6, -47, -9, -51, 3);
for (let i = 0; i < 3; i++) gem(-11 - i * 0.9, -51.9 - i * 0.8, 7 + i * 1.3, 0);
row(2, -62.5, 2, -69.5, 3, 4.3 + 95 + 4);
row(0, -76, 4, -79, 4);
gem(2, -88, 5, 0);
gem(2, -93, 11.3, 0);
row(0, -99, 4.4, -104, 4);
[
  [11, 9.3],
  [15, 9.6],
  [19, 10],
  [23, 10.4],
].forEach(([x, y], i) => gem(x, i % 2 ? -106 : -104, 0.9, y));
row(28, -107, 32, -103, 3);
gem(30, -109.6, 14, 0);
row(28, -117, 32, -117, 3);
gem(27, -123.5);
gem(23, -127);
gem(19.5, -130.5);
gems.slice().forEach(g => {
  if (g.y < 0 || g.y > 60) g.y = g.hy = 4.4;
});

/* crates */
const crateTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d')!;
    x.fillStyle = '#d99a55';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = i % 2 ? '#cf8e49' : '#e0a55f';
      x.fillRect(0, i * 32, 128, 30);
      x.fillStyle = '#8a5526';
      x.fillRect(0, i * 32 + 30, 128, 2);
    }
    x.strokeStyle = '#9c6230';
    x.lineWidth = 18;
    x.strokeRect(9, 9, 110, 110);
    x.beginPath();
    x.moveTo(14, 114);
    x.lineTo(114, 14);
    x.stroke();
    x.strokeStyle = '#74441c';
    x.lineWidth = 2;
    x.strokeRect(18, 18, 92, 92);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })(),
  crateMat = new THREE.MeshLambertMaterial({ map: crateTex });
export const crates = [
  [3.2, -10.5],
  [6.6, -11.6],
  [-5.2, -16.4],
  [-4.6, -43],
  [10.6, -49.6],
  [3.8, -57],
  [-1.4, -79.6 + 2.8],
  [4.6, -82],
  [5.4, -100],
  [32.6, -106.6],
  [27.4, -114.4],
].map(([x, z], i): Crate => {
  const y = floorAt(x, z),
    m = new Mesh(SHAPES.box, crateMat);
  m.scale.setScalar(1.15);
  m.position.set(x, y + 0.57, z);
  m.rotation.y = 0;
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  const c: Crate = {
    m,
    x,
    y,
    z,
    i,
    on: true,
    s: solid({ shape: 'box', x, z, hx: 0.57, hz: 0.57, top: y + 1.15, bot: y - 0.5, prop: true }),
  };
  for (let k = 0; k < 3; k++) {
    gem(x, z, 0.6, y);
    gems.at(-1)!.crate = c;
  }
  return c;
});
const gemMesh = new THREE.InstancedMesh(
  SHAPES.gem,
  new THREE.MeshStandardMaterial({
    color: '#ffb01f',
    emissive: '#ff7a00',
    emissiveIntensity: 0.45,
    roughness: 0.15,
    flatShading: true,
  }),
  gems.length,
);
gemMesh.frustumCulled = false;
gemMesh.castShadow = true;
scene.add(gemMesh);

/* baby eggs */
const eggGeo = new THREE.LatheGeometry(
  Array.from({ length: 6 }, (_, i) => {
    const a = (i / 5) * Math.PI;
    return new THREE.Vector2(sin(a) * (0.36 + cos(a) * 0.05), -cos(a) * 0.5);
  }),
  7,
);
const eggModel = (spots = '#ff7433', c = '#fff3d6') => {
  const g = new Group();
  part(g, eggGeo, M(c, { roughness: 0.35, emissive: c, emissiveIntensity: 0.15 }));
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      y = -0.3 + i * 0.1,
      r = 0.36 * sqrt(1 - (y / 0.5) ** 2);
    part(g, SHAPES.gem, M(spots), [cos(a) * r * 0.94, y, sin(a) * r * 0.94], [0.085, 0.09, 0.085]);
  }
  fuse(g);
  return g;
};

export const eggs = [
  [-13, 5],
  [19.5, -47],
  [-15.5, -55.5],
  [-1.6, -80.6],
  [38.6, -103],
].map(([x, z], i): Egg => {
  const g = eggModel(EGGCOL[i]),
    y = floorAt(x, z);
  g.position.set(x, y + 0.9, z);
  scene.add(g);
  return { g, x, y: y + 0.9, z, i, got: false, locked: i === 3, seen: false };
});

/* cracked boulder hiding an egg */
export const boulder = (() => {
  const x = -1.6,
    z = -80.6,
    y = floorAt(x, z),
    g = new Group();
  g.position.set(x, y + 0.9, z);
  scene.add(g);
  part(g, SHAPES.rock, M('#9b8580', { flatShading: true, roughness: 1 }), [0, 0, 0], [1.45, 1.3, 1.45]);
  for (let i = 0; i < 6; i++)
    part(
      g,
      SHAPES.box,
      M('#4a3540'),
      [cos(i * 1.05) * 1.17, sin(i * 2.6) * 0.45, sin(i * 1.05) * 1.17],
      [0.07, 0.75, 0.3],
      [0.3 * i, -i * 1.05, 0.7 * (i % 2 ? 1 : -1)],
    );
  fuse(g);
  return { g, x, y, z, hp: 2, s: solid({ shape: 'round', x, z, r: 1.3, top: y + 2, bot: y - 1, prop: true }) };
})();

/* totem that raises the causeway */
export const totem = ((): Totem => {
  const x = 4.6,
    z = -55,
    y = floorAt(x, z),
    g = new Group(),
    st = M('#8f8496', { flatShading: true, roughness: 1 }),
    eye = new THREE.MeshBasicMaterial({ color: '#3a2c46' });
  g.position.set(x, y, z);
  scene.add(g);
  part(g, SHAPES.cyl, st, [0, 0.2, 0], [0.75, 0.4, 0.75]);
  const h = new Group();
  g.add(h);
  part(h, SHAPES.box, st, [0, 1.15, 0], [0.95, 1.5, 0.85]);
  part(h, SHAPES.box, st, [0, 2, 0.06], [1.15, 0.28, 1]);
  part(h, SHAPES.box, st, [0, 1.05, 0.5], [0.22, 0.6, 0.24]);
  fuse(h);
  const face = new Group();
  h.add(face);
  for (const s of [-1, 1]) part(face, SHAPES.box, eye, [s * 0.25, 1.45, 0.43], [0.22, 0.16, 0.03]);
  part(face, SHAPES.box, eye, [0, 0.62, 0.43], [0.5, 0.12, 0.03]);
  fuse(face, [], eye);
  solid({ shape: 'round', x, z, r: 0.65, top: y + 2.1, bot: y - 1, prop: true });
  return { g, h, eye, x, y, z, on: false, t: 0 };
})();

/* moving parts */
const plank = batch();
plank.add(SHAPES.box, at(0, -0.3, 0, 1, 0.6, 1), '#b9835a');
plank.add(SHAPES.box, at(0, -0.06, 0, 1.03, 0.14, 1.03), '#7ccb3f');
const stoneB = batch();
stoneB.add(SHAPES.box, at(0, -1.1, 0, 1, 2.2, 1), '#9a8f9e', 0.05);
stoneB.add(SHAPES.box, at(0, -0.07, 0, 1.04, 0.14, 1.04), '#b7adb8', 0.05);
const crumB = batch();
crumB.add(SHAPES.box, at(0, -0.25, 0, 1, 0.5, 1), '#d9693f');
crumB.add(SHAPES.box, at(0.2, -0.03, 0.1, 0.5, 0.1, 0.62), '#f0a35c');
crumB.add(SHAPES.box, at(-0.26, -0.03, -0.12, 0.38, 0.1, 0.66), '#e58f4c');
const slabs = {
  grass: plank.build({}, new Group()),
  stone: stoneB.build({}, new Group()),
  crumble: crumB.build({}, new Group()),
};
export const movers: Mover[] = [];
function slab(kind: keyof typeof slabs, x: number, y: number, z: number, w: number, extra: MoverKind) {
  const m = slabs[kind].clone();
  m.scale.set(w, 1, w);
  m.position.set(x, y, z);
  scene.add(m);
  const c = solid<BoxShape>({
    shape: 'box',
    x,
    z,
    hx: w / 2,
    hz: w / 2,
    top: y,
    bot: y - (kind === 'stone' ? 2.2 : 0.6),
  });
  movers.push({ m, c, x, y, z, t: 0, ...extra });
}
[-62.4, -66, -69.6].forEach((z, i) => slab('stone', 2, 3.5, z, 3.1, { type: 'rise', i }));
slab('grass', 2, 4.1, -88, 3.3, { type: 'move', ax: 3.6, ay: 0, w: 0.9 });
slab('grass', 2, 6.7, -93, 3.3, { type: 'move', ax: 0, ay: 2.6, w: 0.85 });
[
  [11, 9.3],
  [15, 9.6],
  [19, 10],
  [23, 10.4],
].forEach(([x, y], i) => slab('crumble', x, y, i % 2 ? -106 : -104, 2.8, { type: 'crumble' }));
export const shrooms = [
  [-10.4, -51.2],
  [30, -109],
].map(([x, z]) => {
  const y = floorAt(x, z),
    g = new Group();
  g.position.set(x, y, z);
  scene.add(g);
  part(g, SHAPES.cyl, M('#fff1cf'), [0, 0.3, 0], [0.38, 0.7, 0.38]);
  const cap = new Group();
  cap.position.y = 0.55;
  g.add(cap);
  part(
    cap,
    new THREE.SphereGeometry(1.06, 8, 2, 0, TAU, 0, Math.PI / 2),
    M('#ff3f6e', { side: THREE.DoubleSide }),
    [0, 0, 0],
    [1.15, 0.55, 1.15],
  );
  for (let i = 0; i < 6; i++)
    part(cap, SHAPES.ico, M('#fff'), [cos(i * 1.05) * 0.72, 0.4, sin(i * 1.05) * 0.72], [0.16, 0.07, 0.16]);
  fuse(cap);
  const spring: Spring = { sq: 0, v: 0 };
  const c = solid({ shape: 'round', x, z, r: 1.05, top: y + 1, bot: y - 1, prop: true, bounce: spring });
  return Object.assign(spring, { cap, c });
});

/* the nest and hatchlings */
export const nest = new Group();
{
  const T = ['#a9744a', '#8a5a3c', '#c49058'].map(c => M(c));
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU * 3;
    part(
      nest,
      SHAPES.box,
      T[i % 3],
      [cos(a) * 1.15, 0.16 + (i / 46) * 0.36, sin(a) * 1.15],
      [0.11, 1.15, 0.11],
      [Math.PI / 2 + rr(-0.25, 0.25), 0, a + rr(-0.3, 0.3)],
    ).rotation.set(rr(-0.2, 0.2), -a, (Math.PI / 2) * 0 + rr(-0.2, 0.2));
  }
  nest.children.forEach((m, i) => {
    const a = (i / 46) * TAU * 3;
    m.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(-sin(a), rr(-0.18, 0.18), cos(a)).normalize());
  });
}
fuse(nest);
nest.position.set(7, ARENA.top, -141);
scene.add(nest);
export const lastEgg = eggModel('#ff7433', '#ffd35a');
lastEgg.scale.setScalar(1.7);
lastEgg.position.y = 0.95;
nest.add(lastEgg);
export const babies = [...EGGCOL, '#ff9a3d'].map((c, i) => {
  const d = makeDino(c, '#fff3d6', i % 2 ? '#ff7433' : '#5a45c9');
  d.root.scale.setScalar(0.42);
  d.root.visible = false;
  scene.add(d.root);
  return d;
});

export function updateMovers(dt: number) {
  for (const o of movers) {
    const c = o.c,
      px = c.x,
      pt = c.top;
    let vis = true,
      wob = 0;
    if (o.type === 'move') {
      c.x = o.x + sin(G.clock * o.w) * o.ax;
      c.top = o.y - cos(G.clock * o.w) * o.ay;
    } else if (o.type === 'rise') {
      const k = totem.on ? clamp((totem.t - 0.4 - o.i * 0.35) / 0.9, 0, 1) : 0,
        e = 1 - (1 - k) ** 3;
      c.top = lerp(-2.6, o.y, e);
      c.on = k > 0.02;
      vis = c.on;
      if (k > 0 && k < 0.6 && Math.random() < dt * 40)
        burst(o.x + rr(-1.6, 1.6), 0.2, o.z + rr(-1.6, 1.6), 2, WATER, { sp: 2, up: 7, size: 0.2 });
    } else {
      if (P.ground === c && !o.t) o.t = 0.001;
      if (o.t) {
        o.t += dt;
        if (o.t < 0.75) wob = sin(o.t * 60) * 0.05;
        else if (o.t < 3.2) {
          c.on = false;
        } else {
          o.t = 0;
          c.on = true;
        }
        if (o.t >= 0.75 && o.t - dt < 0.75)
          burst(o.x, o.y - 0.3, o.z, 14, ['#d9693f', '#f0a35c', '#c2543a'], { sp: 3, up: 2, size: 0.22 });
      }
    }
    c.bot = c.top - (o.type === 'rise' ? 2.2 : 0.6);
    c.dx = c.x - px;
    c.dy = c.top - pt;
    const drop = o.type === 'crumble' && o.t > 0.75 ? (o.t - 0.75) ** 2 * 16 : 0;
    o.m.visible = vis && drop < 16;
    o.m.position.set(c.x + wob, c.top - drop, c.z);
    o.m.rotation.z = drop * 0.03 + wob;
  }
  if (totem.on) {
    totem.t += dt;
    totem.h.rotation.y = (1 - exp(-totem.t * 3)) * TAU * 2;
    totem.eye.color.set('#ffb01f');
  }
  for (const s of shrooms) {
    s.v += (-s.sq * 320 - s.v * 11) * dt;
    s.sq += s.v * dt;
    s.cap.scale.set(1 - s.sq * 0.5, 1 + s.sq, 1 - s.sq * 0.5);
  }
}

export function updateLoot(dt: number) {
  snd.gemT -= dt;
  let taken = false;
  gems.forEach((g, i) => {
    let s = 0;
    if (!g.got && !(g.crate && g.crate.on)) {
      s = 0.27;
      const dx = P.x - g.x,
        dy = P.y + 0.8 - g.y,
        dz = P.z - g.z,
        d = hypot(dx, dy, dz);
      if (g.vy !== undefined && g.crate) {
        g.vy -= 20 * dt;
        g.x += g.vx * dt;
        g.z += g.vz * dt;
        g.y += g.vy * dt;
        if (g.y < g.floor) {
          g.y = g.floor;
          g.vy *= -0.4;
          g.vx *= 0.5;
          g.vz *= 0.5;
        }
      }
      if (d < 2.3 && G.mode === 'play' && !(g.crate && (g.vy ?? 0) > 1)) {
        const k = min(1, (dt * (15 - d * 3)) / d);
        g.x += dx * k;
        g.y += dy * k;
        g.z += dz * k;
      }
      if (d < 0.85 && G.mode === 'play' && !(g.crate && (g.vy ?? 0) > 1)) {
        g.got = true;
        G.gems++;
        taken = true;
        sfx.gem();
        burst(g.x, g.y, g.z, 5, ['#ffe08a', '#ffb01f'], { sp: 2.5, up: 2.5, size: 0.08, life: 0.4 });
        if (G.gems % 25 === 0 && P.hearts < MAX_HEARTS) {
          P.hearts++;
          toast('25 amber: one heart back!');
        }
      }
    }
    tmp.position.set(g.x, g.y + sin(G.clock * 2.5 + i) * 0.08, g.z);
    tmp.rotation.set(0, G.clock * 2.4 + i * 0.5, 0);
    tmp.scale.set(s * 0.8, s * 1.25, s * 0.8);
    tmp.updateMatrix();
    gemMesh.setMatrixAt(i, tmp.matrix);
  });
  gemMesh.instanceMatrix.needsUpdate = true;
  if (taken) hud();
  for (const e of eggs) {
    e.g.visible = !e.got && !e.locked;
    e.g.position.y = e.y + sin(G.clock * 2 + e.i) * 0.1;
    e.g.rotation.set(0, G.clock, sin(G.clock * 3) * 0.12);
    if (!e.got && !e.locked && hypot(P.x - e.x, P.y + 0.7 - e.y, P.z - e.z) < 1.3) {
      e.got = true;
      G.eggs++;
      sfx.egg();
      burst(e.x, e.y, e.z, 24, [EGGCOL[e.i], '#fff3d6', '#ffd84a'], { sp: 5, up: 6 });
      toast(`Baby egg found: ${G.eggs} of ${eggs.length}`);
      hud();
    }
  }
  for (const c of cps)
    if (c.i > G.cp && hypot(P.x - c.x, P.z - c.z) < 4 && abs(P.y - c.y) < 2) {
      G.cp = c.i;
      P.hearts = min(MAX_HEARTS, P.hearts + 1);
      sfx.flag();
      burst(c.pole.position.x, c.y + 2, c.z, 18, ['#ff7433', '#ffd84a', '#fff3d6'], { sp: 4, up: 5 });
      toast('Checkpoint!');
      hud();
    }
  for (const c of cps) {
    const on = c.i <= G.cp;
    c.flag.position.y = damp(c.flag.position.y, on ? 2 : 0.75, 6, dt);
    c.flag.material.color.set(on ? '#ff7433' : '#7a6f86');
    c.flag.rotation.y = sin(G.clock * 3) * 0.15;
  }
}

/* Plants, rocks, the volcano, clouds and distant wildlife. Decoration only. */
import type { Vec3 } from '../types';
import * as THREE from 'three';
import { Mesh, Group } from 'three';
import { sin, min, abs, cos, rr, TAU, rnd, sqrt } from '../core/util';
import { scene, seaU } from '../core/engine';
import { fuse, at, SHAPES, batch, loft, coat, part, BLACK } from '../core/shapes';
import { floorAt, solid } from '../core/physics';
import { G } from '../state';
import { leaf, land, ARENA, foams } from './level';

function frond(x: number, y: number, z: number, yaw: number, len: number, wide: number, droop: number, color: string) {
  const pt = (s: number, side: number): Vec3 => {
    const l = s * len,
      w = sin(min(s * 1.05 + 0.08, 1) * Math.PI) * wide * side;
    const h = y + s * len * 0.42 - s * s * len * droop - abs(side) * wide * 0.35;
    return [x + sin(yaw) * l + cos(yaw) * w, h, z + cos(yaw) * l - sin(yaw) * w];
  };
  for (let i = 0; i < 5; i++)
    for (const e of [-1, 1]) {
      const s = i / 5,
        t = (i + 1) / 5;
      leaf.tri(pt(s, 0), pt(t, 0), pt(s, e), color);
      leaf.tri(pt(t, 0), pt(t, e), pt(s, e), color);
    }
}
function palm(x: number, z: number, h = 4.2) {
  const y = floorAt(x, z),
    a = rr(0, TAU),
    b = rr(0.5, 1.1);
  let tx = x,
    ty = y - 0.1,
    tz = z;
  for (let i = 0; i < 7; i++) {
    const k = i / 7,
      nx = x + cos(a) * b * k * k,
      nz = z + sin(a) * b * k * k;
    land.add(
      new THREE.CylinderGeometry(0.2 - k * 0.07, 0.27 - k * 0.08, h / 7 + 0.06, 5),
      at(nx, ty + h / 14, nz, 1, 1, 1, sin(a) * k * 0.3, i, -cos(a) * k * 0.3),
      i % 2 ? '#a9744a' : '#96633f',
    );
    tx = nx;
    tz = nz;
    ty += h / 7;
  }
  for (let i = 0; i < 9; i++)
    frond(tx, ty, tz, (i / 9) * TAU + rr(-0.2, 0.2), rr(2, 2.7), 0.42, rr(0.75, 1), i % 2 ? '#3fae49' : '#2f9a4c');
  for (let i = 0; i < 3; i++)
    land.add(SHAPES.ico, at(tx + cos(i * 2.1) * 0.24, ty - 0.14, tz + sin(i * 2.1) * 0.24, 0.17), '#6e4329');
  solid({ shape: 'round', x, z, r: 0.28, top: y + h * 0.9, bot: y - 1, prop: true });
}
function tree(x: number, z: number, s = 1) {
  const y = floorAt(x, z);
  land.add(new THREE.CylinderGeometry(0.2, 0.36, 2.4, 5), at(x, y + 1.1, z, s), '#8a5a3c');
  [
    [0, 2.9, 0, 1.45],
    [0.9, 2.4, 0.3, 1],
    [-0.8, 2.5, -0.4, 1.05],
    [0.1, 2.4, -0.9, 0.9],
    [-0.2, 3.8, 0.2, 0.95],
  ].forEach(([a, b, c, r], i) =>
    land.add(
      SHAPES.ico,
      at(x + a * s, y + b * s, z + c * s, r * s, r * s * 0.8, r * s, i, i * 2),
      ['#3f9f45', '#4fb24a', '#348c44'][i % 3],
      0.1,
    ),
  );
  solid({ shape: 'round', x, z, r: 0.36 * s, top: y + 2 * s, bot: y - 1, prop: true });
}
const fern = (x: number, z: number, s = 1) => {
  const y = floorAt(x, z);
  for (let i = 0; i < 7; i++)
    frond(x, y, z, (i / 7) * TAU + rnd(), 0.95 * s, 0.15 * s, 0.55, i % 2 ? '#2f9a4c' : '#49b84a');
};
const rock = (x: number, z: number, s: number, color = '#a08c86') => {
  const y = floorAt(x, z);
  land.add(SHAPES.rock, at(x, y + s * 0.3, z, s, s * 0.8, s * 0.9, rnd(), rnd() * 6), color, 0.1);
  if (s > 0.6) solid({ shape: 'round', x, z, r: s * 0.88, top: y + s * 0.95, bot: y - 1, prop: true });
};
const flower = (x: number, z: number, color: string) => {
  const y = floorAt(x, z);
  land.add(SHAPES.cyl, at(x, y + 0.17, z, 0.02, 0.34, 0.02), '#3f9f45');
  for (let i = 0; i < 5; i++)
    land.add(
      SHAPES.gem,
      at(x + cos(i * 1.257) * 0.11, y + 0.36, z + sin(i * 1.257) * 0.11, 0.1, 0.04, 0.1, 0, -i * 1.257),
      color,
    );
  land.add(SHAPES.gem, at(x, y + 0.39, z, 0.07), '#ffd84a');
};
[
  [-6.5, 4.5, 4.6],
  [7, 3.5, 4],
  [-7.6, -2.5, 5],
  [9.4, -11, 4.4],
  [-7.8, -15, 4],
  [13.5, -50, 4.6],
  [6, 6, 3.6],
  [-6, -80.5, 4.4],
  [7.4, -76, 4.8],
].forEach(([x, z, h]) => palm(x, z, h));
[
  [-6.2, -40, 1.1],
  [6.3, -40.6, 0.95],
  [-11.6, -46.4, 1.15],
  [12, -43, 1],
  [6.8, -56.6, 0.9],
  [-2.6, -57.2, 1],
  [-3.6, -73.6, 1],
  [-17.2, -56.8, 0.7],
].forEach(([x, z, s]) => tree(x, z, s));
[
  [-4, 1],
  [4.5, -3],
  [-6.5, -11.5],
  [0, -18.4],
  [-3.5, -37.8],
  [4, -38],
  [-10.6, -52.4],
  [11, -51.4],
  [-1, -49.4],
  [6.5, -80],
  [-1, -83.4],
  [-3.4, -76],
].forEach(([x, z]) => fern(x, z, rr(0.9, 1.4)));
[
  [-8, 0.5, 0.7],
  [8.4, -5.5, 0.8],
  [1.4, -17.6, 0.5],
  [14.2, -46, 0.8],
  [-12.4, -50.6, 0.7],
  [7.7, -80.8, 0.9],
].forEach(([x, z, s]) => rock(x, z, s));
[
  [-3.6, -100, 1.1],
  [-2.4, -107, 0.8],
  [6.6, -107.4, 1.2],
  [33.8, -107.6, 0.9],
  [26.2, -101.8, 0.8],
  [33.6, -118.4, 1.1],
  [26.4, -117.6, 0.8],
].forEach(([x, z, s]) => rock(x, z, s, '#c2543a'));
for (let i = 0; i < 9; i++) {
  const a = (i / 9) * TAU + 0.25;
  rock(7 + cos(a) * 12, -141 + sin(a) * 12, rr(0.5, 0.95), '#443650');
}
for (let i = 0; i < 58; i++) {
  const [cx, cz, r] = [
      [-0.5, -1, 6],
      [-3, -14, 5.4],
      [0, -43.5, 7.3],
      [9, -47, 5.4],
      [-8, -49, 5],
      [2, -54, 5.4],
      [2, -78, 6.4],
    ][i % 7],
    a = rr(0, TAU),
    q = sqrt(rnd()) * r;
  flower(cx + cos(a) * q, cz + sin(a) * q, ['#ff5d8f', '#fff3d6', '#8f6bff', '#ff8a3c'][i % 4]);
}
/* ribcage half-buried on the mesa */
for (let i = 0; i < 5; i++)
  land.add(
    new THREE.TorusGeometry(1.15 - abs(i - 2) * 0.14, 0.1, 4, 5, Math.PI),
    at(-1.6 + i * 0.1, floorAt(-1, -103) - 0.05, -104.8 + i * 0.75, 1, 1.15, 1),
    '#f7ecd2',
  );
/* glowing cracks in the arena floor */
const glowMat = new THREE.MeshBasicMaterial({ color: '#ff6a1f' }),
  cracks = new Group();
for (let i = 0; i < 26; i++) {
  const a = (i / 26) * TAU + rr(-0.1, 0.1),
    q = rr(5, 11),
    m = new Mesh(SHAPES.box, glowMat);
  m.position.set(7 + cos(a) * q, ARENA.top + 0.012, -141 + sin(a) * q);
  m.scale.set(rr(0.8, 2.2), 0.02, rr(0.07, 0.15));
  m.rotation.y = rr(0, 6);
  cracks.add(m);
}
fuse(cracks, [], glowMat);
scene.add(cracks);
/* the volcano */
const volcano = batch();
{
  const n = 18,
    H = [
      [96, -4],
      [80, 10],
      [62, 28],
      [45, 50],
      [31, 72],
      [21, 92],
      [16, 98],
      [11, 90],
      [0, 86],
    ],
    cx = -24,
    cz = -265;
  const R = H.map(([r, y], j) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const q = r * (1 + (rnd() - 0.5) * 0.13),
        a = (i / n) * TAU;
      return [cx + sin(a) * q, y + (j < 7 ? rr(-2, 2) : 0), cz + cos(a) * q];
    }),
  );
  for (let j = 0; j < H.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const lava = j > 5 || (j > 0 && [0, 3, 15].includes(i) && j > (i ? 1 : 0));
      const col = lava ? '#ff5a1a' : ['#4f7a4c', '#6d6a5a', '#7a5563', '#6e4b60', '#614057', '#573a50'][j];
      const a = R[j][i],
        b = R[j][(i + 1) % n],
        c = R[j + 1][i],
        d = R[j + 1][(i + 1) % n];
      volcano.tri(a, b, c, col, 0.06);
      volcano.tri(b, d, c, col, 0.06);
    }
}
const volMesh = volcano.build();
volMesh.castShadow = volMesh.receiveShadow = false;
const smoke = Array.from({ length: 12 }, (_, i) => {
  const m = new Mesh(SHAPES.ico, new THREE.MeshLambertMaterial({ color: '#8d7388', transparent: true }));
  m.userData.k = i / 12;
  scene.add(m);
  return m;
});
/* far islands and clouds */
[
  [-150, -120, 34, 30],
  [170, -190, 46, 42],
  [140, 40, 26, 18],
  [-190, -290, 50, 48],
  [-120, 90, 30, 20],
].forEach(([x, z, r, h]) => {
  land.add(new THREE.ConeGeometry(1, 1, 7, 2), at(x, h / 2 - 3, z, r, h, r * 0.8, 0, rnd() * 6), '#6fae6a', 0.12);
  land.add(
    new THREE.ConeGeometry(1, 1, 6, 1),
    at(x + r * 0.6, h * 0.28 - 3, z + 6, r * 0.6, h * 0.6, r * 0.5),
    '#7fb873',
    0.12,
  );
});
const clouds = Array.from({ length: 15 }, (_, i) => {
  const g = new Group(),
    m = new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#ffe9d0', emissiveIntensity: 0.35, fog: false });
  for (let j = 0; j < 5; j++) {
    const c = new Mesh(SHAPES.ico, m);
    c.position.set((j - 2) * 6, sin(j * 2) * 1.6, cos(j * 3) * 3);
    const s = 7 - abs(j - 2) * 1.8;
    c.scale.set(s * 1.2, s * 0.62, s);
    g.add(c);
  }
  fuse(g, [], m);
  const a = (i / 15) * TAU;
  g.position.set(sin(a) * rr(170, 330), rr(58, 120), -100 + cos(a) * rr(170, 330));
  g.scale.setScalar(rr(0.8, 1.7));
  scene.add(g);
  return g;
});

/* sea life and flyers in the distance */
const nessie = new Group();
nessie.add(
  new Mesh(
    loft(
      [
        [-1, -4.4, 0.05, 0.05],
        [0.1, -3, 0.8, 0.7],
        [0.5, -1.2, 1.35, 1.1],
        [0.6, 0.4, 1.1, 1],
        [1.4, 1.7, 0.5, 0.5],
        [3, 2.3, 0.38, 0.38],
        [4.6, 2.5, 0.34, 0.34],
        [5.3, 2.9, 0.42, 0.4],
        [5.3, 3.6, 0.3, 0.24],
        [5.25, 4.1, 0.05, 0.05],
      ],
      '#3f7fb8',
      '#d6f0ee',
    ),
    coat(),
  ),
);
for (const s of [-1, 1]) part(nessie, SHAPES.ico, BLACK, [s * 0.36, 5.45, 3.05], [0.09, 0.11, 0.1]);
fuse(nessie);
scene.add(nessie);
const flock = Array.from({ length: 5 }, () => {
  const g = new Group(),
    m = new THREE.MeshLambertMaterial({ color: '#7a4a68', side: THREE.DoubleSide });
  part(g, SHAPES.cone, m, [0, 0, 0.2], [0.22, 2, 0.22], [Math.PI / 2, 0, 0]);
  g.userData.w = [-1, 1].map(s => {
    const w = new Mesh(
      new THREE.BufferGeometry().setAttribute(
        'position',
        new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.5, s * 2.6, 0, -0.5], 3),
      ),
      m,
    );
    w.geometry.computeVertexNormals();
    w.userData.s = s;
    g.add(w);
    return w;
  });
  scene.add(g);
  return g;
});

land.build();
leaf.build({ side: THREE.DoubleSide });

export function updateScenery(dt: number) {
  seaU.t.value = G.clock;
  foams.forEach((f, i) => {
    const k = 1 + sin(G.clock * 1.3 + i) * 0.025;
    f.scale.set(k, 1, k);
    f.material.opacity = 0.42 + sin(G.clock * 1.3 + i) * 0.14;
  });
  for (const m of smoke) {
    const k = (m.userData.k + G.clock * 0.03) % 1;
    m.position.set(-24 + k * 40 + sin(k * 9) * 5, 92 + k * 75, -265);
    m.scale.setScalar(9 + k * 24);
    m.material.opacity = (1 - k) * 0.75;
  }
  clouds.forEach((c, i) => (c.position.x += dt * (0.5 + (i % 3) * 0.3)));
  const a = G.clock * 0.06;
  nessie.position.set(34 + cos(a) * 16, -0.35 + sin(G.clock * 0.8) * 0.25, -24 + sin(a) * 22);
  nessie.rotation.y = -a;
  flock.forEach((g, i) => {
    const q = -G.clock * 0.12 - i * 0.16;
    g.position.set(sin(q) * (60 + i * 3), 34 + sin(G.clock * 0.5 + i) * 2 + i, -70 + cos(q) * 60);
    g.rotation.y = q - Math.PI / 2;
    g.userData.w.forEach((w: Mesh) => (w.rotation.z = w.userData.s * sin(G.clock * 4 + i) * 0.45));
  });
}

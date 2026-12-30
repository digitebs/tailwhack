/* The big moments: fireballs, glows, shockwaves, light rays, sparks and confetti. */
import * as THREE from 'three';
import { Color, Mesh, Vector3 as V3 } from 'three';
import { TAU, sin, cos, min, max, exp, sqrt, hypot, calm, lerp } from './util';
import { scene, camera } from './engine';
import { tmp, tmpC } from './particles';

const rand = (a: number, b: number) => a + (b - a) * Math.random();
const easeOut = (k: number) => 1 - (1 - k) ** 3;
/** a random direction; `lift` tips it upwards */
const aim = (lift = 0) => {
  const y = rand(-1, 1),
    a = rand(0, TAU),
    r = sqrt(1 - y * y);
  return new V3(cos(a) * r, y + lift, sin(a) * r).normalize();
};

/* ───────────── swarms: many small instanced pieces ───────────── */
interface Speck {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  /** below zero: still waiting to appear */
  age: number;
  life: number;
  spin: number;
  color: Color;
}
class Swarm {
  private list: Speck[];
  private mesh: THREE.InstancedMesh;
  private next = 0;
  constructor(
    private count: number,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    private drag: number,
    private grav: number,
    /** place, turn and scale `tmp`, set `tmpC`; k runs from 0 to 1 over the life */
    private draw: (s: Speck, k: number) => void,
  ) {
    this.list = Array.from({ length: count }, () => ({
      ...{ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, age: 1, life: 0, spin: 0 },
      color: new Color(),
    }));
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, tmpC.set('#fff'));
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  add(p: V3, v: V3, size: number, life: number, color = '#fff', wait = 0) {
    const s = this.list[this.next];
    this.next = (this.next + 1) % this.count;
    Object.assign(s, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, size, life, age: -wait, spin: rand(0, TAU) });
    s.color.set(color);
    this.mesh.visible = true;
  }
  clear() {
    for (const s of this.list) s.life = 0;
  }
  update(dt: number) {
    if (!this.mesh.visible) return;
    const slow = exp(-this.drag * dt);
    let live = false;
    this.list.forEach((s, i) => {
      s.age += dt;
      tmp.position.set(s.x, s.y, s.z);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.setScalar(0);
      if (s.age < s.life) live = true;
      if (s.age >= 0 && s.age < s.life) {
        s.vx *= slow;
        s.vz *= slow;
        s.vy = s.vy * slow - this.grav * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        tmp.position.set(s.x, s.y, s.z);
        this.draw(s, s.age / s.life);
        this.mesh.setColorAt(i, tmpC);
      }
      tmp.updateMatrix();
      this.mesh.setMatrixAt(i, tmp.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true;
    this.mesh.visible = live;
  }
}

/* fireballs: white-hot, then orange, then gone. Colours above 1 make them glow. */
const HEAT: [k: number, c: Color][] = [
  [0, new Color('#fff6d0').multiplyScalar(3)],
  [0.14, new Color('#ffc93a').multiplyScalar(2.2)],
  [0.5, new Color('#ff6a14').multiplyScalar(1.5)],
  [1, new Color('#a8323a')],
];
const fire = new Swarm(
  90,
  new THREE.IcosahedronGeometry(1, 1),
  new THREE.MeshLambertMaterial({ flatShading: true }),
  2.6,
  -1.6,
  (s, k) => {
    const i = max(
      1,
      HEAT.findIndex(h => h[0] >= k),
    );
    const [k0, c0] = HEAT[i - 1],
      [k1, c1] = HEAT[i];
    tmpC.copy(c0).lerp(c1, (k - k0) / (k1 - k0));
    tmp.rotation.set(s.spin + k, s.spin * 2 + k * 1.5, 0);
    tmp.scale.setScalar(s.size * easeOut(min(1, k * 4)) * (1 - max(0, (k - 0.5) / 0.5) ** 2));
  },
);

const additive = {
  transparent: true,
  depthWrite: false,
  fog: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
} as const;

/* sparks: hot streaks stretched along their path */
const FWD = new V3(0, 0, 1),
  way = new V3();
const streak = (s: Speck, k: number) => {
  const v = hypot(s.vx, s.vy, s.vz);
  tmp.quaternion.setFromUnitVectors(FWD, way.set(s.vx, s.vy, s.vz).multiplyScalar(1 / max(v, 0.001)));
  const w = s.size * (1 - k * k);
  tmp.scale.set(w, w, w * (1 + v * 0.42));
  tmpC.copy(s.color).multiplyScalar(1.7 - k);
};
const dart = new THREE.OctahedronGeometry(1, 0),
  sparks = new Swarm(420, dart, new THREE.MeshBasicMaterial(additive), 1.7, 7, streak);
/* firework stars are solid: added light would wash out against the bright sky */
const stars = new Swarm(420, dart, new THREE.MeshBasicMaterial({ fog: false }), 1.7, 4, (s, k) => {
  streak(s, k);
  tmpC.copy(s.color);
});

/* confetti: paper squares that tumble and drift down */
const paper = new Swarm(
  320,
  new THREE.PlaneGeometry(1, 0.62),
  new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: 0.08 }),
  1.9,
  4.2,
  (s, k) => {
    const t = s.age;
    tmp.position.x += sin(t * 2.6 + s.spin) * 0.22;
    tmp.rotation.set(t * 5 + s.spin, s.spin + t * 1.8, t * 3.1);
    tmp.scale.setScalar(s.size * min(1, (1 - k) * 5));
    tmpC.copy(s.color);
  },
);

/* ───────────── one-offs: soft glows and ground rings ───────────── */
/** give a shape white vertex colours with the opacity `alpha` picks for each corner */
function faded(geo: THREE.BufferGeometry, alpha: (x: number, y: number, z: number) => number) {
  const p = geo.attributes.position,
    c = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) c[i * 4 + 3] = alpha(p.getX(i), p.getY(i), p.getZ(i));
  return geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
}
const light = (color: string) => new THREE.MeshBasicMaterial({ ...additive, color, vertexColors: true });

const halo = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!,
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.55)');
  g.addColorStop(0.6, 'rgba(255,255,255,.13)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const glowSprite = (color = '#fff') => {
  const s = new THREE.Sprite(
    // no depth test: the light blooms over everything, rather than being cut off where it meets the ground
    new THREE.SpriteMaterial({ ...{ map: halo, color, fog: false }, blending: THREE.AdditiveBlending, depthTest: false }),
  );
  s.visible = false;
  scene.add(s);
  return s;
};
const ringGeo = faded(new THREE.RingGeometry(0.78, 1, 48, 1).rotateX(-Math.PI / 2), (x, _, z) =>
  hypot(x, z) > 0.9 ? 1 : 0,
);
const timed = <T extends THREE.Object3D>(o: T) => ({ o, t: 0, life: 0, wait: 0, size: 0, power: 1 });
const glows = Array.from({ length: 14 }, () => timed(glowSprite())),
  rings = Array.from({ length: 8 }, () => {
    const m = new Mesh(ringGeo, light('#fff'));
    m.visible = false;
    scene.add(m);
    return timed(m);
  });
/* smoke: big see-through puffs that swell and fade, so they never shrink down to pebbles */
const puffGeo = new THREE.IcosahedronGeometry(1, 1),
  puffs = Array.from({ length: 16 }, () => {
    const mat = new THREE.MeshLambertMaterial({ flatShading: true, transparent: true, depthWrite: false }),
      m = new Mesh(puffGeo, mat);
    m.visible = false;
    scene.add(m);
    return { ...timed(m), v: new V3() };
  });
let glowI = 0,
  ringI = 0,
  puffI = 0;

/** a soft flash of light */
export function glow(p: V3, color: string, size: number, life: number, power = 1) {
  const g = glows[glowI++ % glows.length];
  Object.assign(g, { t: 0, life, size, power });
  g.o.position.copy(p);
  g.o.material.color.set(color);
}
function smoke(p: V3, n: number, r: number, size: number, life: number, wait: number) {
  for (let i = 0; i < n; i++) {
    const s = puffs[puffI++ % puffs.length],
      d = aim(0.5);
    Object.assign(s, { t: 0, size: size * rand(0.7, 1.2), life: life * rand(0.7, 1.1), wait: wait * rand(0.7, 1.3) });
    s.o.position.copy(p).addScaledVector(d, r * rand(0.4, 1));
    s.o.rotation.set(rand(0, TAU), rand(0, TAU), 0);
    s.o.material.color.set(i % 2 ? '#8b7899' : '#6d5a7c');
    s.v.copy(d).multiplyScalar(0.9).setY(rand(1, 2.2));
  }
}
/** a shockwave; `tilt` leans it off the ground */
export function ring(p: V3, color: string, size: number, life: number, wait = 0, tilt = 0) {
  const r = rings[ringI++ % rings.length];
  Object.assign(r, { t: 0, life, size, wait });
  r.o.position.copy(p);
  r.o.rotation.set(tilt, 0, tilt * 0.6);
  r.o.material.color.set(color);
}
/** hot streaks flying out in every direction */
export function spray(p: V3, n: number, colors: string[], speed: number, size = 0.07, life = 1, lift = 0.4) {
  for (let i = 0; i < n; i++)
    sparks.add(
      p,
      aim(lift).multiplyScalar(speed * rand(0.35, 1)),
      size * rand(0.6, 1.3),
      life * rand(0.6, 1.2),
      colors[i % colors.length],
    );
}
/** a cluster of fireballs `r` across */
export function fireball(p: V3, n: number, r: number, size: number, life: number, wait = 0) {
  for (let i = 0; i < n; i++) {
    const d = aim(0.35);
    fire.add(
      p.clone().addScaledVector(d, r * rand(0.1, 0.5)),
      d.multiplyScalar(r * rand(1, 3)),
      size * rand(0.6, 1.2),
      life * rand(0.75, 1.2),
      '#fff',
      wait * Math.random(),
    );
  }
}
/** sparks drawn inwards, as if something is about to blow */
export function gather(p: V3, n: number, r: number, color: string) {
  for (let i = 0; i < n; i++) {
    const d = aim(0.3);
    sparks.add(p.clone().addScaledVector(d, r), d.multiplyScalar(-r * 3), 0.06, 0.38, color);
  }
}
const PARTY = ['#ff4f86', '#2aa7e0', '#ffd84a', '#2fae5a', '#ff7433', '#8f7bff', '#fff'];
export function confetti(p: V3, n: number, speed: number, lift = 0.9, colors = PARTY) {
  for (let i = 0; i < n; i++)
    paper.add(
      p,
      aim(lift).multiplyScalar(speed * rand(0.4, 1)),
      rand(0.13, 0.24),
      rand(2.4, 4.4),
      colors[i % colors.length],
    );
}
export function firework(p: V3) {
  const c = PARTY[Math.floor(Math.random() * 6)],
    n = 46;
  glow(p, c, 6, 0.4, 0.5);
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2,
      r = sqrt(1 - y * y),
      a = i * 2.39996; // an even ball of sparks
    stars.add(
      p,
      new V3(cos(a) * r, y, sin(a) * r).multiplyScalar(i % 3 ? 9.5 : 5.5),
      0.12,
      rand(1, 1.5),
      i % 3 ? c : '#ffffff',
    );
  }
}
/** the boss going up: flash, fireball, shockwaves, sparks, then lingering smoke */
export function explode(p: V3, floor: number) {
  const ground = new V3(p.x, floor + 0.12, p.z);
  glow(p, '#fff4d0', 26, 0.5, calm ? 0.5 : 1);
  glow(p, '#ff7a1f', 17, 1.3, 0.9);
  fireball(p, 14, 2.6, 1.7, 1.15);
  fireball(p, 24, 4.4, 1.15, 1.25, 0.25);
  ring(ground, '#fff0b8', 15, 0.75);
  ring(ground, '#ff7a1f', 12, 1, 0.14);
  smoke(p, 14, 2.8, 2.1, 2, 0.75);
  spray(p, 130, ['#ffd84a', '#ff7a1f', '#fff3c4', '#ff4a1a'], 24, 0.09, 1.3);
}

/* ───────────── held lights: rays from the boss, and the egg's shine ───────────── */
const RAYS = 13;
const rayGeo = faded(new THREE.CylinderGeometry(0.34, 0.03, 1, 6, 1, true).translate(0, 0.5, 0), (_, y) =>
  y > 0.5 ? 0 : 0.85,
);
const rayMat = light('#ffcf5a');
const rays = new THREE.Group();
for (let i = 0; i < RAYS; i++) {
  const m = new Mesh(rayGeo, rayMat),
    y = 1 - ((i + 0.5) / RAYS) * 1.5,
    r = sqrt(1 - y * y),
    a = i * 2.39996;
  m.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(cos(a) * r, y, sin(a) * r));
  rays.add(m);
}
rays.visible = false;
scene.add(rays);
const core = glowSprite('#ff9a2f');
/** light breaking out of the boss; k goes 0 to 1 as it nears bursting, and 0 turns it off */
export function crackRays(p: V3, k: number, clock: number) {
  rays.visible = core.visible = k > 0;
  rays.position.copy(p);
  rays.rotation.y = clock * (calm ? 0.2 : 0.9);
  rays.children.forEach((m, i) => {
    const on = easeOut(min(1, max(0, (k * 1.25 - i / RAYS) * 5))); // they break out one after another
    m.scale.set(0.5 + on, on * (6 + sin(clock * 13 + i * 2) * 0.8) + 0.001, 0.5 + on);
  });
  core.position.copy(p);
  core.scale.setScalar(4 + k * 8);
  core.material.opacity = 0.12 + k * 0.5;
}

const beam = new Mesh(
  faded(new THREE.CylinderGeometry(1.5, 0.9, 15, 14, 1, true).translate(0, 7.5, 0), (_, y) => (y > 7 ? 0 : 0.5)),
  light('#ffd35a'),
);
const fanGeo = new THREE.BufferGeometry();
{
  const pos: number[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU,
      w = i % 2 ? 0.1 : 0.17,
      r = i % 2 ? 0.75 : 1;
    pos.push(0, 0, 0, cos(a - w) * r, sin(a - w) * r, 0, cos(a + w) * r, sin(a + w) * r, 0);
  }
  fanGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  faded(fanGeo, (x, y) => (hypot(x, y) > 0.1 ? 0 : 0.8));
}
const fan = new Mesh(fanGeo, light('#ffc93a')),
  shineGlow = glowSprite('#ffb83a');
beam.visible = fan.visible = false;
scene.add(beam, fan);
/** the egg's light: a pillar from `floor`, and a turning fan of rays behind the egg. Zero turns either off. */
export function shine(egg: V3, floor: number, pillar: number, rayFan: number, clock: number) {
  beam.visible = pillar > 0;
  beam.position.set(egg.x, floor, egg.z);
  beam.scale.set(pillar, 1, pillar);
  beam.material.opacity = pillar * (0.8 + sin(clock * 3) * 0.15);
  fan.visible = rayFan > 0;
  fan.quaternion.copy(camera.quaternion);
  fan.rotateZ(clock * (calm ? 0.1 : 0.5));
  fan.position.copy(egg).addScaledVector(way.copy(egg).sub(camera.position).normalize(), 0.7); // just behind it
  fan.scale.setScalar(rayFan * 2.8 + 0.001); // short enough to stay clear of the ground
  shineGlow.visible = pillar + rayFan > 0;
  shineGlow.position.copy(egg);
  shineGlow.scale.setScalar(2.6 + rayFan * 3 + sin(clock * 3) * 0.2);
  shineGlow.material.opacity = min(0.6, 0.25 * pillar + 0.35 * rayFan);
}
/** a slow golden twinkle rising around the egg */
export const twinkle = (p: V3) =>
  sparks.add(
    p.clone().add(new V3(rand(-1.1, 1.1), rand(-0.6, 0.6), rand(-1.1, 1.1))),
    new V3(0, rand(5, 8), 0),
    0.045,
    rand(0.7, 1.1),
    '#ffd84a',
  );

export function clearSpectacle() {
  for (const s of [fire, sparks, stars, paper]) s.clear();
  for (const o of [...glows, ...rings, ...puffs]) o.life = 0;
  for (const o of [rays, core, beam, fan, shineGlow]) o.visible = false;
}
export function updateSpectacle(dt: number) {
  fire.update(dt);
  sparks.update(dt);
  stars.update(dt);
  paper.update(dt);
  for (const g of glows) {
    g.t += dt;
    const k = g.t / g.life;
    g.o.visible = k < 1;
    if (k >= 1) continue;
    g.o.scale.setScalar(g.size * lerp(0.45, 1, easeOut(k)));
    g.o.material.opacity = g.power * (1 - k) ** 1.6;
  }
  for (const r of rings) {
    r.t += dt;
    const k = (r.t - r.wait) / r.life;
    r.o.visible = k >= 0 && k < 1;
    if (!r.o.visible) continue;
    r.o.scale.setScalar(r.size * easeOut(k) + 0.01);
    r.o.material.opacity = (1 - k) ** 1.3;
  }
  for (const s of puffs) {
    s.t += dt;
    const k = (s.t - s.wait) / s.life;
    s.o.visible = k >= 0 && k < 1;
    if (!s.o.visible) continue;
    s.o.position.addScaledVector(s.v, dt);
    s.o.rotation.y += dt * 0.4;
    s.o.scale.setScalar(s.size * (0.6 + easeOut(k) * 0.8));
    s.o.material.opacity = 0.55 * min(1, k * 6) * (1 - k);
  }
}

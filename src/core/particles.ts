/* One pool of small particles for dust, splashes and sparks. */
import * as THREE from 'three';
import { Color, Object3D } from 'three';
import { TAU, cos, sin, min } from './util';
import { scene } from './engine';

const PN = 320,
  bits = Array.from({ length: PN }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0,
    life: 0,
    full: 1,
    grav: 0,
  })),
  bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), PN);
bitMesh.frustumCulled = false;
bitMesh.setColorAt(0, new Color());
scene.add(bitMesh);
let bitI = 0;
export const tmp = new Object3D(),
  tmpC = new Color();
export function burst(
  x: number,
  y: number,
  z: number,
  n: number,
  colors: string[],
  { sp = 4, up = 4, size = 0.14, life = 0.7, grav = 14 } = {},
) {
  for (let i = 0; i < n; i++) {
    const b = bits[bitI],
      a = Math.random() * TAU,
      q = sp * (0.4 + Math.random() * 0.6);
    Object.assign(b, {
      x,
      y,
      z,
      vx: cos(a) * q,
      vz: sin(a) * q,
      vy: up * (0.3 + Math.random() * 0.8),
      size: size * (0.6 + Math.random() * 0.8),
      life,
      full: life,
      grav,
    });
    bitMesh.setColorAt(bitI, tmpC.set(colors[i % colors.length]));
    bitI = (bitI + 1) % PN;
  }
  bitMesh.instanceColor!.needsUpdate = true;
}
export const DUST = ['#fff3d6', '#f0dcb4'],
  WOOD = ['#c98a4b', '#a86c36', '#e3a864'],
  WATER = ['#eafff8', '#9fe6e2'];
export function updateBits(dt: number) {
  bits.forEach((b, i) => {
    if (b.life > 0) {
      b.life -= dt;
      b.vy -= b.grav * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
    }
    const s = b.life > 0 ? b.size * min(1, (b.life / b.full) * 1.6) : 0;
    tmp.position.set(b.x, b.y, b.z);
    tmp.rotation.set(b.life * 5, b.life * 7, 0);
    tmp.scale.setScalar(s);
    tmp.updateMatrix();
    bitMesh.setMatrixAt(i, tmp.matrix);
  });
  bitMesh.instanceMatrix.needsUpdate = true;
}

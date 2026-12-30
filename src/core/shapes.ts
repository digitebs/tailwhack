/* Low-poly building blocks. Everything in the game is assembled from these. */
import type { Vec3 } from '../types';
import * as THREE from 'three';
import { Color, Mesh, Object3D } from 'three';
import { rnd, max, min, hypot, TAU, sin, cos } from './util';
import { scene } from './engine';

/* ───────────── geometry batching (all static scenery is one draw call) ───────────── */
export function batch() {
  const pos: number[] = [],
    col: number[] = [],
    c = new Color();
  return {
    tri(a: Vec3, b: Vec3, d: Vec3, color: string, vary = 0.07) {
      c.set(color).multiplyScalar(1 + (rnd() - 0.5) * vary * 2);
      pos.push(...a, ...b, ...d);
      for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b);
    },
    add(geo: THREE.BufferGeometry, o: Object3D, color: string, vary = 0.07) {
      o.updateMatrix();
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(o.matrix);
      const p = g.attributes.position.array;
      for (let i = 0; i < p.length; i += 9)
        this.tri(
          [p[i], p[i + 1], p[i + 2]],
          [p[i + 3], p[i + 4], p[i + 5]],
          [p[i + 6], p[i + 7], p[i + 8]],
          color,
          vary,
        );
    },
    build(opt: THREE.MeshLambertMaterialParameters = {}, parent: Object3D = scene) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const m = new Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, ...opt }));
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    },
  };
}
export const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
  const o = new Object3D();
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  o.rotation.set(rx, ry, rz);
  return o;
};
/* everything is hard-edged: few sides, flat shading */

/** a box with its edges and corners cut off, in 44 triangles */
function chunkGeometry() {
  const pos: number[] = [],
    k = 0.7,
    signs = [-1, 1];
  // convex and centred, so any face pointing inwards just needs turning round
  const face = (...v: Vec3[]) => {
    for (let i = 1; i < v.length - 1; i++) {
      const [a, b, c] = [v[0], v[i], v[i + 1]].map(p => new THREE.Vector3(...p));
      const out = b.clone().sub(a).cross(c.clone().sub(a)).dot(a) > 0;
      for (const p of out ? [a, b, c] : [a, c, b]) pos.push(p.x, p.y, p.z);
    }
  };
  for (const s of signs) {
    face([s, -k, -k], [s, k, -k], [s, k, k], [s, -k, k]);
    face([-k, s, -k], [k, s, -k], [k, s, k], [-k, s, k]);
    face([-k, -k, s], [k, -k, s], [k, k, s], [-k, k, s]);
    for (const t of signs) {
      face([s, t * k, -k], [s * k, t, -k], [s * k, t, k], [s, t * k, k]);
      face([s, -k, t * k], [s * k, -k, t], [s * k, k, t], [s, k, t * k]);
      face([-k, s, t * k], [-k, s * k, t], [k, s * k, t], [k, s, t * k]);
      for (const u of signs) face([s, t * k, u * k], [s * k, t, u * k], [s * k, t * k, u]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
export const SHAPES = {
  chunk: chunkGeometry(),
  cone: new THREE.ConeGeometry(1.1, 1, 5),
  spike: new THREE.ConeGeometry(1.15, 1, 4, 1, true), // no base: for points stuck into a body
  cyl: new THREE.CylinderGeometry(1, 1, 1, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
  rock: new THREE.DodecahedronGeometry(1),
  ico: new THREE.IcosahedronGeometry(1.08, 0),
  gem: new THREE.OctahedronGeometry(1),
};
export const M = (color: string, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.78, flatShading: true, ...o });
export function part<T extends THREE.Material>(
  parent: Object3D,
  geo: THREE.BufferGeometry,
  mat: T,
  p: Vec3 = [0, 0, 0],
  s: Vec3 = [1, 1, 1],
  r: Vec3 = [0, 0, 0],
) {
  const m = new Mesh(geo, mat);
  m.position.set(...p);
  m.scale.set(...s);
  m.rotation.set(...r);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/**
 * Weld every part of a model into one mesh, so it costs one draw call.
 * Groups listed in `joints` keep moving: they become the bones of a skinned mesh.
 * Call it once the model is complete.
 */
export function fuse(root: Object3D, joints: Object3D[] = [], material?: THREE.Material): Mesh {
  root.updateWorldMatrix(true, true);
  const toRoot = root.matrixWorld.clone().invert(),
    parts: Mesh[] = [],
    pos: number[] = [],
    col: number[] = [],
    bone: number[] = [],
    weight: number[] = [];
  root.traverse(o => {
    if (o instanceof Mesh) parts.push(o);
  });
  for (const m of parts) {
    let j: Object3D | null = m.parent;
    while (j && j !== root && !joints.includes(j)) j = j.parent;
    const index = j ? joints.indexOf(j) + 1 : 0, // 0 is the root itself
      g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(
        toRoot.clone().multiply(m.matrixWorld),
      ),
      p = g.attributes.position,
      look = m.material as THREE.MeshLambertMaterial,
      own = look.vertexColors ? g.attributes.color : null,
      c = look.color.clone();
    if (m.material instanceof THREE.MeshBasicMaterial) c.multiplyScalar(2); // glowing parts stay bright once lit
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      if (own) col.push(own.getX(i), own.getY(i), own.getZ(i));
      else col.push(c.r, c.g, c.b);
      bone.push(index, 0, 0, 0);
      weight.push(1, 0, 0, 0);
    }
    m.removeFromParent();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mat = material ?? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  let mesh: Mesh;
  if (joints.length) {
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
    const skinned = new THREE.SkinnedMesh(g, mat);
    root.add(skinned);
    skinned.updateWorldMatrix(true, false);
    // any object can act as a bone; three.js only reads its matrix
    skinned.bind(new THREE.Skeleton([root, ...joints] as THREE.Bone[]), skinned.matrixWorld);
    mesh = skinned;
  } else {
    mesh = new Mesh(g, mat);
    root.add(mesh);
  }
  mesh.castShadow = !material;
  return mesh;
}

/* a smooth body swept along a spine of [y, z, radiusX, radiusY], underside in a second colour */
export function loft(pts: number[][], skin: string, belly: string, n = 8) {
  const ring: Vec3[] = [],
    pos: number[] = [],
    col: number[] = [],
    idx: number[] = [],
    a = new Color(skin),
    b = new Color(belly);
  pts.forEach(([y, z, rx, ry], i) => {
    const p = pts[max(0, i - 1)],
      q = pts[min(pts.length - 1, i + 1)],
      l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
      ty = (q[0] - p[0]) / l,
      tz = (q[1] - p[1]) / l;
    for (let j = 0; j < n; j++) {
      const t = ((j + 0.5) / n) * TAU,
        u = sin(t) * ry;
      ring.push([cos(t) * rx * 1.05, y + tz * u * 1.05, z - ty * u * 1.05]);
      if (i < pts.length - 1) {
        const k = i * n + j,
          m = i * n + ((j + 1) % n),
          c = -sin(((j + 1) / n) * TAU) > 0.5 ? b : a;
        idx.push(k, m, k + n, m, m + n, k + n);
        for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b);
      }
    }
  });
  for (const i of idx) pos.push(...ring[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.userData.idx = idx;
  return g;
}
export const coat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, flatShading: true });
export const WHITE = M('#ffffff', { roughness: 0.3 }),
  BLACK = M('#1b1028', { roughness: 0.25 }),
  BONE = M('#fff1cf');

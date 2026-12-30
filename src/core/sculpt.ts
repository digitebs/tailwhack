/* Sculpting tools: build a character as one skinned mesh from rings of vertices. */
import type { Vec3 } from '../types';
import * as THREE from 'three';
import { Bone, Color, Group, Matrix4, Object3D, SkinnedMesh, Vector3 as V3 } from 'three';
import { TAU, abs, cos, sin } from './util';

/** how strongly each bone pulls on a vertex; weights add up to 1 */
export type Weights = [bone: Bone, weight: number][];
/** a closed ring of vertex numbers, counter-clockwise when seen from outside */
export type Loop = number[];
/** a point along a tube, with the tube's radius there */
export type TubePoint = [x: number, y: number, z: number, radius: number];

export const both = (a: Bone, b: Bone, w = 0.5): Weights => [
  [a, 1 - w],
  [b, w],
];
export const mirror = ([x, y, z]: Vec3): Vec3 => [-x, y, z];

/** a ring across a spine that runs along z; tilt 0 faces forward, 90 faces up */
export function spineRing(sides: number, y: number, z: number, tilt: number, rx: number, ry: number): Vec3[] {
  const t = (tilt * Math.PI) / 180;
  return Array.from({ length: sides }, (_, j): Vec3 => {
    const a = ((j + 0.5) / sides) * TAU,
      u = sin(a) * ry;
    return [cos(a) * rx, y + cos(t) * u, z - sin(t) * u];
  });
}
/** a six-sided ring around a leg, in the order that matches a hole in the right flank */
export const legRing = (y: number, z: number, x: number, rx: number, rz: number): Vec3[] =>
  [
    [-0.7, -0.75],
    [0.35, -1],
    [1, -0.4],
    [1, 0.45],
    [0.35, 1],
    [-0.7, 0.8],
  ].map(([a, b]): Vec3 => [x + a * rx, y, z + b * rz]);

export class Sculpt {
  readonly root = new Group();
  readonly base = new Bone();
  private bones: Bone[] = [this.base];
  private verts: { p: Vec3; w: Weights }[] = [];
  private pos: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private wgt: number[] = [];

  constructor() {
    this.root.add(this.base);
  }
  /** add a bone; its position is relative to the parent bone */
  joint(parent: Bone, x: number, y: number, z: number): Bone {
    const b = new Bone();
    b.position.set(x, y, z);
    parent.add(b);
    this.bones.push(b);
    return b;
  }
  ring(points: Vec3[], w: Weights): Loop {
    return points.map(p => this.verts.push({ p, w }) - 1);
  }
  private corner(p: Vec3, w: Weights, c: Color) {
    this.pos.push(...p);
    this.col.push(c.r, c.g, c.b);
    for (let i = 0; i < 4; i++) {
      this.idx.push(w[i] ? this.bones.indexOf(w[i][0]) : 0);
      this.wgt.push(w[i] ? w[i][1] : 0);
    }
  }
  face(loop: Loop, color: Color) {
    const same = (a: number, b: number) => this.verts[a].p.every((v, i) => abs(v - this.verts[b].p[i]) < 1e-5);
    for (let i = 1; i < loop.length - 1; i++) {
      const [a, b, c] = [loop[0], loop[i], loop[i + 1]];
      if (same(a, b) || same(b, c) || same(a, c)) continue; // collapsed at a tip
      for (const v of [a, b, c]) this.corner(this.verts[v].p, this.verts[v].w, color);
    }
  }
  /** join two rings with a band of faces; color may differ per side, null leaves a hole to grow a limb from */
  bridge(a: Loop, b: Loop, color: (side: number) => Color | null) {
    const n = a.length;
    for (let j = 0; j < n; j++) {
      const c = color(j),
        k = (j + 1) % n;
      if (c) this.face([a[j], a[k], b[k], b[j]], c);
    }
  }
  /** grow a limb out of a hole, ring by ring, and close its end; side -1 mirrors a right limb to the left */
  extrude(hole: Loop, rings: { at: Vec3[]; w: Weights }[], color: Color, side = 1) {
    let from = side > 0 ? hole : [...hole].reverse();
    for (const { at, w } of rings) {
      const to = this.ring(side > 0 ? at : at.map(mirror).reverse(), w); // mirroring also reverses the winding
      this.bridge(from, to, () => color);
      from = to;
    }
    this.face(from, color);
  }
  /** a tapering tube along a path: horns, fingers, tails, spikes */
  tube(path: TubePoint[], sides: number, color: Color | ((band: number) => Color), w: Weights, closeStart = false) {
    const pts = path.map(([x, y, z]) => new V3(x, y, z)),
      paint = color instanceof Color ? () => color : color,
      whole = pts.at(-1)!.clone().sub(pts[0]).normalize(),
      ref = abs(whole.y) > 0.8 ? new V3(0, 0, 1) : new V3(0, 1, 0);
    let last: Loop | null = null;
    path.forEach(([, , , r], i) => {
      const d = pts[Math.min(i + 1, pts.length - 1)]
          .clone()
          .sub(pts[Math.max(i - 1, 0)])
          .normalize(),
        u = ref.clone().addScaledVector(d, -ref.dot(d)).normalize(),
        x = u.clone().cross(d);
      const loop = this.ring(
        Array.from({ length: sides }, (_, j) => {
          const a = ((j + 0.5) / sides) * TAU;
          return pts[i]
            .clone()
            .addScaledVector(x, cos(a) * r)
            .addScaledVector(u, sin(a) * r)
            .toArray();
        }),
        w,
      );
      if (last) this.bridge(last, loop, () => paint(i - 1));
      else if (closeStart) this.face([...loop].reverse(), paint(0));
      last = loop;
    });
    this.face(last!, paint(path.length - 2));
  }
  /** stacked rings from the bottom up, each [y, half width, half depth, z offset]: shells and domes */
  stack(
    profile: [y: number, rx: number, rz: number, z?: number][],
    sides: number,
    color: (band: number, side: number) => Color,
    w: Weights,
  ) {
    let last: Loop | null = null;
    profile.forEach(([y, rx, rz, z = 0], i) => {
      const loop = this.ring(
        Array.from({ length: sides }, (_, j): Vec3 => {
          const a = ((j + 0.5) / sides) * TAU;
          return [sin(a) * rx, y, z + cos(a) * rz];
        }),
        w,
      );
      if (last) this.bridge(last, loop, side => color(i - 1, side));
      else this.face([...loop].reverse(), color(0, 0));
      last = loop;
    });
    this.face(last!, color(profile.length - 2, 0));
  }
  /** a hard detail (claw, eye) made from a ready shape, riding on one bone */
  attach(geo: THREE.BufferGeometry, color: Color, bone: Bone, p: Vec3, s: Vec3, r: Vec3 = [0, 0, 0]) {
    const o = new Object3D();
    o.position.set(...p);
    o.scale.set(...s);
    o.rotation.set(...r);
    o.updateMatrix();
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(o.matrix),
      a = g.attributes.position;
    for (let i = 0; i < a.count; i++) this.corner([a.getX(i), a.getY(i), a.getZ(i)], [[bone, 1]], color);
  }
  /** finish the mesh, bind it to the bones and add it to root */
  build(): SkinnedMesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.idx, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.wgt, 4));
    g.computeVertexNormals();
    const mesh = new SkinnedMesh(
      g,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true }),
    );
    mesh.castShadow = true;
    this.root.add(mesh);
    this.root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(this.bones), new Matrix4());
    return mesh;
  }
}

/* The dino: one continuous skin, bent by a skeleton. Reused in small for the hatchlings. */
import type { Pose, Vec3 } from '../types';
import * as THREE from 'three';
import { Bone, Color, Mesh } from 'three';
import { SHAPES } from '../core/shapes';
import { Sculpt, both, legRing, spineRing, type Loop, type Weights } from '../core/sculpt';
import { cos, sin, rnd, damp, clamp, min, abs, TAU, max } from '../core/util';

const SIDES = 8, // corners around the body
  TAIL = 7, // tail bones
  TAIL_Z = -0.4,
  TAIL_Y = 0.72,
  SEG = 0.248; // length of one tail bone at rest

const bodyRing = (y: number, z: number, tilt: number, rx: number, ry: number) => spineRing(SIDES, y, z, tilt, rx, ry);

export function makeDino(skin = '#ff7433', belly = '#ffe7b6', spike = '#5a45c9') {
  const k = new Sculpt(),
    { root, base: rig } = k,
    joint = k.joint.bind(k);

  /* ───────────── skeleton ───────────── */
  const body = joint(rig, 0, 0, 0),
    head = joint(rig, 0, 1.48, 0.2),
    jaw = joint(head, 0, 0.02, 0.26);
  const eyes = [1, -1].map(s => joint(head, s * 0.2, 0.47, 0.29));
  const arms = [1, -1].map(s => joint(rig, s * 0.36, 1.06, 0.2));
  const legs = [1, -1].map(s => {
    const hip = joint(rig, s * 0.27, 0.72, -0.06),
      knee = joint(hip, 0, -0.3, 0.05),
      foot = joint(knee, 0, -0.3, -0.03);
    return { hip, knee, foot };
  });
  const tail: Bone[] = [];
  for (let i = 0; i < TAIL; i++) tail.push(i ? joint(tail[i - 1], 0, 0, -SEG) : joint(rig, 0, TAIL_Y, TAIL_Z));
  const club = joint(tail[TAIL - 1], 0, 0, -SEG);

  /* ───────────── skin ───────────── */
  const S = new Color(skin),
    BACK = new Color(skin).multiplyScalar(0.72),
    B = new Color(belly),
    P = new Color(spike),
    BONE = new Color('#fff1cf'),
    MOUTH = new Color('#c8344f'),
    WHITE = new Color('#ffffff'),
    BLACK = new Color('#1b1028');
  // sides of a body ring: 0 upper right, 1 top, 2 upper left, 3 left, 4-6 underside, 7 right
  const coat = (side: number) => (side >= 4 && side <= 6 ? B : side === 1 ? BACK : S);
  const hole = (gone: number[]) => (side: number) => (gone.includes(side) ? null : coat(side));
  const tailR = (i: number) => (i < TAIL ? 0.31 - 0.24 * (i / (TAIL - 1)) ** 0.85 : 0.05);
  let last: Loop | null = null;
  for (let i = TAIL; i >= 0; i--) {
    const w = i === 0 ? both(body, tail[0]) : i === TAIL ? both(tail[i - 1], club, 1) : both(tail[i - 1], tail[i]);
    const loop = k.ring(bodyRing(TAIL_Y, TAIL_Z - i * SEG, 0, tailR(i), tailR(i)), w);
    if (last) k.bridge(last, loop, coat);
    else k.face([...loop].reverse(), S);
    last = loop;
  }
  const torso: Weights = [[body, 1]],
    skull: Weights = [[head, 1]];
  const rump = k.ring(bodyRing(0.76, -0.2, 8, 0.39, 0.35), torso),
    hips = k.ring(bodyRing(0.84, 0.02, 35, 0.44, 0.42), torso),
    chest = k.ring(bodyRing(1.02, 0.15, 62, 0.41, 0.36), torso),
    shoulders = k.ring(bodyRing(1.21, 0.19, 78, 0.32, 0.28), torso),
    neck = k.ring(bodyRing(1.36, 0.19, 75, 0.24, 0.22), both(body, head)),
    nape = k.ring(bodyRing(1.53, 0.15, 45, 0.28, 0.22), both(body, head, 0.85)),
    crown = k.ring(bodyRing(1.64, 0.31, 8, 0.36, 0.265), skull);
  // the face ring is split by the mouth: corners 0-3 carry the snout, 4-7 the jaw
  const face = k.ring(
    [
      [0.34, 1.53, 0.46],
      [0.2, 1.8, 0.47],
      [-0.2, 1.8, 0.47],
      [-0.34, 1.53, 0.46],
      [-0.31, 1.495, 0.45],
      [-0.15, 1.375, 0.44],
      [0.15, 1.375, 0.44],
      [0.31, 1.495, 0.45],
    ],
    skull,
  );
  k.bridge(last!, rump, coat);
  k.bridge(rump, hips, hole([3, 4, 6, 7])); // legs
  k.bridge(hips, chest, coat);
  k.bridge(chest, shoulders, hole([3, 7])); // arms
  k.bridge(shoulders, neck, coat);
  k.bridge(neck, nape, coat);
  k.bridge(nape, crown, coat);
  k.bridge(crown, face, hole([0, 2])); // brows

  const trapezoid = (z: number, low: number, lowY: number, top: number, topY: number, topZ = z): Vec3[] => [
    [low, lowY, z],
    [top, topY, topZ],
    [-top, topY, topZ],
    [-low, lowY, z],
  ];
  const palate = (side: number) => (side === 3 ? MOUTH : S);
  let from = face.slice(0, 4);
  for (const at of [
    trapezoid(0.72, 0.28, 1.5, 0.19, 1.71),
    trapezoid(0.94, 0.26, 1.5, 0.17, 1.68, 0.91),
    trapezoid(1, 0.18, 1.515, 0.12, 1.63, 0.97),
  ]) {
    const to = k.ring(at, skull);
    k.bridge(from, to, palate);
    from = to;
  }
  k.face(from, S);
  from = face.slice(4);
  const tongue = (side: number) => (side === 3 ? MOUTH : B);
  for (const [z, x, y, bx, by] of [
    [0.7, 0.26, 1.475, 0.17, 1.365],
    [0.91, 0.23, 1.475, 0.15, 1.385],
  ]) {
    const to = k.ring(
      [
        [-x, y, z],
        [-bx, by, z - 0.03],
        [bx, by, z - 0.03],
        [x, y, z],
      ],
      [[jaw, 1]],
    );
    k.bridge(from, to, tongue);
    from = to;
  }
  k.face(from, B);
  k.face([face[7], face[0], face[3], face[4]], MOUTH); // back of the mouth

  [1, -1].forEach((s, i) => {
    /* corner j of a ring on the right becomes corner 3 - j on the left */
    const m = (j: number) => (s > 0 ? j : (11 - j) % 8);
    const { hip, knee, foot } = legs[i],
      arm = arms[i];
    k.extrude(
      [rump[m(6)], rump[m(7)], rump[m(0)], hips[m(0)], hips[m(7)], hips[m(6)]],
      [
        { at: legRing(0.58, -0.01, 0.3, 0.19, 0.25), w: both(body, hip, 0.85) },
        { at: legRing(0.42, 0, 0.285, 0.135, 0.155), w: both(hip, knee) },
        { at: legRing(0.27, -0.04, 0.28, 0.1, 0.105), w: [[knee, 1]] },
        { at: legRing(0.15, -0.05, 0.28, 0.105, 0.115), w: both(knee, foot) },
        { at: legRing(0.1, 0.05, 0.28, 0.16, 0.22), w: [[foot, 1]] },
        { at: legRing(0, 0.06, 0.28, 0.175, 0.24), w: [[foot, 1]] },
      ],
      S,
      s,
    );
    k.extrude(
      [chest[m(7)], chest[m(0)], shoulders[m(0)], shoulders[m(7)]],
      [
        {
          at: [
            [0.37, 0.93, 0.32],
            [0.4, 0.92, 0.17],
            [0.48, 1.03, 0.17],
            [0.47, 1.04, 0.31],
          ],
          w: both(body, arm, 0.8),
        },
        {
          at: [
            [0.35, 0.93, 0.43],
            [0.36, 0.8, 0.4],
            [0.48, 0.8, 0.4],
            [0.47, 0.93, 0.43],
          ],
          w: [[arm, 1]],
        },
        {
          at: [
            [0.37, 0.89, 0.52],
            [0.375, 0.81, 0.51],
            [0.46, 0.81, 0.51],
            [0.46, 0.89, 0.52],
          ],
          w: [[arm, 1]],
        },
      ],
      S,
      s,
    );
    k.extrude(
      [crown[m(0)], crown[m(1)], face[m(1)], face[m(0)]],
      [
        {
          at: [
            [0.34, 1.84, 0.26],
            [0.07, 1.92, 0.26],
            [0.07, 1.89, 0.5],
            [0.33, 1.82, 0.5],
          ],
          w: skull,
        },
        {
          at: [
            [0.345, 2, 0.27],
            [0.06, 2.03, 0.27],
            [0.06, 2.03, 0.49],
            [0.34, 2, 0.49],
          ],
          w: skull,
        },
        {
          at: [
            [0.27, 2.14, 0.34],
            [0.13, 2.15, 0.34],
            [0.13, 2.15, 0.46],
            [0.27, 2.14, 0.46],
          ],
          w: skull,
        },
      ],
      S,
      s,
    );

    /* hard details: part of the same mesh, sitting on the skin */
    const flat: Vec3 = [Math.PI / 2, 0, 0];
    k.attach(SHAPES.cyl, WHITE, eyes[i], [s * 0.2, 1.96, 0.5], [0.125, 0.06, 0.14], flat);
    k.attach(SHAPES.cyl, BLACK, eyes[i], [s * 0.185, 1.955, 0.52], [0.07, 0.05, 0.09], flat);
    k.attach(SHAPES.box, WHITE, eyes[i], [s * 0.185 + 0.03, 2, 0.545], [0.034, 0.034, 0.014]);
    k.attach(SHAPES.gem, BLACK, head, [s * 0.09, 1.64, 0.955], [0.035, 0.03, 0.03]);
    k.attach(SHAPES.spike, BONE, head, [s * 0.235, 1.47, 0.87], [0.032, 0.09, 0.032], [Math.PI, 0, 0]);
    for (const c of [-1, 0, 1])
      k.attach(SHAPES.spike, BONE, foot, [s * 0.28 + c * 0.095, 0.045, 0.31 - abs(c) * 0.03], [0.04, 0.1, 0.04], flat);
    for (const c of [-1, 1])
      k.attach(SHAPES.spike, BONE, arm, [s * 0.417 + c * 0.027, 0.835, 0.55], [0.022, 0.08, 0.022], flat);
  });
  for (const [y, z, size, lean, bone] of [
    [1.86, 0.1, 0.1, -0.7, head],
    [1.62, -0.05, 0.11, -1.2, head],
    [1.39, -0.09, 0.13, -1.2, body],
    [1.25, -0.16, 0.16, -0.95, body],
    [1.12, -0.31, 0.17, -0.7, body],
    ...[1, 2, 4].map((i): [number, number, number, number, Bone] => {
      const size = 0.16 - i * 0.018;
      return [TAIL_Y + tailR(i) + size * 0.6, TAIL_Z - (i + 0.3) * SEG, size, -0.5, tail[i]];
    }),
  ] as [number, number, number, number, Bone][])
    k.attach(SHAPES.spike, P, bone, [0, y, z], [size * 0.7, size * 2.4, size * 1.4], [lean, 0, 0]);
  const tip = TAIL_Z - TAIL * SEG;
  k.attach(SHAPES.ico, P, club, [0, TAIL_Y, tip], [0.23, 0.22, 0.26]);
  for (const [x, y, z] of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, 0, -1],
  ])
    k.attach(
      SHAPES.spike,
      BONE,
      club,
      [x * 0.24, TAIL_Y + y * 0.23, tip + z * 0.28],
      [0.06, 0.18, 0.06],
      [z ? -Math.PI / 2 : 0, 0, (-x * Math.PI) / 2],
    );

  k.build().frustumCulled = false; // its bounds change with every pose

  /* swoosh drawn behind the club during a whack */
  const sw = new THREE.BufferGeometry(),
    sp = [],
    sc = [],
    si = [];
  for (let i = 0; i <= 8; i++) {
    const a = (-i / 8) * 3.4,
      k = (1 - i / 8) ** 1.4;
    for (const r of [1.05, 2.25]) {
      sp.push(-sin(a) * r, 0.72, -cos(a) * r);
      sc.push(1, 0.93, 0.72, r > 2 ? k * 0.85 : 0);
    }
    if (i < 8) {
      const q = i * 2;
      si.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  sw.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  sw.setAttribute('color', new THREE.Float32BufferAttribute(sc, 4));
  sw.setIndex(si);
  const swoosh = new Mesh(
    sw,
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  );
  swoosh.visible = false;
  rig.add(swoosh);

  const st = { phase: 0, t: rnd() * 9, squash: 0, sv: 0, bend: 0, lift: 0, run: 0, air: 0, blink: 2, spin: 0 };
  function pose(dt: number, s: Pose) {
    st.t += dt;
    st.run = damp(st.run, s.air ? 0 : s.speed, 12, dt);
    st.air = damp(st.air, s.air ? 1 : 0, 14, dt);
    st.phase += dt * (5 + 9 * s.speed) * (s.speed > 0.05 ? 1 : 0);
    st.sv += (-st.squash * 260 - st.sv * 17) * dt;
    st.squash += st.sv * dt;
    const f = st.phase,
      run = st.run,
      air = st.air,
      idle = 1 - min(1, run + air),
      q = clamp(st.squash + air * clamp(s.vy * 0.009, -0.06, 0.12), -0.4, 0.35);
    const w = s.whack >= 0 ? 1 - (1 - s.whack) ** 2.2 : -1;
    st.spin = w >= 0 ? w * TAU : 0;
    rig.scale.set(1 - q * 0.55, 1 + q, 1 - q * 0.55);
    rig.position.y = abs(sin(f)) * 0.11 * run + (s.cheer ? abs(sin(st.t * 7)) * 0.35 : 0);
    rig.rotation.set(
      run * 0.17 - air * clamp(s.vy * 0.012, -0.15, 0.15),
      st.spin + (s.cheer ? sin(st.t * 3.5) * 0.5 : 0),
      sin(f) * 0.05 * run + clamp(-s.turn * 0.03, -0.16, 0.16) * run,
    );
    body.scale.set(1 + sin(st.t * 2.4) * 0.012 * idle, 1, 1);
    head.rotation.set(
      -run * 0.13 + sin(f * 2) * 0.04 * run + sin(st.t * 2.4) * 0.025 * idle - air * 0.1,
      clamp(s.turn * 0.05, -0.4, 0.4) + sin(st.t * 0.7) * 0.28 * idle,
      sin(st.t * 0.9) * 0.05 * idle,
    );
    jaw.rotation.x = w >= 0 || s.cheer ? 0.5 : air * 0.28 + run * 0.08 + 0.05;
    st.blink -= dt;
    if (st.blink < -0.12) st.blink = 1.5 + Math.random() * 3;
    eyes.forEach(e => (e.scale.y = st.blink < 0 ? 0.12 : 1));
    legs.forEach((l, i) => {
      const g = f + i * Math.PI,
        hip = -sin(g) * 0.95 * run + air * (i ? -0.7 : 0.25),
        knee = max(0, cos(g)) * 1.25 * run + air * (i ? 1 : 0.6);
      l.hip.rotation.x = hip;
      l.knee.rotation.x = knee;
      l.foot.rotation.x = -(hip + knee) * 0.55;
    });
    arms.forEach((a, i) =>
      a.rotation.set(
        sin(f + (i ? 0 : Math.PI)) * 0.5 * run - air * 1.2 - (s.cheer ? 1.6 : 0) + sin(st.t * 2.4 + i) * 0.06 * idle,
        0,
        (i ? -1 : 1) * (air * 0.7 + 0.1),
      ),
    );

    const bend = (w >= 0 ? -0.075 : clamp(-s.turn * 0.035, -0.16, 0.16)) + sin(f) * 0.035 * run;
    st.bend = damp(st.bend, bend, 13, dt);
    st.lift = damp(st.lift, w >= 0 ? 0 : air * clamp(-s.vy * 0.012, -0.1, 0.12) + 0.022, 12, dt);
    const Q = 11 / TAIL, // the sway was tuned for eleven segments
      seg = (w >= 0 ? 0.2 : 0.158) * Q;
    tail.forEach((b, i) => {
      b.rotation.set(
        st.lift * Q + (i ? 0 : w >= 0 ? 0.02 : -0.16),
        -(st.bend + sin(st.t * 2.6 - i * 0.8) * 0.03 * idle) * Q,
        0,
      );
      if (i) b.position.z = -seg;
    });
    club.position.z = -seg;
    club.scale.setScalar(w >= 0 ? 1.3 : 1);
    swoosh.visible = w >= 0 && s.whack < 0.92;
    swoosh.material.opacity = w >= 0 ? 1 - s.whack ** 3 : 0;
  }
  return { root, rig, pose, st };
}

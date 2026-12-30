/* Models for the enemies and the boss, each sculpted as a single skinned mesh. */
import type { BossModel, FoeModel, Vec3 } from '../types';
import * as THREE from 'three';
import { Bone, Color, Group } from 'three';
import { TAU, abs, cos, hypot, lerp, sin, sqrt } from '../core/util';
import { fuse, part, SHAPES } from '../core/shapes';
import { Sculpt, both, legRing, spineRing, type Loop, type Weights } from '../core/sculpt';

const color = (hex: string, brightness = 1) => new Color(hex).multiplyScalar(brightness);
const WHITE = color('#ffffff'),
  BLACK = color('#1b1028'),
  BONE = color('#fff1cf');
const FORWARD: Vec3 = [Math.PI / 2, 0, 0]; // turns a flat disc to face forwards

export const dizzyStars = () => {
  const g = new Group(),
    m = new THREE.MeshBasicMaterial({ color: '#ffd84a' });
  for (let i = 0; i < 5; i++)
    part(g, SHAPES.gem, m, [cos(i * 1.257) * 0.9, 0, sin(i * 1.257) * 0.9], [0.14, 0.2, 0.14]);
  fuse(g, [], new THREE.MeshBasicMaterial({ vertexColors: true }));
  return g;
};

/** an eye looking forwards under a slanted, angry brow */
function eye(k: Sculpt, bone: Bone, s: number, [x, y, z]: Vec3, r: number, brow: Color, slant = 0.4) {
  k.attach(SHAPES.cyl, WHITE, bone, [s * x, y, z], [r, r * 0.6, r * 1.1], FORWARD);
  k.attach(SHAPES.cyl, BLACK, bone, [s * x * 0.94, y - r * 0.1, z + r * 0.25], [r * 0.5, r * 0.5, r * 0.65], FORWARD);
  k.attach(SHAPES.box, brow, bone, [s * x, y + r * 0.85, z + r * 0.1], [r * 2.5, r * 0.6, r * 1.4], [0, 0, s * slant]);
}

export function crabModel(): FoeModel {
  const k = new Sculpt(),
    body: Weights = [[k.base, 1]],
    red = color('#e8386f'),
    light = color('#ff6b8f'),
    dark = color('#a81f55'),
    cream = color('#ffd9c2');
  const legs: Bone[] = [];
  k.stack(
    [
      [0.24, 0.34, 0.24],
      [0.36, 0.56, 0.38],
      [0.52, 0.7, 0.47],
      [0.68, 0.54, 0.36, -0.02],
      [0.77, 0.28, 0.18, -0.04],
    ],
    8,
    (band, side) => (band < 1 ? cream : band === 1 ? dark : band === 2 ? (side % 2 ? red : light) : red),
    body,
  );
  for (const s of [-1, 1]) {
    k.tube(
      [
        [s * 0.18, 0.66, 0.2, 0.06],
        [s * 0.2, 0.92, 0.26, 0.045],
      ],
      4,
      dark,
      body,
    );
    k.attach(SHAPES.ico, WHITE, k.base, [s * 0.2, 1.02, 0.24], [0.14, 0.15, 0.14]);
    k.attach(SHAPES.cyl, BLACK, k.base, [s * 0.18, 1.01, 0.36], [0.06, 0.05, 0.08], FORWARD);
    k.attach(SHAPES.box, dark, k.base, [s * 0.19, 1.15, 0.29], [0.27, 0.06, 0.13], [0, 0, s * 0.35]);

    const big = s > 0 ? 1.25 : 0.95; // one claw larger than the other
    k.tube(
      [
        [s * 0.5, 0.44, 0.24, 0.09],
        [s * 0.8, 0.5, 0.4, 0.09],
        [s * 0.78, 0.52, 0.56, 0.08],
        [s * 0.78, 0.53, 0.68, 0.19 * big],
        [s * 0.76, 0.54, 0.86, 0.18 * big],
        [s * 0.76, 0.54, 0.93, 0.08 * big],
      ],
      6,
      band => (band < 2 ? dark : band === 2 ? red : light),
      body,
    );
    k.tube(
      [
        [s * (0.76 + 0.09 * big), 0.56, 0.84, 0.1 * big],
        [s * (0.76 + 0.12 * big), 0.58, 0.84 + 0.2 * big, 0.08 * big],
        [s * (0.76 + 0.02 * big), 0.58, 0.84 + 0.4 * big, 0],
      ],
      5,
      dark,
      body,
    );
    k.tube(
      [
        [s * (0.76 - 0.08 * big), 0.52, 0.84, 0.08 * big],
        [s * (0.76 - 0.1 * big), 0.52, 0.84 + 0.16 * big, 0.06 * big],
        [s * (0.76 - 0.03 * big), 0.52, 0.84 + 0.32 * big, 0],
      ],
      5,
      dark,
      body,
    );
    for (let i = 0; i < 3; i++) {
      const z = -0.3 + i * 0.2,
        leg = k.joint(k.base, s * 0.62, 0.2, z);
      legs.push(leg);
      k.tube(
        [
          [s * 0.48, 0.4, z * 0.8, 0.08],
          [s * 0.82, 0.52, z * 1.4, 0.07],
          [s * 0.98, 0.02, z * 1.8, 0],
        ],
        4,
        dark,
        [[leg, 1]],
      );
    }
  }
  k.build();
  return { g: k.root, legs, wings: [] };
}

export function spikyModel(): FoeModel {
  const k = new Sculpt(),
    body: Weights = [[k.base, 1]],
    shell = color('#4a3399'),
    panel = color('#6248bd'),
    rim = color('#8a6fe0'),
    hide = color('#3fb5a7'),
    spike = color('#ffcf33');
  const legs: Bone[] = [];
  k.stack(
    [
      [0.18, 0.5, 0.54, -0.05],
      [0.28, 0.74, 0.78, -0.05],
      [0.4, 0.74, 0.78, -0.05],
      [0.68, 0.6, 0.62, -0.06],
      [0.9, 0.34, 0.36, -0.08],
      [0.99, 0.1, 0.1, -0.08],
    ],
    8,
    (band, side) => (band === 0 ? hide : band === 1 ? rim : (band + side) % 2 ? shell : panel),
    body,
  );
  const tier = (n: number, y: number, r: number, up: number, len: number, w: number, turn = 0) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + turn) / n) * TAU,
        x = sin(a),
        z = cos(a),
        out = sqrt(1 - up * up);
      // each spike bends upwards towards its tip
      k.tube(
        [
          [x * r, y, z * r - 0.05, w],
          [x * (r + out * len * 0.55), y + up * len * 0.45, z * (r + out * len * 0.55) - 0.05, w * 0.62],
          [x * (r + out * len * 0.9), y + up * len + 0.05, z * (r + out * len * 0.9) - 0.05, 0],
        ],
        4,
        spike,
        body,
      );
    }
  };
  tier(8, 0.42, 0.68, 0.25, 0.34, 0.1, 0.5);
  tier(6, 0.7, 0.5, 0.6, 0.36, 0.1);
  tier(3, 0.9, 0.2, 0.88, 0.36, 0.09, 0.5);
  k.tube(
    [
      [0, 0.34, 0.5, 0.2],
      [0, 0.42, 0.72, 0.27],
      [0, 0.4, 0.94, 0.22],
      [0, 0.33, 1.08, 0.1],
    ],
    6,
    hide,
    body,
  );
  k.tube(
    [
      [0, 0.28, -0.72, 0.11],
      [0, 0.17, -1.08, 0],
    ],
    4,
    hide,
    body,
  );
  for (const s of [-1, 1]) {
    eye(k, k.base, s, [0.14, 0.52, 0.9], 0.1, shell);
    for (const z of [-0.35, 0.3]) {
      const leg = k.joint(k.base, s * 0.45, 0.13, z);
      legs.push(leg);
      k.tube(
        [
          [s * 0.4, 0.32, z, 0.16],
          [s * 0.52, 0.14, z + 0.04, 0.14],
          [s * 0.55, 0, z + 0.07, 0.19],
        ],
        6,
        hide,
        [[leg, 1]],
      );
    }
  }
  k.build();
  return { g: k.root, legs, wings: [] };
}

export function buzzModel(): FoeModel {
  const k = new Sculpt(),
    body: Weights = [[k.base, 1]],
    blue = color('#1fa3d8'),
    navy = color('#23406e'),
    yellow = color('#ffcf33'),
    red = color('#ff4d4d'),
    wing = color('#e6fbff');
  // thorax and striped tail in one sweep, curling up at the sting
  k.tube(
    [
      [0, 0.5, 0.36, 0.13],
      [0, 0.55, 0.2, 0.27],
      [0, 0.56, 0, 0.25],
      [0, 0.52, -0.14, 0.13],
      [0, 0.5, -0.28, 0.19],
      [0, 0.46, -0.46, 0.18],
      [0, 0.42, -0.64, 0.15],
      [0, 0.41, -0.82, 0.11],
      [0, 0.45, -0.98, 0.06],
      [0, 0.56, -1.14, 0],
    ],
    7,
    band => (band < 3 ? blue : band === 8 ? BLACK : band % 2 ? yellow : navy),
    body,
    true,
  );
  k.attach(SHAPES.ico, blue, k.base, [0, 0.5, 0.46], [0.2, 0.18, 0.18]);
  for (const s of [-1, 1]) {
    k.attach(SHAPES.ico, red, k.base, [s * 0.17, 0.58, 0.52], [0.15, 0.17, 0.14]);
    k.attach(SHAPES.gem, BLACK, k.base, [s * 0.17, 0.58, 0.65], [0.05, 0.08, 0.03]);
    k.attach(SHAPES.box, navy, k.base, [s * 0.16, 0.75, 0.55], [0.22, 0.05, 0.12], [0, 0, s * 0.4]);
    for (const z of [0.18, 0, -0.1])
      k.tube(
        [
          [s * 0.12, 0.36, z, 0.03],
          [s * 0.28, 0.24, z + 0.03, 0.022],
          [s * 0.22, 0.08, z + 0.05, 0],
        ],
        3,
        navy,
        body,
      );
  }
  const wings = [-1, 1].flatMap(s =>
    [0.1, -0.14].map((z, i) => {
      const pivot = k.joint(k.base, s * 0.1, 0.72, z),
        len = i ? 1.05 : 1.3,
        sweep = i ? -0.3 : 0.12;
      const leaf = [
        [0, 0],
        [0.3, 0.1],
        [0.75, 0.15],
        [1, 0.04],
        [0.85, -0.08],
        [0.35, -0.07],
      ].map(([x, d]): Vec3 => [s * (0.08 + x * len), 0.72, z + d + x * sweep]);
      const loop = k.ring(leaf, [[pivot, 1]]);
      k.face(loop, wing);
      k.face([...loop].reverse(), wing); // paper thin, so it needs both sides
      return { pivot, side: s };
    }),
  );
  k.build();
  return { g: k.root, legs: [], wings };
}

/* Cragback: a horned beast with a volcano's worth of rock on its back. */
export function bossModel(): BossModel {
  const k = new Sculpt(),
    hide = color('#b23a48'),
    hideDark = color('#8c2a3e'),
    belly = color('#f4b183'),
    rock = [color('#5b4a6b'), color('#4a3b5a'), color('#6d5a7c')],
    rockTop = color('#8b7899'),
    lava = color('#ff6a14', 1.7),
    mouth = color('#6b1226'),
    amber = color('#ffc21f', 1.4);
  const SIDES = 10;
  const left = (j: number) => (14 - j) % SIDES; // the corner opposite corner j

  /* ── skeleton ── */
  const head = k.joint(k.base, 0, 1.25, 1.55),
    jaw = k.joint(head, 0, -0.17, 0.55),
    tail = k.joint(k.base, 0, 1.1, -1.75);
  const legs = [-1, 1].flatMap(s => [-0.95, 0.85].map(z => k.joint(k.base, s * 1, 0.95, z)));

  /* ── body: [y, z, half width, half height] from tail to brow ── */
  const torso: Weights = [[k.base, 1]],
    skull: Weights = [[head, 1]];
  const SPINE: [y: number, z: number, rx: number, ry: number, w: Weights][] = [
    [0.86, -2.75, 0.14, 0.13, [[tail, 1]]],
    [0.92, -2.4, 0.22, 0.2, [[tail, 1]]],
    [1.04, -2.02, 0.42, 0.36, both(k.base, tail)],
    [1.2, -1.62, 0.84, 0.7, torso],
    [1.32, -1.2, 1.1, 0.88, torso],
    [1.36, -0.68, 1.18, 0.94, torso],
    [1.4, -0.05, 1.16, 0.96, torso],
    [1.46, 0.55, 1.3, 1.04, torso],
    [1.42, 1.08, 1.18, 0.95, torso],
    [1.3, 1.4, 0.86, 0.74, torso],
    [1.22, 1.62, 0.64, 0.58, both(k.base, head)],
    [1.24, 1.84, 0.64, 0.54, skull],
    [1.28, 2.04, 0.68, 0.5, skull],
  ];
  const REAR = 4,
    FRONT = 7; // legs grow from the bands after these rings
  const rings: Loop[] = SPINE.map(([y, z, rx, ry, w]) => k.ring(spineRing(SIDES, y, z, 0, rx, ry), w));
  k.face([...rings[0]].reverse(), hide);
  rings.slice(1).forEach((to, i) => {
    k.bridge(rings[i], to, side => {
      if ((i === REAR || i === FRONT) && [4, 5, 8, 9].includes(side)) return null;
      if (side >= 5 && side <= 8) return belly;
      if (i >= 3 && i <= 8 && side <= 3) return lava; // shows through between the rocks
      return side === 1 || side === 2 ? hideDark : hide;
    });
  });

  /* ── face: corners 0-4 carry the muzzle, 5-9 the jaw ── */
  const half = (z: number, pts: [number, number, number?][]): Vec3[] => pts.map(([x, y, dz = 0]) => [x, y, z + dz]);
  const brow = rings.at(-1)!,
    faceRing = k.ring(
      half(2.22, [
        [0.56, 1.12],
        [0.42, 1.52],
        [0, 1.62],
        [-0.42, 1.52],
        [-0.56, 1.12],
        [-0.55, 1.07],
        [-0.34, 0.8],
        [0, 0.74],
        [0.34, 0.8],
        [0.55, 1.07],
      ]),
      skull,
    );
  k.bridge(brow, faceRing, side => (side >= 5 && side <= 8 ? belly : hide));
  k.face([faceRing[9], faceRing[0], faceRing[4], faceRing[5]], mouth);
  let from = faceRing.slice(0, 5);
  for (const [z, x, y, x2, y2, top] of [
    [2.45, 0.48, 1.13, 0.33, 1.38, 1.46],
    [2.66, 0.42, 1.12, 0.3, 1.34, 1.4],
    [2.76, 0.3, 1.15, 0.2, 1.3, 1.34],
  ]) {
    const to = k.ring(
      half(z, [
        [x, y],
        [x2, y2, -0.03],
        [0, top, -0.05],
        [-x2, y2, -0.03],
        [-x, y],
      ]),
      skull,
    );
    k.bridge(from, to, side => (side === 4 ? mouth : z > 2.6 ? belly : hide));
    from = to;
  }
  k.face(from, belly);
  from = faceRing.slice(5);
  for (const [z, x, y, x2, y2, low] of [
    [2.5, 0.52, 1.07, 0.36, 0.8, 0.75],
    [2.76, 0.42, 1.09, 0.28, 0.87, 0.83],
  ]) {
    const to = k.ring(
      half(z, [
        [-x, y],
        [-x2, y2, -0.04],
        [0, low, -0.04],
        [x2, y2, -0.04],
        [x, y],
      ]),
      [[jaw, 1]],
    );
    k.bridge(from, to, side => (side === 4 ? mouth : belly));
    from = to;
  }
  k.face(from, belly);

  [-1, 1].forEach((s, si) => {
    const m = (j: number) => (s > 0 ? j : left(j));
    /* ── legs, bulging out of the shoulders and hips ── */
    [REAR, FRONT].forEach((band, li) => {
      const a = rings[band],
        b = rings[band + 1],
        bone = legs[si * 2 + li],
        z = li ? 0.85 : -0.95,
        big = li ? 1.12 : 1; // heavier in front
      k.extrude(
        [a[m(8)], a[m(9)], a[m(0)], b[m(0)], b[m(9)], b[m(8)]],
        [
          { at: legRing(1.16, z, 1.18, 0.42 * big, 0.46 * big), w: both(k.base, bone, 0.6) },
          { at: legRing(0.72, z - 0.04, 1.2, 0.36 * big, 0.38 * big), w: [[bone, 1]] },
          { at: legRing(0.36, z, 1.14, 0.27 * big, 0.28 * big), w: [[bone, 1]] },
          { at: legRing(0.18, z + 0.05, 1.14, 0.36 * big, 0.38 * big), w: [[bone, 1]] },
          { at: legRing(0, z + 0.07, 1.14, 0.42 * big, 0.44 * big), w: [[bone, 1]] },
        ],
        hide,
        s,
      );
      for (const c of [-1, 0, 1])
        k.tube(
          [
            [s * 1.16 + c * 0.24, 0.14, z + 0.4 * big - abs(c) * 0.08, 0.11],
            [s * 1.16 + c * 0.27, 0.02, z + 0.66 * big - abs(c) * 0.1, 0],
          ],
          4,
          BONE,
          [[bone, 1]],
        );
    });

    /* ── horns, tusks, eyes and stone brows ── */
    k.tube(
      [
        [s * 0.46, 1.52, 1.86, 0.2],
        [s * 0.84, 1.72, 1.84, 0.17],
        [s * 1.1, 1.86, 2.04, 0.12],
        [s * 1.14, 2.0, 2.34, 0.07],
        [s * 1.02, 2.16, 2.58, 0],
      ],
      6,
      n => (n === 0 ? rock[1] : BONE),
      skull,
    );
    k.tube(
      [
        [s * 0.4, 1.0, 2.62, 0.09],
        [s * 0.46, 1.18, 2.74, 0.07],
        [s * 0.42, 1.42, 2.78, 0],
      ],
      5,
      BONE,
      [[jaw, 1]],
    );
    k.attach(SHAPES.cyl, amber, head, [s * 0.38, 1.4, 2.27], [0.14, 0.12, 0.13], FORWARD);
    k.attach(SHAPES.cyl, BLACK, head, [s * 0.35, 1.39, 2.34], [0.05, 0.06, 0.1], FORWARD);
    k.tube(
      [
        [s * 0.7, 1.66, 2.0, 0.1],
        [s * 0.46, 1.6, 2.24, 0.15],
        [s * 0.12, 1.45, 2.34, 0.08],
      ],
      5,
      rock[0],
      skull,
      true,
    );
    k.attach(SHAPES.gem, BLACK, head, [s * 0.13, 1.28, 2.76], [0.06, 0.045, 0.04]);
  });

  /* ── the crag: slabs of rock standing on the back, tallest along the spine ── */
  const wobble = (n: number) => (sin(n * 12.9898) * 43758.5453) % 1; // the same every time
  const surface = (z: number, a: number): { p: Vec3; n: Vec3 } => {
    let i = 0;
    while (i < SPINE.length - 2 && SPINE[i + 1][1] < z) i++;
    const [y0, z0, rx0, ry0] = SPINE[i],
      [y1, z1, rx1, ry1] = SPINE[i + 1],
      t = (z - z0) / (z1 - z0),
      rx = lerp(rx0, rx1, t),
      ry = lerp(ry0, ry1, t),
      nx = cos(a) / rx,
      ny = sin(a) / ry,
      l = hypot(nx, ny);
    return { p: [cos(a) * rx * 0.94, lerp(y0, y1, t) + sin(a) * ry * 0.94, z], n: [nx / l, ny / l, 0] };
  };
  let seed = 1;
  const slab = (z: number, deg: number, r: number, h: number) => {
    const { p, n } = surface(z, (deg * Math.PI) / 180),
      lean = -0.22 - z * 0.05, // everything rakes backwards
      j = () => wobble(seed++) * 0.09,
      up = (d: number, back: number): Vec3 => [
        p[0] + n[0] * d + (deg === 90 ? 0 : j()),
        p[1] + n[1] * d,
        p[2] + back + j(),
      ],
      stone = rock[seed % 3],
      a = up(-0.12, 0),
      b = up(h * 0.55, lean * h * 0.5),
      c = up(h, lean * h * 1.4);
    k.tube(
      [
        [...a, r],
        [...b, r * 0.84],
        [...c, r * 0.28],
      ],
      5,
      band => (band ? rockTop : stone),
      torso,
    );
  };
  [-1.5, -1.05, -0.5, 0.08, 0.64, 1.12].forEach((z, i) => {
    const size = [0.3, 0.38, 0.43, 0.45, 0.44, 0.34][i];
    slab(z, 90, size, [0.5, 0.75, 0.95, 1.05, 0.85, 0.5][i]);
    for (const side of [0, 1]) {
      const at = (deg: number) => (side ? 180 - deg : deg);
      slab(z - 0.12, at(50), size * 0.92, 0.42 + (i % 2) * 0.12);
      slab(z + 0.06, at(17), size * 0.8, 0.26);
    }
  });

  /* ── a boulder on the end of the tail ── */
  k.attach(SHAPES.ico, rock[0], tail, [0, 0.86, -2.95], [0.42, 0.38, 0.42], [0.4, 0.3, 0]);
  for (const [x, y, z] of [
    [1, 0.2, 0],
    [-1, 0.2, 0],
    [0, 1, 0],
    [0, 0.2, -1],
  ])
    k.tube(
      [
        [x * 0.26, 0.86 + y * 0.24, -2.95 + z * 0.26, 0.13],
        [x * 0.68, 0.86 + y * 0.66, -2.95 + z * 0.68, 0],
      ],
      4,
      rockTop,
      [[tail, 1]],
    );

  k.build();
  return { g: k.root, legs, head, jaw, tail };
}

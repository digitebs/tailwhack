/* The corner minimap and the full map overview. */
import type { IsleShape, Point, Solid, SolidOf } from '../types';
import '../world/level';
import { min, sin, cos, TAU, max, atan2, hypot, clamp, $ } from '../core/util';
import { THEME, EGGCOL } from '../config';
import { solids } from '../core/physics';
import { snd } from '../core/audio';
import { cam, P, G } from '../state';
import { movers, gems, shrooms, eggs, cps } from '../world/props';
import { foes } from '../entities/foes';
import { boss } from '../entities/boss';
import { keys } from '../input';
import { show } from '../flow';

/* name, x and z of the label on wide screens, x on tall ones */
const PLACES: [name: string, x: number, z: number, tallX: number][] = [
  ['Beach', 16, -5, 24],
  ['Jungle', 27, -47, 34],
  ['Old causeway', 14, -78, 28],
  ['Red cliffs', -9, -104, -20],
  ['Crater', -11, -141, -18],
];
const TRAIL: Point[] = [
  [0, 0],
  [5, -9],
  [-3, -14],
  [-2, -23.5],
  [1.5, -27.5],
  [-0.5, -32],
  [0, -43.5],
  [2, -54],
  [2, -78],
  [2, -88],
  [2, -103],
  [11, -104],
  [15, -106],
  [19, -104],
  [23, -106],
  [30, -105],
  [30, -116],
  [27, -123.5],
  [23, -127],
  [19.5, -130.5],
  [7, -141],
];
const isles = solids.filter((c: Solid): c is SolidOf<IsleShape> => c.shape === 'isle').sort((a, b) => a.top - b.top);
export function drawMap(cv: HTMLCanvasElement, full = false) {
  const dpr = min(devicePixelRatio, 2),
    w = cv.clientWidth,
    h = cv.clientHeight;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const g = cv.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  // the overview runs left to right on wide screens and bottom to top on tall ones
  const wide = w > h,
    yaw = full ? (wide ? -Math.PI / 2 : Math.PI) : cam.yaw,
    s = full ? (wide ? min(w / 178, h / 74) : min(w / 74, h / 178)) : w / 76,
    cx = full ? 11 : P.x,
    cz = full ? -72 : P.z,
    S = sin(yaw),
    C = cos(yaw);
  const at2 = (x: number, z: number): Point => [
    w / 2 + s * ((z - cz) * S - (x - cx) * C),
    h / 2 - s * ((x - cx) * S + (z - cz) * C),
  ];
  const poly = (pts: Point[], fill: string) => {
    g.beginPath();
    pts.forEach(p => g.lineTo(...p));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  const ngon = (x: number, y: number, r: number, n: number, fill: string, rot = 0) =>
    poly(
      Array.from({ length: n }, (_, i): Point => [x + cos(rot + (i / n) * TAU) * r, y + sin(rot + (i / n) * TAU) * r]),
      fill,
    );
  g.save();
  if (!full) {
    const o = Array.from({ length: 8 }, (_, i): Point => [
      w / 2 + cos(((i + 0.5) / 8) * TAU) * w * 0.53,
      h / 2 + sin(((i + 0.5) / 8) * TAU) * h * 0.53,
    ]);
    poly(o, '#13909d');
    g.clip();
  }
  for (const c of isles) {
    const pts = Array.from({ length: c.n }, (_, i) =>
        at2(c.x + cos(c.rot + (i / c.n) * TAU) * c.r, c.z + sin(c.rot + (i / c.n) * TAU) * c.r),
      ),
      T = THEME[c.theme],
      drop = min(c.top, 9) * s * 0.16 + 1.5;
    poly(
      pts.map(([x, y]): Point => [x, y + drop]),
      T.rock[1],
    );
    poly(pts, T.a);
  }
  for (const o of movers)
    if (o.c.on) {
      const c = o.c;
      poly(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => at2(c.x + a * c.hx, c.z + b * c.hz)),
        { rise: '#b7adb8', move: '#7ccb3f', crumble: '#f0a35c' }[o.type],
      );
    }
  if (full) {
    g.setLineDash([5, 6]);
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(42,26,74,.55)';
    g.beginPath();
    TRAIL.forEach(p => g.lineTo(...at2(...p)));
    g.stroke();
    g.setLineDash([]);
  }
  const u = full ? max(1, s / 5) : 1;
  for (const q of gems) if (!q.got && !q.crate) ngon(...at2(q.x, q.z), 2.4 * u, 4, '#ffb81f');
  for (const c of shrooms) ngon(...at2(c.c.x, c.c.z), 4.5 * u, 8, '#ff3f6e');
  if (!full) for (const e of foes) if (!e.dead) ngon(...at2(e.x, e.z), 3, 3, '#c21f4f', -Math.PI / 2);
  for (const e of eggs)
    if (e.got || e.seen) {
      const [x, y] = at2(e.x, e.z);
      g.globalAlpha = e.got ? 0.45 : 1;
      ngon(x, y, 6.5 * u, 6, '#2a1a4a');
      ngon(x, y, 4.5 * u, 6, EGGCOL[e.i]);
      g.globalAlpha = 1;
    }
  const flag = (x: number, y: number, on: boolean) => {
    g.fillStyle = '#2a1a4a';
    g.fillRect(x - 1, y - 14 * u, 2.5, 15 * u);
    poly(
      [
        [x + 1, y - 14 * u],
        [x + 11 * u, y - 10 * u],
        [x + 1, y - 6 * u],
      ],
      on ? '#ff7433' : '#fff3d6',
    );
  };
  for (const c of cps) if (c.i) flag(...at2(c.x, c.z), c.i <= G.cp);
  {
    const [x, y] = at2(boss.dead ? 7 : boss.x, boss.dead ? -141 : boss.z),
      k = 7 * u;
    if (boss.dead) {
      ngon(x, y, k, 8, '#8a5a3c');
      ngon(x, y, k * 0.6, 6, '#ffd35a');
    } else {
      poly(
        [
          [x - k, y - k * 1.3],
          [x - k * 0.3, y - k * 0.5],
          [x + k * 0.3, y - k * 0.5],
          [x + k, y - k * 1.3],
          [x + k * 0.9, y + k * 0.4],
          [x, y + k],
          [x - k * 0.9, y + k * 0.4],
        ],
        '#ff3f4e',
      );
    }
  }
  if (!full) {
    // point the way when the next goal is off the minimap
    const next = cps.find(c => c.i > G.cp) || { x: 7, z: -141 },
      [x, y] = at2(next.x, next.z),
      a = atan2(y - h / 2, x - w / 2);
    if (hypot(x - w / 2, y - h / 2) > w * 0.42)
      ngon(w / 2 + cos(a) * w * 0.41, h / 2 + sin(a) * w * 0.41, 8, 3, '#ff7433', a);
  }
  {
    const [x, y] = at2(P.x, P.z),
      fx = sin(P.yaw),
      fz = cos(P.yaw),
      dx = fz * S - fx * C,
      dy = -(fx * S + fz * C),
      k = (full ? 10 : 8.5) * (full ? min(u, 1.4) : 1),
      tri = (k: number, c: string) =>
        poly(
          [
            [x + dx * k * 1.25, y + dy * k * 1.25],
            [x - dx * k - dy * k * 0.85, y - dy * k + dx * k * 0.85],
            [x - dx * k * 0.5, y - dy * k * 0.5],
            [x - dx * k + dy * k * 0.85, y - dy * k - dx * k * 0.85],
          ],
          c,
        );
    tri(k * 1.45, '#2a1a4a');
    tri(k, '#ff7433');
  }
  if (full) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'miter';
    const label = (t: string, x: number, y: number, px: number, c: string) => {
      g.font = `400 ${px}px "Titan One",Nunito,sans-serif`;
      const m = g.measureText(t).width / 2 + 4;
      x = clamp(x, m, w - m);
      g.lineWidth = 5;
      g.strokeStyle = '#2a1a4a';
      g.strokeText(t, x, y);
      g.fillStyle = c;
      g.fillText(t, x, y);
    };
    for (const [t, x, z, tall] of PLACES) label(t, ...at2(wide ? x : tall, z), clamp(s * 3.6, 14, 24), '#fff3d6');
    const [x, y] = at2(P.x, P.z);
    label('You', x, y + 24, clamp(s * 3, 13, 18), '#ffb81f');
  }
  g.restore();
  if (!full) {
    g.beginPath();
    for (let i = 0; i < 8; i++)
      g.lineTo(w / 2 + cos(((i + 0.5) / 8) * TAU) * w * 0.515, h / 2 + sin(((i + 0.5) / 8) * TAU) * h * 0.515);
    g.closePath();
    g.lineWidth = 5;
    g.strokeStyle = '#2a1a4a';
    g.stroke();
  }
}
export const miniCv = $('mini').querySelector('canvas')!,
  mapCv = $('map').querySelector('canvas')!;
let miniT = 0;
export function toggleMap() {
  if (G.mode === 'play' && G.wipe < 0) {
    G.mode = 'map';
    for (const k in keys) keys[k] = false;
    show('map');
    drawMap(mapCv, true);
    snd.ctx?.suspend();
  } else if (G.mode === 'map') {
    G.mode = 'play';
    show();
    snd.ctx?.resume();
  }
}
$('mini').onclick = $('closeMap').onclick = toggleMap;

export function updateMinimap(dt: number) {
  if (G.mode !== 'play' || (miniT -= dt) > 0) return;
  miniT = 0.05;
  drawMap(miniCv);
  for (const e of eggs) if (!e.seen && !e.locked && hypot(P.x - e.x, P.z - e.z) < 20) e.seen = true; // eggs show on the map once you have been near them
}

/* The islands. Edit the isle(...) calls to change the level layout: isle(x, z, radius, top, theme). */
import type { ThemeName, Vec3 } from '../types';
import * as THREE from 'three';
import { Mesh } from 'three';
import { rnd, TAU, sqrt, cos, sin, max } from '../core/util';
import { THEME } from '../config';
import { scene } from '../core/engine';
import { batch } from '../core/shapes';
import { solid } from '../core/physics';

export const land = batch(),
  leaf = batch();

export const foams: Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];
let isleN = 0;
function isle(x: number, z: number, r: number, top: number, theme: ThemeName = 'grass', bot = -4) {
  top += (isleN++ % 5) * 0.02;
  const T = THEME[theme],
    n = r > 7.5 ? 10 : r > 4 ? 8 : 6,
    rot = rnd() * TAU,
    rings: Vec3[][] = [];
  r /= sqrt(cos(Math.PI / n)); // corners poke out a little, flat sides sit in a little
  const ring = (rad: number, y: number, jr = 0, jy = 0) =>
    rings.push(
      Array.from({ length: n }, (_, i): Vec3 => {
        const a = rot + (i / n) * TAU,
          q = rad * (1 + (rnd() - 0.5) * jr);
        return [x + cos(a) * q, y + (rnd() - 0.5) * jy, z + sin(a) * q];
      }),
    );
  ring(0, top);
  ring(r * 0.4, top);
  ring(r * 0.75, top);
  ring(r - 0.1, top);
  ring(r + 0.08, top - 0.16);
  ring(r + 0.1, top - 0.5, 0.02, 0.35);
  ring(r - 0.2, top - 0.62);
  const down = top - 0.62 - bot,
    steps = max(2, Math.round(down / 1.9));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps,
      taper = bot > 0 ? 1 - k * k * 0.92 : 0.95 + k * 0.13;
    ring((r - 0.2) * taper, top - 0.62 - down * k, 0.09, 0.3);
  }
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const a = rings[j][i],
        b = rings[j][(i + 1) % n],
        c = rings[j + 1][i],
        d = rings[j + 1][(i + 1) % n];
      const col =
        j < 3
          ? sin(a[0] * 0.7 + 1) + sin(a[2] * 0.8 + a[0] * 0.3) > 0.2
            ? T.a
            : T.b
          : j < 6
            ? T.lip
            : T.rock[(j - 6) % T.rock.length];
      land.tri(a, b, c, col, 0.035);
      land.tri(b, d, c, col, 0.035);
    }
  if (bot < 0) {
    const q = (r - 0.2) * 1.02,
      f = new Mesh(
        new THREE.RingGeometry(q - 0.5, q + 0.85, n, 1, -rot).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#eafff8', transparent: true, opacity: 0.5, depthWrite: false }),
      );
    f.position.set(x, 0.05, z);
    scene.add(f);
    foams.push(f);
  }
  return solid({ shape: 'isle', x, z, r, n, rot, top, bot, theme });
}

/* The level, from the beach to the crater */
isle(0, 0, 9, 1.5, 'sand');
isle(-0.5, -1, 6.6, 1.62);
isle(5, -9, 6, 1.5, 'sand');
isle(-3, -14, 6, 2.3);
isle(-13, 5, 2.1, 2, 'sand'); // hidden egg
isle(-2, -23.5, 1.6, 2.3);
isle(1.5, -27.5, 1.6, 2.8);
isle(-0.5, -32, 1.6, 3.3);
isle(0, -43.5, 8, 3.5);
isle(9, -47, 6, 3.5);
isle(-8, -49, 5.5, 5);
isle(2, -54, 6, 3.5);
isle(19.5, -47, 2.1, 4.1); // hidden egg
isle(-15.5, -55.5, 3, 9, 'grass', 5.5); // floating, hidden egg
isle(2, -78, 7, 3.5);
isle(2, -103, 6.5, 9, 'mesa');
isle(30, -105, 5, 10.5, 'mesa');
isle(38.6, -103, 1.9, 9.6, 'mesa'); // hidden egg
isle(30, -116, 5, 14.5, 'mesa');
isle(27, -123.5, 1.5, 15, 'ash');
isle(23, -127, 1.5, 15.8, 'ash');
isle(19.5, -130.5, 1.5, 16.5, 'ash');
export const ARENA = isle(7, -141, 13, 17, 'ash');

/* Shared, mutable game state. G = game, P = player, cam = camera rig. */
import type { Mode, Solid } from './types';
import { MAX_HEARTS } from './config';

export const G = {
  mode: 'title' as Mode,
  time: 0,
  clock: 0,
  cp: 0,
  gems: 0,
  eggs: 0,
  stop: 0,
  shake: 0,
  wipe: -1,
  fell: false,
  winT: 0,
  toast: 0,
};

export const P = {
  x: 0,
  y: 1.62,
  z: 2,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0,
  ground: null as Solid | null,
  coy: 0,
  buf: 0,
  jumped: false,
  lift: true,
  whack: -1,
  cool: 0,
  wbuf: 0,
  hit: new Set<object>(),
  hearts: MAX_HEARTS,
  inv: 0,
  lock: 0,
  turn: 0,
};
export const cam = { yaw: Math.PI, pitch: 0.34, dist: 8.4, free: 0, x: 0, y: 3, z: 10, tx: 0, ty: 2, tz: 0 };

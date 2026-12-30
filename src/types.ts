/* Shapes of the data shared between modules. */
import type { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, BufferGeometry, Object3D } from 'three';

export type Vec3 = [x: number, y: number, z: number];
export type Point = [x: number, y: number];

export type Mode = 'title' | 'play' | 'pause' | 'map' | 'win';
export type ThemeName = 'sand' | 'grass' | 'mesa' | 'ash';
export interface Theme {
  a: string;
  b: string;
  lip: string;
  rock: string[];
}

/* ───────────── collision ───────────── */
export interface Spring {
  sq: number;
  v: number;
}
export type IsleShape = { shape: 'isle'; r: number; n: number; rot: number; theme: ThemeName };
export type RoundShape = { shape: 'round'; r: number };
export type BoxShape = { shape: 'box'; hx: number; hz: number };
export type SolidShape = IsleShape | RoundShape | BoxShape;
export interface SolidBase {
  x: number;
  z: number;
  /** height of the surface you stand on */
  top: number;
  /** scenery and crates: solid, but ignored when looking for the ground */
  prop?: boolean;
  /** set on mushrooms */
  bounce?: Spring;
}
export interface SolidState {
  on: boolean;
  bot: number;
  /** how far it moved this frame, so riders can be carried along */
  dx: number;
  dy: number;
  dz: number;
}
export type SolidOf<S extends SolidShape> = S & SolidBase & SolidState;
export type Solid = SolidOf<IsleShape> | SolidOf<RoundShape> | SolidOf<BoxShape>;

/* ───────────── things in the level ───────────── */
export interface Checkpoint {
  x: number;
  y: number;
  z: number;
  i: number;
  yaw: number;
  pole: Group;
  flag: Mesh<BufferGeometry, MeshStandardMaterial>;
}
export interface Crate {
  m: Mesh;
  x: number;
  y: number;
  z: number;
  i: number;
  on: boolean;
  s: Solid;
}
export interface Gem {
  x: number;
  y: number;
  z: number;
  /** home position, restored on a new game */
  hx: number;
  hy: number;
  hz: number;
  got: boolean;
  crate: Crate | null;
  /** velocity; vy is only set once the gem has popped out of its crate */
  vx: number;
  vy?: number;
  vz: number;
  floor: number;
}
export interface Egg {
  g: Group;
  x: number;
  y: number;
  z: number;
  i: number;
  got: boolean;
  /** still inside the boulder */
  locked: boolean;
  /** been close enough for it to appear on the map */
  seen: boolean;
}
export type MoverKind =
  { type: 'rise'; i: number } | { type: 'move'; ax: number; ay: number; w: number } | { type: 'crumble' };
export type Mover = MoverKind & { m: Mesh; c: SolidOf<BoxShape>; x: number; y: number; z: number; t: number };
export interface Totem {
  g: Group;
  h: Group;
  eye: MeshBasicMaterial;
  x: number;
  y: number;
  z: number;
  on: boolean;
  t: number;
}

/* ───────────── creatures ───────────── */
export type FoeKind = 'crab' | 'spiky' | 'buzz';
export interface FoeModel {
  g: Group;
  legs: Object3D[];
  wings: { pivot: Object3D; side: number }[];
}
export interface BossModel {
  g: Group;
  legs: Object3D[];
  head: Object3D;
  jaw: Object3D;
  tail: Object3D;
}
export type BossState = 'sleep' | 'roar' | 'aim' | 'charge' | 'dizzy' | 'ouch' | 'leap' | 'dying';
export interface Foe extends FoeModel {
  kind: FoeKind;
  x: number;
  y: number;
  z: number;
  /** home position and how far it may roam */
  hx: number;
  hy: number;
  hz: number;
  rad: number;
  r: number;
  h: number;
  yaw: number;
  /** where it is walking to */
  tx: number;
  tz: number;
  t: number;
  /** 0 while alive, then seconds since it was beaten */
  dead: number;
  /** squashed by a stomp rather than knocked away */
  flat: boolean;
  vx: number;
  vy: number;
  vz: number;
}
/** what the dino model needs to know each frame */
export interface Pose {
  speed: number;
  air: boolean;
  vy: number;
  turn: number;
  /** 0..1 through a whack, or -1 */
  whack: number;
  cheer: boolean;
}

export interface MoveInput {
  x: number;
  y: number;
  hold: boolean;
}
/** progress carried across a page reload; lists hold indexes */
export interface SaveData {
  cp?: number;
  time?: number;
  hearts?: number;
  gems?: number[];
  eggs?: number[];
  crates?: number[];
  totem?: boolean;
  boss?: boolean;
}

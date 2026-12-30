/* Numbers and colours to tweak: game feel, island themes, egg colours. */
import type { Theme, ThemeName } from './types';

/* ───────────── tuning: change the feel of the game here ───────────── */
export const SPEED = 7.4,
  JUMP = 12,
  GRAV_UP = 30,
  GRAV_DOWN = 38,
  BOUNCE = 17;
export const WHACK_TIME = 0.42,
  WHACK_REACH = 2.2,
  AIR_LIFT = 7,
  MAX_HEARTS = 4;
export const RAD = 0.45,
  TALL = 1.5,
  STEP = 0.35;

export const THEME: Record<ThemeName, Theme> = {
  sand: { a: '#f7dc9c', b: '#f0cc83', lip: '#e2b56b', rock: ['#d49a5c', '#c4854c', '#b57543'] },
  grass: { a: '#7ccb3f', b: '#5fb636', lip: '#469a33', rock: ['#b9835a', '#a26f4d', '#8d5d45'] },
  mesa: { a: '#f0a35c', b: '#e58f4c', lip: '#cf6f3c', rock: ['#d9693f', '#c2543a', '#e08a50', '#a94638'] },
  ash: { a: '#6a5570', b: '#5c4963', lip: '#4a3a54', rock: ['#54425e', '#453650', '#3a2c46'] },
};

export const EGGCOL = ['#ff4f86', '#2aa7e0', '#5a45c9', '#2fae5a', '#e2a100'];

/* Starting, pausing, resetting and winning. */
import type { SaveData } from './types';
import { Vector3 as V3 } from 'three';
import { $, isTouch, min, max, sin, cos, calm } from './core/util';
import { MAX_HEARTS } from './config';
import { snd, sfx } from './core/audio';
import { clearSpectacle, confetti, firework, glow, ring, shine, spray, twinkle } from './core/spectacle';
import { G, P, cam } from './state';
import { ARENA } from './world/level';
import { crates, gems, eggs, boulder, totem, movers, babies, lastEgg } from './world/props';
import { foes } from './entities/foes';
import { resetBoss, boss } from './entities/boss';
import { place } from './entities/player';
import { toast, hints, hud } from './ui/hud';
import { toggleMap } from './ui/map';

/** show one full-screen panel, or none to return to the game */
export function show(id?: 'title' | 'pause' | 'win' | 'map') {
  for (const p of ['title', 'pause', 'win', 'map']) $(p).hidden = p !== id;
  $('hud').hidden = id === 'title' || id === 'map';
  $('mini').hidden = !!id;
  $('touch').hidden = !isTouch || !!id;
  if (id !== 'title') (document.activeElement as HTMLElement | null)?.blur();
}
export function begin(saved?: SaveData) {
  reset(saved);
  G.mode = 'play';
  show();
  snd.start();
  toast(
    isTouch
      ? 'Drag the stick to run. Tap the small map to enlarge it.'
      : 'Run with WASD or the arrow keys. Press Tab for the map.',
    4,
  );
}
export function pause() {
  if (G.mode === 'map') return toggleMap();
  if (G.mode === 'play') {
    G.mode = 'pause';
    show('pause');
    $('resume').focus();
    snd.ctx?.suspend();
  } else if (G.mode === 'pause') {
    G.mode = 'play';
    show();
    snd.ctx?.resume();
  }
}
function reset(s: SaveData = {}) {
  Object.assign(G, { time: s.time || 0, cp: s.cp || 0, gems: 0, eggs: 0, wipe: -1, shake: 0, winT: 0 });
  P.hearts = s.hearts || MAX_HEARTS;
  $('wipe').classList.remove('on');
  crates.forEach((c, i) => (c.on = c.s.on = c.m.visible = !s.crates?.includes(i)));
  gems.forEach((g, i) => {
    Object.assign(g, {
      x: g.hx,
      y: g.hy,
      z: g.hz,
      vy: undefined,
      got: !!s.gems?.includes(i) || !!(g.crate && !g.crate.on),
    });
    if (g.got) G.gems++;
  });
  eggs.forEach((e, i) => {
    e.got = !!s.eggs?.includes(i);
    e.locked = i === 3 && !e.got;
    e.seen = e.got;
    if (e.got) G.eggs++;
  });
  boulder.hp = eggs[3].got ? 0 : 2;
  boulder.g.visible = boulder.s.on = boulder.hp > 0;
  Object.assign(totem, { on: !!s.totem, t: s.totem ? 9 : 0 });
  totem.eye.color.set('#3a2c46');
  totem.h.rotation.y = 0;
  movers.forEach(o => {
    o.t = 0;
    o.c.on = true;
  });
  foes.forEach(e => {
    Object.assign(e, { x: e.hx, y: e.hy, z: e.hz, dead: 0 });
    e.g.visible = true;
    e.g.scale.setScalar(1);
  });
  babies.forEach(b => (b.root.visible = false));
  lastEgg.visible = true;
  lastEgg.scale.setScalar(1.7);
  lastEgg.rotation.set(0, 0, 0);
  clearSpectacle();
  hints.forEach(h => (h.seen = false));
  resetBoss();
  if (s.boss) {
    boss.dead = true;
    boss.g.visible = false;
  }
  place(G.cp);
  hud();
}
const clockText = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function win() {
  G.mode = 'win';
  G.winT = 0;
  cam.yaw = P.yaw + Math.PI - 0.5;
  sfx.win();
  P.vx = P.vz = 0;
  const p = new V3(7, ARENA.top + 1, -141);
  glow(p, '#ffe9a0', 9, 0.6);
  ring(new V3(7, ARENA.top + 0.15, -141), '#ffd84a', 7, 0.9);
  spray(p, 40, ['#ffd84a', '#fff3c4'], 10, 0.06, 1, 1);
  let best = G.time;
  try {
    best = min(G.time, Number(localStorage.getItem('tailwhack-best')) || 1e9);
    localStorage.setItem('tailwhack-best', String(best));
  } catch {}
  $('stats').innerHTML = [
    ['Time', clockText(G.time)],
    ['Best time', clockText(best)],
    ['Amber', `${G.gems}/${gems.length}`],
    ['Baby eggs', `${G.eggs}/${eggs.length}`],
  ]
    .map(([k, v]) => `<div class="pill">${v}<small>${k}</small></div>`)
    .join('');
  $('hint').classList.remove('on');
  G.toast = 0;
  show('win');
  $('win').hidden = $('hud').hidden = true; // the results wait until the egg has hatched
  nextShow = HATCH + 0.7;
}

/* The finale: the egg floats up, wobbles, hatches, and the fireworks start. */
const HATCH = 2.1,
  RESULTS = 3.1;
let nextShow = 0; // time of the next firework
export function updateWin(dt: number) {
  const was = G.winT,
    t = (G.winT += dt),
    top = ARENA.top;
  if (t < HATCH) {
    const up = 1 - (1 - min(1, t / 1.1)) ** 3,
      wob = max(0, (t - 1.2) / (HATCH - 1.2));
    lastEgg.position.y = 0.95 + up * 2.95;
    lastEgg.rotation.set(0, t * t * 2.2, sin(t * 34) * 0.3 * wob);
    lastEgg.scale.setScalar(1.7 + wob * 0.5 + sin(t * 26) * 0.07 * wob);
    const egg = new V3(7, top + lastEgg.position.y, -141);
    shine(egg, top, 1 - up * 0.5, 0.45 + up * 0.3 + wob * 0.6, G.clock);
    if (Math.random() < dt * 30) twinkle(egg);
    return;
  }
  const egg = new V3(7, top + 3.9, -141);
  if (was < HATCH) {
    lastEgg.visible = false;
    sfx.egg();
    G.shake = 0.35;
    glow(egg, '#fff4d0', 17, 0.6, calm ? 0.5 : 1);
    ring(new V3(7, top + 0.15, -141), '#fff0b8', 11, 1, 0.08);
    spray(egg, 80, ['#ffd84a', '#fff3c4', '#ff7433'], 15, 0.07, 1.1);
    confetti(egg, 170, 13);
    confetti(egg, 40, 7, 0.3, ['#ffd35a', '#ffe9a0', '#ff7433']); // bits of shell
  }
  shine(egg, top, 0.5 * max(0, 1 - (t - HATCH) / 2), max(0, 1 - (t - HATCH) / 1.2), G.clock);
  babies.forEach((b, i) => {
    /* the hatchling jumps from the egg, and the babies you found hop in around it */
    const k = min(1, max(0, (t - HATCH - ((i + 1) % 6) * 0.09) / 0.7)),
      a = i * 1.05,
      from = i === 5 ? 3.6 : 0;
    b.root.visible = k > 0 && (i === 5 || eggs[i].got);
    b.root.position.set(7 + sin(a) * 2.7 * k, top + from * (1 - k) + sin(k * Math.PI) * 1.6, -141 + cos(a) * 2.7 * k);
    b.root.rotation.y = a + (1 - k) * 6;
    b.root.scale.setScalar(0.42 * min(1, 0.05 + k * 1.6));
  });
  if (t > nextShow) {
    /* fireworks go off beyond the dino, wherever the camera has turned to */
    const far = 11 + Math.random() * 8,
      side = (Math.random() - 0.5) * far * 1.1,
      s = sin(cam.yaw),
      c = cos(cam.yaw);
    firework(new V3(7 + s * far - c * side, top + 3 + Math.random() * 5, -141 + c * far + s * side));
    nextShow = t + (t < 9 ? 0.2 + Math.random() * 0.35 : 1 + Math.random());
  }
  if (t < 9 && Math.random() < dt * 22)
    confetti(new V3(7 + (Math.random() - 0.5) * 9, top + 7, -141 + (Math.random() - 0.5) * 9), 1, 1.5, 0);
  if (was < RESULTS && t >= RESULTS) $('win').hidden = false;
}
$('play').onclick = () => begin();
$('resume').onclick = pause;
$('again').onclick = () => begin();

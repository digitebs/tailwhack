/* Entry point: the per-frame update and the render loop. */
import type { SaveData } from './types';
import '@fontsource/titan-one/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-900.css';
import './style.css';
import { min, $, hypot, damp, sin, max, clamp, lerp } from './core/util';
import { SPEED } from './config';
import { renderer, seaU, camera, sky, sun, SUN, scene } from './core/engine';
import { floorAt, solids, outside } from './core/physics';
import { snd } from './core/audio';
import { updateBits } from './core/particles';
import { updateSpectacle } from './core/spectacle';
import { G, P, cam } from './state';
import { ARENA } from './world/level';
import { updateScenery } from './world/scenery';
import { updateMovers, updateLoot, babies, gems, eggs, crates, movers, totem, boulder } from './world/props';
import { updateFoes, foes } from './entities/foes';
import { updateBoss, boss, resetBoss } from './entities/boss';
import { place, updatePlayer, hero, blob } from './entities/player';
import { readInput, keys, pressJump, pressWhack } from './input';
import { hints, toast, hud } from './ui/hud';
import { updateMinimap, drawMap, mapCv, toggleMap } from './ui/map';
import { updateCamera } from './camera';
import { begin, pause, updateWin } from './flow';

let pixelRatio = min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);

function update(dt: number) {
  if (G.mode === 'pause' || G.mode === 'map') return;
  G.clock += dt;
  if (G.stop > 0) {
    G.stop -= dt;
    dt *= 0.12;
  }
  updateMovers(dt);
  const inp = G.mode === 'play' ? readInput(dt) : { x: 0, y: 0, hold: false };
  if (G.mode === 'play') {
    G.time += dt;
    if (G.wipe >= 0) {
      G.wipe += dt;
      if (G.wipe > 0.42 && !G.fell) {
        G.fell = true;
        place(G.cp);
      }
      if (G.wipe > 0.5) {
        G.wipe = -1;
        $('wipe').classList.remove('on');
      }
    } else updatePlayer(dt, inp);
    for (const h of hints)
      if (!h.seen && G.toast <= 0.3 && hypot(P.x - h.x, P.z - h.z) < h.r) {
        h.seen = true;
        toast(h.text, 3.6);
      }
  } else if (G.mode === 'win') {
    P.x = damp(P.x, 7, 5, dt);
    P.z = damp(P.z, -141, 5, dt);
    P.y = damp(P.y, ARENA.top + 0.35, 5, dt);
    updateWin(dt);
  }
  updateFoes(dt);
  updateLoot(dt);
  updateBoss(dt);
  updateBits(dt);
  updateSpectacle(dt);
  updateScenery(dt);
  if (G.toast > 0 && (G.toast -= dt) <= 0) $('hint').classList.remove('on');
  const r = hero.root;
  r.position.set(P.x, P.y, P.z);
  r.rotation.y = G.mode === 'title' ? -0.22 : P.yaw;
  r.visible = !(P.inv > 0 && P.inv < 1.5 && G.mode === 'play' && sin(P.inv * 38) > 0.45);
  hero.pose(dt, {
    speed: G.mode === 'play' ? min(1, hypot(P.vx, P.vz) / SPEED) : 0,
    air: G.mode === 'play' && !P.ground && P.coy <= 0.04,
    vy: P.vy,
    turn: P.turn,
    whack: P.whack,
    cheer: G.mode === 'win',
  });
  if (G.mode === 'win')
    babies.forEach(b => b.root.visible && b.pose(dt, { speed: 0, air: false, vy: 0, turn: 0, whack: -1, cheer: true }));
  const fl = floorAt(P.x, P.z, P.y + 0.3, 0.2),
    bl = fl > -50;
  blob.visible = bl;
  if (bl) {
    const h = P.y - fl;
    blob.position.set(P.x, fl + 0.03, P.z);
    blob.scale.setScalar(max(0.45, 1 - h * 0.06));
    blob.material.opacity = P.ground ? 0.22 : 0.5;
  }
  updateMinimap(dt);
  snd.fight = boss.active;
  updateCamera(dt);
  seaU.eye.value.copy(camera.position);
  sky.position.copy(camera.position);
  sun.target.position.set(P.x, P.y, P.z);
  sun.position.copy(sun.target.position).add(SUN);
  snd.music();
}

function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 70 : 58;
  camera.updateProjectionMatrix();
  if (G.mode === 'map') drawMap(mapCv, true);
}
addEventListener('resize', resize);
resize();
hud();
resetBoss();
renderer.compile(scene, camera); // ready the hidden effects now, so the first explosion does not stutter

let last = 0,
  slow = 0;
function frame(now: number) {
  const raw = (now - last) / 1000;
  last = now;
  const dt = clamp(raw, 0.001, 0.05);
  if (raw < 0.2) {
    slow = lerp(slow, raw, 0.02);
    if (slow > 0.026 && pixelRatio > 1) {
      pixelRatio = max(1, pixelRatio - 0.5);
      renderer.setPixelRatio(pixelRatio);
      resize();
      slow = 0;
    }
  } // drop resolution on slow machines
  update(dt);
  renderer.render(scene, camera);
}
/* handy in the browser console, and used by automated checks */
window.game = {
  G,
  P,
  cam,
  keys,
  boss,
  foes,
  gems,
  eggs,
  crates,
  movers,
  totem,
  boulder,
  solids,
  outside,
  toggleMap,
  update,
  begin,
  pause,
  pressJump,
  pressWhack,
  render: () => renderer.render(scene, camera),
  info: renderer.info,
};

/* keep progress if the page is refreshed underneath the player */
const progress = (): SaveData =>
  G.mode === 'title' || G.mode === 'win'
    ? {}
    : {
        cp: G.cp,
        time: G.time,
        hearts: max(1, P.hearts),
        gems: gems.flatMap((g, i) => (g.got ? [i] : [])),
        eggs: eggs.flatMap((e, i) => (e.got ? [i] : [])),
        crates: crates.flatMap((c, i) => (c.on ? [] : [i])),
        totem: totem.on,
        boss: boss.dead,
      };
const start = (d?: SaveData) => {
  if (d?.time) {
    begin(d);
    pause();
  }
  renderer.setAnimationLoop(frame);
};
window.claude?.hot?.snapshot?.(progress);
if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data);

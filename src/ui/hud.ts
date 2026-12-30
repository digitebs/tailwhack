/* Hearts, counters, the boss bar and on-screen hints. */
import { $, isTouch } from '../core/util';
import { MAX_HEARTS } from '../config';
import { P, G } from '../state';
import { gems, eggs } from '../world/props';
import { boss } from '../entities/boss';

const HEART = (c: string) =>
  `<svg viewBox="0 0 24 24" class="${c}"><path d="M12 22C2 14 1 9 3 5.500 5 2 10 2 12 6c2-4 7-4 9-.5 2 3.500 1 8.500-9 16.500z" fill="#ff3f4e"/></svg>`;
export function hud() {
  $('hearts').innerHTML = Array.from({ length: MAX_HEARTS }, (_, i) => HEART(i < P.hearts ? '' : 'off')).join('');
  $('hearts').ariaLabel = `Health ${P.hearts} of ${MAX_HEARTS}`;
  $('nGem').textContent = `${G.gems}/${gems.length}`;
  $('nEgg').textContent = `${G.eggs}/${eggs.length}`;
  $('boss').hidden = !boss.active;
  $('bossBar').style.width = (boss.hp / 3) * 100 + '%';
}
export function toast(t: string, s = 2.2) {
  $('hint').textContent = t;
  $('hint').classList.add('on');
  G.toast = s;
}
const K = isTouch ? { j: 'Tap Jump', w: 'Tap Whack' } : { j: 'Press Space', w: 'Press J or click' };
const HINTS: [x: number, z: number, radius: number, text: string][] = [
  [4, -8, 4.5, `${K.w} to whack crates and crabs with your tail.`],
  [-2.5, -19, 2.6, `${K.j} to hop across. Hold it to go higher.`],
  [9, -47, 4.5, 'Spikebacks hurt to land on. Use your tail.'],
  [4.2, -55.6, 3.4, `That stone head looks loose. ${K.w} beside it.`],
  [-9, -49, 3.4, 'Red mushrooms are bouncy.'],
  [-1.6, -79.4, 3, 'That boulder is cracked. Whack it twice.'],
  [7.6, -103.6, 2.4, 'The ledges ahead crumble. Keep moving!'],
  [30, -114, 3.2, 'The crater is close. Whack in mid-air for extra lift.'],
];
export const hints = HINTS.map(([x, z, r, text]) => ({ x, z, r, text, seen: false }));

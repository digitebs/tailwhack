/* Keyboard, mouse, touch and gamepad. */
import type { MoveInput } from './types';
import { $, abs, clamp, max, hypot } from './core/util';
import { snd } from './core/audio';
import { P, G, cam } from './state';
import { toast } from './ui/hud';
import { toggleMap } from './ui/map';
import { pause } from './flow';

export const keys: Record<string, boolean> = {},
  stick = { x: 0, y: 0 };
let padPrev = { a: false, b: false, s: false };
export const pressJump = () => (P.buf = 0.13),
  pressWhack = () => (P.wbuf = 0.15);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && G.mode === 'play')
    e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Tab' && ['play', 'map'].includes(G.mode)) {
    e.preventDefault();
    return toggleMap();
  }
  if (e.code === 'KeyM') {
    snd.setMute(!snd.mute);
    toast(snd.mute ? 'Sound off' : 'Sound on');
  }
  if (e.code === 'KeyP' || e.code === 'Escape') pause();
  if (G.mode !== 'play') return;
  keys[e.code] = true;
  if (e.code === 'Space') pressJump();
  if (['KeyJ', 'KeyX', 'KeyF'].includes(e.code)) pressWhack();
});
addEventListener('keyup', e => (keys[e.code] = false));
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.mode === 'play') pause();
});
{
  let drag: { id: number; x: number; y: number; far: number; t: number } | null = null;
  const v = $('view');
  v.addEventListener('contextmenu', e => e.preventDefault());
  v.addEventListener('pointerdown', e => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, t: performance.now() };
    try {
      v.setPointerCapture(e.pointerId);
    } catch {}
  });
  v.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || G.mode !== 'play') return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.far += abs(dx) + abs(dy);
    cam.yaw -= dx * 0.0062;
    cam.pitch = clamp(cam.pitch + dy * 0.004, 0.06, 1.1);
    if (drag.far > 6) cam.free = 1.6;
  });
  const up = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) {
      if (
        e.type === 'pointerup' &&
        e.pointerType === 'mouse' &&
        drag.far < 8 &&
        performance.now() - drag.t < 260 &&
        G.mode === 'play'
      )
        pressWhack();
      drag = null;
    }
  };
  v.addEventListener('pointerup', up);
  v.addEventListener('pointercancel', up);
  v.addEventListener('wheel', e => (cam.dist = clamp(cam.dist + e.deltaY * 0.006, 5, 13)), { passive: true });
  const s = $('stick'),
    knob = s.firstElementChild as HTMLElement;
  const move = (e: PointerEvent) => {
    const b = s.getBoundingClientRect();
    const x = (e.clientX - b.left - 64) / 50,
      y = (e.clientY - b.top - 64) / 50;
    const l = max(1, hypot(x, y));
    stick.x = x / l;
    stick.y = -y / l;
    knob.style.transform = `translate(${stick.x * 40}px,${-stick.y * 40}px)`;
  };
  s.addEventListener('pointerdown', e => {
    s.setPointerCapture(e.pointerId);
    move(e);
  });
  s.addEventListener('pointermove', e => {
    if (s.hasPointerCapture(e.pointerId)) move(e);
  });
  for (const t of ['pointerup', 'pointercancel'])
    s.addEventListener(t, () => {
      stick.x = stick.y = 0;
      knob.style.transform = '';
    });
  $('tj').addEventListener('pointerdown', e => {
    e.preventDefault();
    keys.Space = true;
    pressJump();
  });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave'])
    $('tj').addEventListener(t, () => (keys.Space = false));
  $('tw').addEventListener('pointerdown', e => {
    e.preventDefault();
    pressWhack();
  });
}
export function readInput(dt: number): MoveInput {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x,
    y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + stick.y,
    hold = !!keys.Space;
  const pad = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
  if (pad) {
    const dz = (v: number) => (abs(v) > 0.18 ? v : 0),
      b = (i: number) => !!pad.buttons[i]?.pressed;
    x += dz(pad.axes[0]);
    y -= dz(pad.axes[1]);
    hold ||= b(0);
    if (b(0) && !padPrev.a) pressJump();
    if ((b(2) || b(1)) && !padPrev.b) pressWhack();
    if (b(9) && !padPrev.s) pause();
    padPrev = { a: b(0), b: b(2) || b(1), s: b(9) };
    if (dz(pad.axes[2]) || dz(pad.axes[3])) {
      cam.yaw -= dz(pad.axes[2]) * 2.6 * dt;
      cam.pitch = clamp(cam.pitch + dz(pad.axes[3]) * 1.6 * dt, 0.06, 1.1);
      cam.free = 1.2;
    }
  }
  const turn = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0);
  if (turn) {
    cam.yaw -= turn * 2.3 * dt;
    cam.free = 1;
  }
  const l = max(1, hypot(x, y));
  return { x: x / l, y: y / l, hold };
}

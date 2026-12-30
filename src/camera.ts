/* The follow camera. */
import { calm, sin, max, hypot, angDiff, damp, atan2, exp, cos } from './core/util';
import { SPEED } from './config';
import { camera } from './core/engine';
import { solids, outside } from './core/physics';
import { G, P, cam } from './state';
import { boss } from './entities/boss';

export function updateCamera(dt: number) {
  if (G.mode === 'title') {
    const wide = camera.aspect > 1,
      s = calm ? 0 : sin(G.clock * 0.25) * 0.5;
    camera.position.set(P.x - (wide ? 1.1 : 0) + s, P.y + 1.35, P.z + (wide ? 4.6 : 6.2));
    camera.lookAt(P.x - (wide ? 1.35 : 0), P.y + (wide ? 1.35 : 2.3), P.z);
    Object.assign(cam, {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
      tx: P.x,
      ty: P.y + 1.3,
      tz: P.z,
    });
    return;
  }
  if (G.mode === 'win') cam.yaw += dt * (calm ? 0 : 0.22);
  cam.free = max(0, cam.free - dt);
  const sp = hypot(P.vx, P.vz) / SPEED;
  if (cam.free <= 0 && G.mode === 'play') {
    if (sp > 0.2) cam.yaw += sin(angDiff(cam.yaw, P.yaw)) * 1.15 * sp * dt;
    cam.pitch = damp(cam.pitch, 0.36, 0.8, dt);
  }
  if (boss.active && cam.free <= 0)
    cam.yaw += angDiff(cam.yaw, atan2(boss.x - P.x, boss.z - P.z)) * (1 - exp(-1.8 * dt));
  cam.tx = damp(cam.tx, P.x, 14, dt);
  cam.tz = damp(cam.tz, P.z, 14, dt);
  cam.ty = damp(cam.ty, P.y + 1.3, P.ground || P.vy < -9 ? 9 : 3.2, dt);
  let dist = G.mode === 'win' ? 7.5 : cam.dist + (boss.active ? 2.5 : 0);
  const pitch = G.mode === 'win' ? 0.3 : cam.pitch,
    dir = [-sin(cam.yaw) * cos(pitch), sin(pitch), -cos(cam.yaw) * cos(pitch)];
  for (let i = 3; i <= 14; i++) {
    const d = (dist * i) / 14,
      x = cam.tx + dir[0] * d,
      y = cam.ty + dir[1] * d,
      z = cam.tz + dir[2] * d;
    if (solids.some(c => c.on && c.shape === 'isle' && y < c.top + 0.3 && y > c.bot && outside(c, x, z) < 0.3)) {
      dist = max(2.6, (dist * (i - 1)) / 14);
      break;
    }
  }
  const k = calm ? 1 : 1 - exp(-11 * dt);
  cam.x += (cam.tx + dir[0] * dist - cam.x) * k;
  cam.y += (cam.ty + dir[1] * dist - cam.y) * k;
  cam.z += (cam.tz + dir[2] * dist - cam.z) * k;
  G.shake = max(0, G.shake - dt * 1.4);
  const s = calm ? 0 : G.shake ** 2 * 1.6;
  camera.position.set(
    cam.x + (Math.random() - 0.5) * s,
    cam.y + (Math.random() - 0.5) * s,
    cam.z + (Math.random() - 0.5) * s,
  );
  camera.lookAt(cam.tx, cam.ty + (G.mode === 'win' ? -0.5 : 0.25), cam.tz);
}

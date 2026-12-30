/* Sound effects and music, all synthesised with Web Audio. */
import { max, min } from './util';

class Sound {
  ctx: AudioContext | null = null;
  mute = false;
  /** plays the faster boss tune */
  fight = false;
  /** seconds left in which the next gem continues the rising scale */
  gemT = 0;
  private out: GainNode | null = null;
  private buf: AudioBuffer | null = null;
  private next = 0;
  private step = 0;

  setMute(mute: boolean) {
    this.mute = mute;
    if (this.out) this.out.gain.value = mute ? 0 : 0.5;
  }
  start() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.mute ? 0 : 0.5;
      this.out.connect(this.ctx.destination);
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.buf = b;
      this.next = this.ctx.currentTime + 0.1;
    } catch {
      this.ctx = null;
    }
  }
  tone(f: number, len: number, type: OscillatorType = 'sine', vol = 0.3, to = f, when = 0) {
    if (!this.ctx || !this.out) return;
    const t = max(when, this.ctx.currentTime),
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  hiss(len: number, vol: number, f: number, to = f, when = 0) {
    if (!this.ctx || !this.out) return;
    const t = max(when, this.ctx.currentTime),
      s = this.ctx.createBufferSource(),
      q = this.ctx.createBiquadFilter(),
      g = this.ctx.createGain();
    s.buffer = this.buf;
    q.type = 'bandpass';
    q.Q.value = 0.9;
    q.frequency.setValueAtTime(f, t);
    q.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(q).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.4);
    s.stop(t + len);
  }
  music() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05;
    const boss = this.fight,
      beat = 60 / (boss ? 148 : 112) / 4,
      hz = (n: number) => 220 * 2 ** (n / 12);
    while (this.next < this.ctx.currentTime + 0.18) {
      const i = this.step++,
        s = i % 16,
        bar = (i >> 4) % 4,
        t = this.next,
        root = boss ? [0, 0, -4, -2][bar] : [3, 0, -4, -2][bar],
        third = root === 0 ? 3 : 4;
      if ([0, 6, 10].includes(s) || (boss && s % 2 === 0))
        this.tone(hz(root - 12), 0.22, 'triangle', 0.22, hz(root - 12), t);
      if ('x..x..x.x..x.x..'[s] === 'x')
        this.tone(hz(root + [0, third, 7, 12][(i * 5 + bar) % 4] + 12), 0.16, 'sine', 0.1, hz(root + 12), t);
      const tune = boss
          ? '0..3..5.3..0.-..'
          : ['7.7.9...c..9.7..', '5.5.7...9..7.5..', '4.4.5...7..5.4..', '2.4.5.7...9.7...'][bar],
        n = parseInt(tune[s], 16);
      if (!isNaN(n))
        this.tone(hz([3, 5, 7, 8, 10, 12, 13, 15, 17, 19, 20, 22, 24][n]), 0.28, 'triangle', 0.11, undefined, t);
      if (s % 8 === 0) this.tone(120, 0.13, 'sine', 0.3, 45, t);
      if (s % 8 === 4) this.hiss(0.09, 0.13, 1900, 1200, t);
      if (s % 2) this.hiss(0.03, 0.05, 7000, 7000, t);
      this.next += beat;
    }
  }
}
export const snd = new Sound();
let gemRun = 0;
export const sfx = {
  jump: () => snd.tone(300, 0.17, 'triangle', 0.28, 640),
  land: () => snd.tone(140, 0.08, 'sine', 0.22, 70),
  whack: () => {
    snd.hiss(0.24, 0.55, 600, 2600);
    snd.tone(210, 0.16, 'triangle', 0.16, 90);
  },
  hit: () => {
    snd.tone(190, 0.14, 'square', 0.22, 55);
    snd.hiss(0.12, 0.6, 1300, 400);
  },
  gem: () => {
    gemRun = snd.gemT > 0 ? min(gemRun + 1, 12) : 0;
    snd.gemT = 0.7;
    const f = 880 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][gemRun] / 12);
    snd.tone(f, 0.16, 'sine', 0.2);
    snd.tone(f * 1.5, 0.22, 'sine', 0.1, f * 1.5, snd.ctx ? snd.ctx.currentTime + 0.05 : 0);
  },
  egg: () =>
    [0, 4, 7, 12, 16].forEach((n, i) =>
      snd.tone(523 * 2 ** (n / 12), 0.3, 'triangle', 0.24, undefined, snd.ctx ? snd.ctx.currentTime + i * 0.08 : 0),
    ),
  hurt: () => {
    snd.tone(420, 0.3, 'sawtooth', 0.2, 110);
  },
  splash: () => snd.hiss(0.5, 0.6, 900, 250),
  boing: () => snd.tone(170, 0.32, 'sine', 0.4, 720),
  clang: () => {
    snd.tone(900, 0.2, 'square', 0.1, 840);
    snd.tone(1330, 0.25, 'sine', 0.14, 1250);
  },
  flag: () =>
    [0, 7, 12].forEach((n, i) =>
      snd.tone(392 * 2 ** (n / 12), 0.24, 'triangle', 0.24, undefined, snd.ctx ? snd.ctx.currentTime + i * 0.1 : 0),
    ),
  roar: () => {
    snd.tone(120, 0.9, 'sawtooth', 0.34, 48);
    snd.hiss(0.8, 0.5, 420, 160);
  },
  boom: () => {
    snd.tone(95, 0.5, 'sine', 0.6, 28);
    snd.hiss(0.4, 0.5, 300, 80);
  },
  win: () =>
    [0, 4, 7, 12, 7, 12, 16, 19].forEach((n, i) =>
      snd.tone(523 * 2 ** (n / 12), 0.34, 'triangle', 0.26, undefined, snd.ctx ? snd.ctx.currentTime + i * 0.13 : 0),
    ),
};

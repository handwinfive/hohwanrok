// 타격감의 시간 다루기: 전체 멈춤(1초 합계 제한), 느린 화면, 흔들림, 화면 번쩍임 제한
import { RULES } from '../data/index.js';
export class Juice {
  constructor() { this.real = 0; this.freeze = 0; this.slowLeft = 0; this.slowRate = 1; this.log = []; this.allLog = null; this.sh = null; this.flashes = []; this.flash = null; this.speed = 1; this.freezeOn = true; this.shakeMul = 1; this.flashMul = 1; this.lastSlow = -1e9; }
  // 실제 시간 dt(ms)를 받아 게임에 흘릴 시간을 돌려준다
  advance(dt) {
    this.real += dt; const f = Math.min(this.freeze, dt); this.freeze -= f; let d = dt - f;
    if (this.slowLeft > 0 && d > 0) { const s = Math.min(this.slowLeft, d); this.slowLeft -= s; d = s * this.slowRate + (d - s); }
    if (this.flash && this.real > this.flash.end) this.flash = null; return d * this.speed;
  }
  stop(ms) { // 1초 안에 합계 200ms를 넘지 않는 만큼만 멈춘다
    if (!this.freezeOn || ms <= 0) return 0; const want = ms - this.freeze; if (want <= 0) return 0;
    const from = this.real - RULES.freezeWindowMs; while (this.log.length && this.log[0].end <= from) this.log.shift();
    const used = this.log.reduce((s, e) => s + e.ms, 0), g = Math.max(0, Math.min(want, RULES.freezeCapMs - used)); if (g <= 0) return 0;
    const at = this.real + this.freeze, e = { at, end: at + g, ms: g }; this.log.push(e); this.allLog?.push(e); this.freeze += g; return g;
  }
  slow(rate, ms) { if (!this.freezeOn || ms <= 0) return; this.slowRate = rate; this.slowLeft = ms; this.lastSlow = this.real; }
  shake(dir, px, ms) { px *= this.shakeMul; if (px <= 0 || ms <= 0) return; if (this.sh) { const k = 1 - (this.real - this.sh.at) / this.sh.ms; if (k > 0 && this.sh.px * k * k > px) return; } this.sh = { dir, px, ms, at: this.real, s: Math.random() * 6 }; }
  offset(out) { // 처음은 때린 방향, 그 뒤 옆으로도 흔들리며 줄어든다
    out[0] = out[1] = 0; const s = this.sh; if (!s) return out; const t = this.real - s.at; if (t >= s.ms) { this.sh = null; return out; }
    const k = (1 - t / s.ms) ** 2 * s.px, a = Math.cos(t / 52 * 6.2832) * k, b = t < 26 ? 0 : Math.sin(t / 37 * 6.2832 + s.s) * k * .6;
    out[0] = Math.cos(s.dir) * a - Math.sin(s.dir) * b; out[1] = Math.sin(s.dir) * a + Math.cos(s.dir) * b; return out;
  }
  screenFlash(color, alpha, ms) { alpha *= this.flashMul; if (alpha <= 0) return false; this.flashes = this.flashes.filter((t) => t > this.real - 1000); if (this.flashes.length >= RULES.screenFlashPerSec) return false; this.flashes.push(this.real); this.flash = { color, alpha, at: this.real, end: this.real + ms }; return true; }
}

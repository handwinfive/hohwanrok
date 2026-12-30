// 소리: Web Audio로 합성. 소리마다 파형을 한 번 만들어 두고 재생할 때 음높이만 바꾼다.
import { SOUNDS, RULES } from '../data/index.js';
import { rng } from './ink.js';
let ctx = null, master = null, bufs = {}, last = {}, voices = 0;
export const audio = { on: true, volume: 1, state: () => ctx ? ctx.state : 'none' };

function synth(d, sr) {
  const n = Math.ceil(d.ms / 1000 * sr), o = new Float32Array(n), r = rng(d.ms * 7 + 1), env = (i, ms, p = 2.2) => { const t = i / (ms / 1000 * sr); return t >= 1 ? 0 : (1 - t) ** p; };
  if (d.low) { let ph = 0; for (let i = 0; i < n; i++) { const t = Math.min(1, i / (d.low.ms / 1000 * sr)); ph += (d.low.f[0] + (d.low.f[1] - d.low.f[0]) * t) / sr * 6.2832; o[i] += Math.sin(ph) * d.low.v * env(i, d.low.ms, 1.6) * Math.min(1, i / (sr * .002)); } }
  if (d.body) { let ph = 0; for (let i = 0; i < n; i++) { const t = Math.min(1, i / (d.body.ms / 1000 * sr)); ph += (d.body.f[0] + (d.body.f[1] - d.body.f[0]) * Math.sqrt(t)) / sr * 6.2832; o[i] += (Math.sin(ph) + .35 * Math.sin(ph * 2.01)) * d.body.v * env(i, d.body.ms) * Math.min(1, i / (sr * .001)); } }
  if (d.noise) { // 상태변수 필터로 거른 잡음
    const f = 2 * Math.sin(Math.PI * Math.min(.22, d.noise.bp / sr)), q = 1 / d.noise.q; let lo = 0, bp = 0; const m = d.noise.ms / 1000 * sr;
    for (let i = 0; i < n; i++) { lo += f * bp; const hi = (r() * 2 - 1) - lo - q * bp; bp += f * hi; const e = d.noise.swell ? Math.sin(Math.min(1, i / m) * Math.PI) ** 1.4 : env(i, d.noise.ms, 2); o[i] += bp * d.noise.v * e * 1.6; }
  }
  if (d.click) for (let i = 0; i < n; i++) { const e = env(i, d.click.ms, 1.5); if (!e) break; o[i] += (Math.sin(i / sr * 6.2832 * d.click.f) * .6 + (r() * 2 - 1) * .5) * d.click.v * e; }
  if (d.ring) for (let i = 0; i < n; i++) { const t = i / sr * 6.2832 * d.ring.f; o[i] += (Math.sin(t) + .4 * Math.sin(t * 2.76) + .2 * Math.sin(t * 5.4)) * d.ring.v * env(i, d.ring.ms, 2.4) * Math.min(1, i / (sr * .001)); }
  const tail = Math.min(n, sr * .004 | 0); for (let i = 0; i < tail; i++) o[n - 1 - i] *= i / tail; return o;
}

export function unlockAudio() { // 첫 터치와 앱 복귀 때
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 없으면 넘어감 */ }
      ctx = new AC({ latencyHint: 'interactive' }); master = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = .002; comp.release.value = .12;
      master.connect(comp); comp.connect(ctx.destination); setVolume(audio.volume);
      for (const id in SOUNDS) { const d = synth(SOUNDS[id], ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); bufs[id] = b; }
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export function setVolume(v) { audio.volume = v; if (master) master.gain.value = v * .9; }
export function suspendAudio() { try { ctx?.suspend(); } catch { /* 무시 */ } }
export function sfx(id, vol = 1, pitch = 1) {
  if (!ctx || !audio.on || ctx.state !== 'running' || !bufs[id] || audio.volume <= 0) return;
  const t = ctx.currentTime; if (t - (last[id] || -1) < .035 || voices > 18) return; last[id] = t;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bufs[id]; s.playbackRate.value = pitch * (1 + (Math.random() * 2 - 1) * RULES.pitchJitter); g.gain.value = vol; s.connect(g); g.connect(master); voices++; s.onended = () => { voices--; g.disconnect(); }; s.start();
}

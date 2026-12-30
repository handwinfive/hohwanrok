// 적의 움직임. attack.kind: lunge(줄 예고 뒤 달려들기), slam(원 예고 뒤 내려치기)
import { RULES } from '../data/index.js';
export function stepFoe(w, f, dt) {
  const p = w.p, d = f.d, s = dt / 1000; f.weakT += dt;
  if (d.weak) { const c = f.weakT % d.weak.everyMs, on = c > d.weak.everyMs - d.weak.openMs; if (on && !f.weak) w.out.sfx('perfect', .6); f.weak = on; }
  const m = Math.hypot(f.kx, f.ky); if (m > .3) { const k = 1 - Math.exp(-dt / 55), x = f.kx * k, y = f.ky * k; f.x += x; f.y += y; f.kx -= x; f.ky -= y; } else f.kx = f.ky = 0;
  if (f.stop > 0) { f.stop -= dt; f.moving = 0; return; } f.cd -= dt; if (f.bind > 0) { f.bind -= dt; f.moving = 0; return; } if (f.stagger > 0) { f.stagger -= dt; f.moving = 0; return; }
  const dx = p.x - f.x, dy = p.y - f.y, D = Math.hypot(dx, dy) || 1, A = d.attack; f.moving = 0; if (d.fixed) { f.animT += dt; return; }
  if (f.mode === 'chase') {
    const ai = w.opt.ai; if (ai === 'still') { f.animT = 0; f.flip = dx < 0 ? -1 : 1; return; } const ready = ai === 'attack' && f.cd <= 0 && !p.dead;
    if (ready && D < A.range + f.r && w.attackers < RULES.maxAttackers) { f.mode = 'tele'; f.t = 0; f.dir = Math.atan2(dy, dx); f.flip = dx < 0 ? -1 : 1; f.did = false; w.attackers++; w.out.sfx(d.weight === 'heavy' ? 'tele_heavy' : 'tele', .7); return; }
    let tx = p.x, ty = p.y; if (!ready || w.attackers >= RULES.maxAttackers) { f.slot += dt * .00025 * (f.id % 2 ? 1 : -1); const R = d.circle + (f.id % 5) * 14; tx += Math.cos(f.slot) * R; ty += Math.sin(f.slot) * R * .8; } // 빙 둘러싸고 차례를 기다린다
    const mx = tx - f.x, my = ty - f.y, q = Math.hypot(mx, my); if (q > 5) { const v = d.speed * Math.min(1, q / 26) * s; f.x += mx / q * v; f.y += my / q * v; f.moving = 1; f.animT += dt * Math.min(1, q / 26); } f.flip = dx < 0 ? -1 : 1;
  } else if (f.mode === 'tele') { f.t += dt; if (f.t >= A.tele) { f.mode = 'act'; f.t = 0; if (A.kind === 'slam') { const x = f.x + Math.cos(f.dir) * A.offset, y = f.y + Math.sin(f.dir) * A.offset; w.burstParts(x, y - 12, null, 5, 'ink', 110); w.waves.push({ k: 'wave', x, y, r0: 8, r1: A.radius, t: 0, ms: 200 }); w.out.sfx('hit_mid', .5, .8); if (Math.hypot(p.x - x, p.y - y) < A.radius + p.r * .5) w.hurtPlayer(A.dmg, f.dir, f); } } }
  else if (f.mode === 'act') {
    f.t += dt; f.animT += dt * 1.6; if (A.kind === 'lunge') { const v = A.dist * dt / A.ms; f.x += Math.cos(f.dir) * v; f.y += Math.sin(f.dir) * v; if (!f.did && Math.hypot(p.x - f.x, p.y - f.y) < f.r + p.r + 2 && p.z < 16) f.did = w.hurtPlayer(A.dmg, f.dir, f); if (w.collide(f) && A.wallStun) { f.mode = 'chase'; f.stagger = A.wallStun; f.cd = A.cd; w.burstParts(f.x + Math.cos(f.dir) * f.r, f.y - 14 + Math.sin(f.dir) * f.r, f.dir + Math.PI, 10, 'ink', 160); w.out.sfx('hit_strong', .6); w.j.shake(f.dir, 3, 120); return; } if (f.t < A.ms) return; } else if (f.t < 220) return;
    f.mode = 'rest'; f.t = 0;
  } else if ((f.t += dt) >= A.recover) { f.mode = 'chase'; f.cd = A.cd * (.75 + Math.random() * .5); }
}

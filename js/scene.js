// 세계를 그리는 순서. 그리기 자체는 render2d.js(또는 같은 함수를 가진 다른 파일)에 맡긴다.
import { RIGS, APP, RULES } from '../data/index.js';
import { solvePose, partMatrix } from './ink.js';
import { TAU, angDiff } from './world.js';
const lerp = (a, b, k) => a + (b - a) * k, M = [1, 0, 0, 1, 0, 0], off = [0, 0], solved = {}, order = [];

export class Scene {
  constructor(r, art) { this.r = r; this.art = art; }
  draw(w, view, alpha) {
    const r = this.r, F = this.art.F, rigs = this.art.rigs, j = w.j, p = w.p, k = Math.min(1, alpha), ww = view.ww, wh = APP.viewH; w.viewW = ww;
    j.offset(off); const cx = lerp(w.cam.px, w.cam.x, k), cy = lerp(w.cam.py, w.cam.y, k); const sh = view.shift || 0; let x0 = cx - ww / 2 - sh, y0 = cy - wh * APP.cameraUp; const S = w.stage; // 경계 근처에서는 카메라가 덜 나간다
    x0 = Math.max(-90 - Math.max(0, sh * 2), Math.min(S.w + 90 - ww - Math.min(0, sh * 2), x0)); y0 = Math.max(-80, Math.min(S.h + 130 - wh, y0)); if (S.w + 180 < ww) x0 = (S.w - ww) / 2;
    this.x0 = x0; this.y0 = y0; x0 -= off[0]; y0 -= off[1]; const x1 = x0 + ww, y1 = y0 + wh, vis = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m; r.begin(x0, y0);
    r.ground(this.art.ground, x0, y0, ww, wh);
    // 경계 밖은 어둡게
    const D = '#4a4234'; if (x0 < 0) r.rect(x0, y0, -x0, wh, D, .45); if (x1 > S.w) r.rect(S.w, y0, x1 - S.w, wh, D, .45); const bx = Math.max(0, x0), bw = Math.min(S.w, x1) - bx; if (y0 < 0) r.rect(bx, y0, bw, -y0, D, .45); if (y1 > S.h) r.rect(bx, S.h, bw, y1 - S.h, D, .45);
    for (const d of w.decals) if (vis(d.x, d.y, 130)) r.s(F[d.k], d.x, d.y, d.rot, d.sc, d.k === 'crack' ? d.sc * .8 : d.sc * .62, d.a * Math.min(1, (7000 - d.t) / 1500));
    this.teles(w, F, r); for (const t of w.traps) r.s(F.snare, t.x, t.y, 0, Math.min(1, t.t / t.d.armMs), undefined, t.t < t.d.armMs ? .5 : 1);
    if (p.act?.kind === 'rain') { const a = p.act, q = a.def.radius / 90; r.s(F['aim.ring'], a.x, a.y, a.t / 1500, q, q); }
    if (p.act?.kind === 'draw') this.aimLine(w, F, r, k);
    // 그림자 → 몸(아래쪽이 앞)
    order.length = 0; for (const f of w.foes) if (vis(f.x, f.y, f.boss ? 200 : 60)) { f.dx = lerp(f.px, f.x, k); f.dy = lerp(f.py, f.y, k); order.push(f); r.s(F.shadow, f.dx, f.dy, 0, f.r / 15, f.r / 17); }
    p.dx = lerp(p.px, p.x, k); p.dy = lerp(p.py, p.y, k); p.dz = lerp(p.pz, p.z, k); r.s(F.shadow, p.dx, p.dy, 0, 1 - p.dz / 260); if (!p.dead) r.s(F.me, p.dx, p.dy); order.push(p); for (const o of S.obstacles) if (vis(o.x, o.y, 90)) { o.dy = o.y; order.push(o); } this.border(S, x0, y0, x1, y1, order);
    order.sort((a, b) => a.dy - b.dy); for (const o of order) o === p ? this.player(w, p, r, F, k) : o.d ? this.foe(w, o, r, F, rigs) : r.s(rigs[o.rig].run ? rigs[o.rig].run.ink[0] : rigs[o.rig].ink, o.x, o.dy, 0, o.flip || 1, 1);
    this.ghost(w, p, r, F, k); for (const c of w.corpses) { const g = rigs[c.f.d.rig].hurt, u = c.t / c.ms; r.s((u < .22 ? g.white : g.ink)[0], c.x, c.y - Math.sin(u * Math.PI) * 12, c.spin * u * .9 * (c.f.boss ? .25 : 1), c.flip * (1 + u * .15), 1 - u * .5, 1 - u * u); }
    for (const s of w.shots) r.s(F[s.art], lerp(s.px, s.x, k), lerp(s.py, s.y, k) - 22, s.dir); for (const q of w.rains) { const u = q.t / 150; r.s(F.arrow, q.x + (1 - u) * 26, q.y - (1 - u) * 190, 1.75); }
    for (const v of w.waves) { if (v.t < 0) continue; const u = v.t / v.ms, e = 1 - (1 - u) ** 2.4, R = lerp(v.r0, v.r1, e); v.spr ? r.s(F[v.k], v.x, v.y, v.rot || 0, R, R, (v.a || 1) * (1 - u ** 3)) : r.s(F[v.k], v.x, v.y, v.r1, R / 100, R / 100 * .72, 1 - u * u); }
    for (const q of w.parts) if (q.life > 0 && vis(q.x, q.y, 20)) { const l = q.life / q.ttl, c = q.sc * (.4 + .6 * l); r.s(F[q.k], q.x, q.y - q.z, q.rot, c, c); }
    for (const n of w.nums) this.number(n, r, F, view); if (j.flash) r.fill(j.flash.color, j.flash.alpha * (1 - (j.real - j.flash.at) / (j.flash.end - j.flash.at)));
    if (p.hp / p.maxHp < .3 && !p.dead) { const a = .16 + .08 * Math.sin(w.time / 180); for (let i = 0; i < 4; i++) { r.rect(x0, y0, 5 + i * 7, wh, '#c5281c', a * .5); r.rect(x1 - 5 - i * 7, y0, 5 + i * 7, wh, '#c5281c', a * .5); } } r.end();
  }
  border(S, x0, y0, x1, y1, out) { // 대숲 울타리: 위와 아래, 양옆
    if (!this.bd) { this.bd = []; const g = S.border.gap; for (let x = -60, i = 0; x < S.w + 90; x += g, i++) { const q = (i * 37 % 17) - 8; this.bd.push({ rig: S.border.rig, x: x + q, dy: -6 - (i * 13 % 20), flip: i % 2 ? 1 : -1 }); } for (let y = 60, i = 0; y < S.h + 40; y += 70, i++) { this.bd.push({ rig: S.border.rig, x: -34 - (i * 11 % 22), dy: y, flip: 1 }, { rig: S.border.rig, x: S.w + 34 + (i * 7 % 22), dy: y, flip: -1 }); } }
    for (const b of this.bd) if (b.x > x0 - 50 && b.x < x1 + 50 && b.dy > y0 && b.dy < y1 + 200) out.push(b);
  }
  teles(w, F, r) { // 붉은 먹선 예고
    for (const f of w.foes) { if (f.mode !== 'tele' && !(f.mode === 'act' && f.d.attack?.kind === 'lunge')) continue; const A = f.d.attack, u = f.mode === 'act' ? 1 : Math.min(1, f.t / A.tele);
      if (A.kind === 'slam') { const x = f.x + Math.cos(f.dir) * A.offset, y = f.y + Math.sin(f.dir) * A.offset, R = A.radius / 59; r.s(F['tele.ring'], x, y, 0, R, R, .4 + .6 * u); r.s(F['tele.disk'], x, y, 0, R * u, R * u); }
      else if (f.mode === 'tele') { const L = (A.dist + f.r) / 100, W = A.width / 38; r.s(F['tele.line'], f.x, f.y, f.dir, L, W, .5 + .5 * u); r.s(F['tele.fill'], f.x, f.y, f.dir, L * u, W); r.s(F['tele.tip'], f.x + Math.cos(f.dir) * L * 100, f.y + Math.sin(f.dir) * L * 100, f.dir, W, W, .5 + .5 * u); } }
  }
  aimLine(w, F, r) { const p = w.p, a = p.act, A = a.def, u = Math.min(1, a.t / A.fullMs), hot = a.t >= A.fullMs && a.t <= A.fullMs + A.perfectMs, L = 60 + u * 190; for (let i = 0; i < 12; i++) { const d = 30 + i / 12 * L; r.s(F[hot ? 'p.yellow.2' : 'p.ink.2'], p.x + Math.cos(a.aim) * d, p.y + Math.sin(a.aim) * d - 6, 0, hot ? 1 : .5, hot ? 1 : .5, .25 + u * .5 - i * .025); } }
  squash(w, f, out) { // 맞은 방향으로 눌렸다가 되돌아온다
    const t = w.j.real - f.sqAt, L = 190; out[0] = out[1] = 1; if (t >= L) return; const e = t < 40 ? 1 : (1 - (t - 40) / (L - 40)) * Math.cos((t - 40) / 150 * Math.PI), q = f.sq * e, h = Math.abs(Math.cos(f.sqDir)); out[0] = 1 + q * (1 - 2 * h) * .9; out[1] = 1 + q * (2 * h - 1) * .9;
  }
  foe(w, f, r, F, rigs) {
    const R = rigs[f.d.rig], real = w.j.real; let g = R.run, t = f.animT; if (f.stop > 0 || f.stagger > 0 || f.bind > 0) g = R.hurt; else if (f.mode === 'tele' && R.windup) { g = R.windup; t = f.t; } else if ((f.mode === 'act' || f.mode === 'rest') && R.attack) g = R.attack;
    const i = g.n > 1 ? Math.floor((t % g.ms) / g.ms * g.n) : 0, white = real < f.flashEnd && w.j.flashMul > 0; this.squash(w, f, off2); let x = f.dx, y = f.dy; if (f.stop > 0) x += Math.sin(real / 9) * 1.2; const in0 = Math.min(1, (real - f.born) / 180), sx = f.flip * off2[0], sy = off2[1] * in0; r.s(g.ink[i], x, y, 0, sx, sy); if (white) r.s(g.white[i], x, y, 0, sx, sy, w.j.flashMul);
    if (f.bind > 0) { r.s(F.bind, x, y - 6, 0, f.r / 15); r.s(F.bind, x, y - 14, 0, f.r / 17); } if (f.weak) { const at = RIGS[f.d.rig].weakAt, q = 1 + .08 * Math.sin(real / 90); r.s(F.weak, x + at[0] * f.flip, y + at[1], 0, q); }
    if (f.hp < f.maxHp) { const W = f.boss ? 110 : f.r * 2, h = f.boss ? 6 : 3, yy = y - (f.boss ? 172 : f.r * 2.5 + 6); r.s(F.hpback, x - W / 2 - 1, yy - 1, 0, (W + 2) / 4, (h + 2) / 4); r.s(F.hpbar, x - W / 2, yy, 0, W * f.hp / f.maxHp / 4, h / 4); }
  }
  player(w, p, r, F, k) {
    const c = p.cls, rig = RIGS[c.rig], P = this.art.rigs[c.rig], a = p.act, W = this.art.rigs[c.weaponRig].ink, real = w.j.real, x = p.dx, y = p.dy - p.dz; let pose = 'idle', t = w.time, spin = 0; const flip = Math.cos(a?.aim ?? p.face) < -.02 ? -1 : 1; p.flip = flip;
    if (p.dead) pose = 'hurt'; else if (a?.kind === 'dodge') { pose = 'guard'; spin = c.dodge.spin ? flip * TAU * Math.min(1, a.t / a.def.ms) : 0; } else if (a?.guard) pose = 'guard'; else if (a) pose = a.phase === 'windup' || a.kind === 'draw' ? 'windup' : 'swing'; else if (p.hurtT > 0) pose = 'hurt'; else if (p.moving) { pose = 'run'; t = p.runT; }
    let wa = p.wa, scale = 1, tr = 0, dir = 1; const D = a?.def; // 무기 각도와 붓 자국
    if (c.attack.kind === 'draw') { wa = a ? a.aim : p.face; } else if (a?.kind === 'melee') { const half = (D.arc >= 360 ? 360 : D.arc) / 2 * Math.PI / 180, s = D.swing, from = a.aim - s * half, to = a.aim + s * half; dir = s; if (a.phase === 'windup') { const u = Math.min(1, a.t / a.W); wa = lerpAng(p.wa0 ?? wa, from - s * .35, 1 - (1 - u) ** 2); } else if (a.phase === 'active') { const u = Math.min(1, a.t / a.A); wa = from + (to - from) * (1 - (1 - u) ** 1.6); tr = 1; } else { const u = Math.min(1, a.t / a.R); wa = to + s * .16 * u; tr = Math.max(0, 1 - a.t / 190); } scale = 1.05; }
    else if (a?.kind === 'charge') wa = a.aim; else if (a?.guard) wa = -Math.PI / 2 + flip * .5; else if (a?.kind === 'leap') wa = a.phase === 'air' ? -Math.PI / 2 : a.aim; else { const rest = flip > 0 ? -1.05 : Math.PI + 1.05; wa = this.fade ? wa : lerpAng(wa, rest, .16); } if (!(a?.kind === 'melee' && a.phase === 'windup')) p.wa0 = wa; p.wa = wa;
    const hx = x + rig.hand[0] * flip, hy = y + rig.hand[1], white = real < p.flashEnd, blink = p.invul > 0 && !a && p.hurtT <= 0 && Math.floor(real / 60) % 2 ? .55 : 1, al = this.fade || (p.dead ? Math.max(.15, p.dead / 1400) : blink);
    if (this.fade) tr = 0; if (tr > 0) { const q = (D.range + 6) / 103, tk = 'trail.' + (D.counter || D.empowered ? 'gold' : D.trail || 'mid'); r.s(F[tk], x, y - 16, wa, q, q * dir, tr); }
    if (a?.kind === 'charge' && a.phase === 'active') r.s(F['trail.strong'], x - Math.cos(a.aim) * 20, y - 18, a.aim + .9, .5, .5, .7);
    const behind = Math.sin(wa) < -.2; const weapon = () => { if (c.attack.kind === 'draw') this.bow(p, a, W, F, r, hx, hy, wa, al); else r.s(W, hx, hy, wa, scale, scale * (Math.cos(wa) < 0 ? -1 : 1), al); }; if (behind) weapon();
    const po = rig.poses[pose], s = solvePose(rig, po, t, solved), cr = Math.cos(spin), sr = Math.sin(spin), py = spin ? 20 : 0; for (const mode of white ? ['white'] : ['halo', 'ink']) for (const n in rig.parts) { const m = partMatrix(rig, n, s, M); let A = m[0] * flip, B = m[1], C = m[2] * flip, Dd = m[3], E = m[4] * flip, G = m[5]; if (spin) { G += py; [A, B] = [A * cr - B * sr, A * sr + B * cr]; [C, Dd] = [C * cr - Dd * sr, C * sr + Dd * cr]; [E, G] = [E * cr - G * sr, E * sr + G * cr - py]; } r.m(P[n][mode], A, B, C, Dd, x + E, y + G, al); }
    if (!behind) weapon(); if (a?.guard) r.s(F['wave.gold'], x, y - 20, 0, .34 + .02 * Math.sin(real / 60), .38, .8);
  }
  ghost(w, p, r, F, k) { // 앞의 적에게 가려지면 옅게 비쳐 보인다
    if (p.dead) return; for (const f of w.foes) if (!f.boss && f.dy > p.dy && f.dy - p.dy < f.r * 2.6 && Math.abs(f.dx - p.dx) < f.r + 12) { this.fade = .5; this.player(w, p, r, F, k); this.fade = 0; return; }
  }
  bow(p, a, W, F, r, x, y, wa, al) {
    const f = Math.cos(wa) < 0 ? -1 : 1, c = Math.cos(wa), n = Math.sin(wa), u = a?.kind === 'draw' ? Math.min(1, a.t / a.def.fullMs) : a?.kind === 'rain' ? .8 : 0, bx = x + c * 8, by = y + n * 8, pull = -7 - u * 17, tip = 32, P = (lx, ly) => [bx + c * lx - n * ly, by + n * lx + c * ly], N = P(pull, 0); r.s(W, bx, by, wa, 1 - u * .1, f, al);
    for (const e of [-1, 1]) { const T = P(-6 - u * 2, tip * e), dx = N[0] - T[0], dy = N[1] - T[1]; r.s(F.string, T[0], T[1], Math.atan2(dy, dx) - Math.PI / 2, 1, Math.hypot(dx, dy) / 100, al); }
    if (u > 0) { const h = a.kind === 'draw' && a.t >= a.def.fullMs, hot = h && a.t <= a.def.fullMs + a.def.perfectMs, q = P(pull + 32, 0); r.s(F.arrow, q[0], q[1], wa); if (h) r.s(F['spark.gold'], q[0] + c * 6, q[1] + n * 6, p.x, hot ? .75 : .28, hot ? .75 : .28, hot ? 1 : .7); }
  }
  number(n, r, F, view) { const s = String(n.v), pop = n.t < 90 ? 1.35 - n.t / 90 * .35 : 1, k = n.size / 28 / view.scale * pop, W = 15.5 * k, a = n.t > 560 ? 1 - (n.t - 560) / 200 : 1; for (let i = 0; i < s.length; i++) r.s(F[`n.${n.c}.${s[i]}`], n.x + (i - (s.length - 1) / 2) * W, n.y - n.z, 0, k, k, a); }
}
const off2 = [1, 1]; const lerpAng = (a, b, k) => a - angDiff(a, b) * k;

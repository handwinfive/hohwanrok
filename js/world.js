// 게임 계산(초당 60번). 화면과 소리를 모르므로 자동 조종 시험에서도 그대로 돈다.
import { RULES, TIER_ORDER, CLASSES, ENEMIES, BOSSES, STAGES, APP } from '../data/index.js';
import { Juice } from './juice.js';
import { ACT, startAttack, startSkill, startDodge, startUlt, releaseDraw } from './actions.js';
import { stepFoe } from './foes.js';

export const TAU = Math.PI * 2, rad = (d) => d * Math.PI / 180;
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const STAGGER = { light: 120, mid: 220, strong: 380, crit: 480, boss: 300 }, STAG_W = { light: 1, normal: .7, heavy: .4, boss: 0 };
const BREAKS = { light: 0, normal: 2, heavy: 3, boss: 9 }; // 이 무게 이상으로 맞아야 준비 동작이 끊긴다
let uid = 1;

export class World {
  constructor({ stage = 'lab', cls = 'woldo', feel, out }) {
    this.stage = STAGES[stage]; this.feel = feel; this.out = out || { sfx() {}, vib() {} }; this.j = new Juice(); this.time = 0; this.acc = 0;
    this.foes = []; this.shots = []; this.traps = []; this.waves = []; this.corpses = []; this.nums = []; this.rains = [];
    this.parts = Array.from({ length: RULES.maxParticles }, () => ({ life: 0 })); this.partI = 0; this.decals = []; this.decalI = 0;
    this.opt = { ai: 'attack', immortal: false, godmode: false, tier: null }; this.fx = null; this.kills = []; this.viewW = 844; this.events = [];
    this.stat = { kills: 0, combo: 0, best: 0, comboT: 0, level: 0, time: 0, deaths: 0, dmg: 0 }; this.setClass(cls); this.cam = { x: this.p.x, y: this.p.y, px: this.p.x, py: this.p.y };
  }
  setClass(id) {
    const c = CLASSES[id], old = this.p; this.clsId = id;
    this.p = { cls: c, x: old?.x ?? this.stage.start[0], y: old?.y ?? this.stage.start[1], px: 0, py: 0, z: 0, pz: 0, vx: 0, vy: 0, hp: c.hp, maxHp: c.hp, atk: c.atk, crit: c.crit, r: c.radius, res: c.resource.kind === 'bar' ? 0 : 0, ult: 0, face: 0, act: null, buf: null, combo: 0, comboT: 0, cd: { dodge: 0, skill0: 0, skill1: 0, skill2: 0 }, invul: 0, hurtT: 0, dead: 0, moving: 0, runT: 0, wa: -1, rate: 1, readyFull: 0, flashEnd: 0 };
    this.p.px = this.p.x; this.p.py = this.p.y; this.shots.length = this.traps.length = this.rains.length = 0;
  }
  // 실제 시간만큼 진행
  advance(dtReal, inp) {
    this.acc += this.j.advance(Math.min(dtReal, 100)); let n = 0;
    while (this.acc >= APP.stepMs && this.j.freeze <= 0 && n < 8) { this.acc -= APP.stepMs; this.step(APP.stepMs, inp); n++; }
    if (n >= 8) this.acc = 0; if (this.j.freeze > 0) this.acc = Math.min(this.acc, APP.stepMs); return n;
  }
  step(dt, inp) {
    this.time += dt; this.stat.time += dt; const p = this.p; this.fx = null;
    p.px = p.x; p.py = p.y; p.pz = p.z; this.cam.px = this.cam.x; this.cam.py = this.cam.y;
    for (const f of this.foes) { f.px = f.x; f.py = f.y; } for (const s of this.shots) { s.px = s.x; s.py = s.y; }
    this.stepPlayer(dt, inp); this.attackers = 0; for (const f of this.foes) if (f.mode === 'tele' || f.mode === 'act') this.attackers++;
    for (const f of this.foes) stepFoe(this, f, dt); this.separate(); this.stepShots(dt); this.stepTraps(dt); this.stepRain(dt); this.stepFx(dt);
    for (let i = this.foes.length - 1; i >= 0; i--) if (this.foes[i].dead) this.foes.splice(i, 1);
    if (this.stat.combo && (this.stat.comboT -= dt) <= 0) { this.stat.combo = 0; this.stat.level = 0; }
    this.resolveFx(); const k = 1 - Math.exp(-dt / 110), tx = p.x + p.vx * .16, ty = p.y + p.vy * .1; this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
  }

  // ---- 주인공 ----
  aim(inp, range) { // 막대 방향(없으면 보던 방향)에서 30도 안의 적으로 보정
    const p = this.p, base = inp.aim ?? (Math.hypot(inp.mx, inp.my) > .2 ? Math.atan2(inp.my, inp.mx) : p.face), lim = rad(RULES.aimAssistDeg); let best = base, bs = 1e9;
    for (const f of this.foes) { const d = Math.hypot(f.x - p.x, f.y - p.y) - f.r; if (d > range * 1.2) continue; const a = Math.atan2(f.y - p.y, f.x - p.x), q = Math.abs(angDiff(a, base)); if (q > lim && d > 6) continue; if (q > lim * 2) continue; const s = d + q * 120; if (s < bs) { bs = s; best = a; } }
    return best;
  }
  stepPlayer(dt, inp) {
    const p = this.p, c = p.cls; for (const k in p.cd) p.cd[k] = Math.max(0, p.cd[k] - dt);
    p.invul = Math.max(0, p.invul - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.readyFull = Math.max(0, p.readyFull - dt); if (!p.act && p.comboT > 0 && (p.comboT -= dt) <= 0) p.combo = 0;
    if (p.dead > 0) { inp.pressed.length = 0; if ((p.dead -= dt) <= 0) { p.dead = 0; p.hp = p.maxHp; p.invul = 1500; p.act = null; this.waves.push({ k: 'wave.gold', x: p.x, y: p.y, r0: 10, r1: 90, t: 0, ms: 420 }); this.out.sfx('ready'); } return; }
    for (const e of inp.pressed) { // 누른 순간을 130ms 동안 기억
      if (e.down) p.buf = { id: e.id, t: RULES.bufferMs, up: false };
      else if (e.id === 'attack') { if (p.act?.kind === 'draw') p.act.release = true; else if (p.buf?.id === 'attack') p.buf.up = true; }
    }
    inp.pressed.length = 0; const a = p.act, free = !a, soft = free || a.phase === 'recover' || a.kind === 'draw' || a.kind === 'rain' || a.kind === 'guard';
    if (p.buf) {
      const id = p.buf.id, up = p.buf.up; let ok = false;
      if (id === 'dodge' && soft) ok = p.cd.dodge <= 0 && startDodge(this, p, inp);
      else if (id === 'attack' && free) { startAttack(this, p, inp); if (up && p.act?.kind === 'draw') p.act.release = true; ok = true; }
      else if (id === 'ult' && (free || a.kind === 'draw')) ok = p.ult >= 100 && startUlt(this, p, inp);
      else if (id.startsWith('skill') && (free || a.kind === 'draw')) { const i = +id[5]; ok = p.cd[id] <= 0 && startSkill(this, p, inp, i); }
      if (ok) p.buf = null; else if ((p.buf.t -= dt) <= 0) p.buf = null;
    }
    if (!p.act && inp.held.attack) startAttack(this, p, inp);
    let mul = 1; if (p.act) { p.act.move = undefined; ACT[p.act.kind].step(this, p, p.act, dt, inp); mul = p.act ? (p.act.move ?? (p.act.phase === 'active' ? 0 : .35)) : 1; }
    if (p.act?.kind === 'draw' && p.act.release) releaseDraw(this, p, inp);
    const sp = c.speed * mul; p.vx = inp.mx * sp; p.vy = inp.my * sp; const m = Math.hypot(p.vx, p.vy); p.moving = m > 8 ? m / c.speed : 0; p.runT += dt * Math.max(.3, p.moving);
    this.movePlayer(p.vx * dt / 1000, p.vy * dt / 1000); if (!p.act && p.moving) p.face = Math.atan2(p.vy, p.vx);
  }
  movePlayer(dx, dy) { const p = this.p; p.x += dx; p.y += dy; return this.collide(p); }
  collide(o) { // 경계와 장애물. 부딪히면 true
    let hit = false; const S = this.stage; const cx = Math.max(o.r, Math.min(S.w - o.r, o.x)), cy = Math.max(o.r + 14, Math.min(S.h - o.r, o.y)); if (cx !== o.x || cy !== o.y) { hit = true; o.x = cx; o.y = cy; }
    if (!(o.z > 20)) for (const b of S.obstacles) { const x = o.x - b.x, y = o.y - b.y, d = Math.hypot(x, y) || 1, m = o.r + b.r; if (d < m) { o.x = b.x + x / d * m; o.y = b.y + y / d * m; hit = true; } } return hit;
  }
  gainRes(n) { const p = this.p, R = p.cls.resource; p.res = Math.max(0, Math.min(R.max, p.res + n)); }
  gainUlt(n) { const p = this.p, b = p.ult; if (p.act?.def === p.cls.ult) return; // 궁극기로 궁극기를 다시 채우지 않는다
    p.ult = Math.min(100, p.ult + n); if (b < 100 && p.ult >= 100) this.out.sfx('ready'); }
  hurtPlayer(dmg, dir, foe) {
    const p = this.p, R = p.cls.resource; if (p.dead || p.invul > 0) return false;
    if (p.act?.guard) { p.act.absorbed += dmg; this.gainRes(R.onGuard || 0); p.invul = 120; this.burstParts(p.x - Math.cos(dir) * 16, p.y - Math.sin(dir) * 16, dir + Math.PI, 5, 'white', 120); this.waves.push({ k: 'spark', x: p.x - Math.cos(dir) * 18, y: p.y - Math.sin(dir) * 18 - 20, r0: .5, r1: .9, t: 0, ms: 110, spr: true }); this.out.sfx('guard'); this.j.shake(dir, 2, 80); this.j.stop(30); this.out.vib([10]); if (foe) { foe.kx -= Math.cos(dir) * 14; foe.ky -= Math.sin(dir) * 14; } return true; }
    dmg = Math.round(dmg * (p.act?.guardMul ?? 1)); if (!this.opt.godmode) p.hp -= dmg; p.invul = RULES.playerHurtInvulMs; p.hurtT = 260; p.flashEnd = this.j.real + 90; this.gainRes(R.onHurt || 0); this.gainUlt(p.cls.ultGain.hurt);
    this.number(null, dmg, p.x, p.y - 40, 'mid', 'r'); this.burstParts(p.x, p.y - 20, dir, 6, 'red', 130); this.out.sfx('hurt'); this.j.shake(dir, 4, 140); this.j.screenFlash('#c5281c', .22, 130); this.out.vib([15]);
    if (p.act?.kind === 'draw') p.act.t = Math.max(0, p.act.t - 200);
    if (p.hp <= 0) { p.hp = 0; p.dead = 1400; p.act = null; p.buf = null; this.stat.deaths++; this.stat.combo = 0; this.stat.level = 0; this.events.push('dead'); for (const f of this.foes) if (!f.boss) { const a = Math.atan2(f.y - p.y, f.x - p.x); f.kx = Math.cos(a) * 70; f.ky = Math.sin(a) * 70; f.mode = 'chase'; f.cd = 1500; } }
    return true;
  }

  // ---- 적 ----
  spawn(type, x, y) {
    if (this.foes.length >= RULES.maxEnemies) return null; const d = ENEMIES[type] || BOSSES[type], p = this.p;
    if (x === undefined) for (let i = 0; i < 24; i++) { x = 40 + Math.random() * (this.stage.w - 80); y = 60 + Math.random() * (this.stage.h - 90); const q = Math.hypot(x - p.x, y - p.y); if (q > 150 && q < 480 + i * 30 && this.stage.obstacles.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + d.r + 4)) break; }
    const f = { id: uid++, type, d, boss: !!d.boss, x, y, px: x, py: y, r: d.r, hp: d.hp, maxHp: d.hp, mode: 'chase', t: 0, cd: 400 + Math.random() * 1600, dir: 0, flip: 1, stop: 0, stagger: 0, bind: 0, kx: 0, ky: 0, flashEnd: -1, sqAt: -1e9, sq: 0, animT: Math.random() * 900, slot: Math.random() * TAU, weakT: 0, weak: false, num: null, moving: 0, born: this.j.real };
    this.foes.push(f); return f;
  }
  separate() {
    const F = this.foes, p = this.p; for (let i = 0; i < F.length; i++) { const a = F[i]; for (let k = i + 1; k < F.length; k++) { const b = F[k], x = b.x - a.x, m = a.r + b.r; if (x > m || x < -m) continue; const y = (b.y - a.y) * 1.25; if (y > m || y < -m) continue; const d = Math.hypot(x, y); if (d >= m) continue; const q = (m - d) * .4, nx = d ? x / d : 1, ny = d ? y / d : 0, wa = a.boss ? 0 : b.boss ? 2 : b.r / (a.r + b.r) * 2, wb = b.boss ? 0 : a.boss ? 2 : a.r / (a.r + b.r) * 2; a.x -= nx * q * wa; a.y -= ny * q * wa; b.x += nx * q * wb; b.y += ny * q * wb; }
      const x = a.x - p.x, y = a.y - p.y, m = a.r + p.r - 3, d = Math.hypot(x, y) || 1; if (d < m && p.z < 10 && a.mode !== 'act') { if (a.boss) { p.x -= x / d * (m - d); p.y -= y / d * (m - d); } else { a.x += x / d * (m - d) * .6; a.y += y / d * (m - d) * .6; } } this.collide(a); }
  }
  // 때리기. o: {dmg(공격력 배수), tier, dir, knock(배수), soft(멈춤 없음), noCrit}
  hit(f, o) {
    if (f.dead) return; const p = this.p; let rank = TIER_ORDER.indexOf(this.opt.tier || o.tier), dmg = p.atk * o.dmg, crit = !o.noCrit && (o.crit || Math.random() < p.crit); if (crit) { dmg *= RULES.critMul; rank = Math.max(rank, 3); }
    if (this.opt.tier) rank = TIER_ORDER.indexOf(this.opt.tier); const weak = f.weak; if (weak) dmg *= f.d.weak.dmgMul; dmg = Math.max(1, Math.round(dmg * (.94 + Math.random() * .12)));
    f.hp -= dmg; if (this.opt.immortal && f.hp <= 0) f.hp = f.maxHp; const kill = f.hp <= 0; this.stat.dmg += dmg;
    if (f.boss && (kill || (weak && this.j.real - this.j.lastSlow > RULES.bossSlowGapMs))) rank = 4; else if (rank === 4 && !this.opt.tier) rank = 3; if (kill && f.elite) rank = Math.max(rank, 3);
    const tn = TIER_ORDER[rank], T = this.feel[tn], w = f.d.weight, real = this.j.real, kd = T.knock * RULES.weight[w] * (o.knock ?? 1);
    f.flashEnd = real + T.flash; f.sqAt = real; f.sq = T.squash / 100; f.sqDir = o.dir; f.stop = Math.max(f.stop, T.stop); if (kd > Math.hypot(f.kx, f.ky)) { f.kx = Math.cos(o.dir) * kd; f.ky = Math.sin(o.dir) * kd; }
    f.stagger = Math.max(f.stagger, STAGGER[tn] * STAG_W[w]); if (rank >= BREAKS[w] && (f.mode === 'tele' || (f.mode === 'act' && w !== 'heavy') || (f.mode === 'act' && rank >= 3))) { f.mode = 'chase'; f.cd = Math.max(f.cd, 700); }
    const hx = f.x - Math.cos(o.dir) * f.r * .5, hy = f.y - (f.boss ? 66 : f.r * 1.1); this.burstParts(hx, hy, o.dir, Math.round(T.debris * (o.soft ? .4 : 1) * (1 + this.stat.level * .2)), rank >= 3 ? 'yellow' : 'ink', 110 + rank * 55, rank);
    this.waves.push({ k: rank >= 3 ? 'spark.gold' : 'spark', x: hx, y: hy, r0: .22 + rank * .16, r1: .38 + rank * .3, t: 0, ms: 80 + rank * 28, spr: true, rot: o.dir }); if (rank >= 2 && !o.soft) this.waves.push({ k: rank >= 3 ? 'wave.gold' : 'wave', x: hx, y: hy + 6, r0: 8, r1: 26 + rank * 14, t: 0, ms: 150 + rank * 30 });
    this.number(f, dmg, f.x, f.y - (f.boss ? 110 : f.r * 2.1), tn, rank >= 3 || weak ? 'y' : 'w'); if (!this.fx || rank > this.fx.rank) this.fx = { rank, dir: o.dir, soft: o.soft };
    this.gainUlt(p.cls.ultGain.hit); if (kill) this.kill(f, o.dir, kd, rank); return dmg;
  }
  kill(f, dir, kd, rank) {
    f.dead = true; const S = this.stat; S.kills++; S.combo++; S.best = Math.max(S.best, S.combo); S.comboT = RULES.combo.resetMs; this.gainUlt(this.p.cls.ultGain.kill);
    if (this.corpses.length < 40) this.corpses.push({ f, x: f.x, y: f.y, vx: Math.cos(dir) * (60 + kd * 3), vy: Math.sin(dir) * (60 + kd * 3), t: 0, ms: f.boss ? 700 : 260, flip: f.flip, spin: Math.cos(dir) >= 0 ? 1 : -1 });
    this.decal(`splat.${f.id % 3}`, f.x, f.y, f.id, f.r / 22 * (.8 + S.level * .12), .42); this.kills.push(this.time); while (this.kills[0] < this.time - RULES.burst.windowMs) this.kills.shift();
    if (this.kills.length > RULES.burst.over) { this.kills.length = 0; this.bigInk(f.x, f.y, 1); this.events.push('burst'); }
    const i = RULES.combo.steps.indexOf(S.combo); if (i >= 0) { S.level = i + 1; this.events.push('combo' + S.combo); this.waves.push({ k: 'wave.gold', x: this.p.x, y: this.p.y - 10, r0: 20, r1: 110 + i * 45, t: 0, ms: 360 + i * 60 }); this.burstParts(this.p.x, this.p.y - 20, null, 10 + i * 8, 'yellow', 200 + i * 40, 2); this.out.sfx('combo', .8 + i * .1, 1 + i * .12); if (i >= 1) this.bigInk(this.p.x, this.p.y, .6 + i * .2); }
    if (f.boss) this.bigInk(f.x, f.y, 1.4); this.events.push('kill');
  }
  bigInk(x, y, s) { this.decal('splat.big', x, y, 0, s, .5); this.waves.push({ k: 'wave', x, y, r0: 20, r1: 150 * s, t: 0, ms: 380 }); this.burstParts(x, y - 14, null, 26, 'ink', 260, 3); this.out.sfx('drum'); this.j.screenFlash('#fbf6e8', .3, 90); }
  resolveFx() { // 한 번에 여럿을 맞혀도 가장 무거운 하나만
    const x = this.fx; if (!x) return; const n = TIER_ORDER[x.rank], T = this.feel[n]; this.out.sfx('hit_' + n, x.soft ? .55 : 1); if (x.soft) { this.j.shake(x.dir, Math.min(1.5, T.shake), 60); return; }
    this.j.stop(T.freeze); if (T.slowMs) this.j.slow(T.slow, T.slowMs); this.j.shake(x.dir, T.shake, T.shakeMs); if (T.vib.length) this.out.vib(T.vib);
  }

  // ---- 화살, 덫, 화살비 ----
  shoot(p, o) { this.shots.push({ x: p.x + Math.cos(o.dir) * 14, y: p.y + Math.sin(o.dir) * 14, px: p.x, py: p.y, dir: o.dir, left: o.range, hit: new Set(), n: 0, w: 6, ...o }); }
  stepShots(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], step = s.speed * dt / 1000, sub = Math.ceil(step / 10); let gone = false;
      for (let k = 0; k < sub && !gone; k++) {
        s.x += Math.cos(s.dir) * step / sub; s.y += Math.sin(s.dir) * step / sub; for (const b of this.stage.obstacles) if (Math.hypot(b.x - s.x, b.y - s.y) < b.r && s.pierce < 99) { gone = true; this.burstParts(s.x, s.y - 16, s.dir + Math.PI, 3, 'ink', 80); }
        for (const f of this.foes) { if (f.dead || s.hit.has(f) || Math.hypot(f.x - s.x, f.y - s.y) > f.r + s.w) continue; s.hit.add(f); this.hit(f, { dmg: s.dmg, tier: s.tier, dir: s.dir, knock: s.knock, crit: s.crit }); if (s.n++ >= s.pierce) { gone = true; break; } }
      }
      s.left -= step; if (gone || s.left <= 0 || s.x < -60 || s.y < -60 || s.x > this.stage.w + 60 || s.y > this.stage.h + 60) this.shots.splice(i, 1);
    }
  }
  stepTraps(dt) {
    for (let i = this.traps.length - 1; i >= 0; i--) { const t = this.traps[i]; t.t += dt; if (t.t > t.d.lifeMs) { this.traps.splice(i, 1); continue; } if (t.t < t.d.armMs) continue; const near = this.foes.filter((f) => Math.hypot(f.x - t.x, (f.y - t.y) * 1.4) < t.d.radius + f.r * .5); if (!near.some((f) => Math.hypot(f.x - t.x, f.y - t.y) < t.d.radius * .7)) continue;
      for (const f of near) { this.hit(f, { dmg: t.d.dmg, tier: t.d.tier, dir: Math.atan2(t.y - f.y, t.x - f.x), knock: .5 }); if (!f.boss) { f.bind = t.d.holdMs; f.mode = 'chase'; } } this.waves.push({ k: 'wave.gold', x: t.x, y: t.y, r0: 10, r1: t.d.radius * 1.2, t: 0, ms: 240 }); this.out.sfx('snare'); this.traps.splice(i, 1); }
  }
  stepRain(dt) { for (let i = this.rains.length - 1; i >= 0; i--) { const r = this.rains[i]; if ((r.t += dt) < 150) continue; this.rains.splice(i, 1); this.burstParts(r.x, r.y, null, 2, 'ink', 90); for (const f of this.foes) if (!f.dead && Math.hypot(f.x - r.x, f.y - r.y) < r.r + f.r) this.hit(f, { dmg: r.dmg, tier: r.tier, dir: Math.atan2(f.y - r.y, f.x - r.x), knock: .35, soft: true }); } }

  // ---- 보이는 것 ----
  burstParts(x, y, dir, n, color, speed, rank = 0) { for (let i = 0; i < n; i++) { const a = dir === null ? Math.random() * TAU : dir + (Math.random() - .5) * 1.7, v = speed * (.35 + Math.random() * .9), q = this.parts[this.partI = (this.partI + 1) % this.parts.length]; q.x = x; q.y = y + 14; q.z = 14 + Math.random() * 10; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v * .8; q.vz = 60 + Math.random() * 130; q.rot = a; q.vr = (Math.random() - .5) * 18; q.k = `p.${color === 'yellow' && Math.random() < .35 ? 'ink' : color}.${Math.random() * 3 | 0}`; q.life = q.ttl = 260 + Math.random() * 260 + rank * 50; q.sc = .6 + Math.random() * .6 + rank * .12; } }
  decal(k, x, y, rot, sc, a) { const d = { k, x, y, rot, sc, a, t: 0 }; if (this.decals.length < 44) this.decals.push(d); else this.decals[this.decalI = (this.decalI + 1) % 44] = d; }
  number(f, v, x, y, tier, color) {
    const size = RULES.numberSize[tier]; let n = f?.num; if (n && n.t < RULES.mergeNumberMs) { n.v += v; n.size = Math.max(n.size, size); if (color === 'y') n.c = 'y'; n.t = 0; n.x = x; n.y = Math.min(n.y, y); n.vz = 90; return; }
    n = { v, x, y, z: 0, vz: 120, t: 0, size, c: color, vx: (Math.random() - .5) * 26 }; if (f) f.num = n; this.nums.push(n); if (this.nums.length > 48) this.nums.shift();
  }
  stepFx(dt) {
    const s = dt / 1000; for (const q of this.parts) if (q.life > 0) { q.life -= dt; q.x += q.vx * s; q.y += q.vy * s; q.z += q.vz * s; q.vz -= 620 * s; if (q.z < 0) { q.z = 0; q.vz *= -.3; q.vx *= .5; q.vy *= .5; q.vr *= .4; } q.rot += q.vr * s; }
    for (let i = this.nums.length - 1; i >= 0; i--) { const n = this.nums[i]; n.t += dt; n.z += n.vz * s; n.vz -= 330 * s; if (n.z < 0) { n.z = 0; n.vz = 0; } n.x += n.vx * s; if (n.t > 760) this.nums.splice(i, 1); }
    for (let i = this.waves.length - 1; i >= 0; i--) if ((this.waves[i].t += dt) >= this.waves[i].ms) this.waves.splice(i, 1);
    for (let i = this.corpses.length - 1; i >= 0; i--) { const c = this.corpses[i]; c.t += dt; c.x += c.vx * s; c.y += c.vy * s; c.vx *= .9; c.vy *= .9; if (c.t >= c.ms) this.corpses.splice(i, 1); }
    for (let i = this.decals.length - 1; i >= 0; i--) if ((this.decals[i].t += dt) > 7000) { this.decals.splice(i, 1); this.decalI = 0; }
  }
}

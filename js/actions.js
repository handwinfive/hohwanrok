// 직업 기술의 동작. data/classes.js의 kind마다 하나씩. 새 직업은 이 동작들을 조합해 만든다.
import { angDiff, rad, TAU } from './world.js';
import { RULES } from '../data/index.js';

const times = (w, p, tier, o = {}) => { const T = w.feel[tier], k = p.cls.tempo / p.rate; return { W: (o.windupMs ?? T.windup) * k, A: o.activeMs ?? T.active * k, R: (o.recoverMs ?? T.recover) * k }; };
const begin = (w, p, inp, kind, def, tier, range, o) => { const a = p.act = { kind, def, tier, phase: 'windup', t: 0, aim: w.aim(inp, range), hit: new Set(), ...times(w, p, tier, o) }; p.face = a.aim; return a; };
// 준비 → 타격 → 회수. 단계가 바뀌면 이름을 돌려준다
function run(p, a, dt) { a.t += dt; if (a.phase === 'windup' && a.t >= a.W) { a.phase = 'active'; a.t -= a.W; return 'active'; } if (a.phase === 'active' && a.t >= a.A) { a.phase = 'recover'; a.t -= a.A; return 'recover'; } if (a.phase === 'recover' && a.t >= a.R) { p.act = null; p.comboT = p.cls.attack.resetMs || 0; return 'end'; } }

function sweep(w, p, a, d) {
  let n = 0; for (const f of w.foes) { if (f.dead || a.hit.has(f)) continue; const dx = f.x - p.x, dy = f.y - p.y, q = Math.hypot(dx, dy); if (q > d.range + f.r) continue; const an = Math.atan2(dy, dx); if (d.arc < 360 && q > f.r + 8 && Math.abs(angDiff(an, a.aim)) > rad(d.arc / 2) + Math.atan2(f.r, q)) continue; a.hit.add(f); w.hit(f, { dmg: d.dmg * dmgMul(p), tier: a.tier, dir: d.arc >= 360 ? an : a.aim + angDiff(an, a.aim) * .5 }); n++; }
  const R = p.cls.resource; if (n && R.onHit) { const g = Math.min(R.onHit * n, R.onHitMax - (a.gained || 0)); a.gained = (a.gained || 0) + g; w.gainRes(g); }
}
const dmgMul = (p) => 1 + (p.cls.resource.dmgPer || 0) * p.res;

export function startAttack(w, p, inp) {
  const A = p.cls.attack; if (A.kind === 'draw') { const full = p.readyFull > 0; p.readyFull = 0; p.act = { kind: 'draw', def: A, phase: 'windup', t: full ? A.fullMs : 0, aim: w.aim(inp, 420) }; if (full) { w.out.sfx('full'); p.act.rang = true; } return true; }
  const s = A.steps[p.combo % A.steps.length]; p.combo++; begin(w, p, inp, 'melee', s, s.tier, s.range); return true;
}
export function startSkill(w, p, inp, i) {
  let d = p.cls.skills[i]; if (d.empower && p.res >= d.empower.cost) { w.gainRes(-d.empower.cost); d = { ...d, ...d.empower, empowered: true }; }
  const a = begin(w, p, inp, d.kind, d, d.tier, d.range || d.dist || 260, { activeMs: d.activeMs }); p.cd['skill' + i] = d.cd; ACT[d.kind].start?.(w, p, a, inp); return true;
}
export function startUlt(w, p, inp) { const d = p.cls.ult; p.ult = 0; const a = begin(w, p, inp, d.kind, d, d.tier, 300); ACT[d.kind].start?.(w, p, a, inp); w.events.push('ult'); w.out.sfx('ready'); return true; }
export function startDodge(w, p, inp) {
  const d = p.cls.dodge, m = Math.hypot(inp.mx, inp.my) > .2, dir = m ? Math.atan2(inp.my, inp.mx) : p.face; p.act = { kind: 'dodge', def: d, phase: 'active', t: 0, aim: dir, held: false }; p.face = dir; p.cd.dodge = d.cd; p.invul = Math.max(p.invul, d.invulMs); w.out.sfx('dodge'); w.waves.push({ k: 'dust', x: p.x, y: p.y, r0: .5, r1: 1.2, t: 0, ms: 260, spr: true, a: .8 }); return true;
}
export function releaseDraw(w, p, inp) {
  const A = p.cls.attack, a = p.act, S = A.shots, t = a.t, k = t < A.tapMs ? 'quick' : t < A.fullMs ? 'half' : t <= A.fullMs + A.perfectMs ? 'perfect' : 'full', s = S[k], T = times(w, p, s.tier);
  a.aim = w.aim(inp, s.range); p.face = a.aim; w.shoot(p, { dir: a.aim, dmg: s.dmg * dmgMul(p), tier: s.tier, speed: s.speed, range: s.range, pierce: s.pierce, art: s.gold ? 'arrow.gold' : 'arrow', w: s.gold ? 9 : 6 });
  if (s.focus) { w.gainRes(p.cls.resource.onPerfect); w.out.sfx('perfect'); w.waves.push({ k: 'wave.gold', x: p.x, y: p.y - 22, r0: 8, r1: 44, t: 0, ms: 200 }); w.events.push('perfect'); }
  w.out.sfx(s.tier === 'strong' ? 'shoot_full' : 'shoot'); p.act = { kind: 'after', def: s, tier: s.tier, phase: 'active', t: 0, aim: a.aim, W: 0, A: T.A, R: T.R, shot: true };
}

export const ACT = {
  melee: { step(w, p, a, dt) {
    const d = a.def, e = run(p, a, dt); if (e === 'active') { w.out.sfx('swing_' + (a.tier === 'crit' ? 'strong' : a.tier)); if (d.crack) w.decal('crack', p.x + Math.cos(a.aim) * 34, p.y + Math.sin(a.aim) * 34, a.aim, .75, .6); }
    if (a.phase === 'active' && p.act === a) { if (d.step) { const v = d.step * dt / a.A; w.movePlayer(Math.cos(a.aim) * v, Math.sin(a.aim) * v); } if (a.t >= a.A * .25) sweep(w, p, a, d); a.move = 0; } else if (e === 'recover') sweep(w, p, a, d);
  } },
  after: { step(w, p, a, dt) { run(p, a, dt); a.move = .5; } },
  dodge: { step(w, p, a, dt) { const d = a.def; a.t += dt; const u0 = Math.max(0, a.t - dt) / d.ms, u1 = Math.min(1, a.t / d.ms), E = (u) => 1 - (1 - u) ** 1.7, v = (E(u1) - E(u0)) * d.dist; w.movePlayer(Math.cos(a.aim) * v, Math.sin(a.aim) * v); a.move = 0; if (a.t >= d.ms) { p.act = null; if (d.readyFull) p.readyFull = 1500; } } },
  draw: { step(w, p, a, dt, inp) { const A = a.def; a.t += dt * p.rate; a.aim = w.aim(inp, 420); p.face = a.aim; a.move = A.moveMul; if (!a.rang && a.t >= A.fullMs) { a.rang = true; w.out.sfx('full'); } if (!inp.held.attack && !a.release) a.release = true; } },
  charge: {
    start(w, p, a) { a.A = a.def.ms; a.W *= .6; },
    step(w, p, a, dt) {
      const d = a.def, e = run(p, a, dt); if (e === 'active') { w.out.sfx('swing_strong'); p.invul = Math.max(p.invul, 120); }
      if (a.phase === 'active' && p.act === a) {
        const v = d.dist * dt / a.A, hitWall = w.movePlayer(Math.cos(a.aim) * v, Math.sin(a.aim) * v); a.move = 0; if ((a.dust = (a.dust || 0) + dt) > 45) { a.dust = 0; w.waves.push({ k: 'dust', x: p.x, y: p.y, r0: .5, r1: 1.1, t: 0, ms: 240, spr: true, a: .7 }); }
        for (const f of w.foes) { if (f.dead) continue; const dx = f.x - p.x, dy = f.y - p.y, al = dx * Math.cos(a.aim) + dy * Math.sin(a.aim), si = Math.abs(-dx * Math.sin(a.aim) + dy * Math.cos(a.aim)); if (al < -8 || al > f.r + 26 || si > d.width / 2 + f.r) continue; if (!a.hit.has(f)) { a.hit.add(f); w.hit(f, { dmg: d.dmg, tier: d.tier, dir: a.aim, knock: 0 }); } if (f.dead) continue; if (f.boss) { a.t = a.A; continue; } f.stop = 0; const lane = f.d.weight === 'heavy' ? .75 : 1; f.x += Math.cos(a.aim) * v * lane; f.y += Math.sin(a.aim) * v * lane; f.stagger = Math.max(f.stagger, 200); }
        if (hitWall) { a.wall = true; a.t = a.A; }
      }
      if (e === 'recover') { let n = 0; for (const f of a.hit) if (!f.dead && Math.hypot(f.x - p.x, f.y - p.y) < 90) { w.hit(f, { dmg: d.endDmg * (a.wall ? 1.4 : 1), tier: d.endTier, dir: a.aim }); n++; } if (n) w.waves.push({ k: 'wave', x: p.x + Math.cos(a.aim) * 26, y: p.y + Math.sin(a.aim) * 26, r0: 10, r1: 70, t: 0, ms: 220 }); const R = p.cls.resource; if (R.onHit) w.gainRes(Math.min(R.onHit * a.hit.size, R.onHitMax)); }
    },
  },
  guard: {
    start(w, p, a) { a.phase = 'active'; a.guard = true; a.absorbed = 0; w.out.sfx('guard', .5); },
    step(w, p, a, dt, inp) { const d = a.def; a.t += dt; a.move = .3; if (a.t < d.ms && !(a.absorbed > 0 && a.t > 300 && inp.held.attack)) return; const n = a.absorbed, tier = n >= 24 ? 'crit' : n > 0 ? 'strong' : 'mid'; begin(w, p, inp, 'melee', { ...d, dmg: d.dmg + n * d.absorb / p.atk, step: 0, swing: 1, counter: n }, tier, d.range, { windupMs: 50 }); if (n) w.waves.push({ k: 'wave.gold', x: p.x, y: p.y, r0: 20, r1: d.range, t: 0, ms: 260 }); },
  },
  shot: {
    start(w, p, a) { const d = a.def; a.power = d.dmg; if (d.spendAll) { a.power += (d.perResource || 0) * p.res; a.spent = p.res; p.res = 0; } if (d.back) { a.W *= .4; p.invul = Math.max(p.invul, d.invulMs || 0); } },
    step(w, p, a, dt) {
      const d = a.def, e = run(p, a, dt); if (e === 'active') { const n = d.count || 1; for (let i = 0; i < n; i++) w.shoot(p, { dir: a.aim + rad((i - (n - 1) / 2) * (d.spread || 0)), dmg: a.power, tier: d.tier, speed: d.speed, range: d.range, pierce: d.pierce, crit: d.critAt && a.spent >= d.critAt, art: d.art === 'dart' ? 'dart.gold' : 'arrow', w: d.width || 6 }); w.out.sfx(d.tier === 'strong' ? 'shoot_full' : 'shoot'); a.backT = d.back ? d.backMs : 0; if (d.art === 'dart') w.j.shake(a.aim + Math.PI, 3, 100); if (d.back) w.out.sfx('dodge'); }
      if (a.backT > 0) { const v = d.back * Math.min(dt, a.backT) / d.backMs; a.backT -= dt; w.movePlayer(-Math.cos(a.aim) * v, -Math.sin(a.aim) * v); a.move = 0; }
    },
  },
  trap: { step(w, p, a, dt) { const d = a.def; if (run(p, a, dt) === 'active') { let D = d.throwDist, best = 1e9; for (const f of w.foes) { const q = Math.hypot(f.x - p.x, f.y - p.y); if (q < best && Math.abs(angDiff(Math.atan2(f.y - p.y, f.x - p.x), a.aim)) < .6) best = q; } if (best < 200) D = Math.max(30, Math.min(150, best)); w.traps.push({ d, x: p.x + Math.cos(a.aim) * D, y: p.y + Math.sin(a.aim) * D, t: 0 }); w.out.sfx('dodge'); } a.move = .5; } },
  leap: {
    start(w, p, a) { a.phase = 'air'; a.guardMul = 1; p.invul = a.def.airMs + 300; },
    step(w, p, a, dt) {
      const d = a.def; if (a.phase === 'recover') { run(p, a, dt); return; } a.t += dt; const u = Math.min(1, a.t / d.airMs); p.z = Math.sin(Math.min(1, u * 1.05) * Math.PI) * d.height; if (u > .93) p.z = 0; a.move = 1.2; if (u < 1) return;
      p.z = 0; a.phase = 'recover'; a.t = 0; for (const f of [...w.foes]) { const dx = f.x - p.x, dy = f.y - p.y, q = Math.hypot(dx, dy); if (Math.abs(dx) > w.viewW * .56 || Math.abs(dy) > 250) continue; w.hit(f, { dmg: d.dmg * (1 - .5 * Math.min(1, q / 420)), tier: d.tier, dir: Math.atan2(dy, dx), noCrit: true, knock: 1.1 }); }
      for (let i = 0; i < 6; i++) w.decal('crack', p.x, p.y, i / 6 * TAU + .3, 1.1, .75); for (let i = 0; i < 3; i++) w.waves.push({ k: 'wave', x: p.x, y: p.y, r0: 20, r1: 200 + i * 130, t: -i * 50, ms: 420 }); w.burstParts(p.x, p.y, null, 40, 'ink', 330, 3); w.out.sfx('drum'); w.out.vib([30]); w.j.screenFlash('#fbf6e8', .5, 120); w.j.shake(Math.PI / 2, 9, 320);
    },
  },
  rain: {
    start(w, p, a) { const d = a.def; a.phase = 'active'; a.x = p.x + Math.cos(a.aim) * 150; a.y = p.y + Math.sin(a.aim) * 150; a.next = 0; a.guardMul = d.guardMul; w.out.sfx('shoot_full'); },
    step(w, p, a, dt, inp) { const d = a.def; a.t += dt; a.move = 0; a.x = Math.max(0, Math.min(w.stage.w, a.x + inp.mx * d.moveSpeed * dt / 1000)); a.y = Math.max(0, Math.min(w.stage.h, a.y + inp.my * d.moveSpeed * dt / 1000)); a.aim = p.face = Math.atan2(a.y - p.y, a.x - p.x); if ((a.next -= dt) <= 0) { a.next += d.everyMs; const q = Math.sqrt(Math.random()) * d.radius, an = Math.random() * TAU; w.rains.push({ x: a.x + Math.cos(an) * q, y: a.y + Math.sin(an) * q, t: 0, r: d.hitRadius, dmg: d.dmg, tier: d.tier }); if (Math.random() < .3) w.out.sfx('shoot', .4); } if (a.t >= d.ms) p.act = null; },
  },
};

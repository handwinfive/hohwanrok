// 붓질 명령을 조각 그림(atlas)으로 굽는 곳. 게임 중에는 여기서 만든 조각을 복사하기만 한다.
import { PALETTE, RIGS } from '../data/index.js';

export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }

const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function smooth(pts, n, closed) { // Catmull-Rom. pts: [[x,y,w]...]
  const out = [], L = pts.length, at = (i) => closed ? pts[(i + L) % L] : pts[Math.max(0, Math.min(L - 1, i))];
  const segs = closed ? L : L - 1;
  for (let i = 0; i < segs; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  if (!closed) out.push(pts[L - 1].slice());
  return out;
}
const chunk = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };

export function blobPath(ctx, flat) {
  const p = smooth(chunk(flat, 2), 6, true);
  ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
}
export function brushPath(ctx, flat) {
  const p = smooth(chunk(flat, 3), 7, false), L = [], R = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = Math.max(.25, p[i][2] / 2);
    L.push([p[i][0] - dy / m * w, p[i][1] + dx / m * w]); R.push([p[i][0] + dy / m * w, p[i][1] - dx / m * w]);
  }
  const s = p[0], e = p[p.length - 1], sw = Math.max(.25, s[2] / 2), ew = Math.max(.25, e[2] / 2);
  ctx.beginPath(); L.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
  const ea = Math.atan2(L[L.length - 1][1] - e[1], L[L.length - 1][0] - e[0]); ctx.arc(e[0], e[1], ew, ea, ea - Math.PI, true);
  R.reverse().forEach((q) => ctx.lineTo(q[0], q[1]));
  const sa = Math.atan2(R[R.length - 1][1] - s[1], R[R.length - 1][0] - s[0]); ctx.arc(s[0], s[1], sw, sa, sa - Math.PI, true);
  ctx.closePath();
}
// mode: 'ink' 원래 색, 'halo' 종이색 테두리, 'white' 흰 번쩍임
export function drawOps(ctx, ops, mode, seed = 3) {
  const rand = rng(seed);
  for (const [k, col, a, b, r] of ops) {
    if (k === 'blob') blobPath(ctx, a); else if (k === 'brush') brushPath(ctx, a); else { ctx.beginPath(); ctx.arc(a, b, r, 0, 7); }
    if (mode === 'halo') { ctx.strokeStyle = PALETTE.paper; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); continue; }
    ctx.fillStyle = mode === 'white' ? '#fff' : PALETTE[col]; ctx.fill();
    if (mode === 'white') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); }
    if (mode === 'ink' && k === 'blob' && (col === 'ink' || col === 'ink2' || col === 'straw')) { // 마른 붓 결
      ctx.save(); ctx.clip(); ctx.strokeStyle = col === 'straw' ? PALETTE.straw2 : PALETTE.wash; ctx.lineWidth = .7; ctx.globalAlpha = .45;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < a.length; i += 2) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); y0 = Math.min(y0, a[i + 1]); y1 = Math.max(y1, a[i + 1]); }
      const n = Math.ceil((y1 - y0) / 3.4);
      for (let i = 0; i < n; i++) { const y = y0 + (i + rand()) * 3.4, x = x0 + rand() * (x1 - x0), l = (x1 - x0) * (.15 + rand() * .35); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l / 2, y - 1.6, x + l, y + .8); ctx.stroke(); }
      ctx.restore();
    }
  }
}

const D = Math.PI / 180;
// 자세 계산: 부위마다 회전과 이동을 구한다. out[이름] = [회전, x, y] (관절 위치 기준)
export function solvePose(rig, pose, tMs, out = {}) {
  const ph = pose ? (tMs % pose.ms) / pose.ms : 0, bob = pose?.bob ? -Math.abs(Math.sin((ph * (pose.bob[2] || 1) + pose.bob[1]) * Math.PI)) * pose.bob[0] : 0;
  for (const name in rig.parts) {
    const p = rig.parts[name], q = pose?.parts[name], isLeg = name.startsWith('leg') || name === 'stand';
    let rot = 0, x = 0, y = isLeg ? 0 : (p.parent ? 0 : bob);
    if (q) { rot = q.rot || 0; if (q.sw) rot += q.sw[0] * Math.sin((ph + q.sw[1]) * Math.PI * 2); x += q.x || 0; y += q.y || 0; }
    const o = out[name] || (out[name] = [0, 0, 0]); o[0] = rot * D; o[1] = x; o[2] = y;
  }
  return out;
}
// 부위의 변환 행렬 [a,b,c,d,e,f]
export function partMatrix(rig, name, solved, m) {
  const p = rig.parts[name], s = solved[name], c = Math.cos(s[0]), n = Math.sin(s[0]);
  if (!p.parent) { m[0] = c; m[1] = n; m[2] = -n; m[3] = c; m[4] = p.at[0] + s[1]; m[5] = p.at[1] + s[2]; return m; }
  const pp = rig.parts[p.parent], ps = solved[p.parent], pc = Math.cos(ps[0]), pn = Math.sin(ps[0]);
  const lx = p.at[0] - pp.at[0] + s[1], ly = p.at[1] - pp.at[1] + s[2];
  const cc = Math.cos(s[0] + ps[0]), nn = Math.sin(s[0] + ps[0]);
  m[0] = cc; m[1] = nn; m[2] = -nn; m[3] = cc; m[4] = pp.at[0] + ps[1] + pc * lx - pn * ly; m[5] = pp.at[1] + ps[2] + pn * lx + pc * ly; return m;
}

export class Atlas {
  constructor(res) { this.res = res; this.size = 2048; this.pages = []; this.frames = {}; this.newPage(); }
  newPage() { const c = mkCanvas(this.size, this.size); this.cur = { c, ctx: c.getContext('2d'), x: 1, y: 1, h: 0 }; this.pages.push(c); }
  // w,h: 세계 크기, ox,oy: 원점 위치
  add(key, w, h, ox, oy, draw) {
    const pw = Math.ceil(w * this.res), ph = Math.ceil(h * this.res), s = this.size; let p = this.cur;
    if (p.x + pw + 2 > s) { p.x = 1; p.y += p.h + 2; p.h = 0; }
    if (p.y + ph + 2 > s) { this.newPage(); p = this.cur; }
    const f = { img: p.c, x: p.x, y: p.y, pw, ph, w: pw / this.res, h: ph / this.res, ox, oy };
    p.ctx.save(); p.ctx.beginPath(); p.ctx.rect(p.x, p.y, pw, ph); p.ctx.clip(); p.ctx.translate(p.x, p.y); p.ctx.scale(this.res, this.res); p.ctx.translate(ox, oy); draw(p.ctx); p.ctx.restore();
    p.x += pw + 2; p.h = Math.max(p.h, ph); return (this.frames[key] = f);
  }
}

function drawWhole(ctx, rig, pose, t, white) {
  const s = solvePose(rig, pose, t), m = [1, 0, 0, 1, 0, 0];
  for (const mode of white ? ['white'] : ['halo', 'ink']) for (const name in rig.parts) { ctx.save(); partMatrix(rig, name, s, m); ctx.transform(...m); drawOps(ctx, rig.parts[name].ops, mode); ctx.restore(); }
}

const RUN_FRAMES = 8;
export function bakeAll(res, stage) {
  const A = new Atlas(res), rand = rng(11);
  const rigFrames = {};
  for (const id in RIGS) {
    const rig = RIGS[id], [w, h, ox, oy] = rig.box;
    if (rig.hand) { // 주인공: 부위별 조각을 그대로 써서 매 순간 움직인다
      const P = {};
      for (const name in rig.parts) { const o = {}; for (const mode of ['halo', 'ink', 'white']) o[mode] = A.add(`${id}.${name}.${mode}`, 56, 56, 28, 28, (c) => drawOps(c, rig.parts[name].ops, mode)); P[name] = o; }
      rigFrames[id] = P; continue;
    }
    if (!rig.poses) { rigFrames[id] = { ink: A.add(id, w, h, ox, oy, (c) => { drawOps(c, rig.parts.a.ops, 'halo'); drawOps(c, rig.parts.a.ops, 'ink'); }) }; continue; }
    const F = {};
    for (const pn in rig.poses) { // 적: 부위를 움직인 자세를 미리 구워 한 번에 복사한다
      const pose = rig.poses[pn], n = Object.keys(pose.parts).length && Object.values(pose.parts).some((q) => q.sw) ? RUN_FRAMES : 1;
      F[pn] = { ms: pose.ms, n, ink: [], white: [] };
      for (let i = 0; i < n; i++) {
        F[pn].ink.push(A.add(`${id}.${pn}.${i}`, w, h, ox, oy, (c) => drawWhole(c, rig, pose, i / n * pose.ms, false)));
        if (id !== 'rock' && id !== 'post' && id !== 'bamboo' && (i % 2 === 0)) F[pn].white[i] = F[pn].white[i + 1] = A.add(`${id}.${pn}.${i}.w`, w, h, ox, oy, (c) => drawWhole(c, rig, pose, i / n * pose.ms, true));
      }
    }
    rigFrames[id] = F;
  }
  bakeFx(A, rand);
  return { atlas: A, F: A.frames, rigs: rigFrames, ground: stage ? bakeGround(res, stage.ground) : null };
}

function splat(c, r, col, rand, spikes = 9) {
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i <= spikes * 4; i++) { const a = i / (spikes * 4) * Math.PI * 2, k = r * (.62 + .2 * Math.sin(a * spikes + 1) + rand() * .16); i ? c.lineTo(Math.cos(a) * k, Math.sin(a) * k) : c.moveTo(k, 0); }
  c.fill();
  for (let i = 0; i < spikes * 1.6; i++) { const a = rand() * 7, d = r * (.75 + rand() * .25), q = r * (.03 + rand() * .07); c.beginPath(); c.arc(Math.cos(a) * d * .96, Math.sin(a) * d * .96, q, 0, 7); c.fill(); }
}

function bakeFx(A, rand) {
  const P = PALETTE;
  A.add('shadow', 48, 24, 24, 12, (c) => { c.fillStyle = 'rgba(40,32,22,.3)'; c.beginPath(); c.ellipse(0, 0, 21, 8.5, 0, 0, 7); c.fill(); });
  // 파편 네 모양 × 색
  for (const [n, col] of [['ink', P.ink], ['red', P.red], ['yellow', P.yellow], ['white', P.white], ['blue', P.blue]]) {
    A.add(`p.${n}.0`, 12, 12, 6, 6, (c) => { c.fillStyle = col; blobPath(c, [-4, 0, -1, -3, 4, -1, 2, 3, -2, 3]); c.fill(); });
    A.add(`p.${n}.1`, 16, 8, 8, 4, (c) => { c.fillStyle = col; brushPath(c, [-6, 0, .6, 0, .4, 3.8, 6, 0, .5]); c.fill(); });
    A.add(`p.${n}.2`, 10, 10, 5, 5, (c) => { c.fillStyle = col; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); });
  }
  for (let i = 0; i < 3; i++) A.add(`splat.${i}`, 64, 64, 32, 32, (c) => splat(c, 30, P.ink, rand, 7 + i * 2));
  A.add('splat.big', 200, 200, 100, 100, (c) => splat(c, 96, P.ink, rand, 15));
  // 붓 자국 잔상: 앞쪽이 진하고 뒤로 마르는 활꼴. 반지름 100 기준, 0도가 칼끝
  for (const [n, thick, edge] of [['light', 13, P.wash], ['mid', 24, P.ink2], ['strong', 42, P.ink], ['gold', 26, P.yellow]]) {
    A.add(`trail.${n}`, 212, 212, 106, 106, (c) => {
      const steps = 60, span = n === 'light' ? 1.7 : 2.5;
      for (let i = steps; i >= 0; i--) {
        const k = i / steps, a = -k * span, w = thick * (1 - k) ** .7, da = span / steps * 1.4;
        c.globalAlpha = (1 - k) ** 1.1 * .9; c.fillStyle = edge; c.beginPath(); c.arc(0, 0, 103, a, a + da); c.arc(0, 0, 103 - w, a + da, a, true); c.fill();
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; // 마른 붓 결
      for (let i = 0; i < 26; i++) { const r = 103 - rand() * thick, a0 = -.35 - rand() * span * .8; c.globalAlpha = .75; c.lineWidth = .6 + rand() * 1.5; c.beginPath(); c.arc(0, 0, r, a0 - .2 - rand() * .7, a0); c.stroke(); }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = .95; c.strokeStyle = n === 'gold' ? P.white : P.white; c.lineWidth = n === 'light' ? 1.2 : n === 'mid' ? 2 : 3.2; c.beginPath(); c.arc(0, 0, 102, -span * .42, 0); c.stroke();
    });
  }
  // 예고: 붉은 먹선. 원(반지름 60), 줄(길이 100, 폭 40)
  A.add('tele.ring', 130, 130, 65, 65, (c) => { c.strokeStyle = P.red; for (let i = 0; i < 3; i++) { c.globalAlpha = .55; c.lineWidth = 1.6 + rand() * 2.4; c.beginPath(); c.arc(0, 0, 59 - i * 1.3, rand() * 6, rand() * 6 + 5.6); c.stroke(); } });
  A.add('tele.disk', 124, 124, 62, 62, (c) => { c.fillStyle = P.red; c.globalAlpha = .34; c.beginPath(); c.arc(0, 0, 59, 0, 7); c.fill(); });
  A.add('tele.line', 104, 44, 2, 22, (c) => { c.fillStyle = P.red; c.globalAlpha = .2; c.fillRect(0, -19, 100, 38); c.globalAlpha = .85; brushPath(c, [0, -19, 2, 50, -19.5, 3, 100, -18.5, 1.4]); c.fill(); brushPath(c, [0, 19, 1.4, 50, 19.4, 3, 100, 18.6, 2]); c.fill(); });
  A.add('tele.fill', 104, 44, 2, 22, (c) => { c.fillStyle = P.red; c.globalAlpha = .4; c.fillRect(0, -18, 100, 36); });
  A.add('tele.tip', 34, 50, 6, 25, (c) => { c.fillStyle = P.red; c.globalAlpha = .85; blobPath(c, [0, -20, 26, 0, 0, 20, 8, 0]); c.fill(); });
  // 이로운 것: 황색
  A.add('aim.ring', 190, 190, 95, 95, (c) => { c.strokeStyle = P.yellow; c.lineWidth = 4; c.globalAlpha = .9; c.setLineDash([20, 10]); c.beginPath(); c.arc(0, 0, 90, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = P.yellow; c.globalAlpha = .13; c.fill(); });
  A.add('wave', 212, 212, 106, 106, (c) => { c.strokeStyle = P.ink; for (let i = 0; i < 5; i++) { c.globalAlpha = .7; c.lineWidth = 2 + rand() * 5; c.beginPath(); c.arc(0, 0, 100 - i * 3, rand() * 6, rand() * 6 + 4.5); c.stroke(); } });
  A.add('wave.gold', 212, 212, 106, 106, (c) => { c.strokeStyle = P.yellow; for (let i = 0; i < 4; i++) { c.globalAlpha = .75; c.lineWidth = 2 + rand() * 4; c.beginPath(); c.arc(0, 0, 100 - i * 3, rand() * 6, rand() * 6 + 5); c.stroke(); } });
  A.add('spark', 60, 60, 30, 30, (c) => { c.fillStyle = P.white; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 5 : (i % 4 ? 17 : 28); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); });
  A.add('spark.gold', 60, 60, 30, 30, (c) => { c.fillStyle = P.yellow; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 6 : (i % 4 ? 18 : 29); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.fillStyle = P.white; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); });
  A.add('crack', 170, 110, 20, 55, (c) => { c.fillStyle = P.ink; c.globalAlpha = .75; for (const b of [[0, 0, 9, 50, -4, 6, 90, 6, 4, 140, -2, .6], [30, 0, 5, 60, -22, 4, 104, -40, .6], [36, 2, 5, 70, 20, 4, 112, 42, .6], [90, 4, 3, 112, -14, 2, 132, -20, .5], [6, 0, 4, 20, -20, 2.4, 40, -34, .5], [8, 0, 4, 18, 22, 2.4, 34, 36, .5]]) { brushPath(c, b); c.fill(); } });
  A.add('arrow', 46, 12, 38, 6, (c) => { for (const [col, ex] of [[P.paper, 2.4], [P.ink, 0]]) { c.fillStyle = col; brushPath(c, [-32, 0, 1.6 + ex, 0, 0, 1.8 + ex]); c.fill(); blobPath(c, [0, -3 - ex / 2, 7, 0, 0, 3 + ex / 2]); c.fill(); } c.fillStyle = P.white; brushPath(c, [-33, 0, 5.4, -25, 0, 3.6]); c.fill(); c.strokeStyle = P.ink; c.lineWidth = .8; c.beginPath(); c.moveTo(-33, 0); c.lineTo(-25, 0); c.stroke(); });
  A.add('arrow.gold', 96, 18, 86, 9, (c) => { c.fillStyle = P.yellow; c.globalAlpha = .55; brushPath(c, [-84, 0, .6, -30, 0, 9, 2, 0, 7]); c.fill(); c.globalAlpha = 1; c.fillStyle = P.ink; brushPath(c, [-32, 0, 2, 0, 0, 2.2]); c.fill(); blobPath(c, [-1, -4, 8, 0, -1, 4]); c.fill(); });
  A.add('dart.gold', 170, 26, 158, 13, (c) => { c.fillStyle = P.yellow; c.globalAlpha = .7; brushPath(c, [-156, 0, .6, -50, 0, 13, 4, 0, 11]); c.fill(); c.globalAlpha = 1; c.fillStyle = P.white; brushPath(c, [-90, 0, .6, -20, 0, 5, 4, 0, 4]); c.fill(); c.fillStyle = P.ink; blobPath(c, [-10, -4, 11, 0, -10, 4]); c.fill(); });
  A.add('snare', 124, 72, 62, 36, (c) => { c.strokeStyle = P.yellow; c.lineWidth = 3.4; c.beginPath(); c.ellipse(0, 0, 54, 28, 0, 0, 7); c.stroke(); c.strokeStyle = P.brown; c.lineWidth = 2; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 54, Math.sin(a) * 28); c.stroke(); } c.beginPath(); c.ellipse(0, 0, 28, 14, 0, 0, 7); c.stroke(); });
  A.add('bind', 44, 20, 22, 10, (c) => { c.strokeStyle = P.yellow; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 19, 7, 0, 0, 7); c.stroke(); c.strokeStyle = P.brown; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 1, 19, 7, 0, 0, 7); c.stroke(); });
  A.add('weak', 90, 90, 45, 45, (c) => { c.fillStyle = P.yellow; c.globalAlpha = .35; c.beginPath(); c.arc(0, 0, 40, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = P.yellow; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.stroke(); c.strokeStyle = P.white; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 18, 0, 7); c.stroke(); c.fillStyle = P.white; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); });
  A.add('string', 4, 104, 2, 2, (c) => { c.fillStyle = P.ink; c.fillRect(-.6, 0, 1.2, 100); });
  A.add('dust', 40, 40, 20, 20, (c) => { c.fillStyle = '#a8987a'; c.globalAlpha = .6; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc((rand() - .5) * 20, (rand() - .5) * 14, 5 + rand() * 5, 0, 7); c.fill(); } });
  A.add('me', 60, 34, 30, 17, (c) => { c.strokeStyle = P.white; c.lineWidth = 4.6; c.beginPath(); c.ellipse(0, 0, 24, 11, 0, 0, 7); c.stroke(); c.strokeStyle = P.yellow; c.lineWidth = 2.6; c.stroke(); });
  A.add('white', 4, 4, 2, 2, (c) => { c.fillStyle = '#fff'; c.fillRect(-2, -2, 4, 4); });
  A.add('hpbar', 4, 4, 0, 0, (c) => { c.fillStyle = P.red; c.fillRect(-1, -1, 6, 6); });
  A.add('hpback', 4, 4, 0, 0, (c) => { c.fillStyle = 'rgba(28,26,24,.7)'; c.fillRect(-1, -1, 6, 6); });
  // 피해 숫자(28px로 구워 줄여 쓴다)
  for (const [n, col, line] of [['w', P.white, P.ink], ['y', '#ffc93a', P.ink], ['r', P.red, P.white]])
    for (const ch of '0123456789!') A.add(`n.${n}.${ch}`, 24, 36, 12, 18, (c) => { c.font = '900 28px "Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = line; c.lineWidth = 5; c.strokeText(ch, 0, 1); c.fillStyle = col; c.fillText(ch, 0, 1); });
}

function bakeGround(res, g) {
  const S = 512, r = Math.min(res, 1.5), px = Math.round(S * r), cv = mkCanvas(px, px), c = cv.getContext('2d', { alpha: false }), rand = rng(g.seed);
  c.scale(r, r); c.fillStyle = g.paper; c.fillRect(0, 0, S, S);
  const wrap = (x, y, R, fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -R && x + dx < S + R && y + dy > -R && y + dy < S + R) { c.save(); c.translate(x + dx, y + dy); fn(); c.restore(); } };
  for (let i = 0; i < 16; i++) { // 번진 먹
    const x = rand() * S, y = rand() * S, R = 40 + rand() * 90, a = .05 + rand() * .07;
    wrap(x, y, R, () => { const gr = c.createRadialGradient(0, 0, R * .1, 0, 0, R); gr.addColorStop(0, g.wash); gr.addColorStop(.75, g.wash); gr.addColorStop(1, 'rgba(185,169,136,0)'); c.globalAlpha = a; c.fillStyle = gr; c.scale(1, .6); c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); });
  }
  for (let i = 0; i < 420; i++) { const x = rand() * S, y = rand() * S, a = rand() * 7, l = 6 + rand() * 22, k = rand(); wrap(x, y, 32, () => { c.globalAlpha = .1 + k * .12; c.strokeStyle = k > .5 ? '#8f7d5a' : '#fffaf0'; c.lineWidth = .5; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a) * l * .5, Math.sin(a) * l * .5 + 3, Math.cos(a) * l, Math.sin(a) * l); c.stroke(); }); }
  for (let i = 0; i < 34; i++) { const x = rand() * S, y = rand() * S, n = 3 + rand() * 3 | 0, sd = rand() * 1e6; wrap(x, y, 20, () => { const q = rng(sd); c.globalAlpha = .5; c.fillStyle = g.grass; for (let j = 0; j < n; j++) { const dx = (j - n / 2) * 3, h = 6 + q() * 8; brushPath(c, [dx, 0, 1.8, dx + (q() - .5) * 4, -h * .6, 1.3, dx + (q() - .5) * 10, -h, .3]); c.fill(); } }); }
  return { img: cv, size: S, px };
}

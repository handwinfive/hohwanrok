// 제목 그림: 밤 산, 달, 대숲, 어둠 속의 두 눈
import { PALETTE, RIGS } from '../data/index.js';
import { brushPath, blobPath, drawOps, rng } from './ink.js';
export function tigerFace(c, night) { // 원점 가운데, 반지름 약 100
  const I = night ? '#0b0a09' : PALETTE.ink; c.fillStyle = I; blobPath(c, [-86, -20, -78, -74, -50, -84, -30, -66, 0, -72, 30, -66, 50, -84, 78, -74, 86, -20, 80, 30, 46, 70, 0, 84, -46, 70, -80, 30]); c.fill();
  c.fillStyle = night ? '#2c2720' : PALETTE.paper; for (const s of [-1, 1]) for (const b of [[0, -58, 1, 0, -40, 7, 0, -26, 1], [16, -58, 1, 13, -44, 6, 8, -30, 1], [80, -8, 1, 62, -4, 7, 46, -6, 1], [78, 12, 1, 60, 14, 6, 46, 10, 1], [66, 36, 1, 52, 34, 6, 38, 26, 1]]) { brushPath(c, b.map((v, i) => i % 3 === 0 ? v * s : v)); c.fill(); }
  c.fillStyle = PALETTE.yellow; for (const s of [-1, 1]) { blobPath(c, [14 * s, -4, 30 * s, -19, 52 * s, -18, 40 * s, 0, 26 * s, 4]); c.fill(); } c.fillStyle = '#0b0a09'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(34 * s, -9, 4, 8.5, 0, 0, 7); c.fill(); }
  c.fillStyle = PALETTE.red; blobPath(c, [-11, 22, 0, 19, 11, 22, 0, 33]); c.fill(); c.fillStyle = night ? '#6b604e' : PALETTE.paper; for (const s of [-1, 1]) { brushPath(c, [0, 33, 3, 6 * s, 46, 4, 24 * s, 48, 1]); c.fill(); }
}
export function paintTitle(cv) {
  const c = cv.getContext('2d', { alpha: false }), k = cv.height / 390, W = cv.width / k, r = rng(5); c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; const g = c.createLinearGradient(0, 0, 0, 390); g.addColorStop(0, '#15161c'); g.addColorStop(.6, '#2a2823'); g.addColorStop(1, '#14120f'); c.fillStyle = g; c.fillRect(0, 0, W, 390);
  c.fillStyle = '#e8dcc0'; c.globalAlpha = .1; c.beginPath(); c.arc(W * .52, 96, 78, 0, 7); c.fill(); c.globalAlpha = .85; c.beginPath(); c.arc(W * .52, 96, 46, 0, 7); c.fill(); c.globalAlpha = 1;
  for (const [y, col, a, s] of [[210, '#24221f', 34, .9], [262, '#1b1917', 26, 1.7]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 390); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y - Math.abs(Math.sin(x / 90 * s + s)) * a - Math.sin(x / 37 * s) * 7 - r() * 2); c.lineTo(W + 8, 390); c.fill(); }
  c.save(); c.translate(W * .52, 262); c.scale(.86, .86); tigerFace(c, true); c.restore();
  const b = RIGS.bamboo.parts.a.ops; for (let i = 0; i < W / 34; i++) { const x = i * 34 + r() * 20, mid = Math.abs(x / W - .52) < .12; c.save(); c.translate(x, 392 + r() * 20 + (mid ? 46 : 0)); const s = 1.1 + r() * .9; c.scale(r() < .5 ? s : -s, mid ? s * .5 : s); c.globalAlpha = .75; drawOps(c, b, 'ink'); c.restore(); }
  const v = c.createLinearGradient(W * .62, 0, W, 0); v.addColorStop(0, 'rgba(12,11,9,0)'); v.addColorStop(1, 'rgba(12,11,9,.75)'); c.fillStyle = v; c.fillRect(0, 0, W, 390); const l = c.createLinearGradient(0, 0, W * .4, 0); l.addColorStop(0, 'rgba(12,11,9,.8)'); l.addColorStop(1, 'rgba(12,11,9,0)'); c.fillStyle = l; c.fillRect(0, 0, W, 390);
}

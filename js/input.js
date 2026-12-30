// 입력: 터치 막대와 단추(여러 손가락), 키보드. 단추 모양은 hud.js가 그리고 여기서는 자리만 본다.
import { APP } from '../data/index.js';
import { view, toRoot } from './view.js';
export const input = { mx: 0, my: 0, held: {}, pressed: [], aim: null, stick: null, enabled: false, lefty: false, size: 1, onpause: null, visible: {} };
const ptr = new Map(), keys = new Set();

// 단추 자리(왼손잡이는 좌우를 뒤집음)
export function buttonLayout() {
  const B = APP.buttons, k = input.size, R = input.lefty ? view.ins.l : view.ins.r, out = {};
  const cx = (B.anchor[0] + Math.max(R, 6) / k) * k, ax = input.lefty ? cx : view.w - cx, ay = view.h - (B.anchor[1] + view.ins.b * .5) * k, m = input.lefty ? -1 : 1;
  out.attack = { x: ax, y: ay, d: B.attack * k };
  const put = (id, o) => { out[id] = { x: ax + o.at[0] * k * m, y: ay + o.at[1] * k, d: o.d * k }; };
  put('dodge', B.dodge); B.skill.forEach((s, i) => put('skill' + i, s)); put('ult', B.ult); return out;
}
function hit(x, y) {
  const L = buttonLayout(); let best = null, bd = 1e9;
  for (const id in L) { if (input.visible[id] === false) continue; const b = L[id], d = Math.hypot(x - b.x, y - b.y) - b.d / 2; if (d < 9 && d < bd) { bd = d; best = id; } } return best;
}
const press = (id) => { if (!input.held[id]) { input.held[id] = true; input.pressed.push({ id, down: true }); } };
const release = (id) => { if (input.held[id]) { input.held[id] = false; input.pressed.push({ id, down: false }); } };

export function bindPad(el) {
  el.addEventListener('pointerdown', (e) => {
    if (!input.enabled) return; e.preventDefault(); const [x, y] = toRoot(e.clientX, e.clientY), id = hit(x, y);
    if (id) { ptr.set(e.pointerId, { id, x, y }); press(id); return; }
    const left = input.lefty ? x > view.w / 2 && x < view.w - APP.edgePx : x < view.w / 2 && x > APP.edgePx;
    if (left && !input.stick) { input.stick = { x, y, cx: x, cy: y }; ptr.set(e.pointerId, { stick: true }); }
  });
  const move = (e) => {
    const p = ptr.get(e.pointerId); if (!p) return; const [x, y] = toRoot(e.clientX, e.clientY);
    if (p.stick) {
      const s = input.stick, R = APP.stick.radius; let dx = x - s.x, dy = y - s.y; const d = Math.hypot(dx, dy);
      if (d > R * 1.5) { s.x += dx * (1 - R * 1.5 / d); s.y += dy * (1 - R * 1.5 / d); dx = x - s.x; dy = y - s.y; } // 멀리 끌면 막대가 따라온다
      const n = Math.hypot(dx, dy), v = Math.min(1, n / R); s.cx = s.x + (n ? dx / n : 0) * v * R; s.cy = s.y + (n ? dy / n : 0) * v * R;
      if (v < APP.stick.dead) input.mx = input.my = 0; else { input.mx = dx / n * Math.min(1, v * 1.25); input.my = dy / n * Math.min(1, v * 1.25); }
    } else if (p.id === 'attack') { const dx = x - p.x, dy = y - p.y; input.aim = Math.hypot(dx, dy) > 30 ? Math.atan2(dy, dx) : null; }
  };
  const up = (e) => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.stick) { input.stick = null; input.mx = input.my = 0; } else { release(p.id); if (p.id === 'attack') input.aim = null; } };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
const KEY = { KeyJ: 'attack', Space: 'attack', KeyK: 'dodge', ShiftLeft: 'dodge', KeyU: 'skill0', KeyI: 'skill1', KeyO: 'skill2', KeyL: 'ult' };
function axis() { const h = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0; const x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'), y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'), n = Math.hypot(x, y) || 1; input.mx = x / n; input.my = y / n; }
addEventListener('keydown', (e) => {
  if (e.target.matches?.('textarea,input')) return; if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) input.onpause?.(); return; }
  if (!input.enabled) return; if (KEY[e.code]) { e.preventDefault(); if (!e.repeat) press(KEY[e.code]); } else if (/^(Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); keys.add(e.code); axis(); }
});
addEventListener('keyup', (e) => { if (KEY[e.code]) release(KEY[e.code]); if (keys.delete(e.code)) axis(); });
export function clearInput() { ptr.clear(); keys.clear(); input.held = {}; input.pressed.length = 0; input.stick = null; input.mx = input.my = 0; input.aim = null; }
addEventListener('blur', clearInput);

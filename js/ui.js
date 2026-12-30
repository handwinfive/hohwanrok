// 메뉴 부품: 단추, 켜고 끄기, 고르기, 슬라이더, 끌어서 넘기기. 화면이 90도 돌아가 있어도 같은 방식으로 동작한다.
import { toRoot, view } from './view.js';
import { sfx } from './audio.js';
export function h(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const k in props) { const v = props[k]; if (k === 'on') e.addEventListener('click', (ev) => { sfx('ui'); v(ev); }); else if (k === 'cls') e.className = v; else if (k in e && k !== 'style') e[k] = v; else e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c); return e; }
export const btn = (t, on, cls = '') => h('button', { type: 'button', cls: 'b ' + cls, on }, t);
export function toggle(label, get, put) { const e = h('button', { type: 'button', cls: 'b tg', on: () => { put(!get()); r(); } }, h('span', {}, label), h('i')); const r = () => { e.classList.toggle('on', !!get()); e.lastChild.textContent = get() ? '켬' : '끔'; }; r(); return e; }
export function chips(opts, get, put, label) { const row = h('div', { cls: 'chips' }), r = () => [...row.children].forEach((c) => c.classList.toggle('on', c.v === get())); for (const [v, t] of opts) { const c = btn(t, () => { put(v); r(); }, 'chip'); c.v = v; row.append(c); } r(); return label ? h('div', { cls: 'field' }, h('label', {}, label), row) : row; }
export function slider(label, min, max, step, unit, get, put) {
  const fill = h('div', { cls: 'sf' }), knob = h('div', { cls: 'sk' }), bar = h('div', { cls: 'sb' }, fill, knob), val = h('span', { cls: 'sv' }); const show = () => { const v = get(), k = (v - min) / (max - min); fill.style.width = knob.style.left = Math.max(0, Math.min(1, k)) * 100 + '%'; val.textContent = v + unit; };
  const local = (e) => { const [x] = toRoot(e.clientX, e.clientY); let l = 0, n = bar; const b = bar.getBoundingClientRect(); l = view.rot ? b.top : b.left; const w = view.rot ? b.height : b.width; return Math.max(0, Math.min(1, (x - l) / w)); };
  const at = (e) => { const v = min + Math.round(local(e) * (max - min) / step) * step; put(+v.toFixed(2)); show(); }; let id = null;
  bar.addEventListener('pointerdown', (e) => { id = e.pointerId; e.stopPropagation(); try { bar.setPointerCapture(id); } catch { /* 무시 */ } at(e); }); bar.addEventListener('pointermove', (e) => { if (e.pointerId === id) at(e); }); for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => { id = null; });
  show(); const e = h('div', { cls: 'sl' }, h('label', {}, label), bar, val); e.refresh = show; return e;
}
export function scroller(...kids) { // 끌어서 넘기기
  const e = h('div', { cls: 'scroll' }, ...kids); let id = null, y = 0, v = 0, moved = 0, raf = 0; const Y = (ev) => toRoot(ev.clientX, ev.clientY)[1];
  e.addEventListener('pointerdown', (ev) => { if (ev.target.closest('textarea')) return; id = ev.pointerId; y = Y(ev); v = moved = 0; cancelAnimationFrame(raf); });
  e.addEventListener('pointermove', (ev) => { if (ev.pointerId !== id) return; const n = Y(ev), d = n - y; y = n; moved += Math.abs(d); v = v * .6 + d * .4; e.scrollTop -= d; });
  const end = (ev) => { if (ev.pointerId !== id) return; id = null; const f = () => { v *= .94; e.scrollTop -= v; if (Math.abs(v) > .4) raf = requestAnimationFrame(f); }; f(); }; e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end); e.addEventListener('pointerleave', end);
  e.addEventListener('click', (ev) => { if (moved > 12) { ev.stopPropagation(); ev.preventDefault(); } }, true); return e;
}
// 겹쳐 뜨는 창들. 뒤로 가기는 맨 위 창부터 닫는다
export const layers = []; let host = null;
export function setHost(e) { host = e; }
export function open(node, { onclose, cls = '' } = {}) { const w = h('div', { cls: 'layer ' + cls }, node), L = { w, close() { const i = layers.indexOf(L); if (i < 0) return; layers.splice(i, 1); w.remove(); onclose?.(); } }; host.append(w); layers.push(L); return L; }
export function closeTop() { const L = layers[layers.length - 1]; if (!L) return false; L.close(); return true; }
export function toast(t, ms = 2600) { host.querySelector('.toast')?.remove(); const e = h('div', { cls: 'toast' }, t); host.append(e); setTimeout(() => e.remove(), ms); }
export async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch { try { const a = h('textarea', { value: t }); host.append(a); a.select(); const r = document.execCommand('copy'); a.remove(); return r; } catch { return false; } } }

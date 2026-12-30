// 싸움 화면 위의 글자와 단추(DOM). 값이 바뀔 때만 고친다.
import { input, buttonLayout } from './input.js';
import { view } from './view.js';
const el = (cls, par, txt) => { const e = document.createElement('div'); e.className = cls; if (txt !== undefined) e.textContent = txt; par.appendChild(e); return e; };
const memo = new WeakMap(), set = (e, k, v) => { let m = memo.get(e); if (!m) memo.set(e, m = {}); if (m[k] === v) return; m[k] = v; if (k === 'text') e.textContent = v; else if (k[0] === '.') e.classList.toggle(k.slice(1), v); else e.style.setProperty(k, v); };
export class Hud {
  constructor(root) {
    this.root = root; const s = this.stat = el('stat', root); this.name = el('who', s); this.hp = el('bar hp', s); this.hpF = el('fill', this.hp); this.hpT = el('txt', this.hp); this.res = el('bar res', s); this.resF = el('fill', this.res); this.resT = el('txt', this.res); this.pips = el('pips', s);
    this.combo = el('combo', root); this.comboN = el('n', this.combo); this.comboL = el('l', this.combo, '연속'); this.banner = el('banner', root); this.stick = el('stick', root); this.knob = el('knob', this.stick); this.btn = {};
    for (const id of ['attack', 'dodge', 'skill0', 'skill1', 'skill2', 'ult']) { const b = el('btn ' + id, root), cd = el('cd', b), t = el('t', b), n = el('num', b); this.btn[id] = { b, cd, t, n }; }
  }
  setClass(c) {
    this.cls = c; set(this.name, 'text', `${c.job} ${c.name}`); const two = (s) => s.length > 3 ? s.replace(' ', '\n').replace(/^(\S{2})(\S{2})$/, '$1\n$2') : s; set(this.btn.attack.t, 'text', c.attack.kind === 'draw' ? '활' : '베기'); set(this.btn.dodge.t, 'text', c.dodge.label); c.skills.forEach((s, i) => set(this.btn['skill' + i].t, 'text', two(s.label))); set(this.btn.ult.t, 'text', c.ult.short || two(c.ult.label));
    const pip = c.resource.kind === 'pips'; this.res.hidden = pip; this.pips.hidden = !pip; this.pips.textContent = ''; this.pip = []; if (pip) { el('lab', this.pips, c.resource.name); for (let i = 0; i < c.resource.max; i++) this.pip.push(el('pip', this.pips)); } this.place();
  }
  place() { const L = buttonLayout(); for (const id in L) { const b = this.btn[id].b.style, q = L[id]; b.width = b.height = q.d + 'px'; b.left = q.x - q.d / 2 + 'px'; b.top = q.y - q.d / 2 + 'px'; } this.root.classList.toggle('lefty', input.lefty); }
  say(t, cls = '') { this.banner.textContent = t; this.banner.className = 'banner ' + cls; void this.banner.offsetWidth; this.banner.classList.add('on'); }
  update(w) {
    const p = w.p, c = p.cls; set(this.hpF, 'transform', `scaleX(${(p.hp / p.maxHp).toFixed(3)})`); set(this.hpT, 'text', `체력 ${p.hp}/${p.maxHp}`);
    if (c.resource.kind === 'bar') { set(this.resF, 'transform', `scaleX(${(p.res / c.resource.max).toFixed(3)})`); set(this.resT, 'text', `${c.resource.name} ${Math.round(p.res)}`); } else this.pip.forEach((e, i) => set(e, '.on', i < p.res));
    const n = w.stat.combo; set(this.combo, 'opacity', n >= 3 ? '1' : '0'); if (n >= 3) { set(this.comboN, 'text', String(n)); set(this.combo, '--k', String(1 + w.stat.level * .18)); }
    const cd = (id, left, max) => { const b = this.btn[id], r = left > 0 ? left / max : 0; set(b.cd, 'transform', `scaleY(${r.toFixed(2)})`); set(b.n, 'text', left > 0 ? (left / 1000).toFixed(left > 950 ? 0 : 1) : ''); set(b.b, '.wait', left > 0); };
    cd('dodge', p.cd.dodge, c.dodge.cd); c.skills.forEach((s, i) => { cd('skill' + i, p.cd['skill' + i], s.cd); set(this.btn['skill' + i].b, '.power', !!(s.empower && p.res >= s.empower.cost) || !!(s.spendAll && p.res >= 1)); }); const u = p.ult >= 100; input.visible.ult = u; set(this.btn.ult.b, 'display', u ? 'flex' : 'none');
    for (const id in this.btn) set(this.btn[id].b, '.down', !!input.held[id]); const s = input.stick; set(this.stick, 'display', s ? 'block' : 'none'); if (s) { this.stick.style.transform = `translate(${s.x}px,${s.y}px)`; this.knob.style.transform = `translate(${s.cx - s.x}px,${s.cy - s.y}px)`; }
  }
}

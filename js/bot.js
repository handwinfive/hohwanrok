// 자동 조종: 성능 시험과 자동 점검에서 두 엄지를 대신한다
import { APP } from '../data/index.js';
export class Bot {
  constructor(seed = 1) { this.inp = { mx: 0, my: 0, held: {}, pressed: [], aim: null }; this.t = 0; this.n = seed; }
  tap(id) { this.inp.pressed.push({ id, down: true }, { id, down: false }); }
  update(w, dt) {
    const I = this.inp, p = w.p; this.t += dt; let f = null, b = 1e9; for (const e of w.foes) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < b) { b = d; f = e; } } if (!f) { I.mx = I.my = 0; I.aim = null; if (I.held.attack) { I.held.attack = false; I.pressed.push({ id: 'attack', down: false }); } return I; }
    const a = Math.atan2(f.y - p.y, f.x - p.x), bow = p.cls.attack.kind === 'draw', want = bow ? 170 : 62, k = b > want ? 1 : bow && b < 110 ? -1 : 0, side = Math.sin(this.t / 900) * .5; I.aim = a; I.mx = Math.cos(a + (k < 0 ? side : 0)) * k; I.my = Math.sin(a + (k < 0 ? side : 0)) * k;
    if (bow) { const d = p.act?.kind === 'draw'; if (!d && !p.act) { if (!I.held.attack) { I.held.attack = true; I.pressed.push({ id: 'attack', down: true }); } } else if (d && p.act.t >= p.cls.attack.fullMs + 20) { I.held.attack = false; I.pressed.push({ id: 'attack', down: false }); } }
    else I.held.attack = b < 130;
    if (Math.floor(this.t / 400) !== Math.floor((this.t - dt) / 400)) { const i = ++this.n % 6; if (i < 3 && p.cd['skill' + i] <= 0 && b < 260) this.tap('skill' + i); else if (i === 3) this.tap('dodge'); else if (p.ult >= 100) this.tap('ult'); }
    return I;
  }
}
// 화면 없이 빠르게 돌리기
export function simulate(w, bot, ms, each) { for (let t = 0; t < ms; t += APP.stepMs) { const I = bot.update(w, APP.stepMs); w.advance(APP.stepMs, I); each?.(t); } }

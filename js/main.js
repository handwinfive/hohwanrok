import { APP, FEEL, FEEL_FIELDS, TIER_ORDER, CLASSES, CLASS_ORDER, ENEMIES, LAB_MIX, STAGES, RULES } from '../data/index.js';
import { view, layout } from './view.js';
import { bakeAll } from './ink.js';
import { Render2D } from './render2d.js';
import { Scene } from './scene.js';
import { World } from './world.js';
import { Hud } from './hud.js';
import { Bot } from './bot.js';
import { input, bindPad, clearInput } from './input.js';
import { audio, sfx, unlockAudio, setVolume, suspendAudio } from './audio.js';
import { store, loadAll, save, askPersist, exportCode, importCode } from './save.js';
import { h, btn, toggle, chips, slider, scroller, open, closeTop, layers, setHost, toast, copy } from './ui.js';
import * as dev from './device.js';
import { paintTitle } from './titleart.js';

const $ = (id) => document.getElementById(id), canvas = $('view'), hudEl = $('hud'), pad = $('pad'), ui = $('ui');
const DEF = { sound: true, volume: 100, shake: 100, flash: 100, vib: 100, lefty: false, size: 100, fps: true, freeze: true, slow: false, feel: null, ai: 'attack', immortal: false, godmode: false };
let S = { ...DEF }, feel = structuredClone(FEEL), world = null, scene = null, hud = null, art = null, bakedRes = 0, mode = 'title', paused = false, last = 0, saveT = 0, bench = null, offState = { state: 'work' }, topBar = null, fpsEl = null, titleEl = null, panel = null, tierLock = null;
const R = new Render2D(canvas); let step = 0;

// ---- 해상도: 최대 2배, 느리면 한 칸씩 낮춘다 ----
function applyScale() {
  const dpr = Math.min(window.devicePixelRatio || 1, APP.maxScale, APP.scaleSteps[step]), k = view.scale * dpr; R.resize(Math.round(view.w * dpr), Math.round(view.h * dpr), k); R.dpr = dpr;
  const want = Math.max(1.25, Math.min(3, view.scale * Math.min(window.devicePixelRatio || 1, APP.maxScale))); if (!art || Math.abs(want - bakedRes) / bakedRes > .3) { bakedRes = want; art = bakeAll(want, STAGES.lab); if (scene) scene.art = art; }
  titleDirty = true;
}
let titleDirty = true;
view.onresize = () => { applyScale(); hud?.place(); };
const meter = { iv: [], cpu: [], n: 0, slowRuns: 0, base: 0, tries: 0, done: false, shown: 0 };
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
function measure(iv, cpu) {
  if (iv > 250) return; meter.iv.push(iv); meter.cpu.push(cpu); if (meter.iv.length > 180) { meter.iv.shift(); meter.cpu.shift(); } if (bench) { bench.iv.push(iv); bench.cpu.push(cpu); }
  if (++meter.n % 90 === 0 && !meter.done && meter.iv.length >= 90) { // 1.5초마다 살핀다
    const m = pct(meter.iv.slice(-90), .7); if (m > 20) { if (++meter.slowRuns >= 2) { meter.slowRuns = 0; if (!meter.base) meter.base = m; if (step < APP.scaleSteps.length - 1 && Math.min(devicePixelRatio, APP.maxScale) > APP.scaleSteps[step + 1]) { step++; meter.tries++; applyScale(); } else meter.done = true; if (meter.tries >= 2 && m > meter.base * .92) { step = 0; meter.done = true; meter.capped = true; applyScale(); } } } else meter.slowRuns = 0; // 낮춰도 그대로면 기기가 초당 횟수를 묶은 것이므로 되돌린다
  }
  if (S.fps && fpsEl && performance.now() - meter.shown > 400) { meter.shown = performance.now(); const v = pct(meter.iv, .95); fpsEl.textContent = `간격 ${pct(meter.iv, .5).toFixed(1)}ms · 95% ${v.toFixed(1)}ms\n계산 ${pct(meter.cpu, .95).toFixed(1)}ms · 적 ${world.foes.length} · ${R.dpr.toFixed(1)}배`; }
}

// ---- 되풀이 ----
function frame(now) {
  requestAnimationFrame(frame); const iv = now - last; last = now; if (mode === 'title') { if (titleDirty) { titleDirty = false; paintTitle(canvas, art); } return; } if (!world) return;
  const t0 = performance.now(); if (!paused) {
    let I = input; if (bench) { I = bench.bot.update(world, Math.min(iv, 50)); benchStep(now); }
    world.advance(iv, I); if (!world) return; if ((saveT += iv) > APP.autosaveMs) { saveT = 0; saveRun(); }
    for (const e of world.events.splice(0)) onEvent(e); hud.update(world);
  }
  scene.draw(world, view, paused ? 1 : world.acc / APP.stepMs); if (!paused) measure(iv, performance.now() - t0);
}
function onEvent(e) {
  if (e.startsWith('combo')) hud.say(`${e.slice(5)} 연속!`, 'gold'); else if (e === 'burst') hud.say('한 번에 휩쓸다', 'sm'); else if (e === 'dead') hud.say('쓰러졌다. 곧 다시 일어선다', 'sm'); else if (e === 'perfect') hud.say('꿰뚫다', 'sm gold');
}

// ---- 설정과 저장 ----
function applySettings() {
  audio.on = S.sound; setVolume(S.volume / 100); input.lefty = S.lefty; input.size = S.size / 100; if (world) { world.j.shakeMul = S.shake / 100; world.j.flashMul = S.flash / 100; world.j.freezeOn = S.freeze; world.j.speed = S.slow ? .25 : 1; Object.assign(world.opt, { ai: S.ai, immortal: S.immortal, godmode: S.godmode, tier: tierLock }); } hud?.place(); if (fpsEl) fpsEl.hidden = !S.fps;
}
function loadState() { S = { ...DEF, ...store.set }; feel = structuredClone(FEEL); if (S.feel) for (const t in S.feel) if (feel[t]) Object.assign(feel[t], S.feel[t]); }
function saveSet() { store.set = S; save('set'); }
const put = (k) => (v) => { S[k] = v; applySettings(); saveSet(); };
function saveRun() { if (!world || bench) return; const p = world.p, s = world.stat; store.run = { place: 'lab', cls: world.clsId, hp: p.hp, res: p.res, ult: Math.round(p.ult), stat: { kills: s.kills, best: s.best, time: Math.round(s.time), deaths: s.deaths } }; store.perm.best = Math.max(store.perm.best || 0, s.best); save('run', 'perm'); }

// ---- 화면 바꾸기 ----
function setPaused(v) { paused = v; input.enabled = !v && mode === 'lab'; if (v) clearInput(); else last = performance.now(); pad.classList.toggle('off', v || mode !== 'lab'); }
function startLab(cls, resume) {
  while (closeTop()); titleEl?.remove(); titleEl = null; mode = 'lab'; tierLock = null;
  world = new World({ stage: 'lab', cls, feel, out: { sfx, vib: (p) => dev.vibrate(p, S.vib / 100) } }); if (resume) { const r = store.run; Object.assign(world.p, { hp: r.hp || 100, res: r.res || 0, ult: r.ult || 0 }); Object.assign(world.stat, r.stat); }
  scene = scene || new Scene(R, art); scene.art = art; hud = hud || new Hud(hudEl); hud.setClass(world.p.cls); hudEl.classList.remove('off');
  const x = world.p.x, y = world.p.y; world.spawn('dog', x + 190, y - 40); world.spawn('dokkaebi', x + 230, y + 50); world.spawn('boar', x - 250, y - 20);
  topBar = h('div', { cls: 'top' }, btn('값 조절', togglePanel), btn('멈춤', () => pause())); fpsEl = h('div', { cls: 'fps' }); ui.prepend(topBar, fpsEl); applySettings(); setPaused(false); saveT = 0; saveRun(); dev.goFull(); dev.keepAwake(true); askPersist();
}
function toTitle() { if (bench) endBench(true); saveRun(); while (closeTop()); topBar?.remove(); fpsEl?.remove(); topBar = fpsEl = null; panel = null; mode = 'title'; world = null; hudEl.classList.add('off'); setPaused(false); dev.keepAwake(false); titleDirty = true; showTitle(); }
function pause() {
  if (mode !== 'lab' || paused) return; if (bench) endBench(true); setPaused(true); saveRun(); const L = open(h('div', { cls: 'card narrow' }, h('h2', {}, '잠시 멈춤'), btn('계속하기', () => L.close(), 'main'), h('div', { cls: 'row' }, btn('직업 바꾸기', () => pickClass((c) => { world.setClass(c); hud.setClass(world.p.cls); applySettings(); L.close(); })), btn('설정', openSettings)), h('div', { cls: 'row' }, btn('저장 코드', openSave), btn('제목으로', toTitle))), { onclose: () => { if (mode === 'lab') { setPaused(false); unlockAudio(); } } });
}
function onBack() { if (closeTop()) return true; if (mode === 'lab') { pause(); return true; } return false; } // 제목에서 창이 없을 때만 나갈 수 있다
input.onpause = () => { if (mode === 'lab' && !layers.length) pause(); else closeTop(); };

function offline() { const t = { ready: '오프라인 준비 완료', work: offState.total ? `오프라인 준비 중 ${offState.n}/${offState.total}` : '오프라인 준비 중', update: '새 판을 모두 받았습니다', none: offState.msg, fail: `오프라인 준비 실패: ${offState.msg}` }; return h('div', { cls: 'offs ' + (offState.state === 'update' ? 'ready' : offState.state) }, t[offState.state]); }
function showTitle() {
  titleEl?.remove(); const r = store.run, note = [];
  if (dev.inSamsungInternet()) note.push(h('div', { cls: 'note' }, h('b', {}, '삼성 인터넷에서는 설치가 막힐 수 있습니다. '), 'Chrome으로 열어 설치해 주세요.'), btn('Chrome으로 열기', () => { location.href = dev.chromeIntent(); }));
  else if (dev.homeScreenOnly()) note.push(h('div', { cls: 'note' }, h('b', {}, '홈 화면에 설치: '), '공유 단추를 누르고 “홈 화면에 추가”를 고르세요. 설치한 아이콘으로 한 번 더 열어 “오프라인 준비 완료”를 확인하세요.'));
  else if (dev.install.prompt) note.push(h('div', { cls: 'note' }, '설치한 아이콘으로 한 번 더 열어 “오프라인 준비 완료”를 확인하세요.'), btn('휴대폰에 설치', async () => { try { await dev.install.prompt?.prompt(); } catch { /* 닫음 */ } }));
  titleEl = h('div', { cls: 'title' }, h('div', { cls: 'lt' }, h('div', {}, h('h1', { cls: 'serif' }, '호환록'), h('div', { cls: 'sub' }, '범이 부르면 돌아보지 마라')), h('div', { cls: 'row', style: 'flex-direction:column;align-items:flex-start' }, ...note, offline(), offState.state === 'update' ? btn('새 판으로 바꾸기', () => offState.apply()) : null)),
    h('div', { cls: 'rt' }, r ? btn(`이어하기 (${CLASSES[r.cls]?.name || '차돌'})`, () => startLab(CLASSES[r.cls] ? r.cls : 'woldo', true), 'main') : null, btn('타격 시험장', () => pickClass((c) => startLab(c)), r ? '' : 'main'), h('button', { type: 'button', cls: 'b', disabled: true }, '새 사냥 (다음 단계)'), btn('설정', openSettings), btn('저장 코드', openSave)));
  ui.prepend(titleEl);
}
function pickClass(done) { const L = open(h('div', { cls: 'card' }, h('div', { cls: 'hd' }, h('h2', {}, '누구로 나설까'), btn('닫기', () => L.close())), h('div', { cls: 'pick' }, CLASS_ORDER.map((id) => { const c = CLASSES[id]; return h('button', { type: 'button', cls: 'b cls', on: () => { L.close(); done(id); } }, h('strong', {}, `${c.job} ${c.name}`), h('span', {}, c.blurb), h('span', {}, c.skills.map((s) => s.label).join(' · '))); })))); }
const P3 = [[0, '0%'], [50, '50%'], [100, '100%']];
function openSettings() {
  const L = open(h('div', { cls: 'card' }, h('div', { cls: 'hd' }, h('h2', {}, '설정'), btn('닫기', () => L.close())), scroller(slider('소리 크기', 0, 100, 10, '%', () => S.volume, put('volume')), h('div', { cls: 'grid' }, chips(P3, () => S.shake, put('shake'), '화면 흔들림'), chips(P3, () => S.flash, put('flash'), '번쩍임'), dev.canVibrate() ? chips(P3, () => S.vib, (v) => { put('vib')(v); dev.vibrate([20], v / 100); }, '진동') : null, chips([[90, '작게'], [100, '보통'], [115, '크게']], () => S.size, put('size'), '단추 크기'), chips([[false, '오른손 공격'], [true, '왼손 공격']], () => S.lefty, put('lefty'), '좌우 바꾸기')),
    h('p', {}, 'PC 시험용 키: 이동 WASD, 공격 J, 회피 K, 기술 U I O, 궁극기 L, 멈춤 Esc'))));
}
function openSave() {
  const out = h('textarea', { readOnly: true, value: exportCode() }), inp = h('textarea', { placeholder: '여기에 저장 코드를 붙여 넣으세요' }); for (const t of [out, inp]) { t.setAttribute('autocapitalize', 'off'); t.setAttribute('autocorrect', 'off'); t.spellcheck = false; }
  const L = open(h('div', { cls: 'card' }, h('div', { cls: 'hd' }, h('h2', {}, '저장 코드'), btn('닫기', () => L.close())), scroller(h('p', {}, '이 코드를 메모해 두면 백업이 되고, 다른 휴대폰에서 가져올 수 있습니다.'), out, btn('코드 복사', async () => { if (await copy(out.value)) toast('복사했습니다'); else { out.focus(); out.select(); toast('코드를 길게 눌러 복사해 주세요'); } }), h('p', {}, '가져오면 이 휴대폰의 저장이 코드의 내용으로 바뀝니다.'), inp, btn('이 코드로 바꾸기', async () => { try { await importCode(inp.value); loadState(); applySettings(); toast('가져왔습니다'); if (mode === 'lab') { world = null; mode = 'title'; while (closeTop()); topBar?.remove(); fpsEl?.remove(); hudEl.classList.add('off'); titleDirty = true; } else L.close(); showTitle(); } catch (e) { toast(e.message?.match(/[가-힣]/) ? e.message : '읽을 수 없는 코드입니다. 다시 복사해 주세요.', 3600); } }, 'warn'))));
}

// ---- 타격 시험장 ----
const mix = () => { let r = Math.random() * LAB_MIX.reduce((s, m) => s + m[1], 0); for (const [k, n] of LAB_MIX) if ((r -= n) < 0) return k; return LAB_MIX[0][0]; };
const fill = (n) => { while (world.foes.length < n) if (!world.spawn(mix())) break; };
let tab = 'call', tier = 'strong';
function togglePanel() {
  if (panel) { panel.close(); return; } const body = h('div', { style: 'display:contents' }), tabs = h('div', { cls: 'tabs' }); const show = () => { [...tabs.children].forEach((b) => b.classList.toggle('on', b.k === tab)); body.replaceChildren(TABS[tab](show)); };
  for (const [k, t] of [['call', '부르기'], ['vals', '타격 값'], ['sw', '켜고 끄기']]) { const b = btn(t, () => { tab = k; show(); }); b.k = k; tabs.append(b); } tabs.append(btn('닫기', () => panel.close())); show(); panel = open(h('div', { cls: 'card' }, tabs, body), { cls: 'side', onclose: () => { panel = null; hudEl.querySelector('.stat').hidden = false; view.shift = 0; fpsEl?.classList.remove('low'); } });
  const pw = panel.w.firstChild.offsetWidth / view.scale / 2; view.shift = S.lefty ? -pw : pw; // 조절판에 가리지 않는 쪽 가운데로 주인공을 옮긴다
  if (!S.lefty) { hudEl.querySelector('.stat').hidden = true; fpsEl.classList.add('low'); }
}
const TABS = {
  call: () => scroller(h('div', { cls: 'grid' }, Object.entries(ENEMIES).map(([k, e]) => btn(`${e.name} (${e.weightName})`, () => world.spawn(k) || toast('한 번에 60마리까지입니다')))), h('div', { cls: 'grid' }, btn('60마리 채우기', () => fill(RULES.maxEnemies), 'main'), btn('모두 지우기', () => { world.foes.length = 0; })), btn('짚범 (약점과 막타 시험용)', () => { if (world.foes.length >= RULES.maxEnemies) world.foes.pop(); if (!world.foes.some((f) => f.type === 'strawtiger')) world.spawn('strawtiger', Math.min(world.stage.w - 150, world.p.x + 170), world.p.y); }),
    chips([['still', '가만히'], ['walk', '다가오기만'], ['attack', '공격도 함']], () => S.ai, put('ai'), '적의 움직임'), h('div', { cls: 'grid' }, toggle('적 안 죽음', () => S.immortal, put('immortal')), toggle('나 안 죽음', () => S.godmode, put('godmode'))), h('div', { cls: 'grid' }, btn('궁극기 채우기', () => { world.p.ult = 100; }), btn('직업 바꾸기', () => pickClass((c) => { world.setClass(c); hud.setClass(world.p.cls); }))), btn('성능 시험 20초 (60마리, 파편 220개)', startBench, 'main'), h('p', {}, '성능 시험은 저절로 싸웁니다. 끝나면 결과가 나옵니다.')),
  vals: (again) => {
    const T = feel[tier], keep = () => { S.feel = {}; for (const t of TIER_ORDER) { const d = {}; for (const [k] of FEEL_FIELDS) if (feel[t][k] !== undefined && JSON.stringify(feel[t][k]) !== JSON.stringify(FEEL[t][k])) d[k] = feel[t][k]; if (Object.keys(d).length) S.feel[t] = d; } }; const rows = FEEL_FIELDS.filter(([k]) => T[k] !== undefined && !(k === 'vib' && tier === 'boss')).map(([k, n, a, b, s, u]) => slider(n, a, b, s, u, () => k === 'vib' ? T.vib[0] || 0 : T[k], (v) => { T[k] = k === 'vib' ? (v ? [v] : []) : v; keep(); }));
    return scroller(chips(TIER_ORDER.map((t) => [t, FEEL[t].name]), () => tier, (t) => { tier = t; if (tierLock) { tierLock = t; applySettings(); } again(); }), toggle('모든 타격을 이 무게로', () => !!tierLock, (v) => { tierLock = v ? tier : null; applySettings(); }), rows, h('div', { cls: 'grid' }, btn('값 저장', () => { keep(); saveSet(); toast('값을 저장했습니다'); }, 'main'), btn('처음 값으로', () => { for (const t of TIER_ORDER) Object.assign(feel[t], structuredClone(FEEL[t])); S.feel = null; saveSet(); again(); })), btn('값 내보내기', () => exportText('타격 값', JSON.stringify({ 이름: '호환록 타격 값', 판: APP.stage, 값: feel }, null, 1))), h('p', {}, `준비, 타격, 회수에는 직업 배율(${CLASS_ORDER.map((c) => `${CLASSES[c].name} ${CLASSES[c].tempo}`).join(', ')})이, 밀림에는 적 무게 배율이 더 곱해집니다.`));
  },
  sw: () => scroller(toggle('전체 멈춤과 느린 화면', () => S.freeze, put('freeze')), toggle('소리', () => S.sound, put('sound')), dev.canVibrate() ? toggle('진동', () => S.vib > 0, (v) => put('vib')(v ? 100 : 0)) : h('p', {}, '이 기기에는 진동 기능이 없습니다.'), toggle('흔들림', () => S.shake > 0, (v) => put('shake')(v ? 100 : 0)), toggle('번쩍임', () => S.flash > 0, (v) => put('flash')(v ? 100 : 0)), toggle('0.25배속', () => S.slow, put('slow')), toggle('프레임 시간 표시', () => S.fps, put('fps'))),
};
function exportText(title, text) { const t = h('textarea', { readOnly: true, value: text, style: 'height:150px' }), L = open(h('div', { cls: 'card' }, h('div', { cls: 'hd' }, h('h2', {}, title), btn('닫기', () => L.close())), t, btn('복사', async () => toast(await copy(text) ? '복사했습니다' : '글을 길게 눌러 복사해 주세요'), 'main'))); }

// ---- 성능 시험 ----
function startBench() {
  panel?.close(); world.foes.length = 0; world.opt.godmode = true; world.opt.ai = 'attack'; world.j.speed = 1; world.j.freezeOn = true; world.j.allLog = []; world.p.hp = world.p.maxHp; fill(60); step = 0; Object.assign(meter, { iv: [], cpu: [], n: 0, slowRuns: 0, base: 0, tries: 0, done: false, capped: false }); applyScale(); input.enabled = false; clearInput(); bench = { bot: new Bot(), at: performance.now(), iv: [], cpu: [], ms: 20000, warm: 1000 }; hud.say('성능 시험 시작', 'sm');
}
function benchStep(now) {
  fill(60); const p = world.p; let live = 0; for (const q of world.parts) if (q.life > 0) live++; if (live < RULES.maxParticles) world.burstParts(p.x + (Math.random() - .5) * 500, p.y + (Math.random() - .5) * 260, null, Math.min(24, RULES.maxParticles - live), 'ink', 150); if (now - bench.at < bench.warm) { bench.iv.length = bench.cpu.length = 0; } if (now - bench.at > bench.ms) endBench(false);
}
function endBench(cancel) {
  const b = bench; bench = null; const L0 = world.j.allLog || []; world.j.allLog = null; input.enabled = true; applySettings(); if (cancel) return; world.foes.length = 0; let worst = 0; for (const e of L0) { let s = 0; for (const q of L0) s += Math.max(0, Math.min(q.end, e.end) - Math.max(q.at, e.end - 1000)); worst = Math.max(worst, s); }
  const hz = Math.round(1000 / pct(b.iv, .5)), r = { 날짜: new Date().toLocaleString('ko-KR'), '화면 간격 95%': pct(b.iv, .95).toFixed(1) + 'ms', '화면 간격 가운데값': `${pct(b.iv, .5).toFixed(1)}ms (초당 약 ${hz}번)`, '가장 긴 간격': Math.max(...b.iv).toFixed(1) + 'ms', '계산과 그리기 95%': pct(b.cpu, .95).toFixed(1) + 'ms', '17ms 넘은 비율': (b.iv.filter((v) => v > 17).length / b.iv.length * 100).toFixed(1) + '%', '해상도 배율': `${R.dpr.toFixed(1)}배${step ? ' (자동으로 낮춤)' : ''}`, '화면 크기': `${Math.round(view.w)}×${Math.round(view.h)}`, '1초 안 전체 멈춤 최대': Math.round(worst) + 'ms' }; store.perm.bench = r; save('perm');
  const L = open(h('div', { cls: 'card' }, h('div', { cls: 'hd' }, h('h2', {}, '성능 시험 결과'), btn('닫기', () => L.close())), scroller(h('table', {}, Object.entries(r).slice(1).map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))), h('p', {}, meter.capped || hz <= 32 ? '기기가 초당 30번으로 묶은 것 같습니다. 저전력 모드를 끄고 다시 해 보세요.' : '화면 간격 95%가 17ms 안팎이면 목표에 맞습니다.')), btn('결과 복사', async () => toast(await copy(Object.entries(r).map(([k, v]) => `${k}: ${v}`).join('\n')) ? '복사했습니다' : '복사하지 못했습니다'), 'main')), { onclose: () => { if (mode === 'lab') setPaused(false); } }); setPaused(true);
}

// ---- 시작 ----
for (const t of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => { if (!e.target.closest?.('textarea')) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('textarea')) e.preventDefault(); }, { passive: false }); addEventListener('wheel', (e) => { const s = e.target.closest?.('.scroll'); if (s) s.scrollTop += e.deltaY; else if (e.ctrlKey) e.preventDefault(); }, { passive: false });
for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, unlockAudio, true);
const away = () => { if (mode === 'lab') { saveRun(); pause(); } suspendAudio(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else { layout(); last = performance.now(); if (audio.state() !== 'none') unlockAudio(); if (mode === 'lab') dev.keepAwake(true); } }); addEventListener('pagehide', away);
dev.trapBack(onBack); dev.install.onchange = () => { if (mode === 'title') showTitle(); };

(async () => {
  setHost(ui); hudEl.classList.add('off'); layout(); bindPad(pad); setPaused(false); await loadAll(); loadState(); applySettings(); showTitle(); requestAnimationFrame((t) => { last = t; frame(t); }); dev.offline((s) => { offState = s; if (mode === 'title') showTitle(); else if (s.state === 'ready') toast('오프라인 준비 완료'); });
  if (new URLSearchParams(location.search).has('test')) window.__t = { get w() { return world; }, get paused() { return paused; }, get S() { return S; }, view, input, store, save, exportCode, importCode, meter, R, startLab, startBench, get bench() { return bench; }, layers, feel, fill, get hud() { return hud; }, tickHud: () => hud.update(world) }; // 자동 점검용
})();

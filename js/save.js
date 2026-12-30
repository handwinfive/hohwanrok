// 저장: IndexedDB와 localStorage에 두 벌. 칸(slot)은 run(이번 판), perm(영구), set(설정).
import { APP } from '../data/index.js';
const SLOTS = ['run', 'perm', 'set'], NS = 'hohwanrok.';
const sum = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
// 저장 형식이 바뀌면 여기에 { 1: (d) => 새 모양 } 처럼 올리는 방법을 더한다
const MIGRATE = {};
export const store = { run: null, perm: { v1: true }, set: {}, seq: 0, ok: { idb: false, ls: false }, lastAt: 0 };

let dbp = null;
function db() {
  return dbp || (dbp = new Promise((res) => {
    try { const q = indexedDB.open('hohwanrok', 1); q.onupgradeneeded = () => q.result.createObjectStore('save'); q.onsuccess = () => res(q.result); q.onerror = q.onblocked = () => res(null); setTimeout(() => res(null), 2500); } catch { res(null); }
  }));
}
const pack = (slot, data, seq) => { const body = JSON.stringify(data); return JSON.stringify({ app: APP.title, v: APP.saveVersion, slot, seq, t: Date.now(), sum: sum(body), body }); };
function unpack(txt, slot) { // 깨졌거나 다른 것이면 null
  try {
    const r = JSON.parse(txt); if (r.app !== APP.title || r.slot !== slot || r.v > APP.saveVersion || sum(r.body) !== r.sum) return null;
    let d = JSON.parse(r.body); for (let v = r.v; v < APP.saveVersion; v++) d = MIGRATE[v] ? MIGRATE[v](d, slot) : d; return { seq: r.seq, data: d };
  } catch { return null; }
}
const idbGet = async (k) => { const d = await db(); if (!d) return null; return new Promise((res) => { try { const q = d.transaction('save').objectStore('save').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch { res(null); } }); };
const idbPut = async (k, v) => { const d = await db(); if (!d) return false; return new Promise((res) => { try { const t = d.transaction('save', 'readwrite'); t.objectStore('save').put(v, k); t.oncomplete = () => res(true); t.onerror = t.onabort = () => res(false); } catch { res(false); } }); };

export async function loadAll() {
  for (const s of SLOTS) {
    let a = null, b = null; try { a = unpack(localStorage.getItem(NS + s), s); } catch { /* 막힘 */ } b = unpack(await idbGet(s), s);
    const best = !a ? b : !b ? a : (a.seq >= b.seq ? a : b); if (best) { store[s] = best.data; store.seq = Math.max(store.seq, best.seq); }
  }
}
export function save(...slots) {
  const work = [];
  for (const s of slots.length ? slots : SLOTS) {
    const txt = pack(s, store[s], ++store.seq);
    try { localStorage.setItem(NS + s, txt); store.ok.ls = true; } catch { store.ok.ls = false; } // 바로 끝나므로 앱이 닫혀도 남는다
    work.push(idbPut(s, txt).then((r) => { store.ok.idb = r; }));
  }
  store.lastAt = Date.now(); return Promise.all(work);
}
export function askPersist() { try { return navigator.storage?.persist?.().catch(() => false); } catch { return false; } }

export function exportCode() {
  const body = JSON.stringify({ v: APP.saveVersion, run: store.run, perm: store.perm, set: store.set });
  let bin = ''; for (const b of new TextEncoder().encode(body)) bin += String.fromCharCode(b); const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `HHR1.${b64}.${sum(b64)}`;
}
export function importCode(code) { // 잘못된 코드면 이유를 담아 던진다. 지금 저장은 그대로 남는다
  const p = code.replace(/\s+/g, '').split('.'); if (p[0] !== 'HHR1' || p.length !== 3) throw new Error('호환록 저장 코드가 아닙니다.');
  if (sum(p[1]) !== p[2]) throw new Error('코드가 잘렸거나 바뀌었습니다. 처음부터 끝까지 다시 복사해 주세요.');
  const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
  if (d.v > APP.saveVersion) throw new Error('더 새로운 판에서 만든 코드입니다. 게임을 먼저 새 판으로 바꿔 주세요.');
  store.run = d.run; store.perm = d.perm || {}; store.set = d.set || {}; return save();
}

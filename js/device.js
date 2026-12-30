// 기기 차이: 있는 기능만 쓰고 없으면 조용히 넘어간다. 기기 이름으로 나누지 않는다.
export const standalone = () => !!(navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches);
export const canVibrate = () => typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;
export function vibrate(pat, mul) { if (mul <= 0 || typeof navigator.vibrate !== 'function') return; try { navigator.vibrate(pat.map((v, i) => i % 2 ? v : Math.round(v * mul))); } catch { /* 무시 */ } }
export async function goFull() { // 첫 터치 때: 전체 화면과 가로 고정을 해 본다
  if (!matchMedia('(pointer: coarse)').matches) return; try { if (!document.fullscreenElement && !matchMedia('(display-mode: fullscreen)').matches && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* 안 되면 그대로 */ } try { await screen.orientation?.lock?.('landscape'); } catch { /* 안 되면 화면을 돌려 그린다 */ }
}
// 삼성 인터넷은 설치 기능을 스스로 알려 주지 않아서 이 안내에만 브라우저 이름을 본다
export const inSamsungInternet = () => /SamsungBrowser/i.test(navigator.userAgent);
export const chromeIntent = () => `intent://${location.host}${location.pathname}#Intent;scheme=${location.protocol.replace(':', '')};package=com.android.chrome;end`;
export const homeScreenOnly = () => 'standalone' in navigator && !navigator.standalone; // 공유 단추로 설치하는 브라우저
export const install = { prompt: null }; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install.prompt = e; install.onchange?.(); }); addEventListener('appinstalled', () => { install.prompt = null; install.onchange?.(); });
// 뒤로 가기: 나가는 대신 onback을 부른다
export function trapBack(onback) {
  let armed = false; const arm = () => { if (!armed) { try { history.pushState({ hhr: 1 }, ''); armed = true; } catch { /* 무시 */ } } };
  addEventListener('popstate', () => { armed = false; if (onback()) arm(); }); addEventListener('pointerup', arm); return arm;
}
// 화면 꺼짐 막기
let lock = null; export async function keepAwake(on) { try { if (on && !lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } else if (!on && lock) { await lock.release(); lock = null; } } catch { lock = null; } }
// 오프라인 준비. cb({state:'none'|'work'|'ready'|'fail'|'update', n, total, msg})
export async function offline(cb) {
  if (!('serviceWorker' in navigator)) { cb({ state: 'none', msg: window.isSecureContext ? '이 브라우저는 오프라인 저장을 지원하지 않습니다' : '오프라인 저장은 https 주소에서만 됩니다' }); return; }
  const had = !!navigator.serviceWorker.controller; const ask = (sw, type) => new Promise((res) => { const c = new MessageChannel(), t = setTimeout(() => res(null), 20000); c.port1.onmessage = (e) => { clearTimeout(t); res(e.data); }; sw.postMessage({ type }, [c.port2]); });
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'progress' && !had) cb({ state: 'work', ...e.data }); if (e.data?.type === 'failed') cb({ state: had ? 'ready' : 'fail', msg: e.data.msg }); });
  try {
    cb({ state: 'work' }); const reg = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
    const check = async () => { const sw = reg.active; if (!sw) return; let r = await ask(sw, 'status'); if (r && !r.ok) r = await ask(sw, 'repair'); cb(r?.ok ? { state: 'ready', version: r.version } : { state: 'fail', msg: r?.msg || '일부 파일을 받지 못했습니다' }); };
    const watch = (sw) => sw?.addEventListener('statechange', () => { if (sw.state === 'activated') check(); if (sw.state === 'installed' && reg.active) cb({ state: 'update', apply() { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); sw.postMessage({ type: 'apply' }); } }); if (sw.state === 'redundant' && !reg.active) cb({ state: 'fail', msg: '파일을 모두 받지 못했습니다. 연결을 확인하고 다시 열어 주세요' }); });
    if (reg.waiting && reg.active) { const sw = reg.waiting; await check(); cb({ state: 'update', apply() { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); sw.postMessage({ type: 'apply' }); } }); } else if (reg.active) check(); watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
  } catch (e) { if (navigator.serviceWorker.controller) cb({ state: 'ready' }); else cb({ state: 'fail', msg: '오프라인 저장을 시작하지 못했습니다' }); }
}

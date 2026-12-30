// 오프라인 저장. 아래 두 줄은 tools/stamp.mjs가 적는다(판 번호와 파일별 지문).
const VERSION = '1.1.0-a7404b77';
const FILES = {"data/art.js":"ec86a8ad38a0474a51d65187548c15f6a3a66eaff290d274c8b416bcf962e249","data/bosses.js":"7257d94f2656d2402a1f3e0db02e2a2a44de9e07390c37d28899e74c8a257aef","data/classes.js":"1343f6fe1cd02df38f2e0d1626d576c9c5c182805dc56e30cbd83de1824f743e","data/enemies.js":"2aed0bbcda0af1369a3bb5a576ff6ff2f268332d99b8ce0d80b944057318b9e8","data/feel.js":"be5fef774077c1276d0d61d00204c165a393b061fda5da9d054f7cb8c7a9d64a","data/index.js":"90e91aaf2df673f0dae313134a1819e968caa7975006070d0ccb79fe777c03b7","data/sounds.js":"84997f34fef69f6d01603485255bb59178ecf970b871b6d53e3d94c73865fc08","data/stages.js":"b953305c3927144713b5de1b962c5822311ae56f8e7ed0220aff3485a9647209","data/system.js":"b345cbf7f93fd825ee0c73314b6b0fc3b6f0f6f89b821a980efe44b2adfaf96b","icons/apple-touch-icon.png":"d86e6d555cbfae9c03332334aaf18c2259c18b5fba1698d55acb5a12cdd30f4f","icons/icon-192.png":"b65a12e062c00f196b8e73ae86961cae4f8eb1f2156394cb944226509154f48e","icons/icon-512.png":"88726b0c119af3754d0fa92fbbb05d2dcf7105aa45558445c9c0ab8fa8a9dbfb","icons/maskable-512.png":"a61dd65d30b4691c892a490e7f345dba4faed7203e5c33e45928d69eae5f9d1d","index.html":"42442700d3368fdac0cd6dc018dbf701f3082471f3924dd9513325c4aa77f9df","js/actions.js":"b95c468c872a143dcf3334de12fc71a4164e3d75195731d27002dd27419b639b","js/audio.js":"e719f4b67f6fa1fd5c27f87454051cb62f25f093502fb890df56628d288620ff","js/bot.js":"2b6f82089d1070d8a961d44b561f44f6ca34830e5758979dc905dc3a4f8e27f0","js/device.js":"ba7dbc868aefea276d21ecafebbb1626565efbef41d062af7fb5c15eeb314dc3","js/foes.js":"a0cfaaaae2c5847da2ed2a4e21607f6f655c99b08ba85650b66c7f7e290ff993","js/hud.js":"4b9e4eaf9b168305d10f0777283b0d121c7e7a455c26830918ceb7eb0a092e3f","js/ink.js":"94431fc6c49b0825c39f6a1d09c108e9c9ee252f716a746985c27e250fc5c90c","js/input.js":"55702a7f8e3c621d78a8026503e11a7c14a246e8f8efe61d74e76fede0806137","js/juice.js":"7e550e253c76c78daa437803a6976d152c51c01126d7d8e4cd23c753b1537747","js/main.js":"61986eca1119e51fc0ef50578f67ceb44c84a341900ad4c35b5905763c543453","js/render2d.js":"d61cf66a1272e8d75409f90c8e4a0039699598ec055509a728e9881fe54d681b","js/save.js":"fe8dfb1630fc3ce8a3703219df6b0647b3933106936a331df090568c204e4d52","js/scene.js":"c13357518e873bdf256222c4d1c76bb5df069b1d36613e320981ad14be5ac5f5","js/titleart.js":"ab532c3c5f7e8b20be970491e3f7215787c61e96bade08f2984ce69f9a49896d","js/ui.js":"406fbfef3a1e214de2fb8ee2df019420ffb002523d106e8dee097e954ea0059b","js/view.js":"af1dac4e913864a24c177da3af068a4671e0c156201dba45705bc2ed8f27e5f2","js/world.js":"5362fdd34046573e4d4e2490571b7c282e01f2608216eb2949870076f4a44a3f","manifest.webmanifest":"6cf046e39cc77e0009549a744149e81ac4c39bb8253b8989ddcbdc5da51d337b","style.css":"c4f7884f9ec0679ccaf60787e225725d7bfd8840aec821888c3680b82edf06bd"};
const HOME = 'index.html', PREFIX = 'hohwanrok|' + new URL(self.registration.scope).pathname + '|', CACHE = PREFIX + VERSION;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', webmanifest: 'application/manifest+json; charset=utf-8', png: 'image/png' };
const abs = (f) => new URL(f, self.registration.scope).href;
const tell = async (m) => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); };

// 응답 상태를 보고, 내용의 지문이 이 판의 것과 같을 때만 받아들인다. 와이파이 로그인 화면이나 다른 판의 파일은 여기서 걸러진다.
async function fetchGood(f) {
  const r = await fetch(abs(f) + '?v=' + VERSION, { cache: 'no-store', credentials: 'same-origin' }); if (r.status !== 200) throw new Error(`${f}: 응답 ${r.status}`);
  const b = await r.arrayBuffer(), d = await crypto.subtle.digest('SHA-256', b), x = [...new Uint8Array(d)].map((v) => v.toString(16).padStart(2, '0')).join(''); if (x !== FILES[f]) throw new Error(`${f}: 내용이 이 판과 다릅니다`);
  return new Response(b, { status: 200, headers: { 'Content-Type': TYPES[f.split('.').pop()] || 'application/octet-stream' } });
}
async function fill(list) { let n = 0; const got = []; for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(async (f) => { got.push([f, await fetchGood(f)]); tell({ type: 'progress', n: ++n, total: list.length }); })); const c = await caches.open(CACHE); for (const [f, r] of got) await c.put(abs(f), r); } // 모두 받은 뒤에야 저장한다
async function missing() { const c = await caches.open(CACHE), out = []; for (const f in FILES) if (!await c.match(abs(f))) out.push(f); return out; }

self.addEventListener('install', (e) => e.waitUntil(fill(Object.keys(FILES)).catch(async (err) => { await caches.delete(CACHE); await tell({ type: 'failed', msg: err.message }); throw err; })));
self.addEventListener('activate', (e) => e.waitUntil((async () => { if ((await missing()).length === 0) for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', (e) => {
  const port = e.ports[0], t = e.data?.type; if (t === 'apply') self.skipWaiting();
  if (t === 'status') e.waitUntil(missing().then((m) => port.postMessage({ ok: !m.length, version: VERSION, msg: m[0] })));
  if (t === 'repair') e.waitUntil(missing().then(fill).then(() => port.postMessage({ ok: true, version: VERSION }), (x) => port.postMessage({ ok: false, msg: x.message })));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const f = e.request.mode === 'navigate' ? HOME : u.pathname.slice(new URL(self.registration.scope).pathname.length); if (!(f in FILES)) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(abs(f))).then((r) => r || fetch(e.request)));
});

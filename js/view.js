// 화면 배치: 가로/세로, 안전 영역, 터치 좌표 변환
import { APP } from '../data/index.js';
const root = document.getElementById('root'), probe = document.getElementById('probe');
export const view = { w: 844, h: 390, rot: false, scale: 1, ww: 844, wh: APP.viewH, ins: { l: 0, r: 0, t: 0, b: 0 }, onresize: null };

export function layout() {
  const iw = window.innerWidth, ih = window.innerHeight; if (!iw || !ih) return;
  view.rot = ih > iw; view.w = view.rot ? ih : iw; view.h = view.rot ? iw : ih;
  view.scale = view.h / APP.viewH; view.ww = view.w / view.scale;
  root.style.width = view.w + 'px'; root.style.height = view.h + 'px';
  root.style.transform = view.rot ? `translate(${iw}px,0) rotate(90deg)` : 'none';
  const s = getComputedStyle(probe), v = (k) => parseFloat(s[k]) || 0;
  const t = v('paddingTop'), r = v('paddingRight'), b = v('paddingBottom'), l = v('paddingLeft');
  view.ins = view.rot ? { l: t, r: b, t: r, b: l } : { l, r, t, b };
  for (const k in view.ins) root.style.setProperty('--s' + k, view.ins[k] + 'px');
  view.onresize?.();
}
// 화면 좌표를 돌려 놓은 게임 좌표로
export function toRoot(cx, cy) { return view.rot ? [cy, window.innerWidth - cx] : [cx, cy]; }
let timer = 0;
const later = () => { layout(); clearTimeout(timer); timer = setTimeout(layout, 250); };
addEventListener('resize', later); addEventListener('orientationchange', later); addEventListener('pageshow', later);

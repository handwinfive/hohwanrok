// 그리기(Canvas 2D). 나머지 코드는 이 파일의 함수만 쓰므로 WebGL2로 바꿀 때 같은 함수를 가진 파일로 갈아 끼우면 된다.
// resize(w,h,k) / begin(camX,camY,zoom) / m(frame, a,b,c,d,e,f, alpha) / s(frame,x,y,rot,sx,sy,alpha) / ground(...) / fill(color,alpha) / end()
export class Render2D {
  constructor(canvas) { this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.k = 1; this.count = 0; }
  resize(pw, ph, k) { if (this.cv.width !== pw || this.cv.height !== ph) { this.cv.width = pw; this.cv.height = ph; } this.k = k; this.pw = pw; this.ph = ph; }
  begin(cx, cy) { this.ox = -cx * this.k; this.oy = -cy * this.k; this.count = 0; this.alpha = 1; const c = this.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.imageSmoothingEnabled = true; }
  _a(a) { if (a !== this.alpha) { this.ctx.globalAlpha = a < 0 ? 0 : a > 1 ? 1 : a; this.alpha = a; } }
  m(f, a, b, c, d, e, g, alpha = 1) {
    if (alpha <= .01) return; this._a(alpha); const k = this.k; this.count++;
    this.ctx.setTransform(a * k, b * k, c * k, d * k, e * k + this.ox, g * k + this.oy);
    this.ctx.drawImage(f.img, f.x, f.y, f.pw, f.ph, -f.ox, -f.oy, f.w, f.h);
  }
  s(f, x, y, rot = 0, sx = 1, sy = sx, alpha = 1) {
    if (rot === 0) return this.m(f, sx, 0, 0, sy, x, y, alpha);
    const c = Math.cos(rot), n = Math.sin(rot); this.m(f, c * sx, n * sx, -n * sy, c * sy, x, y, alpha);
  }
  ground(g, cx, cy, ww, wh) {
    const c = this.ctx, k = this.k, S = g.size; this._a(1); c.setTransform(1, 0, 0, 1, 0, 0);
    for (let y = Math.floor(cy / S) * S; y < cy + wh; y += S) for (let x = Math.floor(cx / S) * S; x < cx + ww; x += S) {
      const x0 = Math.round(x * k + this.ox), y0 = Math.round(y * k + this.oy); c.drawImage(g.img, x0, y0, Math.round((x + S) * k + this.ox) - x0, Math.round((y + S) * k + this.oy) - y0);
    }
  }
  rect(x, y, w, h, color, alpha) { const k = this.k, c = this.ctx; this._a(alpha); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = color; c.fillRect(x * k + this.ox, y * k + this.oy, w * k, h * k); }
  fill(color, alpha) { const c = this.ctx; this._a(alpha); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = color; c.fillRect(0, 0, this.pw, this.ph); }
  end() { this._a(1); }
}

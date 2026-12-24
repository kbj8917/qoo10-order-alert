/* 타석 화면: 포수 뒤에서 본 시점. 투수의 투구 동작, 날아오는 공, 타자의 스윙을 그린다 */
(function (root) {
  'use strict';
  const FC = root.FC, { clamp, lerp } = FC, sh = FC.Art.shade, SKIN = '#E0AB86', DUSK = '#C98F6B', GLOVE = '#7A4A28', WOOD = '#D9AC6C';
  const D0 = 4.64, REL = 16.9;               /* 카메라에서 홈플레이트까지, 공을 놓는 곳까지의 거리(m) */
  const mix = (F, t) => { let i = 0; while (i < F.length - 2 && t > F[i + 1].t) i++; const a = F[i], b = F[i + 1], u = clamp((t - a.t) / (b.t - a.t), 0, 1), e = u * u * (3 - 2 * u), o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k], e) : [lerp(a[k][0], b[k][0], e), lerp(a[k][1], b[k][1], e)]; return o; };
  /* 투수(정면, 우투 기준). A 는 던지는 팔·축이 되는 다리 */
  const PF = [
    { t: 0, hip: [0, -11.5], sh: [0, -20.3], sA: [-4.4, .1], eA: [-5.4, -16.2], hA: [-.7, -17], eB: [5.4, -16.2], hB: [.9, -16.6], kA: [-1.9, -5.7], fA: [-2.1, 0], kB: [2, -5.7], fB: [2.3, 0], hd: [0, -25] },
    { t: .36, hip: [-.7, -11.4], sh: [-1, -20.2], sA: [-4.2, .2], eA: [-5.8, -17], hA: [-1.2, -18.8], eB: [4.2, -17.2], hB: [.3, -18.4], kA: [-1.4, -5.8], fA: [-1.5, 0], kB: [4.4, -13.6], fB: [2.8, -7.6], hd: [-1, -24.9] },
    { t: .68, hip: [.2, -9.9], sh: [-.2, -18.5], sA: [-4.5, .7], eA: [-8, -18.4], hA: [-8.6, -23.4], eB: [7.2, -19], hB: [10.6, -20.6], kA: [-3.6, -5.2], fA: [-4.7, -.4], kB: [4.7, -5.2], fB: [5.1, 1.7], hd: [.2, -23.3] },
    { t: .86, hip: [1.2, -9.6], sh: [1.6, -17.8], sA: [-4.2, -1.4], eA: [-5.4, -22.4], hA: [-6.4, -27.2], eB: [6.8, -15.4], hB: [5.8, -12.4], kA: [-2.4, -5], fA: [-4.6, -1], kB: [5, -4.9], fB: [5.3, 2], hd: [2.5, -22.6] },
    { t: 1.15, hip: [1.8, -10.2], sh: [3.1, -16.8], sA: [-3.8, -.4], eA: [-.4, -12.6], hA: [5, -8.8], eB: [8, -14.8], hB: [7.6, -10.8], kA: [-1.6, -7.2], fA: [-5.6, -5.8], kB: [4.9, -4.9], fB: [5.3, 2], hd: [3.9, -20.9] }
  ];
  /* 타자(뒷모습, 우타 기준). R 은 오른팔·뒷다리 */
  const BF = [
    { t: 0, hip: [0, -12.4], sL: [-4.2, -20.7], sR: [4.1, -20.4], kL: [-4.1, -7.1], fL: [-3.8, -1.2], kR: [4, -6.6], fR: [3.4, 0], eR: [7.3, -18.4], h: [3.8, -22.8], tip: [7, -36], hd: [-.6, -26] },
    { t: 1, hip: [.4, -12.2], sL: [-4, -20.9], sR: [4.4, -20.3], kL: [-4.8, -7.3], fL: [-5, -1.6], kR: [4.3, -6.4], fR: [3.4, 0], eR: [7.9, -18.7], h: [5, -23], tip: [6.4, -36.6], hd: [-.5, -25.9] },
    { t: 2, hip: [0, -12.1], sL: [-4.1, -21.1], sR: [4.5, -19.9], kL: [-4.7, -7], fL: [-5.2, -1.4], kR: [3.6, -6.3], fR: [3.2, 0], eR: [7.6, -16], h: [6.4, -18.4], tip: [15, -22.5], hd: [-.5, -25.8] },
    { t: 3, hip: [-.2, -12.1], sL: [-3.8, -21.4], sR: [4.7, -19.6], kL: [-4.5, -6.8], fL: [-5.2, -1.4], kR: [2.8, -6.1], fR: [2.6, -.3], eR: [6.6, -17], h: [8, -16], tip: [20.5, -14], hd: [-.3, -25.7] },
    { t: 4, hip: [-.3, -12.2], sL: [-4, -21.2], sR: [4.4, -20], kL: [-4.4, -6.8], fL: [-5.2, -1.4], kR: [2.2, -6.1], fR: [2, -.6], eR: [6.8, -19], h: [5.2, -21], tip: [9.4, -32], hd: [-.4, -25.8] },
    { t: 5, hip: [-.3, -12.3], sL: [-4.3, -20.8], sR: [4, -20.6], kL: [-4.4, -6.9], fL: [-5.2, -1.4], kR: [2, -6.2], fR: [1.8, -.9], eR: [1.6, -21.6], h: [-5.2, -23], tip: [-14.5, -29], hd: [-.5, -26] }
  ];

  class Duel extends FC.Field {
    constructor(cv, o) { super(cv, Object.assign({ cam: { y: -D0, z: 1.25, a: 0, n: 1.15 }, eye: true }, o)); this.sc = q => q[2] * .0638; this.wind = 0; this.swg = 0; this.marks = []; this.aim = null; }
    fit() {
      super.fit(); const W = this.W, H = this.H; this.zw = clamp(Math.min(W * .178, H * .19), 46, 94); this.zh = this.zw * 1.2; this.f = this.zw / .25 * D0; this.cx = W / 2; this.zy = Math.min(H * .635, H - 16 - this.zh * 1.65); /* 낮은 공까지 화면 안에 */ this.cy = this.zy - (1.25 - .79) / .25 * this.zw; this.bg = null;
    }
    X(x) { return this.cx + x * this.zw; }
    Y(y) { return this.zy - y * this.zh; }
    /* 화면 좌표 → 존 좌표 */
    at(px, py) { return { x: clamp((px - this.cx) / this.zw, -2.6, 2.6), y: clamp((this.zy - py) / this.zh, -2.2, 2.2) }; }

    /* 공의 위치. q: {c,v,x,y}, u: 0 놓는 순간 ~ 1 홈플레이트 */
    path(q, u) {
      const L = this.st.p.th === 'L' ? 1 : -1, P = FC.PITCH[q.c] || {}, a = this.st.p.ang || 0, r = [[.42, 2.02], [.74, 1.42], [.62, .82]][a], x1 = q.x * .25, z1 = .79 + q.y * .3, bx = (P.mx || 0) * .25 * L * .95, bz = (P.my || 0) * .3 * .8;
      return [lerp(r[0] * L, x1 - bx, u) + bx * Math.pow(u, 2.3), lerp(REL, 0, u), lerp(r[1], z1 - bz, u) + bz * Math.pow(u, 2.3) + (u - u * u) * .16];
    }

    back() {
      const o = super.back(), g = o.getContext('2d'); g.setTransform(this.d, 0, 0, this.d, 0, 0);
      /* 마운드 둔덕과 홈플레이트 */
      const dk = this.night ? '#A2623A' : '#C48655', p = this.pr(0, 18.4, 0), t = this.pr(0, 18.4, .25), w = p[2] * 2.9; g.fillStyle = dk; g.beginPath(); g.moveTo(p[0] - w, p[1] + 3); g.quadraticCurveTo(p[0] - w * .4, t[1] - 3, p[0], t[1] - 2); g.quadraticCurveTo(p[0] + w * .4, t[1] - 3, p[0] + w, p[1] + 3); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.fillRect(t[0] - .3 * t[2], t[1] - 1, .6 * t[2], 2.4);
      const dirt = this.night ? '#A9673B' : '#C98A58'; g.fillStyle = dirt; g.fillRect(0, this.pr(0, .9, 0)[1], this.W, this.H);
      const pl = [[-.216, .216], [.216, .216], [.216, 0], [0, -.216], [-.216, 0]].map(q => this.pr(q[0], q[1], 0)); g.fillStyle = '#FBFBF8'; g.beginPath(); pl.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = Math.max(3, this.zw * .07); for (const s of [-1, 1]) { const a = this.pr(s * .42, .85, 0), b = this.pr(s * .42, -1.4, 0), c = this.pr(s * 1.7, .85, 0); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.stroke(); }
      const v = g.createLinearGradient(0, 0, 0, this.H); v.addColorStop(0, 'rgba(8,14,12,.34)'); v.addColorStop(.36, 'rgba(8,14,12,.05)'); v.addColorStop(1, 'rgba(8,14,12,.28)'); g.fillStyle = v; g.fillRect(0, 0, this.W, this.H); return o;
    }

    /* st: {p:{th,ang,no,t}, b:{side,no,n,t}, top} */
    set(st) { this.st = st; this.draw(); }
    line(a, col, w) { const g = this.c; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); a.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
    uni(T, home) { return { sho: home ? '#FBFBF8' : sh(T.c, .05), shd: home ? '#DDE0DF' : sh(T.c, -.16), pan: home ? '#F3F3EF' : '#DADDDF', pad: home ? '#DCDDD9' : '#C2C6C9', tr: home ? T.c : '#fff', c: T.c, c2: T.c2 }; }

    pitcher() {
      const st = this.st, g = this.c, lefty = st.p.th === 'L', T = FC.TEAMS[st.p.t] || this.home, u = this.uni(T, st.top), t = this.wind, m = mix(PF, t), q = this.pr(0, 18.4 - clamp((t - .4) / .46, 0, 1) * .9, .25), s = q[2] * .0638, ang = st.p.ang || 0;
      if (ang) { const k = clamp((t - .4) / .28, 0, 1) * (t > .86 ? clamp(1 - (t - .86) / .25, 0, 1) : 1); m.eA = [lerp(m.eA[0], ang === 1 ? -8.4 : -7.2, k), lerp(m.eA[1], ang === 1 ? -17.6 : -12.4, k)]; m.hA = [lerp(m.hA[0], ang === 1 ? -13 : -11.4, k), lerp(m.hA[1], ang === 1 ? -18.4 : -8.6, k)]; }
      g.save(); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(q[0], q[1] + s, 8.5 * s, 2 * s, 0, 0, 7); g.fill(); g.translate(q[0], q[1]); g.scale(s * (lefty ? -1 : 1), s); g.lineCap = g.lineJoin = 'round';
      const h = m.hip, S = m.sh, a = [S[0] + m.sA[0], S[1] + m.sA[1]], b = [S[0] - m.sA[0], S[1] - m.sA[1]];
      const leg = (k, f, x, d) => { this.line([[h[0] + x, h[1]], k], d ? u.pad : u.pan, 4.3); this.line([k, f], d ? u.pad : u.pan, 3.5); this.line([[lerp(k[0], f[0], .62), lerp(k[1], f[1], .62)], f], u.c, 3.1); this.line([[f[0] - .9, f[1] + .4], [f[0] + .9, f[1] + .5]], '#17181A', 2.7); };
      leg(m.kA, m.fA, -1.5, 1); leg(m.kB, m.fB, 1.5, 0);
      g.fillStyle = u.sho; g.strokeStyle = u.sho; g.lineWidth = 2.2; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(S[0], S[1] - 1.6, b[0], b[1]); g.lineTo(h[0] + 2.7, h[1]); g.lineTo(h[0] - 2.7, h[1]); g.closePath(); g.fill(); g.stroke();
      this.line([[S[0], S[1] - .6], [h[0], h[1]]], u.shd, .5); this.line([[h[0] - 3.2, h[1] + .5], [h[0] + 3.2, h[1] + .5]], '#17181A', 1.3);
      g.save(); g.scale(lefty ? -1 : 1, 1); g.fillStyle = u.tr; g.font = '3px Graduate,Georgia,serif'; g.textAlign = 'center'; g.fillText(st.p.no == null ? '' : st.p.no, (lerp(S[0], h[0], .45) + 2) * (lefty ? -1 : 1), lerp(S[1], h[1], .56)); g.restore();
      const arm = (s0, e, w, gl) => { this.line([s0, [lerp(s0[0], e[0], .95), lerp(s0[1], e[1], .95)]], u.sho, 3.3); this.line([e, w], gl ? u.sho : SKIN, gl ? 2.8 : 2.3); };
      arm(b, m.eB, m.hB, 1); g.fillStyle = GLOVE; g.beginPath(); g.ellipse(m.hB[0], m.hB[1], 2.9, 3.2, .3, 0, 7); g.fill(); g.strokeStyle = '#53301A'; g.lineWidth = .5; g.stroke();
      /* 얼굴과 모자 */
      const d = m.hd; this.line([[S[0], S[1]], [d[0], d[1] + 2.5]], DUSK, 3); g.fillStyle = SKIN; g.beginPath(); g.ellipse(d[0], d[1] + .3, 3.4, 3.9, 0, 0, 7); g.fill(); g.fillStyle = '#231A16'; g.beginPath(); g.arc(d[0] - 1.35, d[1] + .3, .42, 0, 7); g.arc(d[0] + 1.35, d[1] + .3, .42, 0, 7); g.fill(); g.fillStyle = u.c; g.beginPath(); g.ellipse(d[0], d[1] - 1.1, 3.8, 3.5, 0, Math.PI, 0); g.closePath(); g.fill(); g.fillStyle = 'rgba(40,20,10,.25)'; g.fillRect(d[0] - 3.2, d[1] - 1.1, 6.4, 1); g.fillStyle = u.c2; g.beginPath(); g.ellipse(d[0], d[1] - 1.15, 4.1, 1.15, 0, 0, 7); g.fill();
      arm(a, m.eA, m.hA, 0); if (t > .42 && t < .86) { g.fillStyle = '#fff'; g.beginPath(); g.arc(m.hA[0], m.hA[1] - .9, 1, 0, 7); g.fill(); }
      g.restore();
    }

    batter() {
      const st = this.st, g = this.c, b = st.b, left = b.side === 'L', T = FC.TEAMS[b.t] || this.away, u = this.uni(T, !st.top), k = left ? 1 : -1, s = clamp(Math.min(this.H * .69 / 29, this.W * .0212), 6.2, 12.6), bx = this.cx + k * (this.zw * 1.12 + s * 8.6), by = this.H * .985, m = mix(BF, this.swg);
      if (this.bunt) { m.h = [8.6, -16]; m.tip = [20, -17.5]; m.eR = [7.4, -17.4]; }
      const w = clamp(1 - Math.abs(this.swg - 3) / 1.4, 0, 1); if (w && this.hitAt && !this.bunt) { const X = (this.X(this.hitAt.x) - bx) / s * -k, Y = (this.Y(this.hitAt.y) - by) / s, hx = lerp(4.6, X, .42), hy = lerp(-19.6, Y, .5); m.h = [lerp(m.h[0], hx, w), lerp(m.h[1], hy, w)]; m.tip = [lerp(m.tip[0], hx + (X - hx) * 1.26, w), lerp(m.tip[1], hy + (Y - hy) * 1.26, w)]; m.eR = [lerp(m.eR[0], (4.7 + hx) / 2 + .6, w), lerp(m.eR[1], (-19.6 + hy) / 2 + 1.4, w)]; }
      g.save(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(bx, by - s * .4, 9 * s, 1.8 * s, 0, 0, 7); g.fill(); g.translate(bx, by); g.scale(-k * s, s); g.lineCap = g.lineJoin = 'round';
      const leg = (h, kn, f, d) => { this.line([h, kn], d ? u.pad : u.pan, 4.8); this.line([kn, [lerp(kn[0], f[0], .72), lerp(kn[1], f[1], .72)]], d ? u.pad : u.pan, 3.9); this.line([[lerp(kn[0], f[0], .6), lerp(kn[1], f[1], .6)], f], u.c, 3.3); this.line([[f[0] - 1.1, f[1]], [f[0] + 1, f[1]]], '#17181A', 2.9); };
      const bat = () => { const a = m.h, e = m.tip, v = [e[0] - a[0], e[1] - a[1]], n = Math.hypot(v[0], v[1]) || 1, p = [-v[1] / n, v[0] / n], z = (r, w) => [a[0] + v[0] * r + p[0] * w, a[1] + v[1] * r + p[1] * w]; g.fillStyle = WOOD; g.beginPath(); [z(-.1, .55), z(.4, .55), z(.72, 1.15), z(.97, 1.2), z(1, .6), z(1, -.6), z(.97, -1.2), z(.72, -1.15), z(.4, -.55), z(-.1, -.55)].forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); this.line([z(.45, -.3), z(.95, -.7)], 'rgba(90,55,20,.35)', .5); };
      const front = this.swg > 1.6; leg([m.hip[0] - 1.9, m.hip[1]], m.kL, m.fL, 1); leg([m.hip[0] + 1.9, m.hip[1]], m.kR, m.fR, 0);
      /* 앞쪽 팔은 몸 뒤에 가린다 */
      if (front && this.swg < 4.4) this.line([[m.sR[0] - 1.6, m.sR[1] + 1], [(m.sR[0] + m.h[0]) / 2 - .4, (m.sR[1] + m.h[1]) / 2 + .6], m.h], u.sho, 2.6);
      if (front) bat();
      const H = m.hip, d = m.hd; this.line([[d[0] + .3, d[1] + 5.6], [d[0], d[1] + 2.6]], DUSK, 3.4); g.fillStyle = u.sho; g.strokeStyle = u.sho; g.lineWidth = 2.4; g.beginPath(); g.moveTo(m.sL[0], m.sL[1]); g.quadraticCurveTo(0, (m.sL[1] + m.sR[1]) / 2 - 1.9, m.sR[0], m.sR[1]); g.lineTo(H[0] + 3, H[1]); g.lineTo(H[0] - 3, H[1]); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(0,0,0,.1)'; g.beginPath(); g.moveTo(m.sR[0] + 1, m.sR[1]); g.lineTo(H[0] + 4, H[1]); g.lineTo(H[0] + 1.6, H[1]); g.lineTo(m.sR[0] - 1.8, m.sR[1] - .4); g.closePath(); g.fill(); this.line([[H[0] - 3.5, H[1] + .5], [H[0] + 3.5, H[1] + .5]], '#17181A', 1.5);
      g.save(); g.scale(-k, 1); const c = ((m.sL[0] + m.sR[0]) / 2 * .55 + H[0] * .45) * -k; g.fillStyle = u.tr; g.textAlign = 'center'; g.textBaseline = 'middle'; if (b.n) { g.font = `${b.n.length > 4 ? 1.7 : 2.3}px "Black Han Sans",Pretendard,sans-serif`; g.fillText(b.n, c, -18.7); } g.font = '5.6px Graduate,Georgia,serif'; g.fillText(b.no == null ? '' : b.no, c, -14.9); g.restore();
      /* 머리: 헬멧 뒷모습 */
      g.fillStyle = '#231A16'; g.beginPath(); g.ellipse(d[0], d[1] + 1.7, 2.9, 2.1, 0, 0, 7); g.fill(); g.fillStyle = u.c; g.beginPath(); g.moveTo(d[0] - 3.9, d[1] + 1.7); g.bezierCurveTo(d[0] - 4.6, d[1] - 6.2, d[0] + 4.6, d[1] - 6.2, d[0] + 3.9, d[1] + 1.7); g.quadraticCurveTo(d[0], d[1] + 3.1, d[0] - 3.9, d[1] + 1.7); g.fill(); g.beginPath(); g.ellipse(d[0] - 3.3, d[1] + 1.6, 1.15, 2, .12, 0, 7); g.fill(); g.fillStyle = u.c2; g.globalAlpha = .9; g.beginPath(); g.arc(d[0], d[1] - 3.9, .55, 0, 7); g.fill(); g.globalAlpha = 1; this.line([[d[0] - 3.5, d[1] + 1.5], [d[0], d[1] + 2.4], [d[0] + 3.5, d[1] + 1.5]], 'rgba(0,0,0,.22)', .55); g.fillStyle = sh(T.c, .34); g.globalAlpha = .6; g.beginPath(); g.ellipse(d[0] - 1.6, d[1] - 3, 1.5, .8, -.5, 0, 7); g.fill(); g.globalAlpha = 1;
      /* 뒤쪽 팔과 방망이 */
      if (!front) bat();
      this.line([m.sR, m.eR], u.sho, 3.7); this.line([m.eR, m.h], SKIN, 2.7); if (this.swg > 4.4) this.line([m.sL, [m.sL[0] - 2.4, m.sL[1] + .4], m.h], u.sho, 3.3); g.fillStyle = u.c; g.beginPath(); g.arc(m.h[0], m.h[1], 1.75, 0, 7); g.fill(); g.beginPath(); g.arc(m.h[0] + .3, m.h[1] - 1.7, 1.55, 0, 7); g.fill(); g.restore();
    }

    draw() {
      if (this.dead || !this.st) return; const g = this.c; if (!this.bg) this.bg = this.back(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0); g.scale(this.d, this.d);
      const T = FC.TEAMS[this.st.p.t] || this.home; for (const k of ['CF', 'LF', 'RF', 'SS', '2B', '1B', '3B']) { const p = FC.Field.POS[k]; this.man(p[0], p[1], { t: T, home: this.st.top, pose: 'field' }); }
      this.pitcher(); const b = this.ball, far = b && b.p[1] > 1.2; if (far) this.orb(b); this.zone(); this.batter(); if (b && !far) this.orb(b);
      for (const f of this.fx) { g.globalAlpha = clamp(f.l, 0, 1); g.fillStyle = f.c; g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill(); g.globalAlpha = 1; }
    }
    orb(b) {
      const g = this.c, q = this.pr(b.p[0], b.p[1], b.p[2]), s = this.pr(b.p[0], b.p[1], 0), r = Math.max(3.2, q[2] * .043); if (b.p[1] > -.5 && b.p[2] < 4) { g.fillStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.ellipse(s[0], s[1], r, r * .32, 0, 0, 7); g.fill(); }
      g.save(); g.translate(q[0], q[1]); g.rotate(b.rot || 0); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.fillStyle = 'rgba(60,70,80,.16)'; g.beginPath(); g.arc(r * .16, r * .2, r * .84, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-r * .1, -r * .12, r * .8, 0, 7); g.fill(); if (r > 5) { g.strokeStyle = '#CF3434'; g.lineWidth = Math.max(1, r * .13); g.beginPath(); g.arc(-r * .95, 0, r * .85, -.8, .8); g.stroke(); g.beginPath(); g.arc(r * .95, 0, r * .85, Math.PI - .8, Math.PI + .8); g.stroke(); } g.restore();
    }
    zone() {
      const g = this.c, w = this.zw, h = this.zh, x = this.cx, y = this.zy; g.fillStyle = 'rgba(10,16,14,.16)'; g.fillRect(x - w, y - h, w * 2, h * 2); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); for (const k of [-1, 1]) { g.moveTo(x + k * w / 3, y - h); g.lineTo(x + k * w / 3, y + h); g.moveTo(x - w, y + k * h / 3); g.lineTo(x + w, y + k * h / 3); } g.stroke(); g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 2; g.strokeRect(x - w, y - h, w * 2, h * 2);
      const C = { B: '#4FC46B', L: '#F4D23E', S: '#F4D23E', F: '#E79A32', X: '#6CA6F5', H: '#F0554B' }, r = clamp(w * .14, 8, 12); this.marks.forEach((m, i) => { const last = i === this.marks.length - 1; g.globalAlpha = last ? .95 : .5; g.fillStyle = C[m.r] || '#fff'; g.beginPath(); g.arc(this.X(m.x), this.Y(m.y), r, 0, 7); g.fill(); g.fillStyle = '#141A17'; g.font = `700 ${r * 1.25}px Pretendard,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, this.X(m.x), this.Y(m.y) + .5); g.globalAlpha = 1; });
      const a = this.aim; if (a) { const X = this.X(a.x), Y = this.Y(a.y); g.strokeStyle = a.c || '#fff'; g.lineWidth = 2.5; g.setLineDash(a.dash ? [6, 5] : []); g.beginPath(); g.arc(X, Y, a.r * w, 0, 7); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(X - 7, Y); g.lineTo(X + 7, Y); g.moveTo(X, Y - 7); g.lineTo(X, Y + 7); g.stroke(); }
      const k = this.ring; if (k) { g.strokeStyle = k.c || '#F4D23E'; g.lineWidth = 3; g.beginPath(); g.arc(this.X(k.x), this.Y(k.y), Math.max(1, k.r), 0, 7); g.stroke(); if (k.r0) { g.globalAlpha = .75; g.lineWidth = 2; g.beginPath(); g.arc(this.X(k.x), this.Y(k.y), k.r0, 0, 7); g.stroke(); g.globalAlpha = 1; } }
      if (this.mitt) { const m = this.mitt, X = this.X(m.x), Y = this.Y(m.y), R = w * .3; g.fillStyle = GLOVE; g.beginPath(); g.ellipse(X, Y + R * .12, R * 1.05, R, 0, 0, 7); g.fill(); g.strokeStyle = '#53301A'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, R * .6, 0, 7); g.stroke(); }
    }

    /* 매 프레임 f(지난 시간 ms) 를 부르고, 참을 돌려주면 끝난다 */
    loop(f) { return new Promise(res => { let t0 = null; const k = t => { if (this.dead) return res(); if (t0 == null) { t0 = t; this.t0 = t; } const end = f(t - t0, t); this.fx = this.fx.filter(x => { x.l -= .03; x.x += x.vx; x.y += x.vy; x.vy += .25; return x.l > 0; }); this.draw(); if (end) res(); else this.raf = requestAnimationFrame(k); }; this.raf = requestAnimationFrame(k); }); }
    spark(q, n = 14, c = '#fff') { for (let i = 0; i < n; i++) this.fx.push({ x: this.X(q.x), y: this.Y(q.y), vx: FC.R.f(-5, 5), vy: FC.R.f(-6, 2), r: FC.R.f(1.5, 3.5), l: FC.R.f(.5, 1), c: i % 3 ? c : '#F4D23E' }); }
  }
  FC.Duel = Duel;

  /* 3D 를 쓸 수 없는 기기에서 G3.Duel 대신 쓰는 화면. 이름과 쓰는 법이 같다 */
  class Duel2 extends Duel {
    constructor(cv, o) { super(cv, o); this.is3 = false; this.ab = false; this.bat = !!o.bat; }
    at(cx, cy) { const r = this.cv.getBoundingClientRect(); return Object.assign(super.at(cx - r.left, cy - r.top), { in: true }); }
    ms(t) { return t - this.t0; }
    loop(fn) { return super.loop(ms => this.ab || fn(ms)); }
    set rg(q) { this.ring = q ? { x: q.x, y: q.y, r: q.r * this.zw, r0: q.r0 * this.zw, c: q.c } : null; }
    async windup(o = {}) { this.mitt = this.ball = this.ring = null; this.swg = 0; this.hitAt = null; this.ts2 = null; const W = .92, w0 = (o.wait == null ? .35 : o.wait) * 1000; if (o.on) setTimeout(() => o.on(W), w0); await this.loop(ms => { const u = clamp((ms - w0) / 1000 / W, 0, 1); this.wind = Math.min(.86, u * .86); if (!this.bunt) this.swg = clamp((u - .5) / .45, 0, 1); return u >= 1; }); return !this.ab; }
    throw(p, T) { this.p = p; this.T = T; this.t0 = performance.now(); this.pos(0); }
    pos(u) { this.wind = Math.min(1.15, .86 + u * .5); this.ball = { p: this.path(this.p, Math.min(1.02, u)), rot: u * 24 }; if (this.ts2 != null) { const a = performance.now() - this.ts2; if (!this.bunt) this.swg = a < 80 ? lerp(1.2, 3, a / 80) : a < 170 ? lerp(3, 4, (a - 80) / 90) : Math.min(5, 4 + (a - 170) / 130); } }
    get endU() { return 1.05; }
    swing() { this.ts2 = performance.now(); }
    pass() { }
    contact(p, x) { this.spark(p, x === 'X' ? 18 : 9); this.cq = this.path(p, 1); }
    async out(z) { const a = (z.ang || 0) * Math.PI / 180, up = z.bt === 'G' ? -.6 : z.bt === 'L' ? 5 : z.bt === 'P' ? 26 : 17; await this.flyOff([Math.sin(a) * 62, Math.cos(a) * 62, up], z.bt !== 'G' ? 3 : 1.6, 470); }
    async foul() { const s = FC.R.p(.5) ? 1 : -1; await this.flyOff(FC.R.p(.55) ? [s * 9, -3.2, 9] : [s * 34, 18, 7], 1.6, 430); }
    flyOff(v, g, d) { const h = this.cq; return this.loop(ms => { const t = ms / 520; this.pos(1.02); this.ball = { p: [h[0] + v[0] * t, Math.max(-3.2, h[1] + v[1] * t), Math.max(.05, h[2] + v[2] * t - g * t * t)], rot: ms * .03 }; return ms > d; }); }
    grab(p) { this.ball = null; this.mitt = { x: p.x, y: p.y }; this.draw(); }
    ump() { } hbp() { this.ball = null; }
  }
  FC.Duel2 = Duel2;
})(typeof window !== 'undefined' ? window : globalThis);

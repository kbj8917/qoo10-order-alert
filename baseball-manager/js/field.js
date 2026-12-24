/* 야구장 캔버스: 포수 뒤 높은 곳에서 본 원근 시점. 정지 장면과 타구·주루 애니메이션 */
(function (root) {
  'use strict';
  const FC = root.FC, { clamp, lerp } = FC, sh = FC.Art.shade;
  const DEG = Math.PI / 180;
  const POS = { P: [0, 18.4], C: [0, -3.4], '1B': [23.5, 27.5], '2B': [10.5, 36], SS: [-11, 36], '3B': [-24, 27], LF: [-39, 76], CF: [0, 91], RF: [39, 76] };
  const BASE = [[0, 0], [19.4, 19.4], [0, 38.8], [-19.4, 19.4], [0, 0]];
  const CAM = { y: -46, z: 40, a: 26.5 * DEG };

  const SKIN = ['#D9A27C', '#E3B08C', '#C58C67', '#CF9A74'];

  class Field {
    constructor(cv, o = {}) {
      this.cv = cv; this.c = cv.getContext('2d'); this.o = o; this.cam = o.cam || CAM; this.t = 0; this.fx = []; this.ball = null; this.run = []; this.off = {}; this.lab = null; this.dead = false;
      this.home = FC.TEAMS[o.home || 'HT']; this.away = FC.TEAMS[o.away || 'SS']; this.park = o.park || FC.PARKS.GWJ; this.night = o.night !== false; this.bat = null; this.fld = null; this.side = 0;
      this.seed = FC.hash(this.park.id || 'x'); this.fit();
      this.ro = new ResizeObserver(() => { this.fit(); this.draw(); }); this.ro.observe(cv.parentElement || cv);
    }
    stop() { this.dead = true; this.ro.disconnect(); if (this.raf) cancelAnimationFrame(this.raf); }
    fit() {
      const b = (this.cv.parentElement || this.cv).getBoundingClientRect(), d = Math.min(2, root.devicePixelRatio || 1), w = Math.max(280, b.width || 640), h = Math.max(180, this.o.h ? this.o.h(w) : b.height || w * .58);
      this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px'; this.W = w; this.H = h; this.d = d;
      /* 좌우 폴이 화면에 들어오도록 초점거리를 정한다 */
      this.f = Math.min(w / 2 / .66, h * 1.62) * (this.o.zoom || 1); this.cx = w * (this.o.cx || .5); this.cy = h * (this.o.cy || .515); this.bg = null;
    }
    pr(x, y, z = 0) { const M = this.cam, dy = y - M.y, dz = z - M.z, c = Math.cos(M.a), s = Math.sin(M.a), d = Math.max(M.n || 4, dy * c - dz * s), u = dy * s + dz * c; return [this.cx + this.f * x / d, this.cy - this.f * u / d, this.f / d]; }
    fence(a) { const p = this.park, t = Math.min(1, Math.abs(a) / 45); return p.c - (p.c - p.l) * Math.pow(t, 1.35); }
    pol(a, r) { return [Math.sin(a * DEG) * r, Math.cos(a * DEG) * r]; }

    /* ---------- 배경(한 번만 그려 두고 재사용) ---------- */
    back() {
      const o = document.createElement('canvas'); o.width = this.cv.width; o.height = this.cv.height; const g = o.getContext('2d'); g.scale(this.d, this.d);
      const { W, H, night } = this, R = new FC.Rng(this.seed), t = this.home;
      /* 카메라 뒤로 넘어가는 면은 잘라 낸다 */
      const M = this.cam, near = (M.n || 4) + .01, dep = p => (p[1] - M.y) * Math.cos(M.a) - ((p[2] || 0) - M.z) * Math.sin(M.a);
      const cut = pts => { if (pts.every(p => dep(p) >= near)) return pts; const o = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = dep(p), b = dep(q); if (a >= near) o.push(p); if ((a >= near) !== (b >= near)) { const t = (near - a) / (b - a); o.push([0, 1, 2].map(k => (p[k] || 0) + ((q[k] || 0) - (p[k] || 0)) * t)); } }); return o; };
      const path = pts => { g.beginPath(); cut(pts).forEach((p, i) => { const [x, y] = this.pr(p[0], p[1], p[2] || 0); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
      /* 하늘 */
      const sk = g.createLinearGradient(0, 0, 0, H * .4), dome = this.park.dome;
      if (dome) { sk.addColorStop(0, '#3B4147'); sk.addColorStop(1, '#596067'); } else if (night) { sk.addColorStop(0, '#0E1B2E'); sk.addColorStop(.7, '#23395A'); sk.addColorStop(1, '#4A5C78'); } else { sk.addColorStop(0, '#4FA3DE'); sk.addColorStop(1, '#BFE3F5'); }
      g.fillStyle = sk; g.fillRect(0, 0, W, H);
      if (!dome && !night) { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 4; i++) { const x = R.f(0, W), y = R.f(4, H * .1), s = R.f(16, 34); g.beginPath(); g.ellipse(x, y, s * 1.6, s * .42, 0, 0, 7); g.ellipse(x + s * .6, y - s * .25, s * .8, s * .42, 0, 0, 7); g.fill(); } }
      /* 관중석: 담장 뒤 2단. 파울 지역 쪽은 넓게 물러나며 옆으로 이어진다 */
      const rim = a => lerp(this.fence(clamp(a, -45, 45)), 128, clamp((Math.abs(a) - 52) / 10, 0, 1)), SA = 99;
      const ring = (r0, z0, r1, z1, a0, a1, col) => { const p = []; for (let a = a0; a <= a1; a += 3) p.push([...this.pol(a, rim(a) + r0), z0]); for (let a = a1; a >= a0; a -= 3) p.push([...this.pol(a, rim(a) + r1), z1]); path(p); g.fillStyle = col; g.fill(); };
      const st = night ? ['#2A3038', '#343B45', '#20252C'] : ['#8D959C', '#A9B0B6', '#6F777E'];
      ring(1, 2, 34, 17, -SA, SA, st[0]); ring(34, 17, 36, 21, -SA, SA, st[2]); ring(36, 21, 62, 36, -SA, SA, st[1]);
      /* 관중 */
      const crowd = [t.c, t.c, '#F2F3F4', this.away.c, '#E9C9A8', '#C9CED4', t.c2]; const full = this.o.crowd == null ? .8 : this.o.crowd;
      const cs = this.o.eye ? .5 : .85, cn = this.o.eye ? 1.6 : 1;
      for (const [r0, z0, r1, z1, n] of [[2, 3, 33, 16.5, Math.round(9 * cn)], [37, 22, 61, 35, 7]]) for (let k = n - 1; k >= 0; k--) for (let a = 2 - SA; a <= SA - 2; a += cs) { if (!R.p(full)) continue; const u = (k + R.f(.2, .8)) / n, f = rim(a), [x, y] = this.pol(a + R.f(-.3, .3), f + lerp(r0, r1, u)), q = this.pr(x, y, lerp(z0, z1, u) + 1); if (q[1] < 0 || q[0] < 0 || q[0] > W) continue; g.fillStyle = R.pick(crowd); g.globalAlpha = night ? .78 : .95; const s = Math.max(1.1, q[2] * .62); if (s < 5) g.fillRect(q[0], q[1], s, s * 1.25); else { g.beginPath(); g.ellipse(q[0], q[1] + s * .55, s * .5, s * .62, 0, 0, 7); g.fill(); g.fillStyle = SKIN[(a * 20 + k * 7 | 0) & 3]; g.beginPath(); g.arc(q[0], q[1] - s * .22, s * .3, 0, 7); g.fill(); } } g.globalAlpha = 1;
      /* 타석 화면: 공이 잘 보이도록 가운데 담장 뒤에 짙은 벽을 세운다 */
      if (this.o.eye) { const p = []; for (let a = -7; a <= 7; a += 1) p.push([...this.pol(a, this.fence(a) + 6), 2]); for (let a = 7; a >= -7; a -= 1) p.push([...this.pol(a, this.fence(a) + 6), 12.5]); path(p); g.fillStyle = dome ? '#25352C' : night ? '#1B3427' : '#2C5540'; g.fill(); }
      /* 파울 지역 바닥, 외야 잔디 */
      const gr = night ? ['#2F7A3D', '#36874A', '#2A6E37'] : ['#4FA24A', '#5BB155', '#459441'];
      path([[-150, -40], [150, -40], [112, 70], [77, 62], [0, 60], [-77, 62], [-112, 70]]); g.fillStyle = gr[2]; g.fill();
      /* 파울 지역을 두르는 담장 */
      for (const s of [-1, 1]) { const e = this.pol(51, this.fence(45)), P = [e, [112, 70], [150, -40]]; for (let i = 0; i < 2; i++) { const n = i ? 24 : 7; for (let k = 0; k < n; k++) { const q = u => [s * lerp(P[i][0], P[i + 1][0], u), lerp(P[i][1], P[i + 1][1], u)], A = q(k / n), B = q((k + 1) / n), h = lerp(this.park.w || 3, 2, i ? 1 : k / n), h2 = lerp(this.park.w || 3, 2, i ? 1 : (k + 1) / n); path([[...A, 0], [...B, 0], [...B, h2], [...A, h]]); g.fillStyle = sh(t.c, (k + i) % 2 ? -.12 : -.2); g.fill(); } } }
      const wed = (a0, a1, r0, r1, col) => { const p = []; for (let a = a0; a <= a1 + .01; a += 1.5) p.push(this.pol(a, typeof r1 === 'function' ? r1(a) : r1)); for (let a = a1; a >= a0 - .01; a -= 1.5) p.push(this.pol(a, r0)); path(p); g.fillStyle = col; g.fill(); };
      wed(-51, 51, 0, a => this.fence(clamp(a, -45, 45)), gr[0]);
      for (let i = 0; i < 17; i++) if (i % 2) wed(-51 + i * 6, -45 + i * 6, 30, a => this.fence(clamp(a, -45, 45)), gr[1]);
      wed(-51, 51, 1, 1, gr[0]);
      { const p = []; for (let a = -51; a <= 51; a += 1.5) p.push(this.pol(a, this.fence(clamp(a, -45, 45)))); for (let a = 51; a >= -51; a -= 1.5) p.push(this.pol(a, this.fence(clamp(a, -45, 45)) - 5)); path(p); g.fillStyle = night ? '#9A5E36' : '#BD7A4B'; g.fill(); } /* 워닝트랙 */
      /* 담장: 홈팀 색 패드와 노란 홈런선 */
      const wh = this.park.w || 3; for (let a = -51; a < 51; a += 3) { const A = this.pol(a, this.fence(clamp(a, -45, 45))), B = this.pol(a + 3, this.fence(clamp(a + 3, -45, 45))), h = this.park.rw && a > 22 ? this.park.rw : wh; path([[...A, 0], [...B, 0], [...B, h], [...A, h]]); g.fillStyle = ((a + 51) / 3) % 2 ? t.c : sh(t.c, -.12); g.fill(); const p = this.pr(...A, h), q = this.pr(...B, h); g.strokeStyle = '#F4D23E'; g.lineWidth = Math.max(1.4, p[2] * .28); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.95)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const a of this.o.eye ? [] : [-42, -22, 0, 22, 42]) { const f = Math.round(this.fence(a)), [x, y] = this.pol(a, f), q = this.pr(x, y, wh * .5); g.font = `${Math.max(8, q[2] * 2)}px Graduate,Georgia,serif`; g.fillText(f, q[0], q[1]); }
      /* 폴 */
      for (const s of [-1, 1]) { const [x, y] = this.pol(45 * s, this.fence(45)), a = this.pr(x, y, 0), b = this.pr(x, y, 17); g.strokeStyle = '#F4D23E'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      /* 전광판 */
      { const y = this.fence(0) + 40, a = this.pr(-21, y, 25), b = this.pr(21, y, 25), c = this.pr(0, y, 42); const w = b[0] - a[0], h = Math.max(16, a[1] - c[1]); if (c[1] > -h * .5) { g.fillStyle = '#14181A'; g.fillRect(a[0], a[1] - h, w, h); g.fillStyle = t.c; g.fillRect(a[0], a[1] - h, w, h * .24); g.fillStyle = '#EDEFEA'; g.font = `${Math.max(7, h * .3)}px "Black Han Sans",sans-serif`; g.fillText(this.o.board || `${this.away.n} : ${t.n}`, this.cx, a[1] - h * .36); } }
      /* 조명탑 */
      if (!dome) for (const a of [-50, -27, 27, 50]) { const [x, y] = this.pol(a, this.fence(clamp(a, -45, 45)) + 60), b = this.pr(x, y, 30), c = this.pr(x, y, 62), w = Math.max(16, c[2] * 11); g.strokeStyle = night ? '#4C545E' : '#7E868D'; g.lineWidth = Math.max(2, c[2] * .9); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.stroke(); g.fillStyle = night ? '#525A64' : '#8A9298'; g.fillRect(c[0] - w / 2, c[1] - w * .28, w, w * .5); if (night) { const gl = g.createRadialGradient(c[0], c[1], 1, c[0], c[1], w * 2.4); gl.addColorStop(0, 'rgba(255,250,225,.6)'); gl.addColorStop(1, 'rgba(255,250,225,0)'); g.fillStyle = gl; g.fillRect(c[0] - w * 2.4, c[1] - w * 2.4, w * 4.8, w * 4.8); } g.fillStyle = night ? '#FFF9E2' : '#D8DCDF'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(c[0] - w * .36 + i * w * .24, c[1] - w * .13 + j * w * .22, w * .075, 0, 7); g.fill(); } }
      /* 내야 흙 */
      const dirt = night ? '#A9673B' : '#C98A58', dk = night ? '#935731' : '#B87A4B', arc = []; for (let a = -74; a <= 74; a += 4) arc.push([Math.sin(a * DEG) * 29, 18.4 + Math.cos(a * DEG) * 29]);
      path([[0, -2.5], [-28.6, 25.5], ...arc, [28.6, 25.5]]); g.fillStyle = dirt; g.fill();
      path([[0, 4.5], [15.2, 19.4], [0, 34.3], [-15.2, 19.4]]); g.fillStyle = gr[0]; g.fill(); path([[0, 4.5], [7.6, 12], [-7.6, 27], [-15.2, 19.4]]); g.fillStyle = gr[1]; g.fill();
      const disc = (x, y, r, col) => { const p = []; for (let a = 0; a < 360; a += 15) p.push([x + Math.cos(a * DEG) * r, y + Math.sin(a * DEG) * r]); path(p); g.fillStyle = col; g.fill(); };
      disc(0, 0, 4.8, dirt); disc(0, 18.4, 2.9, dk); disc(0, 18.7, 2.3, dirt);
      /* 라인·베이스 */
      g.strokeStyle = '#F5F6F2'; g.lineWidth = 1.8; const ln = (a, b) => { const p = this.pr(...a), q = this.pr(...b); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
      for (const s of [-1, 1]) ln([s * .6, .6], this.pol(45 * s, this.fence(45))); g.lineWidth = 1.1; for (const s of [-1, 1]) { path([[s * .55, -1], [s * 1.9, -1], [s * 1.9, 1.2], [s * .55, 1.2]]); g.stroke(); }
      for (const [x, y] of BASE.slice(1, 4)) { path([[x - .62, y], [x, y - .62], [x + .62, y], [x, y + .62]]); g.fillStyle = '#fff'; g.fill(); } path([[-.4, .4], [.4, .4], [.4, 0], [0, -.4], [-.4, 0]]); g.fillStyle = '#fff'; g.fill(); path([[-.45, 18.6], [.45, 18.6], [.45, 18.35], [-.45, 18.35]]); g.fill();
      if (night && !dome) { const v = g.createRadialGradient(W / 2, H * .55, H * .2, W / 2, H * .55, W * .75); v.addColorStop(0, 'rgba(255,248,220,.07)'); v.addColorStop(1, 'rgba(6,12,20,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H); }
      return o;
    }

    /* ---------- 선수 ---------- */
    man(x, y, o) {
      const q = this.pr(x, y, 0), g = this.c, base = clamp(this.H / 330, .72, 1.7), s = this.sc ? this.sc(q) : (13 + q[2] * 1.45) * base * .066 * (this.o.sp || 1), T = o.t, wh = o.home, sho = wh ? '#FBFBF8' : sh(T.c, .06), tr = wh ? T.c : '#fff', pan = wh ? '#F2F2EE' : '#D9DCDE', cap = T.c, f = o.face || 1, w = o.run ? Math.sin(this.t * .018 + (o.ph || 0)) : 0;
      g.save(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(q[0] + 3 * s, q[1], 7.5 * s, 2.5 * s, 0, 0, 7); g.fill(); g.translate(q[0], q[1]); g.scale(s * f, s); g.lineCap = 'round'; g.lineJoin = 'round';
      const L = (a, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); a.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
      const p = o.pose || 'field', cr = p === 'catch' ? 6 : p === 'field' ? 2 : 0, wd = p === 'pitch' ? this.wind || 0 : 0;
      /* 다리 */
      if (p === 'catch') { L([[-2, -8], [-6, -5], [-4, 0]], pan, 3.6); L([[2, -8], [6, -5], [4, 0]], pan, 3.6); L([[-5, 0], [-2.5, 0]], '#1b1b1b', 2.4); L([[3, 0], [5.5, 0]], '#1b1b1b', 2.4); }
      else if (o.run) { L([[0, -11], [3 + w * 3.5, -6], [w * 7, -.5 - Math.max(0, w) * 2]], pan, 3.6); L([[0, -11], [-w * 3.5 + 2, -6], [-w * 7, -.5 - Math.max(0, -w) * 2]], pan, 3.6); L([[w * 7, -.5 - Math.max(0, w) * 2], [w * 7 + 2, -.5 - Math.max(0, w) * 2]], T.c, 2.6); L([[-w * 7, -.5 - Math.max(0, -w) * 2], [-w * 7 + 2, -.5 - Math.max(0, -w) * 2]], T.c, 2.6); }
      else if (wd > 0 && wd < .62) { L([[0, -11], [-1, -5], [-1.5, 0]], pan, 3.6); L([[0, -11], [5, -12 * wd * 1.6 - 3], [3.5, -4 - 8 * wd]], pan, 3.6); L([[-3, 0], [.5, 0]], '#1b1b1b', 2.4); }
      else { const sp = p === 'bat' ? 4.5 : wd ? 6.5 : 3.5; L([[-1.2, -11 + cr], [-sp, -5.5 + cr * .5], [-sp, 0]], pan, 3.7); L([[1.2, -11 + cr], [sp, -5.5 + cr * .5], [sp, 0]], pan, 3.7); L([[-sp - .8, 0], [-sp + 1.6, 0]], '#1b1b1b', 2.4); L([[sp - .8, 0], [sp + 1.6, 0]], '#1b1b1b', 2.4); L([[-sp, -3], [-sp, -1.5]], T.c, 3.7); L([[sp, -3], [sp, -1.5]], T.c, 3.7); }
      /* 몸통 */
      const ty = -11 + cr; g.fillStyle = sho; g.beginPath(); g.moveTo(-4, ty); g.lineTo(-5, ty - 9); g.quadraticCurveTo(0, ty - 11.5, 5, ty - 9); g.lineTo(4, ty); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.13)'; g.beginPath(); g.moveTo(1.2, ty); g.lineTo(1.7, ty - 10.3); g.lineTo(5, ty - 9); g.lineTo(4, ty); g.closePath(); g.fill(); g.fillStyle = '#17181a'; g.fillRect(-4, ty - 1.2, 8, 1.5);
      if (o.no != null && s > .62) { g.save(); g.scale(f, 1); g.fillStyle = tr; g.font = '5.800px Graduate,Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.no, 0, ty - 5.3); g.restore(); }
      /* 팔 */
      const sk = '#E3B08C';
      if (p === 'bat') { const sw = this.sw || 0; if (sw) { const a = lerp(-2.3, 1.3, sw); L([[-3, ty - 8], [3 + Math.cos(a), ty - 6]], sho, 3); L([[3, ty - 8], [4, ty - 6]], sk, 2.2); const bx = 4, by = ty - 6; L([[bx, by], [bx + Math.cos(a * .8) * 13, by + Math.sin(a * .35) * 6]], '#D7A865', 2.3); } else { L([[-3.5, ty - 8], [-6, ty - 9], [-5, ty - 12]], sho, 3); L([[3.5, ty - 8], [-1, ty - 10], [-4, ty - 12]], sk, 2.2); L([[-4.5, ty - 12], [-9.5, ty - 24]], '#D7A865', 2.4); } }
      else if (p === 'pitch') { if (wd >= .62) { const a = lerp(-1.9, .9, (wd - .62) / .38); L([[-4, ty - 8], [-8, ty - 5]], sho, 3); L([[4, ty - 8.5], [4 + Math.cos(a) * 6, ty - 8.5 + Math.sin(a) * 6]], sho, 3); L([[4 + Math.cos(a) * 6, ty - 8.5 + Math.sin(a) * 6], [4 + Math.cos(a) * 10, ty - 8.5 + Math.sin(a) * 10]], sk, 2.2); } else { const u = wd > 0 ? 3 : 0; L([[-4, ty - 8], [-3, ty - 5 - u], [0, ty - 6 - u]], sho, 3); L([[4, ty - 8], [4, ty - 5 - u], [1, ty - 6 - u]], sho, 3); g.fillStyle = '#7A4A28'; g.beginPath(); g.arc(0, ty - 6.5 - u, 2.6, 0, 7); g.fill(); } }
      else if (p === 'catch') { L([[-4, ty - 7], [-6, ty - 3], [-1, ty - 3]], sho, 3); L([[4, ty - 7], [5, ty - 3], [2, ty - 3]], sho, 3); g.fillStyle = '#7A4A28'; g.beginPath(); g.arc(0, ty - 4, 3.2, 0, 7); g.fill(); }
      else if (o.run) { L([[-4, ty - 8], [-5 - w * 3, ty - 4], [-2 - w * 5, ty - 3]], sho, 2.9); L([[4, ty - 8], [5 + w * 3, ty - 4], [5 + w * 5, ty - 4]], sho, 2.9); if (o.gl) { g.fillStyle = '#7A4A28'; g.beginPath(); g.arc(6, ty - 3, 2.4, 0, 7); g.fill(); } }
      else if (o.up) { L([[-4, ty - 8], [-5, ty - 14]], sho, 3); L([[4, ty - 8], [4, ty - 15]], sho, 3); g.fillStyle = '#7A4A28'; g.beginPath(); g.arc(-4, ty - 16, 3, 0, 7); g.fill(); }
      else if (o.joy) { L([[-4, ty - 8], [-8, ty - 14]], sho, 3); L([[4, ty - 8], [8, ty - 14]], sho, 3); L([[-8, ty - 14], [-9, ty - 16]], sk, 2.2); L([[8, ty - 14], [9, ty - 16]], sk, 2.2); }
      else { L([[-4, ty - 8], [-5.5, ty - 3], [-3, ty]], sho, 3); L([[4, ty - 8], [5.5, ty - 3], [3, ty]], sho, 3); g.fillStyle = '#7A4A28'; g.beginPath(); g.arc(-3, ty + 1, 2.7, 0, 7); g.fill(); }
      /* 머리 */
      const hy = ty - 13.5; g.fillStyle = sk; g.beginPath(); g.arc(0, hy, 4, 0, 7); g.fill(); g.fillStyle = 'rgba(120,60,30,.22)'; g.beginPath(); g.arc(1.2, hy + .5, 3.5, -.6, 1.8); g.fill(); const hc = o.helm ? sh(T.c, -.08) : cap; g.fillStyle = hc; g.beginPath(); g.arc(0, hy - .7, 4.3, Math.PI, 0); g.closePath(); g.fill(); g.fillStyle = sh(T.c, .3); g.beginPath(); g.ellipse(-1.7, hy - 3, 1.3, .8, -.6, 0, 7); g.fill(); g.fillStyle = wh ? T.c2 : hc; const br = p === 'bat' || o.run ? 1 : 0; if (br) g.fillRect(2, hy - 1.4, 4.2, 1.3); else g.fillRect(-4.3, hy - 1.3, 8.6, 1.2); if (o.helm) { g.fillStyle = hc; g.fillRect(-4.2, hy - 1, 2, 3.4); } if (p === 'catch') { g.strokeStyle = '#2a2d30'; g.lineWidth = .9; g.strokeRect(-3, hy - .5, 6, 4); }
      g.restore();
    }
    tag(x, y, txt, up = 0) { const q = this.pr(x, y, 0), g = this.c, fs = clamp(this.W / 62, 10, 14); g.font = `600 ${fs}px Pretendard,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(txt).width + 8, yy = q[1] + 9 - up; g.fillStyle = 'rgba(12,16,18,.66)'; g.beginPath(); g.roundRect ? g.roundRect(q[0] - w / 2, yy - fs * .72, w, fs * 1.45, 4) : g.rect(q[0] - w / 2, yy - fs * .72, w, fs * 1.45); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, q[0], yy + .5); }

    /* ---------- 장면 ---------- */
    /* st: {def:{pos:{n,no}}, bat:{n,no,side}, on:[{n,no}|null ×3], top} */
    set(st) { this.st = st; this.side = st.top ? 0 : 1; this.draw(); }
    draw() {
      if (this.dead) return; const g = this.c, st = this.st || {}; if (!this.bg) this.bg = this.back(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0); g.scale(this.d, this.d);
      const top = st.top !== false, D = top ? this.home : this.away, B = top ? this.away : this.home, L = [];
      if (st.def !== null) for (const k in POS) { const o = this.off[k] || POS[k], d = (st.def || {})[k] || {}; L.push({ y: o[1], f: () => this.man(o[0], o[1], { t: D, home: top, no: d.no, pose: k === 'P' ? 'pitch' : k === 'C' ? 'catch' : 'field', run: o[2] === 1, up: o[2] === 2, joy: o[2] === 3, gl: 1, face: o[3] || (k === 'P' && d.th !== 'L' ? -1 : 1), ph: k.charCodeAt(0) }) }); if (d.n && this.o.names !== false && !this.busy && (this.W > 540 || k === 'P')) L.push({ y: -99 + o[1] * .001, z: 1, f: () => this.tag(o[0], o[1], d.n) }); }
      const Bm = (x, y, p, o) => L.push({ y, f: () => this.man(x, y, Object.assign({ t: B, home: !top, no: p && p.no, helm: 1 }, o)) });
      if (!this.busy) { (st.on || []).forEach((r, i) => { if (r) { const b = BASE[i + 1], n = BASE[i + 2] || BASE[0], k = i === 2 ? .1 : .13; Bm(lerp(b[0], n[0], k), lerp(b[1], n[1], k), r, { pose: 'field', face: i === 0 ? -1 : 1 }); if (r.n && this.o.names !== false && this.W > 540) L.push({ y: -98, z: 1, f: () => this.tag(lerp(b[0], n[0], k), lerp(b[1], n[1], k), r.n, clamp(this.H * .155, 44, 78)) }); } }); }
      for (const r of this.run) if (!r.hide) Bm(r.x, r.y, r.p, { run: r.go, face: r.f || 1, joy: r.joy });
      if (st.bat && !this.nobat) { const l = st.bat.side === 'L'; Bm(l ? 2.7 : -2.7, .2, st.bat, { pose: 'bat', face: l ? -1 : 1 }); }
      L.sort((a, b) => (a.z || 0) - (b.z || 0) || b.y - a.y); for (const x of L) x.f();
      const b = this.ball; if (b) { const s = this.pr(b.x, b.y, 0), q = this.pr(b.x, b.y, b.z), r = clamp(q[2] * .42, 2.3, 6) * clamp(this.H / 330, .8, 1.5); if (b.tr) { g.lineCap = 'round'; b.tr.forEach((p, i) => { if (!i) return; const u = this.pr(...b.tr[i - 1]), v = this.pr(...p); g.strokeStyle = `rgba(255,255,255,${i / b.tr.length * .55})`; g.lineWidth = r * i / b.tr.length; g.beginPath(); g.moveTo(u[0], u[1]); g.lineTo(v[0], v[1]); g.stroke(); }); } g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(s[0], s[1], r, r * .45, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.strokeStyle = '#D23B3B'; g.lineWidth = .8; g.beginPath(); g.arc(q[0] - r * .7, q[1], r * .8, -.8, .8); g.stroke(); }
      for (const f of this.fx) { const q = f.s ? [f.x, f.y] : this.pr(f.x, f.y, f.z); g.globalAlpha = clamp(f.l, 0, 1); g.fillStyle = f.c; g.beginPath(); g.arc(q[0], q[1], f.r, 0, 7); g.fill(); g.globalAlpha = 1; }
      if (this.lab) { const l = this.lab, k = clamp(l.k, 0, 1), fs = clamp(this.W * .105, 34, 92) * (1 + (1 - k) * .5); g.save(); g.globalAlpha = k * (l.o == null ? 1 : l.o); g.translate(this.W / 2, this.H * .37); g.transform(1, -.05, -.12, 1, 0, 0); g.font = `${fs}px "Black Han Sans",Pretendard,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = fs * .17; g.strokeStyle = l.c || '#15181a'; g.strokeText(l.t, 0, 0); g.fillStyle = '#fff'; g.fillText(l.t, 0, 0); g.restore(); }
    }

    /* ---------- 애니메이션 ---------- */
    anim(ms, f) { return new Promise(res => { if (this.dead) return res(); if (ms <= 0) { f(1); this.draw(); return res(); } let t0 = null; const k = t => { if (this.dead) return res(); if (t0 == null) t0 = t; const u = Math.min(1, (t - t0) / ms); this.t = t; f(u, t - t0); this.fx = this.fx.filter(x => { x.l -= .018; x.x += x.vx || 0; x.y += x.vy || 0; if (x.s) x.vy += .09; return x.l > 0; }); this.draw(); if (u < 1) this.raf = requestAnimationFrame(k); else res(); }; this.raf = requestAnimationFrame(k); }); }
    say(t, c) { this.lab = { t, k: 0, c }; }
    async pitch(sp, loc) { /* 투구: 와인드업 뒤 공이 날아온다 */
      const x1 = (loc ? loc.x : 0) * .42, z1 = 1 + (loc ? loc.y : 0) * .38; await this.anim(430 / sp, u => { this.wind = u; }); const x0 = ((this.st || {}).def || {}).P && this.st.def.P.th === 'L' ? .5 : -.5; this.ball = { x: x0, y: 17, z: 1.9, tr: [] };
      await this.anim(300 / sp, u => { this.wind = 1; const b = this.ball; b.x = lerp(x0, x1, u); b.y = lerp(17, .2, u); b.z = lerp(1.9, z1, u) + Math.sin(u * 3.14) * .25; b.tr.push([b.x, b.y, b.z]); if (b.tr.length > 9) b.tr.shift(); }); this.wind = 0;
    }
    async catchBall(sp) { this.ball = null; await this.anim(140 / sp, () => { }); }
    /* 타구. e: 엔진 이벤트, info(id) → {n,no} */
    async hit(e, sp, info) {
      const z = e.z, g = this, k = e.k, a = (z.ang || 0), hr = k === 'HR', D0 = z.dist || 20, to = this.pol(a, D0), G = z.bt === 'G', st = this.st, H = G ? .5 : z.bt === 'L' ? 3.2 + D0 * .018 : z.bt === 'P' ? 21 : 9 + D0 * .2;
      const T1 = (G ? 480 + D0 * 17 : z.bt === 'L' ? 520 + D0 * 11 : z.bt === 'P' ? 1900 : 1250 + D0 * 13) * (hr ? 1.15 : 1), fly = hr ? T1 : T1;
      this.busy = 1; this.nobat = 0; const F = z.f, home = POS[F] || POS.CF, caught = (k === 'O' || k === 'SF' || k === 'LDP') && !G, out = caught || k === 'O' || k === 'DP' || k === 'FC' || k === 'SH';
      const wall = this.fence(a) - 1.5, stopR = Math.min(D0 + (hr ? 0 : k === '2B' || k === '3B' ? 22 : G ? 4 : 12), hr ? 999 : wall), stop = this.pol(a, stopR), T2 = out || hr ? 0 : k === '1B' ? 420 : 850, tot = T1 + T2;
      await this.anim(120 / sp, u => { this.sw = u; });
      /* 주자 준비 */
      const rn = []; const P = n => n >= 4 ? [0, 0] : BASE[n]; for (const m of e.moves) { const w = info(m.id); rn.push({ m, p: w, from: m.from, to: m.to, x: P(m.from)[0], y: P(m.from)[1] }); } for (let i = 0; i < 3; i++) { const id = e.bs0[i]; if (id && !rn.some(r => r.m.id === id)) rn.push({ m: { id, out: false }, p: info(id), from: i + 1, to: i + 1, x: BASE[i + 1][0], y: BASE[i + 1][1] }); }
      this.run = rn; const leg = hr ? 1150 : 1020, rt = r => (r.to - r.from) * leg;
      const mvR = t => { for (const r of rn) { const n = r.to - r.from; if (n <= 0) { r.go = 0; continue; } const hold = caught && r.from > 0 ? T1 : 0, u = clamp((t - hold) / rt(r), 0, 1) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, A = P(r.from + i), B = r.from + i + 1 >= 4 ? [0, 0] : BASE[r.from + i + 1]; r.x = lerp(A[0], B[0], f); r.y = lerp(A[1], B[1], f); r.go = u < n ? 1 : 0; r.f = B[0] > A[0] ? 1 : -1; if (u >= n && r.to >= 4) r.hide = !hr || t > hold + rt(r) + 500; if (u >= n && r.m.out) r.hide = t > hold + rt(r) + 260; } };
      const endR = Math.max(0, ...rn.map(r => (r.to - r.from) * leg + (caught && r.from > 0 ? T1 : 0))), len = Math.max(tot, Math.min(endR, hr ? 4300 : 3600)) + (hr ? 500 : 0);
      this.ball = { x: 0, y: .5, z: 1, tr: [] }; const goal = out ? to : stop; let thr = null; const tBase = k === 'FC' || k === 'DP' ? 2 : caught ? 0 : 1; let shown = 0;
      const word = hr ? '홈런!' : k === '1B' ? '안타' : k === '2B' ? '2루타' : k === '3B' ? '3루타' : k === 'E' ? '실책' : k === 'DP' || k === 'LDP' ? '병살' : k === 'SF' ? '희생플라이' : k === 'SH' ? '희생번트' : '아웃';
      await this.anim(len / sp, (u, ms) => {
        const t = ms * sp, b = this.ball; this.sw = t < 160 ? 1 : 0; if (t > 200) this.nobat = 1; mvR(t);
        if (b) { if (t <= T1) { const v = t / T1; b.x = to[0] * v; b.y = to[1] * v; b.z = G ? Math.abs(Math.sin(v * Math.PI * (2 + D0 / 16))) * .9 * (1 - v * .6) + .12 : lerp(1, caught ? 1.8 : .1, v) + Math.sin(v * Math.PI) * H; if (hr && v > .97) for (let i = 0; i < 3; i++) this.fx.push({ x: b.x + FC.R.f(-3, 3), y: b.y, z: b.z + FC.R.f(-1, 2), vy: .1, r: FC.R.f(1.5, 3), l: 1, c: '#fff' }); }
          else if (!out && !hr && t <= T1 + T2) { const v = 1 - Math.pow(1 - (t - T1) / T2, 2); b.x = lerp(to[0], stop[0], v); b.y = lerp(to[1], stop[1], v); b.z = Math.abs(Math.sin(v * 9)) * (1 - v) * 1.5 + .1; }
          else if (hr) { b.z -= .25 * sp; if (b.z < 3) this.ball = null; }
          else { /* 송구 */ if (!thr) { const tb = caught ? (e.k === 'SF' ? 4 : 2) : k === '1B' || k === 'E' ? 2 : k === '2B' ? 2 : k === '3B' ? 3 : tBase; thr = { t0: t, a: [b.x, b.y], b: P(tb), d: 0 }; thr.d = Math.max(230, Math.hypot(thr.a[0] - thr.b[0], thr.a[1] - thr.b[1]) * 21); } const v = clamp((t - thr.t0 - 160) / thr.d, 0, 1); b.x = lerp(thr.a[0], thr.b[0], v); b.y = lerp(thr.a[1], thr.b[1], v); b.z = 1.3 + Math.sin(v * Math.PI) * thr.d * .004; if (v >= 1) { if (k === 'DP' && !thr.n) { thr = { t0: t - 120, a: P(2), b: P(1), d: 380, n: 1 }; } else this.ball = null; } }
          if (this.ball) { b.tr.push([b.x, b.y, b.z]); if (b.tr.length > 14) b.tr.shift(); } }
        /* 수비 움직임 */
        const go = clamp(t / (T1 + (out ? 0 : T2)), 0, 1), tg = hr ? this.pol(a, wall) : goal, pos = [lerp(home[0], tg[0], go), lerp(home[1], tg[1], go)]; this.off[F] = [pos[0], pos[1], go < 1 ? 1 : caught && t < T1 + 500 ? 2 : 0, tg[0] >= home[0] ? 1 : -1]; if (F !== '1B' && (G || k === 'SH')) this.off['1B'] = [lerp(21, 19, clamp(t / 700, 0, 1)), lerp(23, 19.8, clamp(t / 700, 0, 1)), t < 700 ? 1 : 0]; if (k === 'DP' || k === 'FC') { const w = F === 'SS' || F === '3B' ? '2B' : 'SS', h = POS[w]; this.off[w] = [lerp(h[0], 0, clamp(t / 800, 0, 1)), lerp(h[1], 39, clamp(t / 800, 0, 1)), t < 800 ? 1 : 0]; }
        if (F === 'LF' || F === 'CF' || F === 'RF') for (const w of ['LF', 'CF', 'RF']) if (w !== F) { const h = POS[w], v = go * .28; this.off[w] = [lerp(h[0], tg[0], v), lerp(h[1], tg[1], v), go < 1 ? 1 : 0, tg[0] > h[0] ? 1 : -1]; }
        if (!shown && t > (hr ? T1 * .82 : caught ? T1 : out ? T1 + 420 : T1 + 150)) { shown = t; this.say(word, hr ? this[e.top ? 'away' : 'home'].c : out ? '#2b2f33' : '#1F6A33'); if (hr) this.party(this[e.top ? 'away' : 'home']); }
        if (this.lab) this.lab.k = Math.min(1, (t - shown) / 170);
      });
      this.ball = null; await this.anim(380 / sp, u => { if (this.lab) this.lab.o = 1 - u; }); this.clear();
    }
    party(T) { const R = FC.R; for (let i = 0; i < 90; i++) this.fx.push({ s: 1, x: R.f(0, this.W), y: R.f(-30, this.H * .3), vx: R.f(-.6, .6), vy: R.f(.6, 2.2), r: R.f(1.6, 3.6), l: R.f(1.2, 2.2), c: R.pick([T.c, T.c2, '#fff', '#F4D23E']) }); }
    async flash(t, c, sp = 1, hold = 460) { this.say(t, c); await this.anim(150 / sp, u => { this.lab.k = u; }); await this.anim(hold / sp, () => { }); await this.anim(200 / sp, u => { this.lab.o = 1 - u; }); this.lab = null; this.draw(); }
    /* 걸어서 이동·도루 */
    async walk(moves, sp, info, run) { this.busy = 1; const rn = moves.map(m => ({ m, p: info(m.id), from: m.from, to: m.to })); this.run = rn; for (let i = 0; i < 3; i++) { const o = (this.st.on || [])[i]; if (o && !moves.some(m => m.id === o.id)) rn.push({ p: o, from: i + 1, to: i + 1, st: 1 }); } this.nobat = moves.some(m => m.from === 0); const P = n => n >= 4 ? [0, 0] : BASE[n]; await this.anim((run ? 900 : 1150) / sp, u => { for (const r of rn) { const A = P(r.from), B = P(r.to); r.x = lerp(A[0], B[0], u); r.y = lerp(A[1], B[1], u); r.go = r.from !== r.to && u < 1; r.f = B[0] >= A[0] ? 1 : -1; } }); this.clear(); }
    clear() { this.run = []; this.off = {}; this.ball = null; this.lab = null; this.busy = 0; this.nobat = 0; this.sw = 0; this.wind = 0; }
  }
  FC.Field = Field; Field.POS = POS; Field.BASE = BASE;
})(typeof window !== 'undefined' ? window : globalThis);

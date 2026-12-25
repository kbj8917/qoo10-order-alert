/* 선수마다 다른 폼. 타자는 발 벌림, 낮춘 정도, 손 높이, 방망이 각도, 다리 드는 방식을, 투수는 팔 높이와 다리 높이, 빠르기를
   특징 표(look.st, look.pt)에 맞춘다. 실제 타자·투수의 움직임 기록 가운데 가장 비슷한 것을 고르고, 남는 차이만큼만 자세를 옮긴 뒤
   팔다리를 다시 푼다. 스윙이 시작될 때는 기록 그대로의 자세로 돌아온다 */
(function () {
  'use strict';
  const FC = window.FC, G3 = FC.G3, G = FC.G4; if (!G || !G.Actor) return;
  const { clamp } = FC, B = G.B, Q = G.Q, A = G.Actor.prototype, SD = ['L', 'R'], RD = Math.PI / 180;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const mul = (a, b) => { const o = [0, 0, 0, 1]; Q.mul(o, 0, a, 0, b, 0); return o; }, cj = q => [-q[0], -q[1], -q[2], q[3]], rot = (q, v) => { const o = [0, 0, 0]; Q.rot(o, 0, q, 0, v[0], v[1], v[2]); return o; }, get = (q, i) => [q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]], put = (q, i, v) => { for (let k = 0; k < 4; k++) q[i * 4 + k] = v[k]; };
  let R0 = null; const rig = () => R0 || (R0 = new G.Rig());

  /* ---------- 기록마다 타고난 값 ---------- 앞발 쪽을 + 로 맞춘 값이라 왼손 기록도 그대로 견준다 */
  const NH = new Map(), NP = new Map();
  const natH = c => {
    let n = NH.get(c); if (n) return n; const r = rig(), P = new G.Pose(), L = c.side === 'L', k = L ? -1 : 1, F = (L ? B.RTH : B.LTH) + 2, K = (L ? B.LTH : B.RTH) + 2; c.sample(.02, P); r.fk(P, 1);
    const f = r.at(F), b = r.at(K), sh = r.at(L ? B.RUA : B.LUA), h1 = r.at(B.LHA), h2 = r.at(B.RHA), ax = rot(P.bq, [0, 1, 0]), z = rot(get(P.q, 0), [0, 0, 1]); n = { oz: f[2] - b[2], py: P.pel[1], yaw: Math.atan2(z[0], z[2]) * k, dy: (h1[1] + h2[1]) / 2 - sh[1], el: Math.asin(clamp(ax[1], -1, 1)), y0: f[1], lift: 0 };
    for (let t = 0; t < c.fp10; t += .025) { c.sample(t, P); r.fk(P, 1); n.lift = Math.max(n.lift, r.at(F)[1] - n.y0); } NH.set(c, n); return n;
  };
  const natP = c => {
    let n = NP.get(c); if (n) return n; const r = rig(), P = new G.Pose(), L = c.side === 'L'; c.sample(c.rel, P); r.fk(P, 1); const h = r.at(L ? B.LHA : B.RHA), s = r.at(L ? B.LUA : B.RUA), K = (L ? B.RTH : B.LTH) + 1; n = { an: Math.atan2(h[1] - s[1], Math.abs(h[0] - s[0])) / RD, kn: 0, y0: 0 };
    for (let t = 0; t < c.fp; t += .025) { c.sample(t, P); r.fk(P, 1); n.kn = Math.max(n.kn, r.at(K)[1]); } c.sample(0, P); r.fk(P, 1); n.y0 = r.at(K + 1)[1]; NP.set(c, n); return n;
  };

  /* ---------- 특징 → 목표 값 ---------- */
  const EL = { f: 8, d: 37, u: 64 }, HY = { h: .12, m: -.04, l: -.20 }, LF = { n: .015, t: .08, s: .10, l: .26, h: .42 };
  const goalH = (s, hs) => { const j = ((hs >>> 5) % 100) / 100 - .5; return { oz: -.02 - clamp(s.open || 0, -1, 1) * .42, py: .888 - clamp(s.low == null ? .3 : s.low, 0, .7) * .24, yaw: (-4 + clamp(s.open || 0, -.6, 1) * 42) * RD, dy: (HY[s.hand] != null ? HY[s.hand] : .08) + j * .05, el: ((EL[s.tilt] != null ? EL[s.tilt] : 40) + j * 12) * RD, lift: LF[s.leg] != null ? LF[s.leg] : .12, tap: s.leg === 't' }; };
  const AN = { o: 50, t: 36, s: 5, u: 3 }, KN = { l: .96, n: 1.08, h: 1.20 };
  /* 가장 비슷한 기록 */
  G.pickHit = (list, s, hs) => { const g = goalH(s, hs); let b = null, bd = 1e9; list.forEach((n, i) => { const c = G.clips[n]; if (!c) return; const q = natH(c), d = Math.abs(q.lift - g.lift) * 3.2 + Math.abs(q.dy - g.dy) * 2 + Math.abs(q.el - g.el) * .8 + Math.abs(q.py - g.py) * 2 + ((hs >>> (i % 13)) & 15) / 15 * .42; if (d < bd) { bd = d; b = c; } }); return b; };
  G.pickPit = (list, p, hs) => { const a = AN[p.slot] == null ? (hs % 10 < 3 ? 50 : 36) : AN[p.slot], k = KN[p.kick] || 1.08; let b = null, bd = 1e9; list.forEach((n, i) => { const c = G.clips[n]; if (!c) return; const q = natP(c), d = Math.abs(q.an - a) / 11 + Math.abs(q.kn - k) * 4 + ((hs >>> (i % 13)) & 15) / 15 * .7; if (d < bd) { bd = d; b = c; } }); return b; };

  /* ---------- 타자 ---------- */
  A.styBat = function (P, m) {
    const c = this.hc, s = this.look && this.look.st; if (!c || !s || typeof s !== 'object' || !P.bat || this.batFree) return; let w, u = -1;
    if (m.k === 'stance') w = 1; else if (m.k === 'load') { u = clamp(m.t / m.d, 0, 1); w = 1 - ss(.10, .92, u); } else if (m.k === 'take') w = ss(.15, .95, m.t / m.d); else return;
    const y = this.sy || (this.sy = (() => { const n = natH(c), g = goalH(s, this.hs); return { n, g, oz: clamp(g.oz - n.oz, -.42, .20), py: clamp(g.py - n.py, -.11, .06), yaw: clamp(g.yaw - n.yaw, -.35, .62), dy: clamp(g.dy - n.dy, -.24, .16), el: clamp(g.el - n.el, -.66, .66), up: n.lift > .07 ? clamp(g.lift / n.lift, .12, 2.1) : 1, bump: n.lift > .07 ? 0 : clamp(g.lift - n.lift, 0, .42) }; })()), k = this.lh ? -1 : 1, F = this.lh ? 'R' : 'L', K = this.lh ? 'L' : 'R', tf = this.lh ? B.RTH : B.LTH, tk = this.lh ? B.LTH : B.RTH;
    const r = rig(), q = P.q; r.fk(P, 1); const f = r.at(tf + 2), b = r.at(tk + 2), qf = get(q, tf + 2), qb = get(q, tk + 2), bi = cj(P.bq), hd = SD.map(d => { const h = d === 'L' ? B.LHA : B.RHA, p = r.at(h); return [d, rot(bi, [p[0] - P.bp[0], p[1] - P.bp[1], p[2] - P.bp[2]]), mul(bi, get(q, h))]; });
    /* 다리 드는 방식 */
    if (u >= 0) { const up = Math.max(0, f[1] - y.n.y0), pi = Math.PI; let h = up * y.up + y.bump * Math.sin(pi * Math.pow(u, .85)) ** 2; if (y.g.tap) { h = .075 * Math.abs(Math.sin(2 * pi * u)); f[0] -= k * .11 * Math.sin(pi * u) ** 2; } if (h > .16) { f[0] -= k * .55 * (h - .16); P.pel[0] -= k * .10 * (h - .16); } f[1] += h - up; if (h > .10) qf.splice(0, 4, ...mul(Q.ax(1, 0, 0, Math.min(.5, (h - .10) * 1.6)), qf)); }
    if (w > .002 || u >= 0) {
      /* 몸통: 골반은 다 열고 어깨는 덜 연다. 낮추면 그만큼 숙인다 */
      const yw = k * y.yaw * w, ln = clamp(-y.py * 1.7, -.09, .20) * w, px = P.pel[0], pz = P.pel[2]; for (const [i, a, l] of [[0, 1, 0], [1, .88, .35], [2, .74, .7], [3, .60, 1], [4, .3, .6], [5, 0, .1], [6, .6, 1], [7, .6, 1], [8, .6, 1], [9, .6, 1], [10, .6, 1], [11, .6, 1], [12, .6, 1], [13, .6, 1]]) { if (l) Q.mul(q, i * 4, Q.ax(1, 0, 0, ln * l), 0, q, i * 4); if (a) Q.mul(q, i * 4, Q.ax(0, 1, 0, yw * a), 0, q, i * 4); }
      const y1 = mul(Q.ax(0, 1, 0, yw * .6), Q.ax(1, 0, 0, ln * .8)), rb = rot(y1, [P.bp[0] - px, P.bp[1] - P.pel[1], P.bp[2] - pz]); let bq = mul(y1, [...P.bq]), bp = [px + rb[0], P.pel[1] + rb[1], pz + rb[2]]; P.pel[1] += y.py * w; bp[1] += y.py * w + y.dy * w;
      /* 방망이 각도: 두 손 사이를 축으로 */
      const ax = rot(bq, [0, 1, 0]), hx = Math.hypot(ax[0], ax[2]), g = [bp[0] + ax[0] * .115, bp[1] + ax[1] * .115, bp[2] + ax[2] * .115]; if (hx > .05) { const e = clamp(Math.asin(clamp(ax[1], -1, 1)) + y.el * w, -.35, 1.42) - Math.asin(clamp(ax[1], -1, 1)); bq = mul(Q.ax(-ax[2] / hx, 0, ax[0] / hx, e), bq); const a2 = rot(bq, [0, 1, 0]); bp = [g[0] - a2[0] * .115, g[1] - a2[1] * .115, g[2] - a2[2] * .115]; }
      for (let i = 0; i < 3; i++) P.bp[i] = bp[i]; for (let i = 0; i < 4; i++) P.bq[i] = bq[i]; f[2] += y.oz * w; qf.splice(0, 4, ...mul(Q.ax(0, 1, 0, yw * .85), qf));
    }
    r.fk(P, 1);
    { /* 방망이가 헬멧을 스치지 않게 */ const H = r.pt(B.HD, 0, .10, .01), a = rot(P.bq, [0, 1, 0]), d = [H[0] - P.bp[0], H[1] - P.bp[1], H[2] - P.bp[2]], t = clamp(d[0] * a[0] + d[1] * a[1] + d[2] * a[2], .16, .84), v = [a[0] * t - d[0], a[1] * t - d[1], a[2] * t - d[2]], e = Math.hypot(...v), gap = .205; if (e < gap && e > 1e-4) { const g = [0, 1, 2].map(i => P.bp[i] + a[i] * .115), x = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2], a[0] * v[1] - a[1] * v[0]], n = Math.hypot(...x) || 1, bq = mul(Q.ax(x[0] / n, x[1] / n, x[2] / n, Math.min(.7, (gap - e) / Math.max(.12, t - .115))), P.bq), a2 = rot(bq, [0, 1, 0]); for (let i = 0; i < 3; i++) P.bp[i] = g[i] - a2[i] * .115; for (let i = 0; i < 4; i++) P.bq[i] = bq[i]; } }
    r.leg(F, f[0], f[1], f[2], 1, qf); r.leg(K, b[0], b[1], b[2], 1, qb); for (const [d, p, h] of hd) { const v = rot(P.bq, p); r.arm(d, P.bp[0] + v[0], P.bp[1] + v[1], P.bp[2] + v[2], 1, mul(P.bq, h)); } q.set(r.q.subarray(0, 88));
  };
  /* 방망이 흔드는 크기 */
  const st0 = A.stance; A.stance = function (P, m) { if (m.w0 == null) { m.w0 = 1; const s = this.look && this.look.st; if (s && s.wag != null) m.wag *= .35 + 1.7 * clamp(s.wag, 0, 1); } st0.call(this, P, m); };

  /* ---------- 투수 ---------- 앞다리를 드는 높이 */
  A.styPit = function (P, m) {
    const c = m.c, t = m.t, p = this.look && this.look.pt; if (!p || !c || c.pkh == null || t > c.fp) return; const n = natP(c), up = this.sp1 || (this.sp1 = clamp(1 + ((KN[p.kick] || 1.08) - n.kn) * 2.0, .8, 1.4)); if (Math.abs(up - 1) < .03) return;
    const L = this.lt, d = L ? 'R' : 'L', h = (L ? B.RTH : B.LTH) + 2, r = rig(); r.fk(P, 1); const f = r.at(h), w = 1 - ss(c.fp - .35, c.fp - .05, t), u = Math.max(0, f[1] - n.y0 - .04); if (w <= 0 || u <= 0) return; r.leg(d, f[0], f[1] + u * (up - 1) * w, f[2], 1, get(P.q, h)); P.q.set(r.q.subarray(0, 88));
  };

  /* 한 장면마다 g4-act.js 의 tick 이 부른다 */
  A.sty = function (P, m) { const r = this.s.role; if (r === 'bat') this.styBat(P, m); else if (r === 'pit' && m.k === 'mo' && m.kind === 'pitch') this.styPit(P, m); };
  /* 다리를 높이 드는 타자는 더 일찍 움직이기 시작한다(초) */
  A.loadD = function () { const s = this.look && this.look.st; return ({ n: .64, s: .70, t: .78, l: .80, h: .87 })[s && s.leg] || .72; };
  /* 투수 전신 사진: 글러브 등을 앞으로 보이고 맨손은 주머니 안에 넣는다(전에는 손가락이 글러브 가죽을 뚫고 나왔다) */
  { const S = G3.POSES; if (S && S.cardPit && G3.poseOf) S.cardPit = G3.poseOf(S.cardPit, { ol: [-.75, .6, .25, .35, .1, -.95, 1], al: [.08, 1.14, .30], ar: [-.01, 1.12, .20], or: [.6, .6, .3, 0, 0, 1, 1] }); }
  /* 세트 자세: 글러브 등이 타자를 보고 공 쥔 손은 글러브 속에 있다(전에는 글러브 안쪽과 맨손이 앞을 봤다). 투구 동작의 첫 장면과도 이어진다 */
  { const S = G3.POSES; if (S && S.set && G3.poseOf) S.set = G3.poseOf(S.set, { ol: [-.8, .52, 0, .05, -.05, -1, 1], or: [-.65, .55, .4, .15, .05, .97, 1], al: [-.25, 1.14, .18], ar: [-.28, 1.14, .05] }); }
})();

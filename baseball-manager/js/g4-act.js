/* 선수 동작 재생기: 모션 캡처 클립과 자세 사전을 한 뼈대로 합친다.
   동작이 바뀔 때는 바뀌기 전의 속도를 이어받아 차이를 서서히 없애고(관성 잇기), 손은 방망이·공 위치에 맞춰 다시 푼다 */
(function () {
  'use strict';
  const FC = window.FC, T = window.THREE, G3 = FC.G3, G = FC.G4; if (!T || !G3 || !G) return;
  const { clamp, lerp } = FC, B = G.B, Q = G.Q, CH = G3.CH, N = G3.N, S = G3.POSES, C = G3.CLIPS, PH = 14 * Math.PI / 180, ID = [0, 0, 0, 1];
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, hyp = Math.hypot, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], nrm = G.nrm, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mul = (a, b) => { const o = [0, 0, 0, 1]; Q.mul(o, 0, a, 0, b, 0); return o; }, cj = q => [-q[0], -q[1], -q[2], q[3]], rot = (q, v) => { const o = [0, 0, 0]; Q.rot(o, 0, q, 0, v[0], v[1], v[2]); return o; };
  /* YXZ 오일러 → 쿼터니언 */
  const E = (x, y, z) => { const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2); return [d * b * c + a * e * f, a * e * c - d * b * f, a * b * f - d * e * c, a * b * c + d * e * f]; };
  const put = (q, i, v) => { q[i * 4] = v[0]; q[i * 4 + 1] = v[1]; q[i * 4 + 2] = v[2]; q[i * 4 + 3] = v[3]; }, get = (q, i) => [q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]];
  const SD = [['L', 1], ['R', -1]], O = {}; for (const k in CH) O[k] = CH[k][0];
  let SRG = null; const scr = () => SRG || (SRG = new G.Rig());
  /* 손: 손가락 방향 f, 손바닥 방향 p 를 바라보게 하는 회전 */
  const handQ = (sd, f, p) => { const r = G.RF[sd]; if (!r.gpI) { const q = Q.frame(...r.h, -r.dn[0], -r.dn[1], -r.dn[2]); r.gpI = cj(q); } return mul(Q.frame(...f, ...p), r.gpI); };
  /* 글러브가 공을 향하도록: 낮으면 손가락 아래로, 높으면 위로 */
  const gloveQ = (sd, k, h, f0) => { const u = ss(.52, .98, h), w = 1 - Math.abs(2 * u - 1); return handQ(sd, nrm(f0 || [k * (.28 + .55 * w), 2 * u - 1, .30 * (1 - u) + .06]), nrm([-k * .10, .05 + .35 * (1 - u), 1])); };
  /* 방망이를 쥔 손 */
  const gripHand = (r, sd, bp, bq, off, w, pole) => {
    const ax = rot(bq, [0, 1, 0]), g = add(bp, ax, .115 + off), c = sd === 'L' ? B.LUA : B.RUA, R = G.RF[sd]; let fd = nrm(sub(g, r.at(c))), hq = null, wr = null;
    for (let n = 0; n < 2; n++) { const d = dot(fd, ax), a = nrm(add(fd, ax, -d)); hq = mul(Q.frame(...a, ...ax), R.haI); wr = sub(g, rot(hq, R.grip)); r.arm(sd, wr[0], wr[1], wr[2], w, hq, pole); fd = nrm(sub(r.at(c + 2), r.at(c + 1))); }
  };

  /* ---------- 자세 채널 → 뼈대 ---------- o: {bat 방망이 있음, lh 왼손타자, gh 글러브 손 'L'|'R'} */
  function solve(c, P, o) {
    const r = scr(), q = P.q, hq = E(c[O.pel], c[O.pel + 1], c[O.pel + 2]), s0 = c[O.spn], s1 = c[O.spn + 1], s2 = c[O.spn + 2], ch = mul(mul(hq, E(s0 * .45, s1 * .42, s2 * .45)), E(s0 * .55, s1 * .58, s2 * .55));
    P.pel[0] = c[O.hip]; P.pel[1] = .895 + (c[O.hip + 1] - .965) * .955; P.pel[2] = c[O.hip + 2]; put(q, B.PEL, hq); Q.sl(q, 4, hq, 0, ch, 0, .30); Q.sl(q, 8, hq, 0, ch, 0, .68); put(q, B.SP2, ch);
    const h0 = c[O.hed], h1 = c[O.hed + 1], h2 = c[O.hed + 2], nk = mul(ch, E(h0 * .4, h1 * .42, h2 * .4)); put(q, B.NK, nk); put(q, B.HD, mul(nk, E(h0 * .6, h1 * .58, h2 * .6)));
    for (const [sd, k] of SD) { const L = sd === 'L', f = L ? O.fl : O.fr, yw = c[f + 3], ya = yw * .62 + c[O.pel + 1] * .38 + k * c[O.kn + (L ? 0 : 1)], t = L ? B.LTH : B.RTH, out = E(0, -k * PH, 0), y = E(0, ya, 0); put(q, t, mul(mul(y, E(-.6 - .85 * ss(.9, 1.7, Math.abs(c[O.kn + (L ? 0 : 1)])), 0, 0)), out)); put(q, t + 1, mul(mul(y, E(.5, 0, 0)), out)); const pt = c[f + 4], ft = mul(E(pt, yw, 0), out); put(q, t + 2, ft); put(q, t + 3, pt > .05 ? mul(E(pt * .12, yw, 0), out) : ft); const hang = mul(ch, Q.ax(0, 0, 1, -k * .80)), cl = L ? B.LCL : B.RCL; put(q, cl, ch); for (let i = 1; i < 4; i++) put(q, cl + i, hang); }
    r.fk(P, 1);
    for (const [sd, k] of SD) { const L = sd === 'L', f = L ? O.fl : O.fr, pt = c[f + 4], lo = pt >= 0 ? .1 * Math.cos(pt) + .134 * Math.sin(pt) + .003 : .1 * Math.cos(pt) + .06 * Math.sin(-pt) + .003; void k; r.leg(sd, c[f], Math.max((c[f + 1] - .092) * .955 + .102, lo), c[f + 2], 1, get(q, (L ? B.LTH : B.RTH) + 2)); r.child((L ? B.LTH : B.RTH) + 3); }
    const bw0 = c[O.bw], bw1 = c[O.bw + 1], bat = o.bat && Math.max(bw0, bw1) > .02; let bp = null, bq = null;
    if (bat) { const d = nrm([c[O.bd], c[O.bd + 1], c[O.bd + 2]]); bp = [c[O.bg] - d[0] * .115, c[O.bg + 1] - d[1] * .115, c[O.bg + 2] - d[2] * .115]; bq = Q.arc(0, 1, 0, ...d); }
    const aw = [c[O.aw], c[O.aw + 1]], T0 = [[c[O.al], c[O.al + 1], c[O.al + 2]], [c[O.ar], c[O.ar + 1], c[O.ar + 2]]], near = aw[0] > .5 && aw[1] > .5 && hyp(T0[0][0] - T0[1][0], T0[0][1] - T0[1][1], T0[0][2] - T0[1][2]) < .26;
    for (const [sd, k] of SD) {
      const L = sd === 'L', j = L ? 0 : 1, cl = L ? B.LCL : B.RCL, h = L ? O.hl : O.hr, sh = r.at(cl + 1); let tg = add(sh, rot(ch, [c[h] * 1.05, c[h + 1] * 1.05, c[h + 2] * 1.05])); const w = Math.min(1, aw[j]); if (w > 0) tg = [0, 1, 2].map(i => lerp(tg[i], T0[j][i], w)); const bw = bat ? (L ? bw0 : bw1) : 0; if (bw > .02) { const g = add(bp, rot(bq, [0, .115, 0])); tg = [0, 1, 2].map(i => lerp(tg[i], g[i], bw)); }
      /* 어깨는 팔을 따라 올라가고 나간다 */
      const d = rot(cj(ch), sub(tg, sh)).map(v => v / .557), up = clamp(d[1], 0, 1), fw = clamp(d[2], -.6, 1), inn = clamp(-k * d[0], 0, 1); put(r.q, cl, mul(mul(ch, Q.ax(0, 1, 0, -k * (.28 * Math.max(0, fw) + .22 * inn - .22 * Math.max(0, -fw)))), Q.ax(0, 0, 1, k * .46 * Math.pow(up, 1.25)))); r.child(cl + 1); r.child(cl + 2); r.child(cl + 3);
      const e = L ? O.el : O.er, pole = add(r.at(cl + 1), rot(ch, [c[e], c[e + 1], c[e + 2]])); let hq2 = null; const oi = L ? O.ol : O.or;
      if (oi != null && c[oi + 6] > .5) hq2 = handQ(sd, nrm([c[oi], c[oi + 1], c[oi + 2]]), nrm([c[oi + 3], c[oi + 4], c[oi + 5]])); else if (w > .5 && o.gh === sd) hq2 = gloveQ(sd, k, tg[1] + (P.pel[1] < .62 ? .30 : 0)); else if (near && o.gh) { const g = T0[1 - j], u = ss(.52, .98, tg[1]); hq2 = handQ(sd, nrm([k * .2, 2 * u - 1 + .02, .35]), nrm([(g[0] - tg[0]) * 5 - k * .5, .1, .55])); }
      if (bw < 1) r.arm(sd, tg[0], tg[1], tg[2], 1, hq2, pole); if (bw > .02) gripHand(r, sd, bp, bq, (L === !o.lh ? -1 : 1) * .0475, bw, pole);
    }
    if (bat) { /* 두 손이 닿지 않으면 방망이를 당긴다 */ let ox = 0, oy = 0, oz = 0, n = 0; const ax = rot(bq, [0, 1, 0]); for (const [sd] of SD) { const w = sd === 'L' ? bw0 : bw1; if (w < .5) continue; const c0 = sd === 'L' ? B.LHA : B.RHA, g = add(bp, ax, .115 + (sd === (o.lh ? 'R' : 'L') ? -.0475 : .0475)), wr = r.pt(c0, ...G.RF[sd].grip); ox += wr[0] - g[0]; oy += wr[1] - g[1]; oz += wr[2] - g[2]; n++; } if (n) { bp[0] += ox / n; bp[1] += oy / n; bp[2] += oz / n; } }
    q.set(r.q.subarray(0, 88)); if (bat) { P.bp.set(bp); P.bq.set(bq); P.bat = 1; P.bl = bw0; P.br = bw1; } else P.bat = 0; return P;
  }
  G.solveCh = solve; G.handQ = handQ; G.gloveQ = gloveQ;

  /* ---------- 관성 잇기 ---------- 바뀌기 전 자세와의 차이를 속도까지 이어받아 0 으로 줄인다 */
  const decay = (x, v, T1) => { let s = 1; if (x < 0) { s = -1; x = -x; v = -v; } v = clamp(v, -30, Math.min(2.2 * x / T1 + .8, 6)); if (v < -1e-4) T1 = Math.min(T1, Math.max(.05, -5 * x / v)); let a = (-8 * v * T1 - 20 * x) / (T1 * T1); if (v >= 0) a = Math.min(a, 0); const t2 = T1 * T1, t3 = t2 * T1; return [s * -(a * t2 + 6 * v * T1 + 12 * x) / (2 * t3 * t2), s * (3 * a * t2 + 16 * v * T1 + 30 * x) / (2 * t2 * t2), s * -(3 * a * t2 + 12 * v * T1 + 20 * x) / (2 * t3), s * a / 2, s * v, s * x, T1]; };
  const ev5 = (k, t) => t >= k[6] ? 0 : ((((k[0] * t + k[1]) * t + k[2]) * t + k[3]) * t + k[4]) * t + k[5];
  class Blend {
    constructor() { this.on = false; this.J = []; this.V = []; this.t = 0; }
    static off(a, i, b, j, ax) { const o = [0, 0, 0, 1]; Q.mulc(o, 0, a, i, b, j); if (!ax) { if (o[3] < 0) { o[0] = -o[0]; o[1] = -o[1]; o[2] = -o[2]; o[3] = -o[3]; } const l = hyp(o[0], o[1], o[2]); return [2 * Math.atan2(l, o[3]), l > 1e-6 ? [o[0] / l, o[1] / l, o[2] / l] : [0, 1, 0]]; } let a2 = 2 * Math.atan2(o[0] * ax[0] + o[1] * ax[1] + o[2] * ax[2], o[3]); while (a2 > Math.PI) a2 -= 2 * Math.PI; while (a2 < -Math.PI) a2 += 2 * Math.PI; return a2; }
    /* cur 지금 화면의 자세, prv 한 장면 전, dt 그 간격, tgt 새 동작의 첫 자세, D 이어 붙이는 시간 */
    start(cur, prv, dt, tgt, D) {
      this.t = 0; this.D = D; this.on = D > 0; if (!this.on) return; dt = Math.max(dt, .004); this.J.length = 0;
      for (let i = 0; i < 22; i++) { const [x, ax] = Blend.off(cur.q, i * 4, tgt.q, i * 4), xp = Blend.off(prv.q, i * 4, tgt.q, i * 4, ax), f = i >= 14 ? .85 : 1; this.J.push(x > .002 ? [ax, decay(x, clamp((x - xp) / dt, -25, 25), D * f)] : null); }
      this.V = [0, 1, 2].map(k => decay(cur.pel[k] - tgt.pel[k], clamp((cur.pel[k] - prv.pel[k]) / dt, -6, 6), D)); this.bt = null;
      if (cur.bat && tgt.bat) { const [x, ax] = Blend.off(cur.bq, 0, tgt.bq, 0), xp = prv.bat ? Blend.off(prv.bq, 0, tgt.bq, 0, ax) : x; this.bt = [ax, decay(x, clamp((x - xp) / dt, -30, 30), D), [0, 1, 2].map(k => decay(cur.bp[k] - tgt.bp[k], prv.bat ? clamp((cur.bp[k] - prv.bp[k]) / dt, -12, 12) : 0, D))]; }
    }
    apply(P, dt) {
      if (!this.on) return; this.t += dt; const t = this.t; if (t >= this.D) { this.on = false; return; }
      for (let i = 0; i < 22; i++) { const j = this.J[i]; if (!j) continue; const x = ev5(j[1], t); if (Math.abs(x) > 1e-4) Q.mul(P.q, i * 4, Q.ax(...j[0], x), 0, P.q, i * 4); } for (let k = 0; k < 3; k++) P.pel[k] += ev5(this.V[k], t);
      const b = this.bt; if (b && P.bat) { Q.mul(P.bq, 0, Q.ax(...b[0], ev5(b[1], t)), 0, P.bq, 0); for (let k = 0; k < 3; k++) P.bp[k] += ev5(b[2][k], t); }
    }
    /* 선수 기준점이 옮겨지면 남은 차이도 같은 좌표에 둔다(위치 차이는 그대로) */
  }

  /* ---------- 머리 바로잡기 ---------- 기록에 따라 머리 표식이 뒤집혔거나 심하게 젖혀진 투구·송구가 있다.
     던지는 동안 눈은 던질 곳(+z)을 보고, 고개는 몸통에서 돌아갈 수 있는 만큼만 돌아간다. 기록이 이 자세와 비슷하면 그대로 두고 많이 어긋난 만큼만 고친다 */
  const fixHead = c => {
    const q = c.Q, K = 32767, w4 = (i, b, v) => { for (let k = 0; k < 4; k++) q[i * 88 + b * 4 + k] = Math.round(clamp(v[k], -1, 1) * K); }, r4 = (i, b) => { const o = [0, 1, 2, 3].map(k => q[i * 88 + b * 4 + k] / K), l = hyp(...o) || 1; return o.map(v => v / l); };
    for (let i = 0; i < c.n; i++) {
      const ch = r4(i, B.SP2), hd = r4(i, B.HD), nk = r4(i, B.NK), cu = rot(ch, [0, 1, 0]), f = nrm([0, -.05, 1]); let u = [cu[0] * .5, .5 + cu[1] * .5, cu[2] * .5]; u = nrm(add(u, f, -dot(u, f)));
      const x = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], cc = cj(ch), F = rot(cc, f), X = rot(cc, x), yw = clamp(Math.atan2(F[0], F[2]), -1.38, 1.38), pt = clamp(-Math.atan2(F[1], hyp(F[0], F[2])), -.80, .62);
      const L = rot(cj(E(-Math.asin(clamp(F[1], -1, 1)), Math.atan2(F[0], F[2]), 0)), X), ro = clamp(Math.atan2(L[1], L[0]), -.45, .45), to = mul(ch, E(pt, yw, ro)), a = 2 * Math.acos(clamp(Math.abs(hd[0] * to[0] + hd[1] * to[1] + hd[2] * to[2] + hd[3] * to[3]), 0, 1)), w = ss(.38, .85, a); if (w <= 0) continue;
      const h2 = [0, 0, 0, 1], n0 = [0, 0, 0, 1], n2 = [0, 0, 0, 1]; Q.sl(h2, 0, hd, 0, to, 0, w); Q.sl(n0, 0, ch, 0, to, 0, .45); Q.sl(n2, 0, nk, 0, n0, 0, w); w4(i, B.HD, h2); w4(i, B.NK, n2);
    }
  };
  G.fixClips = () => { for (const k in G.clips) if (/^(p\d|thr)/.test(k) && !G.clips[k].hf) { G.clips[k].hf = 1; fixHead(G.clips[k]); } };

  /* ---------- 클립 고르기 ---------- */
  const HR = ['h282_5', 'h291_3', 'h86_5', 'h363_3', 'h68_4', 'h89_2', 'h254_6', 'h297_6', 'h121_2', 'h190_3', 'h300_5'], HLc = ['h383_7', 'h125_4', 'h490_7', 'h56_2', 'h398_4'];
  const PR = [['p1562_1'], ['p2935_2', 'p2889_2', 'p2861_4', 'p2818_1', 'p2891_4', 'p3222_5'], ['p2882_1', 'p2860_5', 'p2996_2', 'p1826_4', 'p3248_4', 'p1688_1', 'p3228_3', 'p2843_1', 'p1601_1']], PL = [['p1665_2'], ['p1620_1', 'p3132_1'], ['p3132_1', 'p2811_2', 'p1620_1']];
  /* 옆으로 던지는 투수들 (1 사이드암, 2 언더핸드) */
  const SLOT = { 고영표: 2, 박종훈: 2, 이채호: 2, 김대우: 2, 우규민: 1, 임기영: 1, 정우영: 1, 박치국: 1, 한현희: 1, 이강준: 1, 원종현: 1, 강재민: 1, 심창민: 1, 양현: 1, 엄상백: 1 };
  const pick = (a, h) => a[h % a.length], mo = (k, o) => Object.assign({ mo: 1, k }, o);
  /* 이름표 동작: 실제 클립과 시각은 선수가 정한다 */
  Object.assign(C, { load: mo('load', { d: .5 }), loadK: mo('load', { d: .5 }), swing: mo('swing', { hit: .16 }), swingP: mo('swing', { hit: .16, big: 1 }), swingS: mo('swing', { hit: .16, sm: 1 }), take: mo('take', { d: .9 }), throw: mo('throw', { rel: .40 }), throwQ: mo('throw', { rel: .33, q: 1 }), throwL: mo('throw', { rel: .62, l: 1 }), toss: mo('toss', { rel: .47 }) }); S.stance.forEach((p, i) => { p.stance = i + 1; });

  class Actor {
    /* s: {id,n,no,team,home,role,look,bt,th,gear} role: bat fld pit cat ump */
    constructor(s, o = {}) {
      this.s = s; this.o = o; const L = this.look = s.look && s.look.head ? s.look : G.look(s), r = s.role, bat = r === 'bat', hs = FC.hash(String(s.id || s.n || 'x')); this.root = new T.Group(); this.hs = hs;
      this.lh = s.bt === 'L'; this.lt = s.th === 'L'; this.mir = bat ? this.lh : this.lt; this.gh = this.lt ? 'R' : 'L'; this.thr = this.lt ? 'L' : 'R'; this.sc = L.h || 1;
      const m = this.man = new G.Man({ n: r === 'ump' ? '' : G.backN(s), no: r === 'ump' ? null : s.no, team: s.team, home: s.home, look: L, hat: bat ? (o.cap ? 'cap' : this.lh ? 'hR' : 'hL') : r === 'cat' ? 'none' : 'cap', bg: bat && !o.cap ? L.bgc : 0 }); this.root.add(m.obj); m.obj.visible = false; this.rig = m.rig; this.cur = m.pose; this.prv = new G.Pose(); this.tg = new G.Pose(); this.t2 = new G.Pose(); this.ca = new Float32Array(N);
      this.bl = new Blend(); this.pend = 0; this.pdt = .016; this.t = (hs % 997) / 97; this.ph = (hs % 89) / 89; this.v = 0; this.mode = null; this.lkW = this.lkC = 0; this.lk = new T.Vector3(); this.fc = [0, 0, 0, 0]; this.bk = 1 + (hs % 40) / 10; this.batFree = false; this.first = true; this.lean = 0; this.far = false; this.gy = null;
      if (bat) { const lst = this.lh ? HLc : HR; this.hc = G.clips[L.sw] || G.pickHit && L.st && typeof L.st === 'object' && G.pickHit(lst, L.st, hs) || G.clips[pick(lst, hs >>> 3)]; this.hm = this.hc && (this.hc.side === 'L') !== this.lh; }
      if (r === 'pit') { const pt = L.pt, sl = L.arm != null ? L.arm : SLOT[s.n] || pt && { s: 1, u: 2 }[pt.slot] || 0, g = this.lt ? PL : PR, l = sl ? g[0] : (hs >>> 4) % 5 < 2 ? g[1] : g[2]; this.slot = sl; this.pc = !sl && pt && G.pickPit && G.pickPit([...g[1], ...g[2]], pt, hs) || G.clips[pick(l, hs >>> 6)]; this.pm = (this.pc.side === 'L') !== this.lt; }
      this.up = m.load().then(() => { if (this.dead) return; this.dress(); this.ok = true; m.obj.visible = true; this.push(); }).catch(() => { });
    }
    dress() {
      const s = this.s, r = s.role, L = this.look, m = this.man, dk = '#17181c', tc = (G.uni(s.team, s.home) || {}).c || dk;
      const sp = L.gls ? 1 : 0; if (r === 'fld' || r === 'pit') m.equip({ glove: this.gh, spec: sp, cols: [L.glove || '#8a5226', dk, dk, dk] }); else if (r === 'cat') m.equip({ glove: this.gh, mitt: 1, mask: 1, chest: 1, shin: 1, cols: [L.glove || '#3a2418', tc, tc, tc] }); else if (r === 'ump' && s.gear) m.equip({ umask: 1, cols: [dk, dk, dk, dk] }); else if (r === 'bat' && !this.o.cap) { if (L.elb || sp) m.equip({ elbow: L.elb ? this.lh ? 'R' : 'L' : 0, spec: sp, cols: [dk, dk, dk, tc] }); }
      if (r === 'bat' && !this.o.nobat) { m.giveBat(L.bat || '#c99a5e', '#1b1b1d'); this.bat = m.bat; } if (m.sm) m.sm.userData.u.uHide.value = r === 'bat' || r === 'ump' ? 0 : this.gh === 'L' ? 1 : 2;
    }
    dispose() { this.dead = true; this.man.dispose(); if (this.root.parent) this.root.parent.remove(this.root); }
    at(x, y, ry) { this.root.position.set(x, 0, -y); if (ry != null) this.root.rotation.y = ry; return this; }
    get x() { return this.root.position.x; } get y() { return -this.root.position.z; }

    /* ---------- 동작 시작 ---------- */
    _go(f) { this.pend = this.first ? 0 : Math.max(0, f); this.sw = true; }
    /* 멈춘 자세(숨쉬기 포함). p: 채널 묶음, 함수, 클립 이름 */
    pose(p, fade = .25, o = {}) {
      const m = this.mir && !o.raw, md = this.mode; let q; if (p.stance && this.hc) q = { k: 'stance', wag: o.wag == null ? 1 : o.wag }; else if (typeof p === 'string') q = { k: 'loop', c: G.clips[p], t: this.t * 3 % (G.clips[p].loop || 1), m: false }; else if (p === S.stand && this.s.role !== 'bat' && !o.raw) { const n = ['idle', 'br', 'look'][this.hs % 3]; q = { k: 'loop', c: G.clips[n], t: this.t * 3 % G.clips[n].loop, m: false, br: 1 }; } else if (p === S.set && this.pc) q = { k: 'set' }; else q = { k: 'pose', f: typeof p === 'function' ? p : null, p: typeof p === 'function' ? null : m ? G3.mirror(p) : p, br: o.br == null ? 1 : o.br };
      if (md && q.k === 'stance' && md.k === 'stance' && fade > 0) return this; if (md && q.k === 'set' && md.k === 'set') return this; q.ex = p.ex; q.hd = p.hd; this.mode = q; this._go(fade * 1.35); return this;
    }
    play(c, o = {}) {
      let q; const f = o.fade == null ? .12 : o.fade, ev = (o.on || []).slice().sort((a, b) => a[0] - b[0]);
      if (c.clip) q = { k: 'mo', c: c.clip, m: c.m, t: c.t0 || 0, sp: (o.sp || 1) * (c.sp || 1), t1: c.t1 == null ? c.clip.dur : c.t1, kind: c.kind };
      else if (c.mo) q = this.motion(c, o); else q = { k: 'clip', c: this.mir && !o.raw ? G3.mirClip(c) : c, t: o.t || 0, sp: o.sp || 1, loop: o.loop, src: c };
      q.ev = ev; q.end = o.end; q.e0 = 0; q.ex = c.ex; q.hd = c.hd; this.mode = q; this._go(f * 1.5); return this;
    }
    motion(c, o) {
      const h = this.hc;
      if (c.k === 'load' && h) return { k: 'load', t: 0, d: o.d || c.d, c: h, m: this.hm }; if (c.k === 'take') return { k: 'take', t: 0, d: c.d, c: h, m: this.hm };
      if (c.k === 'swing' && h) { const d = o.d != null ? o.d : o.t != null ? Math.max(.03, c.hit - o.t) : c.hit; return { k: 'swing', c: h, m: this.hm, t: 0, d, t1: h.dur, big: c.big, sm: c.sm, hold: .05 }; }
      if (c.k === 'throw') { const n = c.l ? 'throf' : c.q ? 'thrs' : 'thr', k = G.clips[n]; return { k: 'mo', c: k, m: this.lt, t: 0, sp: 1, t1: k.dur, kind: 'throw' }; }
      if (c.k === 'toss') { const k = G.clips.toss; return { k: 'mo', c: k, m: this.lt, t: 0, sp: 1, t1: k.dur, kind: 'throw' }; }
      return { k: 'pose', p: S.stand, br: 1 };
    }
    /* 방망이를 공에 맞는 순간으로 맞춘다(입력이 조금 늦게 들어와도 공과 어긋나지 않게) */
    strike() { const m = this.mode; if (m && m.k === 'swing' && Math.abs(m.t - m.d) < .07) { m.t = m.d - .001; this.bl.on = false; } }
    /* 투구: on 이면 주자가 있을 때의 빠른 동작. rel 은 시작부터 공을 놓기까지 */
    pitchClip(on) { const c = this.pc, t0 = on ? Math.max(0, c.fp - .60) : Math.max(0, c.pkh - .62), sp = on ? 1.06 : 1; return { clip: c, m: this.pm, t0, sp, rel: (c.rel - t0) / sp, sep: (c.sep - t0) / sp, d: (c.dur - t0) / sp, kind: 'pitch', on }; }
    /* v: 초속(m). 실제 이동은 바깥에서 한다 */
    run(v, fade = .18, o = {}) { if (!this.mode || this.mode.k !== 'run') { this.mode = { k: 'run' }; this._go(fade * 1.6); } this.v = v; this.mode.o = o; /* 환호하며 뛸 때와 전력 질주할 때의 얼굴 */ const e = clamp((v - 5) / 4, 0, 1), x = this.mode.ex || (this.mode.ex = [0, 0, 0]); x[0] = o.arm ? .95 : 0; x[1] = o.arm ? .5 : e * .16; x[2] = o.arm ? 0 : e * .42; return this; }
    lookAt(x, y, z, w = 1) { this.lk.set(x, z, -y); this.lkW = w; }

    /* ---------- 한 장면 ---------- */
    tick(dt) {
      this.t += dt; const m = this.mode, P = this.tg; if (!m) return; let done = null; P.bat = 0; this.eff = 0;
      switch (m.k) {
        case 'run': this.runPose(P, dt); break;
        case 'loop': m.t += dt; m.c.sample(m.t, P); if (m.m) P.mirror(); if (this.s.role === 'bat') { /* 주자: 팔을 편하게 */ } break;
        case 'set': { this.pc.sample(0, P); if (this.pm) P.mirror(); this.breathe(P, .8); break; }
        case 'stance': this.stance(P, m); break;
        case 'load': { m.t += dt; const u = clamp(m.t / m.d, 0, 1), h = m.c, hold = h.fp10 - .01; h.sample(hold * (u < 1 ? u * (.35 + .65 * u) : 1) + Math.max(0, m.t - m.d) * .02, P); if (m.m) P.mirror(); if (m.t >= m.d && m.end) { done = m.end; m.end = null; } break; }
        case 'swing': { m.t += dt; const h = m.c, a = h.fp10 - .01, con = h.contact, t = m.t < m.d ? lerp(a, con, Math.pow(m.t / m.d, .92)) : con + (m.t - m.d); h.sample(Math.min(t, h.dur), P); if (m.m) P.mirror(); if (this.aimV) this.aimBat(P, m.t - m.d); this.eff = ss(-.10, .02, m.t - m.d) * ss(.5, .2, m.t - m.d); if (t >= h.dur - .02 && m.end) { done = m.end; m.end = null; } break; }
        case 'take': { m.t += dt; const h = m.c, u = ss(0, m.d, m.t); h.sample((h.fp10 - .01) * (1 - u), P); if (m.m) P.mirror(); if (m.t >= m.d && m.end) { done = m.end; m.end = null; } break; }
        case 'mo': { m.t += dt * m.sp; m.c.sample(Math.min(m.t, m.t1), P); if (m.kind === 'pitch' && m.t > m.t1 - .03) this.follow(P, m); if (m.m) P.mirror(); if (this.slot === 2 && m.kind === 'pitch') this.under(P, m); if (m.kind === 'pitch') this.eff = ss(m.c.fp - .1, m.c.rel - .05, m.t) * ss(m.c.rel + .3, m.c.rel + .05, m.t); if (m.t >= (m.kind === 'pitch' ? Math.max(m.t1, m.c.rel + .56) : m.t1) && m.end) { done = m.end; m.end = null; } break; }
        case 'clip': { m.t += dt * m.sp; G3.evalClip(m.c, m.t, this.ca); if (this.mod) this.mod(this.ca, dt); solve(this.ca, P, this); if (m.t >= m.c.d) { if (m.loop) m.t -= m.c.d; else if (m.end) { done = m.end; m.end = null; } } break; }
        default: { const c = this.ca; if (m.f) m.f(this.t, c); else c.set(m.p); if (this.mod) this.mod(c, dt); solve(c, P, this); if (m.br) this.breathe(P, m.br); }
      }
      if (this.sty) this.sty(P, m); if (this.batFree) P.bat = 0; while (m.ev && m.ev.length && m.t >= m.ev[0][0]) m.ev.shift()[1](this);
      this.lkC = lerp(this.lkC, this.lkW, 1 - Math.exp(-dt * 7)); if (this.lkC > .01) this.gaze(P);
      /* 손과 방망이의 관계를 기억해 두었다가, 섞은 뒤에 다시 맞춘다 */
      let hb = null; if (P.bat && (this.pend || this.bl.on || this.aimW)) hb = this.batRel(P);
      if (this.sw) { this.bl.start(this.cur, this.prv, this.pdt, P, this.pend); this.sw = false; this.pend = 0; } this.bl.apply(P, dt);
      this.prv.copy(this.cur); this.cur.copy(P); this.pdt = dt; this.first = false; const r = this.rig, s = this.sc; r.fk(this.cur, s); if (hb) this.regrip(hb); this.ground(); if (this.rch) this.reachTo(dt);
      this.expr(dt); if (this.root.visible) this.push(dt); if (done) done(this);
    }
    push(dt) { if (!this.ok) return; const r = this.rig, P = this.cur, s = this.sc, m = this.man, H = this.fingers(); r.hands(H[0], H[1], dt); if (this.bat) { const v = !!P.bat && !this.batFree; this.bat.visible = v; if (v) m.placeBat([this.cur.bp[0] * s, this.cur.bp[1] * s, this.cur.bp[2] * s], this.cur.bq, s); } m.commit(this.far); }
    /* px: 화면에서의 키(실제 화소) */
    size(px) { const m = this.man; if (!this.ok) return;
      if (G.headPx) G.headPx(m.H, px); /* 크게 잡힌 얼굴만 큰 그림 */
      const l = m.lod === 0 ? (px < 150 ? 1 : 0) : (px > 185 ? 0 : 1); this.far = l === 1; if (l !== m.lod) m.setLod(l); }
    fingers() { const r = this.s.role, P = this.cur, o = ['rest', 'rest'], g = this.gh === 'L' ? 0 : 1; if (P.bat && !this.batFree) { o[0] = P.bl == null || P.bl > .5 ? 'bat' : 'rest'; o[1] = P.br == null || P.br > .5 ? 'bat' : 'rest'; } else if (this.mode && this.mode.k === 'run') o[0] = o[1] = 'fist'; else if (this.mode && this.mode.hd) o[0] = o[1] = this.mode.hd; if (r !== 'bat' && r !== 'ump') { o[g] = 'glove'; if (this.ball) o[1 - g] = 'ball'; } if (this.hs2) { o[0] = this.hs2[0] || o[0]; o[1] = this.hs2[1] || o[1]; } return o; }
    breathe(P, k) { const t = this.t, s = Math.sin(t * 1.9), a = s * .010 * k; Q.mul(P.q, 8, Q.ax(1, 0, 0, -a), 0, P.q, 8); Q.mul(P.q, 12, Q.ax(1, 0, 0, -a * 1.3), 0, P.q, 12); P.pel[1] += s * .0025 * k; P.pel[0] += Math.sin(t * .63 + this.hs) * .005 * k; }
    /* 타격 준비: 첫 장면에서 천천히 흔들린다 */
    stance(P, m) {
      const h = this.hc, t = this.t; m.t = (m.t || 0) + .016; h.sample(.02 + .03 * (1 - Math.cos(t * 1.4)) * m.wag, P); if (this.hm) P.mirror(); this.breathe(P, 1); const w = m.wag * .8, k = this.lh ? -1 : 1, a = Math.sin(t * 5.1) * .6 + Math.sin(t * 3.1 + 1) * .5, b = Math.cos(t * 5.1) * .5; P.pel[0] += Math.sin(t * 1.25) * .012 * w;
      const g = rot(P.bq, [0, .13, 0]); Q.mul(P.bq, 0, Q.ax(.3 * k, 0, 1, a * .055 * w), 0, P.bq, 0); Q.mul(P.bq, 0, Q.ax(1, 0, 0, b * .05 * w), 0, P.bq, 0); const g2 = rot(P.bq, [0, .13, 0]); for (let i = 0; i < 3; i++) P.bp[i] += g[i] - g2[i]; P.bp[1] += a * .004 * w; this.wagB = 1; if (!this.bl.on && !this.sw) { this.aimW = 1; }
    }
    /* 달리기: 속도에 맞는 두 주기를 같은 위상에서 섞는다 */
    runPose(P, dt) {
      const v = this.v, K = G.clips, L = [[1.17, K.walk], [2.7, K.jog], [4.3, K.run], [6.6, K.spr]], o = (this.mode && this.mode.o) || {}; let i = 0; while (i < 2 && v > L[i + 1][0]) i++; const u = clamp((v - L[i][0]) / (L[i + 1][0] - L[i][0]), 0, 1), A = L[i][1], D = L[i + 1][1], st = lerp(A.stride, D.stride, u) * this.sc; this.ph = (this.ph + v * dt / Math.max(.5, st)) % 1; A.sample(this.ph * A.loop, P); if (u > .01) { D.sample(this.ph * D.loop, this.t2); P.mix(this.t2, u); P.bat = 0; }
      if (this.lean) { const a = this.lean, q = Q.ax(0, 0, 1, a); for (let j = 0; j < 22; j++) Q.mul(P.q, j * 4, q, 0, P.q, j * 4); const x = P.pel[0], y = P.pel[1]; P.pel[0] = x * Math.cos(a) - y * Math.sin(a); P.pel[1] = x * Math.sin(a) + y * Math.cos(a) - Math.abs(a) * .05; }
      if (o.arm) { /* 한 팔을 치켜든다 */ const r = scr(); r.fk(P, 1); const sd = this.lt ? 'L' : 'R', k = sd === 'L' ? 1 : -1, cl = sd === 'L' ? B.LCL : B.RCL, w = Math.min(1, o.arm); const ch = get(r.q, B.SP2); put(r.q, cl, mul(ch, Q.ax(0, 0, 1, k * .42 * w))); r.child(cl + 1); r.child(cl + 2); r.child(cl + 3); const s0 = r.at(cl + 1), b = Math.sin(this.ph * 12.566) * .02; r.arm(sd, s0[0] + k * .10, s0[1] + .53 + b, s0[2] + .10, w, null, add(s0, [k, .1, -.2])); P.q.set(r.q.subarray(0, 88)); this.hs2 = sd === 'L' ? ['point', 0] : [0, 'point']; } else this.hs2 = null;
    }
    /* 공을 놓은 뒤: 기록이 일찍 끝난 투구는 끝까지 담긴 다른 투구의 마무리 동작으로 자연스럽게 잇는다 */
    follow(P, m) {
      const c = m.c, F = G.clips[c.side === 'L' ? 'p1620_1' : 'p2860_5'], q = this.t2; if (!F || F === c) return; if (!m.fo) { F.sample(Math.min(F.rel + c.dur - c.rel, F.dur), q); m.fo = [0, 1, 2].map(i => P.pel[i] - q.pel[i]); }
      F.sample(Math.min(F.rel + m.t - c.rel, F.dur), q); const a = m.t - m.t1 + .03, u = ss(0, .17, a); q.pel[0] += m.fo[0]; q.pel[1] += m.fo[1] * (1 - u); q.pel[2] += m.fo[2]; P.mix(q, u);
    }
    /* 언더핸드: 허리를 더 기울여 팔 길을 낮춘다 */
    under(P, m) { const w = ss(m.c.fp - .25, m.c.rel - .04, m.t) * (1 - ss(m.c.rel + .05, m.c.rel + .35, m.t)), k = this.lt ? -1 : 1; for (const [i, f] of [[1, .35], [2, .7], [3, 1], [4, .7], [5, .3], [6, 1], [7, 1], [8, 1], [9, 1], [10, 1], [11, 1], [12, 1], [13, 1]]) Q.mul(P.q, i * 4, Q.ax(0, 0, 1, k * .62 * f * w), 0, P.q, i * 4); P.pel[1] -= .10 * w; this.gfix = 1; }
    /* 시선: 목과 머리(조금은 가슴)를 목표 쪽으로 */
    gaze(P) {
      const r = scr(), w = this.lkC, s = this.sc; r.fk(P, 1); const h = r.at(B.HD), v = _v.copy(this.lk); this.root.updateMatrixWorld(); this.root.worldToLocal(v); const d = [v.x / s - h[0], v.y / s - h[1] - .06, v.z / s - h[2]], ch = get(P.q, B.SP2), l = rot(cj(ch), d), yw = clamp(Math.atan2(l[0], l[2]), -1.45, 1.45), pt = clamp(-Math.atan2(l[1], hyp(l[0], l[2])), -.95, .8); const nk = mul(ch, E(pt * .4, yw * .42, 0)), hd = mul(ch, E(pt, yw, 0)); Q.sl(P.q, B.NK * 4, P.q, B.NK * 4, nk, 0, w); Q.sl(P.q, B.HD * 4, P.q, B.HD * 4, hd, 0, w);
    }
    batRel(P) { const r = scr(); r.fk(P, 1); const o = [], c = cj(P.bq); for (const [sd] of SD) { const h = sd === 'L' ? B.LHA : B.RHA, p = r.at(h), l = rot(c, sub(p, P.bp)); o.push(hyp(l[0], l[1] - .115, l[2]) < .30 ? [sd, l, mul(c, get(P.q, h))] : null); } return o; }
    regrip(o) { const r = this.rig, P = this.cur, s = this.sc; for (const e of o) { if (!e) continue; const w = add([P.bp[0] * s, P.bp[1] * s, P.bp[2] * s], rot(P.bq, e[1]), s), h = e[0] === 'L' ? B.LHA : B.RHA, a = r.at(h); if (hyp(w[0] - a[0], w[1] - a[1], w[2] - a[2]) > .002) r.arm(e[0], w[0], w[1], w[2], 1, mul(P.bq, e[2])); else put(r.q, h, mul(P.bq, e[2])); } }
    /* 스윙을 공 높이·좌우에 맞춘다. aimV = 스위트스폿이 가야 할 곳까지의 차이(선수 좌표) */
    aim(d) { this.aimV = d; }
    aimBat(P, t) {
      const w = ss(-.13, -.012, t) * (1 - ss(.06, .34, t)); this.aimW = w > .001 ? 1 : 0; if (!this.aimW) { if (t > .4) this.aimV = null; return; } const d = this.aimV, dx = clamp(d[0], -.35, .35) * w, dy = clamp(d[1], -.42, .42) * w, dz = clamp(d[2], -.35, .35) * w;
      /* 몸도 따라간다: 낮은 공은 무릎과 허리를 숙이고, 바깥쪽은 팔을 뻗는다 */
      const tilt = -dy * .55 + dz * .25; for (const [i, f] of [[1, .4], [2, .8], [3, 1], [4, .5]]) Q.mul(P.q, i * 4, Q.ax(1, 0, 0, tilt * f), 0, P.q, i * 4); P.pel[1] += Math.min(0, dy) * .30 + Math.max(0, dy) * .06; P.pel[2] += dz * .22; this.gfix = 1;
      const ax0 = rot(P.bq, [0, 1, 0]), g0 = add([...P.bp], ax0, .115), sw = add([...P.bp], ax0, .70), g1 = add(g0, [dx * .75, dy * .52, dz * .55]), s1 = add(sw, [dx, dy, dz]), a1 = nrm(sub(s1, g1)), rq = Q.arc(...ax0, ...a1); Q.mul(P.bq, 0, rq, 0, P.bq, 0); const b = add(g1, a1, -.115); P.bp[0] = b[0]; P.bp[1] = b[1]; P.bp[2] = b[2];
    }
    /* 발이 땅을 뚫지 않게 */
    ground() {
      const r = this.rig, s = this.sc, gy = this.gy, fix = this.gfix; this.gfix = 0; for (const [sd] of SD) { const t = sd === 'L' ? B.LTH : B.RTH, a = r.at(t + 2), b = r.at(t + 3), h = gy ? gy(b[0], b[2]) : 0, h2 = gy ? gy(a[0], a[2]) : 0; const u = Math.max(h + .002 * s - b[1], h2 + .070 * s - a[1]); if (u > .003) { if (u < .5) r.leg(sd, a[0], a[1] + u, a[2], 1, get(r.q, t + 2)); } else if (fix && u < -.004 && u > -.25 && this.ft0) { /* 골반만 내린 경우: 원래 발 자리 */ r.leg(sd, a[0], a[1] + u, a[2], 1, get(r.q, t + 2)); } }
      this.ft0 = 1;
    }
    /* 글러브 손을 어떤 점(경기 좌표)으로. w 가 0 이 되면 끝난다 */
    reach(p, w = 1, k = 10) { this.rch = p ? { p, w, k } : this.rch ? Object.assign(this.rch, { w: 0, k: 9 }) : null; return this; }
    reachTo(dt) { const q = this.rch; this.rw = lerp(this.rw || 0, q.w, 1 - Math.exp(-dt * q.k)); if (q.w === 0 && this.rw < .02) { this.rch = null; this.rw = 0; return; } const r = this.rig, sd = this.gh, k = sd === 'L' ? 1 : -1, h = sd === 'L' ? B.LHA : B.RHA, s = this.sc; const g = typeof q.p === 'function' ? q.p() : q.p; _v.set(g[0], g[2], -g[1]); this.root.updateMatrixWorld(); this.root.worldToLocal(_v); const hq = gloveQ(sd, k, _v.y / s), pk = rot(hq, this.pkt(sd)); r.arm(sd, _v.x - pk[0] * s, _v.y - pk[1] * s, _v.z - pk[2] * s, this.rw, hq, null); }
    /* 글러브 안쪽(공이 놓이는 곳)의 손목 기준 위치 */
    pkt(sd) { const r = G.RF[sd]; return r.pk || (r.pk = [0, 1, 2].map(i => r.l[i] * .018 + nrm(r.h)[i] * .135 - r.dn[i] * .050)); }
    expr(dt) { this.bk -= dt; const f = this.fc, m = this.man.face; const bl = this.bk < 0 ? (this.bk < -.14 ? (this.bk = 2 + Math.random() * 3.5, 0) : Math.sin(-this.bk / .14 * Math.PI)) : 0; m[0] = Math.max(bl, this.eff * .35, m[1] * .16); /* 동작에 딸린 표정과, 소리치듯 벌렸다 다무는 입 */ const x = this.mode && this.mode.ex || NOEX, op = Math.max(f[2], x[1]); m[1] = lerp(m[1], Math.max(f[1], x[0]), 1 - Math.exp(-dt * 6)); m[2] = lerp(m[2], op * (.74 + .26 * Math.sin(this.t * 7.1 + this.ph * 40)), 1 - Math.exp(-dt * 11)); m[3] = lerp(m[3], Math.max(f[3], x[2], this.eff), 1 - Math.exp(-dt * 22)); }
    /* 손에 쥔 공 / 글러브 속 공의 위치(월드) */
    hand(L, out) { const sd = L, h = sd === 'L' ? B.LHA : B.RHA, gl = this.gh === sd && this.s.role !== 'bat' && this.s.role !== 'ump', r = G.RF[sd]; let o; if (gl) o = this.pkt(sd); else o = r.bl || (r.bl = [0, 1, 2].map(i => nrm(r.h)[i] * .118 - r.dn[i] * .046 + r.l[i] * .012)); const p = this.rig.pt(h, o[0], o[1], o[2]); out.set(p[0], p[1], p[2]); return this.root.localToWorld(out); }
    /* 기준점을 골반 바로 아래로 옮긴다. turn 이면 몸이 향한 방향까지. 돌려주는 값 [x, z, 돌아간 각] */
    rebase(turn) {
      const c = this.cur, s = this.sc; let yw = 0; if (turn) { const f = rot(get(c.q, 0), [0, 0, 1]); if (hyp(f[0], f[2]) > .3) yw = Math.atan2(f[0], f[2]); } const ox = c.pel[0], oz = c.pel[2]; if (Math.abs(ox) + Math.abs(oz) + Math.abs(yw) < .004) return [0, 0, 0];
      for (const P of [this.cur, this.prv]) { P.pel[0] -= ox; P.pel[2] -= oz; if (P.bat) { P.bp[0] -= ox; P.bp[2] -= oz; } if (yw) P.place(-yw, 0, 0, 0); } this.bl.on = false; this.ft0 = 0; const r = this.rig; r.fk(this.cur, s); this.push(0); return [ox * s, oz * s, yw];
    }
    /* 수비 동작에 얹은 것들을 모두 푼다 */
    relax() { this.mod = null; this.hs2 = null; this.reach(null); return this; }
    /* 스위트스폿에서 (선수 좌표) 어떤 점까지의 차이 */
    toSweet(x, y, z) { const h = this.hc, w = h.sweet; return [x / this.sc - (this.hm ? -w[0] : w[0]), y / this.sc - w[1], z / this.sc - w[2]]; }
    joy(k = 1) { this.fc[1] = k; this.fc[2] = k * .4; } calm() { this.fc[1] = this.fc[2] = this.fc[3] = 0; }
  }
  const _v = new T.Vector3(), NOEX = [0, 0, 0];

  /* ---------- 생김새: 선수마다 고정 ---------- */
  const TN = { k: [[1.04, 1.03, 1.02], [1, 1, 1], [.93, .90, .87], [.86, .82, .78]], f: [[1, 1, 1]] };
  /* 얼굴 그림에 이미 수염이 있는 얼굴 */
  const KH = { young: ['k2', 'k4', 'k6', 'k9', 'k12', 'k11'], mid: ['k1', 'k2', 'k4', 'k6', 'k9', 'k10', 'k11', 'k12'], old: ['k1', 'k3', 'k5', 'k8', 'k10'], big: ['k7', 'k3', 'k10', 'k8'] };
  const OWN = { f1: 1, f3: 1, f4: 1, f13: 1 }, HAIR = { f5: '#8a6a42', f12: '#6d3d22', f7: '#4a3524', f15: '#3c2a1e' };
  G.look = (p, o = {}) => {
    const h = new FC.Rng(FC.hash((p.id || p.n || 'x') + 'g4')), A = G3.look(p), fr = p.fr === 1 || !!(p.frn || p.imp), lk = p.lk, X = !lk && FC.lookOf && FC.lookOf(p), age = p.by ? 2026 - p.by : 28; let head, tone, beard = 0;
    if (fr) { head = h.pick(G.HEADS.f); tone = TN.f[0].map(x => x * h.f(.94, 1.03)); beard = OWN[head] ? 0 : h.w([[0, 3], [.35, 3], [.7, 1], [1, 1.6]]); } else { head = h.pick(A.g > 1.075 ? KH.big : age <= 24 ? KH.young : age >= 32 ? KH.old : KH.mid); tone = TN.k[h.w([[0, 2], [1, 5], [2, 3], [3, .3]])]; beard = age < 26 ? 0 : h.w([[0, 11], [.3, 2], [.65, .3]]); }
    if (X) { /* 표에 있는 선수: 체격·피부톤·수염·안경을 맞춘다 */ if (X.head) head = X.head; if (head[0] === 'k') tone = TN.k[X.tone != null ? X.tone : h.w([[0, 2], [1, 6], [2, 2]])]; else tone = X.rgb || [1, 1, 1]; beard = X.beard || 0; }
    if (lk) { /* 선수 모드에서 직접 고른 얼굴 */ const n = (lk.eye || 0) * 7 + (lk.brow || 0) * 3 + (lk.mouth || 0); head = lk.head || (lk.skin >= 4 ? 'f2' : lk.skin === 3 ? 'f14' : G.HEADS.k[n % G.HEADS.k.length]); tone = !lk.head && lk.skin >= 3 ? [1, 1, 1] : TN.k[clamp(lk.skin == null ? 1 : lk.skin, 0, 3)]; beard = [0, .35, 1][lk.beard || 0]; }
    if (p.role === 'ump' || p.team === 'UM') { head = 'u1'; tone = [1, 1, 1]; beard = 0; }
    const hf = lk ? new FC.Rng(FC.hash(head + (lk.fv || 0) + 'v')) : h, f = k => hf.g(0, k), face = [f(.55), f(.6), f(.6), f(.6), f(.5), f(.6), clamp((A.g - 1) * 5 + f(.35), -1, 1.6), f(.55)].map(x => clamp(x, -1.4, 1.5));
    const bmi = X && X.kg ? X.kg / (X.cm / 100) ** 2 : 0, fat = bmi ? clamp((bmi - 26) * (X.mus ? .06 : .16), -.4, 1.15) : clamp((A.g - 1) * 6.5, -.35, 1.1); if (bmi) face[6] = clamp((bmi - 27) * .22 + f(.2), -1, 1.5);
    if (G.headId) head = G.headId(head, p, { age, fr, big: A.g > 1.075, lk, X }); /* 새 머리 이름으로 */
    return Object.assign({ head, tone, beard, beardc: X && X.bc || HAIR[head] || (fr ? '#231812' : '#14110f'), face, h: X && X.cm ? clamp(X.cm / 182, .89, 1.1) : A.h, fat, gls: X ? X.gls : lk ? lk.gls : age && h.p(.02) ? 1 : 0, slv: A.slv, high: X && X.head ? !!X.high || h.p(.1) : A.high, blk: X && X.blk ? 1 : A.black && h.p(.35) ? 1 : 0, glove: A.glove, bat: A.bat, elb: h.p(.55), bgc: h.pick(['#e9e9ea', '#1c1d21', '#e9e9ea', (G.uni(p.team || p.t || 'HT', true) || {}).c || '#1c1d21']), sw: A.sw, arm: A.arm }, o);
  };
  /* 자료 불러오기: 몸, 장비, 동작, 얼굴. on(0~1) 진행 */
  let BT = null; G.boot = (heads, on) => {
    if (!heads && G.headNeed) heads = G.headNeed(); /* 새 머리: 이번 경기에 나올 얼굴만 */
    const L = heads || [...G.HEADS.k, ...G.HEADS.f, 'u1'], tot = 3 + L.length; let n = 0; const up = p => p.then(x => { n++; if (on) on(n / tot); return x; });
    if (!BT) BT = up(G.initBody()).then(() => Promise.all([up(G.initGear()), up(G.loadClips())])).then(() => { G.fixClips(); G.ok = true; }).catch(e => { BT = null; throw e; }); return BT.then(() => Promise.all(L.map(id => up(G.loadHead(id))))).then(() => { G.full = true; });
  };
  G.Actor = Actor; G3.Actor = Actor; G.SLOT = SLOT;
})();

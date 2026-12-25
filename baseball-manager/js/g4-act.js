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

  /* 무릎 자리가 정해진 다리: 무릎이 그쪽을 향하게 하고, 낮은 무릎은 땅에 댄다. 골반이 움직여도 무릎과 발목이 땅 위에서 따라온다. A 는 발목 자리(고쳐 쓴다) */
  const kneel = (r, sd, i, c, A) => {
    const w = c[i + 3]; if (!(w > .01)) return; const t = sd === 'L' ? B.LTH : B.RTH, H = r.at(t), l1 = G.LEN.th, l2 = G.LEN.ca, K = [c[i], c[i + 1], c[i + 2]], R = G.RF[sd];
    if (K[1] < .14) { const go = (P, X, y, l) => { let dx = X[0] - P[0], dz = X[2] - P[2]; const d = hyp(dx, dz) || 1, h = Math.sqrt(Math.max(.0004, l * l - (P[1] - y) ** 2)); return [P[0] + dx / d * h, y, P[2] + dz / d * h]; }, k = go(H, K, K[1], l1), a = go(k, A, A[1], l2); for (let j = 0; j < 3; j++) { K[j] = k[j]; A[j] = lerp(A[j], a[j], w); } }
    const d1 = nrm(sub(K, H)), d2 = nrm(sub(A, K)); let x = G.cross(d1, d2); if (hyp(...x) < .05) return; x = nrm(x); const q1 = mul(Q.frame(-d1[0], -d1[1], -d1[2], ...x), R.thI), q2 = mul(Q.frame(-d2[0], -d2[1], -d2[2], ...x), R.caI); for (const [j, q] of [[t, q1], [t + 1, q2]]) Q.sl(r.q, j * 4, r.q, j * 4, q, 0, Math.min(1, w)); r.child(t + 1); r.child(t + 2);
  };

  /* ---------- 자세 채널 → 뼈대 ---------- o: {bat 방망이 있음, lh 왼손타자, gh 글러브 손 'L'|'R'} */
  function solve(c, P, o) {
    const r = scr(), q = P.q, hq = E(c[O.pel], c[O.pel + 1], c[O.pel + 2]), s0 = c[O.spn], s1 = c[O.spn + 1], s2 = c[O.spn + 2], ch = mul(mul(hq, E(s0 * .45, s1 * .42, s2 * .45)), E(s0 * .55, s1 * .58, s2 * .55));
    P.pel[0] = c[O.hip]; P.pel[1] = .895 + (c[O.hip + 1] - .965) * .955; P.pel[2] = c[O.hip + 2]; put(q, B.PEL, hq); Q.sl(q, 4, hq, 0, ch, 0, .30); Q.sl(q, 8, hq, 0, ch, 0, .68); put(q, B.SP2, ch);
    const h0 = c[O.hed], h1 = c[O.hed + 1], h2 = c[O.hed + 2], nk = mul(ch, E(h0 * .4, h1 * .42, h2 * .4)); put(q, B.NK, nk); put(q, B.HD, mul(nk, E(h0 * .6, h1 * .58, h2 * .6)));
    for (const [sd, k] of SD) { const L = sd === 'L', f = L ? O.fl : O.fr, yw = c[f + 3], ya = yw * .62 + c[O.pel + 1] * .38 + k * c[O.kn + (L ? 0 : 1)], t = L ? B.LTH : B.RTH, out = E(0, -k * PH, 0), y = E(0, ya, 0); put(q, t, mul(mul(y, E(-.6 - .85 * Math.max(ss(.9, 1.7, Math.abs(c[O.kn + (L ? 0 : 1)])), ss(.66, .48, c[O.hip + 1])), 0, 0)), out)); put(q, t + 1, mul(mul(y, E(.5, 0, 0)), out)); const pt = c[f + 4], ft = mul(E(pt, yw, c[O.fz + (L ? 0 : 1)]), out); put(q, t + 2, ft); put(q, t + 3, pt > .05 ? mul(E(pt * .12, yw, 0), out) : ft); const hang = mul(ch, Q.ax(0, 0, 1, -k * .80)), cl = L ? B.LCL : B.RCL; put(q, cl, ch); for (let i = 1; i < 4; i++) put(q, cl + i, hang); }
    r.fk(P, 1);
    for (const [sd, k] of SD) { const L = sd === 'L', f = L ? O.fl : O.fr, pt = c[f + 4], lo = pt >= 0 ? .1 * Math.cos(pt) + .134 * Math.sin(pt) + .003 : .1 * Math.cos(pt) + .06 * Math.sin(-pt) + .003; void k; const A = [c[f], c[O.fz + (L ? 0 : 1)] ? Math.max(c[f + 1], .074) : Math.max((c[f + 1] - .092) * .955 + .102, lo), c[f + 2]]; kneel(r, sd, L ? O.kl : O.kr, c, A); r.leg(sd, A[0], A[1], A[2], 1, get(q, (L ? B.LTH : B.RTH) + 2)); r.child((L ? B.LTH : B.RTH) + 3); }
    const bw0 = c[O.bw], bw1 = c[O.bw + 1], bat = o.bat && Math.max(bw0, bw1) > .02; let bp = null, bq = null;
    if (bat) { const d = nrm([c[O.bd], c[O.bd + 1], c[O.bd + 2]]); bp = [c[O.bg] - d[0] * .115, c[O.bg + 1] - d[1] * .115, c[O.bg + 2] - d[2] * .115]; bq = Q.arc(0, 1, 0, ...d); }
    const aw = [c[O.aw], c[O.aw + 1]], T0 = [[c[O.al], c[O.al + 1], c[O.al + 2]], [c[O.ar], c[O.ar + 1], c[O.ar + 2]]], near = aw[0] > .5 && aw[1] > .5 && hyp(T0[0][0] - T0[1][0], T0[0][1] - T0[1][1], T0[0][2] - T0[1][2]) < .26;
    for (const [sd, k] of SD) {
      const L = sd === 'L', j = L ? 0 : 1, cl = L ? B.LCL : B.RCL, h = L ? O.hl : O.hr, sh = r.at(cl + 1); let tg = add(sh, rot(ch, [c[h] * 1.05, c[h + 1] * 1.05, c[h + 2] * 1.05])); const w = Math.min(1, aw[j]); if (w > 0) tg = [0, 1, 2].map(i => lerp(tg[i], T0[j][i], w)); const bw = bat ? (L ? bw0 : bw1) : 0; if (bw > .02) { const g = add(bp, rot(bq, [0, .115, 0])); tg = [0, 1, 2].map(i => lerp(tg[i], g[i], bw)); }
      /* 어깨는 팔을 따라 올라가고 나간다 */
      const d = rot(cj(ch), sub(tg, sh)).map(v => v / .557), up = clamp(d[1], 0, 1), fw = clamp(d[2], -.6, 1), inn = clamp(-k * d[0], 0, 1); put(r.q, cl, mul(mul(ch, Q.ax(0, 1, 0, -k * (.28 * Math.max(0, fw) + .22 * inn - .22 * Math.max(0, -fw)))), Q.ax(0, 0, 1, k * .46 * Math.pow(up, 1.25)))); r.child(cl + 1); r.child(cl + 2); r.child(cl + 3);
      const e = L ? O.el : O.er, pole = add(r.at(cl + 1), rot(ch, [c[e], c[e + 1], c[e + 2]])); let hq2 = null; const oi = L ? O.ol : O.or;
      if (w > .5 && o.gh === sd) hq2 = gloveQ(sd, k, tg[1] + (P.pel[1] < .62 ? .30 : 0)); else if (near && o.gh) { const g = T0[1 - j], u = ss(.52, .98, tg[1]); hq2 = handQ(sd, nrm([k * .2, 2 * u - 1 + .02, .35]), nrm([(g[0] - tg[0]) * 5 - k * .5, .1, .55])); }
      if (bw < 1) r.arm(sd, tg[0], tg[1], tg[2], 1, hq2, pole); if (c[oi + 6] > .01) Q.sl(r.q, (cl + 3) * 4, r.q, (cl + 3) * 4, handQ(sd, nrm([c[oi], c[oi + 1], c[oi + 2]]), nrm([c[oi + 3], c[oi + 4], c[oi + 5]])), 0, Math.min(1, c[oi + 6])); if (bw > .02) gripHand(r, sd, bp, bq, (L === !o.lh ? -1 : 1) * .0475, bw, pole);
    }
    if (bat) { /* 두 손이 닿지 않으면 방망이를 당긴다 */ let ox = 0, oy = 0, oz = 0, n = 0; const ax = rot(bq, [0, 1, 0]); for (const [sd] of SD) { const w = sd === 'L' ? bw0 : bw1; if (w < .5) continue; const c0 = sd === 'L' ? B.LHA : B.RHA, g = add(bp, ax, .115 + (sd === (o.lh ? 'R' : 'L') ? -.0475 : .0475)), wr = r.pt(c0, ...G.RF[sd].grip); ox += wr[0] - g[0]; oy += wr[1] - g[1]; oz += wr[2] - g[2]; n++; } if (n) { bp[0] += ox / n; bp[1] += oy / n; bp[2] += oz / n; } }
    q.set(r.q.subarray(0, 88)); if (bat) { P.bp.set(bp); P.bq.set(bq); P.bat = 1; P.bl = bw0; P.br = bw1; } else P.bat = 0; return P;
  }
  G.solveCh = solve; G.handQ = handQ; G.gloveQ = gloveQ;

  /* ---------- 관성 잇기 ---------- 바뀌기 전 자세와의 차이를 속도까지 이어받아 0 으로 줄인다 */
  const decay = (x, v, T1) => { let s = 1; if (x < 0) { s = -1; x = -x; v = -v; } v = clamp(v, -30, Math.min(2.2 * x / T1 + .8, 6)); if (v < -1e-4) T1 = Math.min(T1, Math.max(.05, -5 * x / v)); let a = (-8 * v * T1 - 20 * x) / (T1 * T1); if (v >= 0) a = Math.min(a, 0); const t2 = T1 * T1, t3 = t2 * T1; return [s * -(a * t2 + 6 * v * T1 + 12 * x) / (2 * t3 * t2), s * (3 * a * t2 + 16 * v * T1 + 30 * x) / (2 * t2 * t2), s * -(3 * a * t2 + 12 * v * T1 + 20 * x) / (2 * t3), s * a / 2, s * v, s * x, T1]; };
  const ev5 = (k, t) => t >= k[6] ? 0 : ((((k[0] * t + k[1]) * t + k[2]) * t + k[3]) * t + k[4]) * t + k[5];
  /* 몸이 땅에서 떨어지거나 미끄러지는 동작: 발을 땅에 붙이지 않는다 */
  const FREE = new Set(['slide', 'dive', 'hop', 'joy', 'jump', 'lift', 'lifted'].map(k => C[k]));
  /* 타격 기록에서 앞발을 디디고 방망이가 나가기 직전의 시각 */
  const holdT = c => c.hz || (c.hz = Math.max(c.fp10 - .01, c.contact - .18));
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

  /* ---------- 덧동작 ---------- 기다리는 동안의 버릇(모자 만지기, 땀 닦기, 글러브 치기 …). 서 있는 자세 위에 손·머리·몸통·발만 얹는다.
     T 는 던지는 손, G 는 글러브 손. 손 열쇠: [시각, 기준 뼈, 닿는 곳 x y z, 손가락 방향 x y z, 손바닥 방향 x y z, 손목에서 닿는 곳까지]
     h 머리 [시각, 숙임, 돌림, 기울임], s 몸통, p 골반 옮김 [시각, x, y, z], f 던지는 쪽 발 [시각, x, y, z, 발끝 숙임]. 오른손잡이 기준이고 왼손잡이는 좌우를 뒤집는다 */
  const HB = 'HD', CB = 'SP2', PB = 'PEL', Z4 = [0, 0, 0, 0];
  const GEST = G.GEST = {
    cap: { d: 1.45, sh: 'rest', T: [[.42, HB, -.045, .116, .176, .30, .78, -.50, .42, -.20, -.88, .165], [.62, HB, -.045, .106, .172, .30, .78, -.50, .42, -.20, -.88, .165], [.95, HB, -.040, .116, .176, .32, .76, -.50, .42, -.20, -.88, .165]], h: [[.40, .05, .05, 0], [.62, .11, .03, 0], [1.0, .05, 0, 0], [1.45, 0, 0, 0]] },
    wipe: { d: 1.5, sh: 'rest', T: [[.45, HB, .050, .070, .128, .90, .34, -.20, .05, -.10, -1, .075], [.74, HB, -.050, .060, .124, .92, .30, -.10, .05, -.10, -1, .075], [.92, HB, -.095, .050, .096, .90, .30, .05, .30, -.10, -.95, .075]], h: [[.45, .14, .14, 0], [.80, .12, -.12, 0], [1.5, 0, 0, 0]] },
    nose: { d: 1.35, sh: 'point', T: [[.42, HB, -.004, .060, .128, .34, .85, -.26, .2, -.1, -.97, .172], [.58, HB, .012, .058, .130, .30, .87, -.26, .2, -.1, -.97, .172], [.74, HB, -.012, .059, .130, .38, .84, -.26, .2, -.1, -.97, .172], [.90, HB, .003, .058, .128, .34, .85, -.26, .2, -.1, -.97, .172]], h: [[.42, .08, .04, 0], [.95, .08, .02, 0], [1.35, 0, 0, 0]] },
    lick: { d: 2.1, sh: 'rest', T: [[.45, HB, -.008, .036, .116, .45, .74, -.48, .35, -.15, -.92, .172], [.72, HB, -.010, .034, .114, .45, .74, -.48, .35, -.15, -.92, .172], [1.20, PB, -.140, -.10, .130, .10, -.97, .15, .25, .05, -.96, .10], [1.48, PB, -.145, -.25, .138, .10, -.97, .15, .25, .05, -.96, .10]], h: [[.45, .10, .06, 0], [.80, .10, .04, 0], [1.3, .20, .10, 0], [2.1, 0, 0, 0]] },
    thigh: { d: 1.5, sh: 'open', T: [[.34, PB, -.138, -.08, .128, .10, -.97, .15, .25, .05, -.96, .10], [.58, PB, -.144, -.24, .138, .10, -.97, .15, .25, .05, -.96, .10], [.80, PB, -.138, -.10, .130, .10, -.97, .15, .25, .05, -.96, .10], [1.02, PB, -.144, -.25, .138, .10, -.97, .15, .25, .05, -.96, .10]], h: [[.4, .16, .10, 0], [1.0, .16, .06, 0], [1.5, 0, 0, 0]] },
    belt: { d: 1.45, sh: 'rest', e: [-1, -.10, -.75], T: [[.38, PB, -.150, .130, .080, .50, -.78, .28, .80, .10, -.55, .13], [.66, PB, -.150, .162, .080, .50, -.78, .28, .80, .10, -.55, .13], [.95, PB, -.150, .140, .080, .50, -.78, .28, .80, .10, -.55, .13]], h: [[.4, .20, 0, 0], [.95, .12, 0, 0], [1.45, 0, 0, 0]], s: [[.4, .04, 0, 0], [.7, -.03, 0, 0], [1.45, 0, 0, 0]] },
    chest: { d: 1.4, sh: 'rest', T: [[.38, CB, .032, .055, .158, .80, .38, -.36, .1, -.1, -1, .165], [.55, CB, .028, .045, .192, .80, .38, -.36, .1, -.1, -1, .165], [.72, CB, .032, .055, .160, .80, .38, -.36, .1, -.1, -1, .165], [.90, CB, .028, .045, .188, .80, .38, -.36, .1, -.1, -1, .165]], h: [[.4, .10, .05, 0], [.9, .06, 0, 0], [1.4, 0, 0, 0]] },
    punch: { d: 1.75, sh: 'fist', e: [-1, -.45, -.15], G: [[.36, CB, .150, -.185, .245, -.15, .85, .50, -.92, 0, -.25, 0], [1.25, CB, .150, -.185, .245, -.15, .85, .50, -.92, 0, -.25, 0]], T: [[.36, CB, -.150, -.12, .285, .95, .12, .22, 0, -1, .1, 0], [.48, CB, -.012, -.080, .285, .95, .12, .22, 0, -1, .1, 0], [.66, CB, -.140, -.12, .285, .95, .12, .22, 0, -1, .1, 0], [.78, CB, -.012, -.080, .285, .95, .12, .22, 0, -1, .1, 0], [1.02, CB, -.120, -.12, .285, .95, .12, .22, 0, -1, .1, 0], [1.14, CB, -.012, -.080, .285, .95, .12, .22, 0, -1, .1, 0], [1.25, CB, -.020, -.082, .285, .95, .12, .22, 0, -1, .1, 0]] },
    grip: { d: 2.6, sh: 'ball', e: [-1, -.40, -.30], G: [[.45, CB, .135, -.27, .215, -.45, .62, .64, -.80, .20, -.55, 0], [2.0, CB, .135, -.265, .215, -.45, .62, .64, -.80, .20, -.55, 0]], T: [[.45, CB, -.075, -.17, .235, .86, -.05, .48, .15, -.90, .30, 0], [.85, CB, -.060, -.18, .240, .88, -.12, .45, .25, -.88, .30, 0], [1.25, CB, -.075, -.165, .238, .84, .02, .50, .05, -.92, .30, 0], [1.65, CB, -.062, -.18, .240, .88, -.12, .45, .25, -.88, .30, 0], [2.0, CB, -.072, -.17, .238, .86, -.05, .48, .15, -.90, .30, 0]], h: [[.45, .42, .08, 0], [1.9, .40, .05, 0], [2.6, 0, 0, 0]], s: [[.45, .05, 0, 0], [2.0, .05, 0, 0], [2.6, 0, 0, 0]] },
    strap: { d: 2.0, sh: 'rest', e: [-1, -.45, -.25], G: [[.42, CB, .085, -.20, .275, -.86, .10, .38, .05, -.95, .15, 0], [1.5, CB, .085, -.195, .275, -.86, .10, .38, .05, -.95, .15, 0]], T: [[.42, CB, -.055, -.155, .300, .92, -.22, -.10, .05, -.85, -.40, 0], [.75, CB, -.050, -.150, .315, .92, -.20, -.10, .20, -.85, -.40, 0], [.95, CB, -.085, -.140, .330, .92, -.20, -.10, .30, -.80, -.45, 0], [1.2, CB, -.050, -.155, .300, .92, -.22, -.10, .05, -.85, -.40, 0], [1.5, CB, -.055, -.155, .300, .92, -.22, -.10, .05, -.85, -.40, 0]], h: [[.42, .40, .10, 0], [1.5, .38, .08, 0], [2.0, 0, 0, 0]] },
    helm: { d: 1.4, sh: 'open', T: [[.42, HB, -.055, .205, .120, .42, .62, -.62, .30, -.62, -.70, .13], [.60, HB, -.050, .188, .118, .42, .62, -.62, .30, -.62, -.70, .13], [.76, HB, -.055, .205, .120, .42, .62, -.62, .30, -.62, -.70, .13], [.90, HB, -.050, .188, .118, .42, .62, -.62, .30, -.62, -.70, .13]], h: [[.42, .05, .04, 0], [.9, .08, 0, 0], [1.4, 0, 0, 0]] },
    neck: { d: 2.4, h: [[.45, .05, .06, .26], [.85, .05, .06, .29], [1.35, .05, -.06, -.24], [1.75, .05, -.06, -.27], [2.4, 0, 0, 0]] },
    sigh: { d: 1.9, s: [[.6, -.07, 0, 0], [1.2, .07, 0, 0], [1.9, 0, 0, 0]], h: [[.6, -.10, 0, 0], [1.2, .10, 0, 0], [1.9, 0, 0, 0]], p: [[.6, 0, .008, 0], [1.2, 0, -.014, 0], [1.9, 0, 0, 0]] },
    down: { d: 2.2, h: [[.5, .50, .10, 0], [1.5, .46, -.04, 0], [2.2, 0, 0, 0]] },
    nod: { d: 1.1, h: [[.18, .16, 0, 0], [.36, 0, 0, 0], [.54, .15, 0, 0], [.74, .01, 0, 0], [1.1, 0, 0, 0]] },
    shake: { d: 1.2, h: [[.20, .02, .22, 0], [.42, .02, -.22, 0], [.64, .02, .18, 0], [.84, .02, -.10, 0], [1.2, 0, 0, 0]] },
    kick: { d: 1.9, f: [[.24, 0, .075, -.07, .30], [.50, .01, .020, .15, .42], [.74, 0, .080, -.03, .25], [1.0, .01, .020, .16, .42], [1.30, 0, .060, .03, .15], [1.60, 0, 0, 0, 0]], p: [[.24, .040, -.006, 0], [1.2, .040, -.006, 0], [1.75, 0, 0, 0]], h: [[.3, .42, 0, 0], [1.2, .40, 0, 0], [1.9, 0, 0, 0]] },
    /* 공이 손을 떠나는 순간 야수들이 살짝 뛰어올랐다가 낮게 내려앉는다 */
    hop: { d: .62, p: [[.12, 0, -.035, 0], [.26, 0, .040, .015], [.40, 0, -.045, .02], [.62, 0, 0, 0]], hop: [.17, .35, .030] },
    /* 포수: 가랑이 사이로 손가락 사인 */
    sign: { d: 2.0, sh: 'two', sq: ['point', 'two', 'fist', 'point', 'open'], e: [-.9, -.2, -.6], T: [[.34, PB, -.030, -.055, .150, .05, -.98, .18, -.10, .15, .98, .06], [.70, PB, -.028, -.075, .150, .05, -.98, .18, -.10, .15, .98, .06], [1.05, PB, -.032, -.050, .150, .05, -.98, .18, -.10, .15, .98, .06], [1.5, PB, -.028, -.070, .150, .05, -.98, .18, -.10, .15, .98, .06]] },
    /* 심판: 손에 쥔 계수기를 본다 */
    count: { d: 1.9, sh: 'rest', G: [[.45, CB, .115, -.12, .285, -.35, .55, .60, -.30, .70, -.62, 0], [1.3, CB, .115, -.115, .285, -.35, .55, .60, -.30, .70, -.62, 0]], h: [[.45, .40, .12, 0], [1.3, .38, .10, 0], [1.9, 0, 0, 0]] }
  };
  /* 시각표에서 지금 값: 앞뒤 열쇠 사이를 부드럽게 */
  const K3 = (K, t, n) => { let i = 0; while (i < K.length && t > K[i][0]) i++; const a = i ? K[i - 1] : Z4, b = K[Math.min(i, K.length - 1)], t0 = i ? a[0] : 0, u = i >= K.length ? 1 : ss(t0, b[0], t), o = []; for (let k = 1; k <= n; k++) o.push(lerp(a[k] || 0, b[k], u)); return o; };

  class Actor {
    /* s: {id,n,no,team,home,role,look,bt,th,gear} role: bat fld pit cat ump */
    constructor(s, o = {}) {
      this.s = s; this.o = o; const L = this.look = s.look && s.look.head ? s.look : G.look(s), r = s.role, bat = r === 'bat', hs = FC.hash(String(s.id || s.n || 'x')); this.root = new T.Group(); this.hs = hs;
      this.lh = s.bt === 'L'; this.lt = s.th === 'L'; this.mir = bat ? this.lh : this.lt; this.gh = this.lt ? 'R' : 'L'; this.thr = this.lt ? 'L' : 'R'; this.sc = L.h || 1;
      const m = this.man = new G.Man({ n: r === 'ump' ? '' : G.backN(s), no: r === 'ump' ? null : s.no, team: s.team, home: s.home, look: L, hat: bat ? (o.cap ? 'cap' : this.lh ? 'hR' : 'hL') : r === 'cat' ? 'none' : 'cap', bg: bat && !o.cap ? L.bgc : 0 }); this.root.add(m.obj); m.obj.visible = false; this.rig = m.rig; this.cur = m.pose; this.prv = new G.Pose(); this.tg = new G.Pose(); this.t2 = new G.Pose(); this.ca = new Float32Array(N);
      this.bl = new Blend(); this.pend = 0; this.pdt = .016; this.t = (hs % 997) / 97; this.ph = (hs % 89) / 89; this.v = 0; this.mode = null; this.lkW = this.lkC = 0; this.lk = new T.Vector3(); this.fc = [0, 0, 0, 0]; this.bk = 1 + (hs % 40) / 10; this.batFree = false; this.first = true; this.lean = 0; this.acc = 0; this.far = false; this.gy = null;
      if (bat) { const lst = this.lh ? HLc : HR; this.hc = G.clips[L.sw] || G.pickHit && L.st && typeof L.st === 'object' && G.pickHit(lst, L.st, hs) || G.clips[pick(lst, hs >>> 3)]; this.hm = this.hc && (this.hc.side === 'L') !== this.lh; }
      if (r === 'pit') { const pt = L.pt, sl = L.arm != null ? L.arm : SLOT[s.n] || pt && { s: 1, u: 2 }[pt.slot] || 0, g = this.lt ? PL : PR, l = sl ? g[0] : (hs >>> 4) % 5 < 2 ? g[1] : g[2]; this.slot = sl; this.pc = !sl && pt && G.pickPit && G.pickPit([...g[1], ...g[2]], pt, hs) || G.clips[pick(l, hs >>> 6)]; this.pm = (this.pc.side === 'L') !== this.lt; }
      const go = k => m.load().then(() => { if (this.dead) return; this.dress(); this.ok = true; m.obj.visible = true; this.push(); }).catch(() => { if (!this.dead && k < 10) setTimeout(() => go(k + 1), 3000); }); this.up = go(0); /* 얼굴 자료를 못 받은 교체 선수는 3초마다 다시 부른다 */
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
    _go(f) { this.pend = this.first ? 0 : Math.max(0, f); this.sw = true; if (!this.pend) { this.ff = null; if (this.gs && !this.gs.keep) this.gs = null; } if (this.gs && !this.gs.keep) this.gs.out = 1; }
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
      if (c.k === 'load' && h) return { k: 'load', t: 0, d: o.d || c.d, c: h, m: this.hm, r1: o.r1 == null ? .3 : o.r1, s: 0, v: 0 }; if (c.k === 'take') return { k: 'take', t: 0, d: c.d, a: this.mode && this.mode.k === 'load' ? this.mode.s : h ? holdT(h) : 0, c: h, m: this.hm };
      if (c.k === 'swing' && h) { const d = o.d != null ? o.d : o.t != null ? Math.max(.03, c.hit - o.t) : c.hit; /* 앞발을 디디던 움직임이 멈추지 않고 그대로 스윙으로 이어진다 */ const H = holdT(h), l = this.mode && this.mode.k === 'load' ? this.mode : null, a = l ? Math.max(l.s, H - .12) : H; return { k: 'swing', c: h, m: this.hm, t: 0, d, a, v: l ? clamp(l.v, .1, 1.6) : 1, t1: h.dur, big: c.big, sm: c.sm, hold: .05 }; }
      if (c.k === 'throw') { const n = c.l ? 'throf' : c.q ? 'thrs' : 'thr', k = G.clips[n]; /* 기록의 끝은 한 발로 선 채 멈춰 있다. 멈추기 전에 끊어 다음 자세로 이어 가면 던진 힘으로 한 발 내딛는다 */ return { k: 'mo', c: k, m: this.lt, t: 0, sp: 1, t1: Math.min(k.dur, (k.rel || .4) + (c.l ? .36 : c.q ? .27 : .19)), kind: 'throw' }; }
      if (c.k === 'toss') { const k = G.clips.toss; return { k: 'mo', c: k, m: this.lt, t: 0, sp: 1, t1: k.dur, kind: 'throw' }; }
      return { k: 'pose', p: S.stand, br: 1 };
    }
    /* 방망이를 공에 맞는 순간으로 맞춘다(입력이 조금 늦게 들어와도 공과 어긋나지 않게) */
    strike() { const m = this.mode; if (m && m.k === 'swing' && Math.abs(m.t - m.d) < .07) { m.t = m.d - .001; this.bl.on = false; } }
    /* 투구: on 이면 주자가 있을 때의 빠른 동작. rel 은 시작부터 공을 놓기까지 */
    pitchClip(on) { const c = this.pc, t0 = on ? Math.max(0, c.fp - .60) : Math.max(0, c.pkh - .62), sp = on ? 1.06 : 1; return { clip: c, m: this.pm, t0, sp, rel: (c.rel - t0) / sp, sep: (c.sep - t0) / sp, d: (c.dur - t0) / sp, kind: 'pitch', on }; }
    /* v: 초속(m). 실제 이동은 바깥에서 한다 */
    run(v, fade = .18, o = {}) { if (!this.mode || this.mode.k !== 'run') { this.mode = { k: 'run' }; this._go(fade * 1.6); if (this.pend) this.ph = this.step0(); } this.v = v; this.mode.o = o; /* 환호하며 뛸 때와 전력 질주할 때의 얼굴 */ const e = clamp((v - 5) / 4, 0, 1), x = this.mode.ex || (this.mode.ex = [0, 0, 0]); x[0] = o.arm ? .95 : 0; x[1] = o.arm ? .5 : e * .16; x[2] = o.arm ? 0 : e * .42; return this; }
    /* 첫걸음: 지금 다리 모양과 가장 비슷한 걸음부터 이어 간다 */
    step0() { const K = G.clips.jog, q = this.t2, c = this.cur; let b = 0, e = 1e9; for (let i = 0; i < 12; i++) { K.sample(i / 12 * K.loop, q); let d = 0; for (const j of [B.LTH, B.LTH + 1, B.RTH, B.RTH + 1]) { const k = j * 4; d += 1 - Math.abs(q.q[k] * c.q[k] + q.q[k + 1] * c.q[k + 1] + q.q[k + 2] * c.q[k + 2] + q.q[k + 3] * c.q[k + 3]); } if (d < e) { e = d; b = i; } } return b / 12; }
    lookAt(x, y, z, w = 1) { if (!isFinite(x + y + z)) return; /* 볼 곳이 정해지지 않았으면(공을 쥔 사람이 아직 준비되지 않은 첫 순간) 그대로 둔다 */ this.lk.set(x, z, -y); this.lkW = w; }

    /* ---------- 한 장면 ---------- */
    tick(dt) {
      this.t += dt; const m = this.mode, P = this.tg; if (!m) return; let done = null; P.bat = 0; P.bl = P.br = 1; this.eff = 0;
      switch (m.k) {
        case 'run': this.runPose(P, dt); break;
        case 'loop': m.t += dt; m.c.sample(m.t, P); if (m.m) P.mirror(); if (this.s.role === 'bat') { /* 주자: 팔을 편하게 */ } break;
        case 'set': { this.pc.sample(0, P); if (this.pm) P.mirror(); this.breathe(P, .8); break; }
        case 'stance': this.stance(P, m); break;
        case 'load': { m.t += dt; const u = clamp(m.t / m.d, 0, 1), h = m.c, H = holdT(h), x = m.t - m.d, s = x < 0 ? H * (u * u * (3 - 2 * u) + .25 * u * (1 - u) * (1 - u) + m.r1 * m.d / H * u * u * (u - 1)) : H + m.r1 * .08 * (1 - Math.exp(-x / .08)); if (dt > 0) m.v = (s - m.s) / dt; m.s = s; h.sample(s, P); if (m.m) P.mirror(); if (m.t >= m.d && m.end) { done = m.end; m.end = null; } break; }
        case 'swing': { m.t += dt; const h = m.c, a = m.a, con = h.contact, u = m.t / m.d, t = u < 1 ? a + (con - a) * u * u * (3 - 2 * u) + m.d * (Math.min(m.v, 2.6 * (con - a) / m.d) * u * (1 - u) * (1 - u) + u * u * (u - 1)) : con + (m.t - m.d); h.sample(Math.min(t, h.dur), P); if (m.m) P.mirror(); if (this.aimV) this.aimBat(P, m.t - m.d); this.eff = ss(-.10, .02, m.t - m.d) * ss(.5, .2, m.t - m.d); if (t >= h.dur - .02 && m.end) { done = m.end; m.end = null; } break; }
        case 'take': { m.t += dt; const h = m.c, u = ss(0, m.d, m.t); h.sample(m.a * (1 - u), P); if (m.m) P.mirror(); if (m.t >= m.d && m.end) { done = m.end; m.end = null; } break; }
        case 'mo': { m.t += dt * m.sp; m.c.sample(Math.min(m.t, m.t1), P); if (m.kind === 'pitch' && m.t > m.t1 - .03) this.follow(P, m); if (m.m) P.mirror(); if (this.slot === 2 && m.kind === 'pitch') this.under(P, m); if (m.kind === 'pitch') this.eff = ss(m.c.fp - .1, m.c.rel - .05, m.t) * ss(m.c.rel + .3, m.c.rel + .05, m.t); if (m.t >= (m.kind === 'pitch' ? Math.max(m.t1, m.c.rel + .43) : m.t1) && m.end) { done = m.end; m.end = null; } break; }
        case 'clip': { m.t += dt * m.sp; G3.evalClip(m.c, m.t, this.ca); if (this.mod) this.mod(this.ca, dt); solve(this.ca, P, this); if (m.t >= m.c.d) { if (m.loop) m.t -= m.c.d; else if (m.end) { done = m.end; m.end = null; } } break; }
        default: { const c = this.ca; if (m.f) m.f(this.t, c); else c.set(m.p); if (this.mod) this.mod(c, dt); solve(c, P, this); if (m.br) this.breathe(P, m.br); }
      }
      if (this.sty) this.sty(P, m); if (this.batFree) P.bat = 0; while (m.ev && m.ev.length && m.t >= m.ev[0][0]) m.ev.shift()[1](this);
      this.lkC = lerp(this.lkC, this.lkW, 1 - Math.exp(-dt * 7)); if (this.lkC > .01) this.gaze(P);
      /* 손과 방망이의 관계를 기억해 두었다가, 섞은 뒤에 다시 맞춘다 */
      let hb = null; if (P.bat && (this.pend || this.bl.on || this.aimW)) hb = this.batRel(P);
      if (this.sw) { this.f1 = /^(pose|loop|set)$/.test(m.k) ? this.soles(P) : null; this.bl.start(this.cur, this.prv, this.pdt, P, this.pend); this.sw = false; this.pend = 0; } this.bl.apply(P, dt);
      this.prv.copy(this.cur); this.cur.copy(P); this.pdt = dt; this.first = false; const r = this.rig, s = this.sc; r.fk(this.cur, s); if (hb) this.regrip(hb); this.ground(); this.feet(dt); if (this.handsOn) this.handsOn(dt); if (this.onTick) this.onTick(dt); if (this.gs) this.gestTick(dt); if (this.rch) this.reachTo(dt);
      this.expr(dt); if (this.root.visible) this.push(dt); if (done) done(this);
    }
    push(dt) { if (!this.ok) return; const r = this.rig, P = this.cur, s = this.sc, m = this.man, H = this.fingers(); r.hands(H[0], H[1], dt); if (this.bat) { const v = !!P.bat && !this.batFree; this.bat.visible = v; if (v) m.placeBat([this.cur.bp[0] * s, this.cur.bp[1] * s, this.cur.bp[2] * s], this.cur.bq, s); } m.commit(this.far); }
    /* px: 화면에서의 키(실제 화소) */
    size(px) { const m = this.man; if (!this.ok) return;
      if (G.headPx) G.headPx(m.H, px); /* 크게 잡힌 얼굴만 큰 그림 */
      const q = G.farPx || 150, l = m.lod === 0 ? (px < q ? 1 : 0) : (px > q * 1.22 ? 0 : 1); this.far = l === 1; if (l !== m.lod) m.setLod(l); }
    fingers() { const r = this.s.role, P = this.cur, o = ['rest', 'rest'], g = this.gh === 'L' ? 0 : 1; if (P.bat && !this.batFree) { o[0] = P.bl == null || P.bl > .5 ? 'bat' : 'rest'; o[1] = P.br == null || P.br > .5 ? 'bat' : 'rest'; } else if (this.mode && this.mode.k === 'run') o[0] = o[1] = this.v > 6.2 && this.hs % 3 === 0 ? 'spread' : 'loose'; else if (this.mode && this.mode.hd) o[0] = o[1] = this.mode.hd; if (r !== 'bat' && r !== 'ump') { o[g] = 'glove'; if (this.ball) o[1 - g] = 'ball'; } if (this.hs2) { o[0] = this.hs2[0] || o[0]; o[1] = this.hs2[1] || o[1]; } const q = this.gs; if (q && q.w > .3) { const D = q.D, a = (q.fl ? this.gh : this.thr) === 'L' ? 0 : 1; if (D.T) o[a] = D.sq ? D.sq[Math.min(D.sq.length - 1, Math.floor(q.t / D.d * D.sq.length))] : D.sh || o[a]; if (D.G && o[1 - a] !== 'glove') o[1 - a] = D.sh || 'rest'; } return o; }
    breathe(P, k) { const t = this.t, s = Math.sin(t * 1.9), a = s * .010 * k; Q.mul(P.q, 8, Q.ax(1, 0, 0, -a), 0, P.q, 8); Q.mul(P.q, 12, Q.ax(1, 0, 0, -a * 1.3), 0, P.q, 12); P.pel[1] += s * .0025 * k; P.pel[0] += Math.sin(t * .63 + this.hs) * .005 * k; }
    /* 타격 준비: 첫 장면에서 천천히 흔들린다 */
    stance(P, m) {
      const h = this.hc, t = this.t * (.80 + (this.hs % 43) / 110); m.t = (m.t || 0) + .016; h.sample(.02 + .03 * (1 - Math.cos(t * 1.4)) * m.wag, P); if (this.hm) P.mirror(); this.breathe(P, 1); const w = m.wag * .8, k = this.lh ? -1 : 1, a = Math.sin(t * 5.1) * .6 + Math.sin(t * 3.1 + 1) * .5, b = Math.cos(t * 5.1) * .5; P.pel[0] += Math.sin(t * 1.25) * .012 * w;
      const g = rot(P.bq, [0, .13, 0]); Q.mul(P.bq, 0, Q.ax(.3 * k, 0, 1, a * .055 * w), 0, P.bq, 0); Q.mul(P.bq, 0, Q.ax(1, 0, 0, b * .05 * w), 0, P.bq, 0); const g2 = rot(P.bq, [0, .13, 0]); for (let i = 0; i < 3; i++) P.bp[i] += g[i] - g2[i]; P.bp[1] += a * .004 * w; this.wagB = 1; if (!this.bl.on && !this.sw) { this.aimW = 1; }
    }
    /* 달리기: 속도에 맞는 두 주기를 같은 위상에서 섞는다 */
    runPose(P, dt) {
      const v = this.v, K = G.clips, L = [[1.17, K.walk], [2.7, K.jog], [4.3, K.run], [6.6, K.spr]], o = (this.mode && this.mode.o) || {}, M = this.mode; /* 걸음새(걷기·조깅·달리기·전력)는 빠르기를 조금 늦게 따라간다: 갑자기 서거나 뛸 때 몸이 튀지 않는다 */ const w = M && M.vs != null ? M.vs + (v - M.vs) * (1 - Math.exp(-dt * (v < M.vs ? 7 : 13))) : v; if (M) M.vs = w; let i = 0; while (i < 2 && w > L[i + 1][0]) i++; const u = clamp((w - L[i][0]) / (L[i + 1][0] - L[i][0]), 0, 1), A = L[i][1], D = L[i + 1][1], st = lerp(A.stride, D.stride, u) * this.sc; this.ph = (this.ph + v * dt / Math.max(.5, st)) % 1; A.sample(this.ph * A.loop, P); if (u > .01) { D.sample(this.ph * D.loop, this.t2); P.mix(this.t2, u); P.bat = 0; }
      if (this.lean) { const a = this.lean, q = Q.ax(0, 0, 1, a); for (let j = 0; j < 22; j++) Q.mul(P.q, j * 4, q, 0, P.q, j * 4); const x = P.pel[0], y = P.pel[1]; P.pel[0] = x * Math.cos(a) - y * Math.sin(a); P.pel[1] = x * Math.sin(a) + y * Math.cos(a) - Math.abs(a) * .05; }
      /* 속도를 올릴 때는 앞으로 숙이고, 멈출 때는 몸을 세워 버틴다. 눈은 앞을 본다 */
      if (M) { if (M.ac == null) M.ac = this.acc; M.ac += (this.acc - M.ac) * (1 - Math.exp(-dt * 11)); }
      let acc = M ? M.ac : this.acc; if (acc < 0 && M && M.lw) acc *= 1 - Math.min(1, M.lw * 1.4); if (Math.abs(acc) > .3) { const p = clamp(acc / 9.81 * .55, -.17, .32), q = Q.ax(1, 0, 0, p * .5); for (let j = 0; j < 22; j++) Q.mul(P.q, j * 4, q, 0, P.q, j * 4); for (let j = 1; j < 14; j++) if (j !== B.HD) Q.mul(P.q, j * 4, q, 0, P.q, j * 4); Q.mul(P.q, B.HD * 4, Q.ax(1, 0, 0, -p * .30), 0, P.q, B.HD * 4); const y = P.pel[1], z = P.pel[2], c = Math.cos(p * .5), n = Math.sin(p * .5); P.pel[1] = y * c - z * n - Math.abs(p) * .10; P.pel[2] = y * n + z * c; }
      /* 땅볼에 다가갈 때(low 0..1): 발은 달리는 그대로 두고 허리를 낮추며 몸을 숙인다 */
      if (M) { M.lw = (M.lw || 0) + ((this.low || 0) - (M.lw || 0)) * (1 - Math.exp(-dt * 12)); if (M.lw > .01) { const w = M.lw, r = scr(); r.fk(P, 1); const F = [['L', B.LTH + 2], ['R', B.RTH + 2]].map(([sd, i]) => [sd, r.at(i).slice(), get(r.q, i)]), tilt = (i0, a) => { const q = Q.ax(1, 0, 0, a); for (let j = i0; j < 14; j++) Q.mul(P.q, j * 4, q, 0, P.q, j * 4); }; tilt(0, .30 * w); tilt(1, .30 * w); Q.mul(P.q, B.NK * 4, Q.ax(1, 0, 0, -.25 * w), 0, P.q, B.NK * 4); Q.mul(P.q, B.HD * 4, Q.ax(1, 0, 0, -.50 * w), 0, P.q, B.HD * 4); P.pel[1] -= .20 * w; P.pel[2] -= .08 * w; r.fk(P, 1); for (const [sd, a, q] of F) r.leg(sd, a[0], a[1], a[2], 1, q); P.q.set(r.q.subarray(0, 88)); } }
      if (o.arm) { /* 한 팔을 치켜든다 */ const r = scr(); r.fk(P, 1); const sd = this.lt ? 'L' : 'R', k = sd === 'L' ? 1 : -1, cl = sd === 'L' ? B.LCL : B.RCL, w = Math.min(1, o.arm); const ch = get(r.q, B.SP2); put(r.q, cl, mul(ch, Q.ax(0, 0, 1, k * .42 * w))); r.child(cl + 1); r.child(cl + 2); r.child(cl + 3); const s0 = r.at(cl + 1), b = Math.sin(this.ph * 12.566) * .02; r.arm(sd, s0[0] + k * .10, s0[1] + .53 + b, s0[2] + .10, w, null, add(s0, [k, .1, -.2])); P.q.set(r.q.subarray(0, 88)); this.hs2 = sd === 'L' ? ['point', 0] : [0, 'point']; } else this.hs2 = null;
      if (o.carry && !this.batFree) this.carry(P);
    }
    /* 방망이를 한 손에 들고 걷는다: 팔은 걸음대로 흔들리고, 방망이 머리는 앞 아래로 늘어져 조금 늦게 따라온다 */
    carry(P) {
      const r = scr(), sd = this.hs & 4 ? 'L' : 'R', k = sd === 'L' ? 1 : -1, c = sd === 'L' ? B.LUA : B.RUA; r.fk(P, 1); const h = r.at(c + 2), fd = nrm(sub(h, r.at(c + 1))), sw = h[2] - r.at(c)[2], d = nrm([k * .16, -.80, .58 + sw * .5]), g = add(h, fd, .085); g[0] += k * .035;
      const bq = Q.arc(0, 1, 0, ...d), bp = add(g, d, -.135); gripHand(r, sd, bp, bq, .02, 1, null); P.q.set(r.q.subarray(0, 88)); P.bp.set(bp); P.bq.set(bq); P.bat = 1; P.bl = k > 0 ? 1 : 0; P.br = 1 - P.bl;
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
    /* 새 자세에서 두 발이 놓일 자리와 방향(선수 좌표): 발을 옮길 때 몸을 뒤쫓지 않고 그 자리로 한 번에 딛는다 */
    soles(P) { const r = scr(), s = this.sc, o = {}; r.fk(P, s); for (const [sd] of SD) { const t = sd === 'L' ? B.LTH : B.RTH, a = r.at(t + 2), b = r.at(t + 3); o[sd] = [a[0], a[2], Math.atan2(b[0] - a[0], b[2] - a[2])]; } return o; }
    /* 발 붙이기: 서 있거나 몸을 돌리거나 자세를 바꿀 때 발이 땅 위를 미끄러지지 않는다. 디딘 자리에 그대로 두었다가, 몸과 어긋나면 한 발씩 들어 옮긴다 */
    feet(dt) {
      const m = this.mode, k = m && m.k, R = this.root, on = R.visible && !this.nofoot && (k === 'pose' || k === 'loop' || k === 'set' || k === 'clip' && !FREE.has(m.src)), F = this.ff || (this.ff = { L: { ok: 0, t: -1 }, R: { ok: 0, t: -1 } }), r = this.rig, s = this.sc, ry = R.rotation.y, cy = Math.cos(ry), sy = Math.sin(ry), px = R.position.x, pz = R.position.z;
      for (const [sd] of SD) {
        const f = F[sd], o = F[sd === 'L' ? 'R' : 'L'], t = sd === 'L' ? B.LTH : B.RTH, a = r.at(t + 2), b = r.at(t + 3), wx = px + a[0] * cy + a[2] * sy, wz = pz - a[0] * sy + a[2] * cy, yw = Math.atan2(b[0] - a[0], b[2] - a[2]) + ry; let lf = 0;
        const gy = this.gy ? this.gy(a[0], a[2]) : 0, up = Math.min(a[1] - .102 * s, b[1] - .020 * s) - gy;
        if (!f.ok || hyp(f.x - wx, f.z - wz) > .95) { f.x = wx; f.z = wz; f.a = yw; f.ok = 1; f.t = -1; f.ox = f.oz = f.oa = 0; continue; }
        if (k === 'run' && up < .030 * s) { /* 뛰는 발이 땅에 닿은 동안: 몸과 어긋나는 만큼만 붙잡는다. 뒤꿈치가 들리면 발목이 아니라 발끝을 땅에 둔다(발끝으로 민다) */ const tx = px + b[0] * cy + b[2] * sy, tz = pz - b[0] * sy + b[2] * cy, hu = Math.abs(this.t - dt - f.tt) < 1e-4 && a[1] - .102 * s > b[1] - .020 * s + .006 * s; let ex = hu ? f.tx - tx : f.x - wx, ez = hu ? f.tz - tz : f.z - wz; const l = hyp(ex, ez), q = l > .17 ? .17 / l : 1; ex *= q; ez *= q; f.tx = tx + ex; f.tz = tz + ez; f.tt = this.t; f.ox = ex; f.oz = ez; f.oa *= Math.exp(-dt * 11); f.t = -1; f.x = wx + ex; f.z = wz + ez; f.a = yw + f.oa; }
        else if (!on || up > .035 * s) { /* 던지는 기록 동작, 발을 드는 동작: 남은 차이만 서서히 없앤다 */ const e = Math.exp(-dt * (on ? 15 : 11)); f.ox *= e; f.oz *= e; f.oa *= e; f.t = -1; f.x = wx + f.ox; f.z = wz + f.oz; f.a = yw + f.oa; }
        else {
          const g = this.bl.on && this.f1 && k !== 'clip' ? this.f1[sd] : null, gx = g ? px + g[0] * cy + g[1] * sy : wx, gz = g ? pz - g[0] * sy + g[1] * cy : wz, ga = g ? g[2] + ry : yw, W2 = x => ((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
          let ex = f.x - wx, ez = f.z - wz, ea = W2(f.a - yw); const er = hyp(f.x - gx, f.z - gz) + Math.abs(W2(f.a - ga)) * .17;
          if (f.t < 0 && er > .075 && (o.t < 0 || o.t > .7 || er > .5) && !(o.er > er + .02 && o.t < 0 && o.er > .075)) { f.t = 0; f.T = clamp(.19 + er * .28, .2, .34); f.h = .030 + .11 * Math.min(er, .5); f.x0 = f.x; f.z0 = f.z; f.a0 = f.a; }
          if (f.t >= 0) { f.t += dt / f.T; const u = Math.min(1, f.t), e = u * u * (3 - 2 * u); f.x = lerp(f.x0, gx, e); f.z = lerp(f.z0, gz, e); f.a = ga + W2(f.a0 - ga) * (1 - e); ex = f.x - wx; ez = f.z - wz; ea = W2(f.a - yw); lf = f.h * Math.sin(Math.PI * u); if (u >= 1) f.t = -1; }
          f.ox = ex; f.oz = ez; f.oa = ea; f.er = f.t < 0 ? er : 0;
        }
        if (Math.abs(f.ox) + Math.abs(f.oz) + Math.abs(f.oa) * .1 + lf < .0012) continue; const q = get(r.q, t + 2), fq = Math.abs(f.oa) > .002 || lf > .001 ? mul(lf > .001 ? mul(E(0, f.oa, 0), Q.ax(Math.cos(yw - ry), 0, -Math.sin(yw - ry), lf * 4)) : E(0, f.oa, 0), q) : q;
        r.leg(sd, a[0] + f.ox * cy - f.oz * sy, a[1] + lf * s, a[2] + f.ox * sy + f.oz * cy, 1, fq);
      }
    }
    /* 덧동작 시작. n 이 없으면 하던 것을 걷는다. o: sp 빠르기, end 끝나고 할 일, keep 자세가 바뀌어도 이어 간다. 방망이를 든 손은 두고 빈손을 쓴다 */
    gest(n, o = {}) { const D = n && GEST[n]; if (!D) { if (this.gs) this.gs.out = 1; return this; } this.gs = { n, D, t: 0, k: 1, w: 0, sp: o.sp || 1, end: o.end, keep: o.keep, fl: 0 }; const P = this.cur; if (P.bat && !this.batFree && !D.G) this.gs.fl = ((P.bl == null || P.bl > .5) ? 'R' : 'L') !== this.thr ? 1 : 0; return this; }
    gestTick(dt) {
      const g = this.gs, D = g.D, r = this.rig, s = this.sc, mx = !this.lt === !g.fl ? 1 : -1, hT = g.fl ? this.gh : this.thr; g.t += dt * g.sp; if (g.out) g.k *= Math.exp(-dt * 13); if (g.t >= D.d || g.k < .02) { this.gs = null; if (g.end && !g.out) g.end(this); return; } const t = g.t, k = g.k;
      /* 골반과 발: 발목을 제자리에 두고 몸만 옮긴다 */
      if (D.p || D.f) {
        const F = [['L', B.LTH + 2], ['R', B.RTH + 2]].map(([sd, i]) => [sd, r.at(i), get(r.q, i)]), o = D.p ? K3(D.p, t, 3) : [0, 0, 0], ox = o[0] * mx * k * s, oy = o[1] * k * s, oz = o[2] * k * s, h = D.hop ? D.hop[2] * Math.sin(clamp((t - D.hop[0]) / (D.hop[1] - D.hop[0]), 0, 1) * Math.PI) * k * s : 0; for (let i = 0; i < 22; i++) { r.p[i * 3] += ox; r.p[i * 3 + 1] += oy; r.p[i * 3 + 2] += oz; }
        for (const [sd, a, q] of F) { let x = a[0], y = a[1] + h, z = a[2], fq = q; if (D.f && sd === hT) { const v = K3(D.f, t, 4), f = rot(q, [0, 0, 1]), l = hyp(f[0], f[2]) || 1, c = f[2] / l, n = f[0] / l; x += (v[0] * mx * c + v[2] * n) * k * s; z += (v[2] * c - v[0] * mx * n) * k * s; y += v[1] * k * s; fq = mul(Q.ax(c, 0, -n, v[3] * k), q); } r.leg(sd, x, y, z, 1, fq); }
      }
      if (D.s) { const v = K3(D.s, t, 3); r.turn(B.SP1, E(v[0] * k, v[1] * mx * k, v[2] * mx * k)); }
      if (D.h) { const v = K3(D.h, t, 3), q = E(v[0] * .5 * k, v[1] * mx * .5 * k, v[2] * mx * .5 * k); r.turn(B.NK, q); r.turn(B.HD, q); }
      g.w = 0; if (D.G) this.gestArm(D.G, this.gh, t, D, g); if (D.T) this.gestArm(D.T, hT, t, D, g);
    }
    /* 한 팔을 열쇠에 맞춘다 */
    gestArm(K, sd, t, D, g) {
      const n = K.length, w = ss(0, K[0][0], t) * (1 - ss(K[n - 1][0], D.d, t)) * g.k; if (w < .004) return; g.w = Math.max(g.w, w); const r = this.rig, s = this.sc, mx = !this.lt === !g.fl ? 1 : -1; let i = 0; while (i < n - 1 && t > K[i + 1][0]) i++; const a = K[i], b = K[Math.min(i + 1, n - 1)], u = b === a ? 0 : ss(a[0], b[0], t);
      const at = q => { const bn = B[q[1]], bq = get(r.q, bn), f = nrm(rot(bq, [q[5] * mx, q[6], q[7]])), p = nrm(rot(bq, [q[8] * mx, q[9], q[10]])), c = r.pt(bn, q[2] * mx, q[3], q[4]); return [add(c, f, -q[11] * s), f, p]; }, A = at(a), Z = u > 0 ? at(b) : A, mixv = j => [0, 1, 2].map(c => lerp(A[j][c], Z[j][c], u)), W = mixv(0), f = nrm(mixv(1)), p = nrm(mixv(2)), ch = get(r.q, B.SP2), k = sd === 'L' ? 1 : -1;
      const cl = sd === 'L' ? B.LCL : B.RCL, sh = r.at(cl + 1), up = clamp((W[1] - sh[1]) / (.45 * s) + .25, 0, 1.1) * w; if (up > .01) r.turn(cl, Q.ax(...rot(ch, [0, 0, 1]), k * .36 * up));
      /* 옆에 늘어뜨린 손이 몸통을 뚫지 않게 앞으로 돌아 올라간다 */ const ar = 4 * w * (1 - w), bl = rot(ch, [k * .05, 0, .13]), S1 = r.at(cl + 1), e = D.e || [-.55, -.85, -.05], pl = add(S1, rot(ch, [-e[0] * k, e[1], e[2]])); for (let c = 0; c < 3; c++) W[c] += bl[c] * ar * s;
      r.arm(sd, W[0], W[1], W[2], w, handQ(sd, f, p), pl);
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
    relax() { if (this.mod && !this.first && this.mode) { this.sw = true; this.pend = Math.max(this.pend || 0, .3); } this.mod = null; this.hs2 = null; this.reach(null); return this; }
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

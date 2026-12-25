/* 공 하나마다의 채비. 투수가 던지기 시작할 때부터 공이 잡힐 때까지 포수, 구심, 내야수와 외야수, 주자가
   저마다 다른 때에 다른 자세로 준비한다. 자세 자체는 g4-pose.js 와 g4-live.js 에 있고, 경기 결과와 시각에는 관여하지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC && FC.G3, G = FC && FC.G4; if (!T || !G3 || !G3.Show || !G || !G.VAR) return;
  const Q = G3.Show.prototype, S = G3.POSES, C = G3.CLIPS, hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- 포수 ---------- 주자가 없으면 거의 늘 한쪽 무릎을 꿇고(사람마다 꿇는 쪽이 다르다), 주자가 있거나 투 스트라이크면 두 발로 앉는 때가 많다 */
  const recv = (f, c) => { const h = (c.a.hs >>> 4) % 10, on = f.R.some(Boolean), two = f.sk === 2, up = on && two ? .72 : on ? .38 : two ? .30 : .05; if (Math.random() < up) return S.catch; const L = h < 6; return (Math.random() < .14 ? !L : L) ? S.catchL : S.catchR; };
  /* 받을 채비로 옮겨 앉는다. t 는 옮기는 데 쓰는 시간 */
  const settle = (f, t, x = 0) => { const c = f.F.C; if (!c || !c.on || c.m) return; c.a.cst = recv(f, c); f.cs = 1; c.a.gest(null); /* 던질 쪽으로 조금 옮겨 앉는다 */ if (t > .2) { c.slip(x, -1.62, Math.PI); c.a.pose(S.catch, t); } else { c.place(x, -1.62, Math.PI); c.a.pose(S.catch, 0); } };
  const ready0 = Q.ready; Q.ready = function (t) { const c = this.F && this.F.C; if (c) { c.a.cst = S.catchS; this.cs = 0; if (!c.m && hyp(c.x, c.y + 1.62) > .02) { if (t) c.slip(0, -1.62, Math.PI); else c.place(0, -1.62, Math.PI); } } relax(this, t); return ready0.call(this, t); };
  const mitt0 = Q.mitt; Q.mitt = function (c, q, arr) { if (!this.cs) settle(this, arr > .9 ? rnd(.36, .52) : .24, -0 + Math.max(-.13, Math.min(.13, q.x * .25 * .4))); return mitt0.call(this, c, q, arr); };
  /* ---------- 야수·심판·주자 ---------- 던지기 전에는 무릎을 짚거나 느슨하게 서 있다가, 투수가 움직이면 저마다 다른 때에 반 걸음 다가서며 낮아진다 */
  const OUTF = { LF: 1, CF: 1, RF: 1 }, idle = m => m && m.on && !m.off && !m.m && m.a.mode && /^(pose|loop)$/.test(m.a.mode.k);
  /* 사람마다 다른 채비 자세로(공이 멎어 있을 때) */
  const relax = (f, t) => {
    f.R.forEach((m, i) => { if (!m || !m.on) return; const [x, y] = f.lead(i + 1), d = hyp(m.x - x, m.y - y); if (d > .04 && (d < 1.3 || m.m && d < 3)) { m.halt(); const r = Math.atan2(-x * .55 - x, -((i === 1 ? 6 : 12) - y)); if (t) m.slip(x, y, r); else m.place(x, y, r); } });
    for (const k in f.F) { const m = f.F[k]; if (k === 'P' || k === 'C') continue; m.a.rdy = 0; m.a.vk = Math.random() < .25 ? 1 + (Math.random() * 3 | 0) : 0; if (m.cx != null && !m.m && hyp(m.x - m.cx, m.y - m.cy) < 1.1) { if (t) m.slip(m.cx, m.cy); else m.place(m.cx, m.cy); } m.cx = null; }
    for (const i in f.U) { const u = f.U[i]; if (i === '0') { u.a.ust = 0; u.a.ub = f.L ? 1 : 0; } }
  };
  /* rel: 지금부터 공을 놓을 때까지(초) */
  const gather = (f, rel) => {
    const st = f.st, id = f.hid, ok = m => f.hid === id && !f.dead && idle(m); for (const k in f.F) {
      const m = f.F[k]; if (k === 'P' || k === 'C' || !m.on) continue; const h = m.a.hs, of = OUTF[k], w = rel - (.42 + (h % 7) * .075 + rnd(0, .16)) + (of ? .10 : 0), step = (of ? .24 : .13) + (h >>> 5) % 4 * .05;
      st.wait(Math.max(.02, w)).then(() => { if (!ok(m)) return; m.a.rdy = 1; const s = Math.sin(m.ry), c = Math.cos(m.ry), d = rnd(-.10, .10); m.cx = m.x; m.cy = m.y; m.slip(m.x + s * step + c * d, m.y - c * step + s * d, m.ry); m.a.pose(of ? S.outfield : S.ready, rnd(.34, .48)); });
    }
    /* 구심은 공이 손을 떠나기 조금 전에 앉고, 누심은 무릎을 짚거나 몸을 숙인다 */
    for (const i in f.U) { const u = f.U[i]; if (!u || !u.on) continue; if (i === '0') { st.wait(Math.max(0, rel - rnd(.62, .95))).then(() => { if (!ok(u)) return; u.a.gest(null); u.a.ust = 1; u.a.pose(S.ump, .42); }); } else st.wait(Math.max(0, rel - rnd(.3, 1.1))).then(() => { if (!ok(u)) return; u.a.gest(null); u.a.pose((u.a.hs >>> 4) % 5 < 3 ? S.umpSet : S.umpSet2, rnd(.4, .6)); st.wait(rnd(1.5, 2.6)).then(() => { if (ok(u)) u.a.pose(S.hipsHand, rnd(.45, .7)); }); }); }
  };
  /* 주자: 공이 손을 떠날 때 다음 베이스 쪽으로 두 번 옆걸음을 치고, 치지 않으면 걸어서 돌아온다 */
  const NX = { 1: [-.7071, .7071], 2: [-.7071, -.7071], 3: [.7071, -.7071] };
  const lead2 = (f, rel, T, X) => { const st = f.st, id = f.hid, ok = m => f.hid === id && !f.dead && m.on && !m.off; f.R.forEach((m, i) => { if (!m) return; const [x, y] = f.lead(i + 1), u = NX[i + 1], h = m.a.hs, k = .85 + (h % 5) * .08, s1 = .42 * k, s2 = .46 * k, w = rel - .06 + rnd(-.05, .07); const go = (d, t) => { m.slip(x + u[0] * d, y + u[1] * d, m.ry); m.a.pose(S.lead, t); };
    st.wait(w).then(() => { if (ok(m) && idle(m)) { go(s1, .26); return st.wait(.30 + (h % 3) * .03).then(() => { if (ok(m) && idle(m)) go(s1 + s2, .26); }); } }); if (!X) st.wait(rel + T + rnd(.42, .75)).then(() => { if (ok(m) && idle(m)) m.go([x, y], 1.25 * k + .25, { ta: .3, dec: .35, then: q => { q.tr = f.st ? Math.atan2(-x * .55 - q.x, -((i === 1 ? 6 : 12) - q.y)) : q.ry; q.a.pose(S.hipsHand, .4); } }); }); }); };
  /* ---------- 공과 공 사이의 타자 ---------- 한 발 물러나 장갑을 죄거나 헬멧을 만지고, 방망이로 홈플레이트를 두드린 뒤 다시 자리를 잡는다. 사람마다 자주 하는 버릇이 있다 */
  const any = L => L[Math.floor(Math.random() * L.length)], HB = f => f.L ? [.97, .10, -Math.PI / 2] : [-.97, .10, Math.PI / 2], free = B => B && B.on && !B.off && !B.m && B.a.mode && /^(stance|pose|loop)$/.test(B.a.mode.k) && B.a.man.bat && !B.a.batFree;
  const spot = (f, t, out = 0) => { const B = f.B, [x, y, r] = HB(f), d = out * (f.L ? 1 : -1); if (hyp(B.x - x - d, B.y - y + out * .25) < .02) return; if (t) B.slip(x + d, y - out * .25, r); else B.place(x + d, y - out * .25, r); };
  const HABIT = ['strap', 'shoulder', 'barrel', 'strap', 'hang', 'point', 'strap', 'shoulder'];
  /* 버릇 하나를 시작한다. t 는 옮기는 시간(0 이면 화면이 바뀌며 바로) */
  const doBat = (f, k, t) => { const a = f.B.a, st = f.st, n = f.bn, go = () => f.bn === n && !f.dead && free(f.B) && f.B.a === a, z = Math.random();
    if (k === 'strap') { a.pose(S.boStrap, t); a.lkW = 0; st.wait(t * .7 + .10).then(() => go() && a.gest('strap', { sp: rnd(.85, 1.05) })); }
    else if (k === 'shoulder') { a.pose(S.boShoulder, t); a.lookAt(...(z < .6 ? [-20, 16, 1.6] : [rnd(-9, 9), 30, 2.0]), .85); st.wait(t * .6 + rnd(.10, .35)).then(() => go() && a.gest(any(['helm', 'helm', 'belt', 'nose', 'thigh']), { sp: rnd(.75, .9) })); }
    else if (k === 'hang') { a.pose(S.boHang, t); a.lookAt(...(z < .7 ? [-20, 16, 1.6] : [0, 18, 1.5]), .85); st.wait(t + rnd(.2, .5)).then(() => go() && a.gest('sigh')); }
    else if (k === 'point') { a.pose(S.boPoint, t); a.lookAt(0, 18.4, 1.6, .9); }
    else { a.pose(S.boBarrel, t); a.lkW = 0; } };
  const still = f => { const B = f.B; f.bn = (f.bn || 0) + 1; if (!B || !B.on || B.m || !f.bout) return; f.bout = 0; B.a.gest(null); B.a.lkW = 0; };
  const mine = B => HABIT[(B.a.hs >>> 6) % HABIT.length], pickB = B => Math.random() < .55 ? mine(B) : any(HABIT);
  /* 화면에 보이는 채로: 물러났다가 플레이트를 두드리고 들어선다. sec 안에 끝난다 */
  const roam = (f, sec) => { const B = f.B; if (!free(B) || B.a.mode.k !== 'stance') return; const st = f.st, n = f.bn = (f.bn || 0) + 1, go = () => f.bn === n && !f.dead && f.B === B && free(B), k = Math.random(), a = B.a; f.bout = 1;
    const tap = () => { if (!go()) return; spot(f, 1); a.lkW = 0; a.play(C.tap, { fade: .34, end: () => { if (f.bn !== n || f.dead || f.B !== B || !B.on || B.m) return; a.pose(f.stance(), .42, { wag: 1 }); f.bout = 0; } }); };
    if (k < .22) { st.wait(rnd(.1, .5)).then(tap); return; } if (sec < 2 && k > .55) { f.bout = 0; return; }
    st.wait(rnd(.05, .35)).then(() => { if (!go()) return; if (k < .72) spot(f, 1, rnd(.26, .44)); doBat(f, pickB(B), .5); return st.wait(sec - 1.55 + rnd(-.1, .2)); }).then(() => { if (sec > 3) tap(); else if (go()) { spot(f, 1); a.gest(null); a.lkW = 0; a.pose(f.stance(), .46, { wag: 1 }); f.bout = 0; } }); };
  const bw0 = Q.between; if (bw0) Q.between = function (sec) { const st = this.st, id = this.hid, B = this.B, n = this.bn = (this.bn || 0) + 1, ok = () => !this.dead && this.hid === id && this.bn === n && free(B) && this.B === B;
    /* 타자를 크게 잡는 화면이면 화면이 바뀌는 순간 이미 버릇을 부리고 있다 */ st.wait(.35).then(() => { if (this.bw === 'bat' && ok()) { this.bout = 1; if (Math.random() < .82) doBat(this, pickB(B), 0); } });
    const r = bw0.call(this, sec); if (this.bw !== 'bat') { this.bn = n; roam(this, this.bw === 'back' ? 2.4 : 1.9); } const kind = this.bw;
    return r.then(v => { if (!this.dead && this.hid === id && this.bout && this.B === B && B.on && !B.m) { still(this); const c = kind !== 'back'; spot(this, c ? 0 : 1); B.a.pose(this.stance(), c ? 0 : .45, { wag: 1 }); } return v; }); };
  /* 서둘러 다음 공이 시작되면 하던 버릇을 걷고 들어선다 */
  const ready2 = Q.ready; Q.ready = function (t) { const B = this.B, was = this.bout; still(this); if (was && B && B.on && !B.m) spot(this, t); const r = ready2.call(this, t); if (was && t && B && B.on && !B.m) B.a.pose(this.stance(), Math.max(t, .5), { wag: 1 }); return r; };
  const calm0 = Q.calmTick; if (calm0) Q.calmTick = function (dt) { const r = calm0.call(this, dt), t = this.qt || 0; if (this.lv || this.lv3 || this.dub) return r; if (t < dt * 1.5) this.bq = rnd(.5, 1.4); if (this.bq && t > this.bq) { this.bq = t + rnd(6, 13); if (this.busy !== 'x' && !this.bout) roam(this, rnd(2.9, 3.8)); } return r; };
  /* 볼카운트를 기억해 둔다(다음 공의 자세를 고를 때 쓴다) */
  const pitch0 = Q.pitch; Q.pitch = function (sp, q, o) { const h0 = this.hid, r = pitch0.call(this, sp, q, o); if (this.hid !== h0 && this.F.P) { const rel = (o && o.keep ? .15 : sp > 2 ? .18 : .42) + this.F.P.a.pitchClip(this.R.some(Boolean)).rel; gather(this, rel); if (sp <= 2) lead2(this, rel, this.flyT(q), q.r === 'X'); } this.sk = q.r === 'X' || q.r === 'H' || q.s >= 3 || q.b >= 4 ? 0 : q.s || 0; return r; };
  const D = G3.Duel && G3.Duel.prototype; if (D && D.windup) { const w0 = D.windup; D.windup = function (o = {}) { this.f.dub = this.bat; const r = w0.call(this, o), f = this.f; settle(f, .45); if (f.F.P) { const rel = (o.wait == null ? .35 : o.wait) + this.rel; gather(f, rel); lead2(f, rel, .45, 0); } return r; }; const v0 = D.view; if (v0) D.view = function (...a) { if (this.f) this.f.dub = this.bat; return v0.apply(this, a); }; }

  /* ---------- 공이 살아 있는 동안 ---------- 공을 다루지 않는 사람도 제 할 일을 한다. 투수는 1루로 달리거나 뒤를 받치러 가고, 포수는 타자 주자를 따라가거나 앞으로 나와 서고,
     내야수는 제 베이스로, 외야수는 던진 공이 빠질 곳으로 온다. 심판은 잘 보이는 자리로 옮긴다. 판정과 시각은 g3-play.js 가 정하고, 여기서는 그 계산에 쓰이지 않는 사람만 움직인다 */
  const Man = G3.Man, ang = (x, y) => Math.atan2(x, -y), cl = (v, a, b) => Math.max(a, Math.min(b, v)), wr = a => Math.atan2(Math.sin(a), Math.cos(a)), BS = [[0, 0], [19.4, 19.4], [0, 38.8], [-19.4, 19.4]];
  /* 꺾이는 곳을 둥글게(두 점 사이마다 반지름 3m 안팎) */
  const round = (p0, L) => { const O = [], P = [p0, ...L]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], c = P[i + 1]; if (!c) { O.push(b); break; } const la = hyp(b[0] - a[0], b[1] - a[1]), lc = hyp(c[0] - b[0], c[1] - b[1]), r = Math.min(3.2, la * .5, lc * .5), u = [b[0] + (a[0] - b[0]) / Math.max(.01, la) * r, b[1] + (a[1] - b[1]) / Math.max(.01, la) * r], w = [b[0] + (c[0] - b[0]) / Math.max(.01, lc) * r, b[1] + (c[1] - b[1]) / Math.max(.01, lc) * r]; for (let j = 0; j <= 8; j++) { const t = j / 8, q = 1 - t; O.push([q * q * u[0] + 2 * q * t * b[0] + t * t * w[0], q * q * u[1] + 2 * q * t * b[1] + t * t * w[1]]); } } return O; };
  /* 서 있는 사람은 공이 가는 쪽으로 발을 옮겨 돌아선다(눈과 고개는 늘 먼저 간다) */
  const turnTo = f => { const b = f.bp; if (f.bl.m === 'none') return;
    /* 공을 잡을 사람은 공이 글러브에 들어올 때까지 공을 본다 */ const e = f.eye; if (e) { if (f.bl.m === 'fly' && e.on && f.hb !== e.a) { e.a.lk.set(b[0], b[2], -b[1]); e.a.lkW = .92; } else { e.a.lkW = 0; f.eye = null; } }
    for (const m of f.live) { const ro = m.a.s.role; if (m.ex || ro === 'bat' || m.a.rch || !idle(m)) { m.tw = 0; continue; } const dx = b[0] - m.x, dy = b[1] - m.y; if (dx * dx + dy * dy < 9) continue; const r = ang(dx, dy), d = Math.abs(wr(r - m.tr)); if (d > .62) { if (!m.tw) m.tw = f.st.time + .10 + (m.a.hs % 5) * .05; if (f.st.time > m.tw) m.tr = r; } else if (m.tw && d > .10) m.tr = r; else m.tw = 0; } };
  const play = (f, ev) => {
    const st = f.st, id = f.hid, F = f.F, z = ev.z || {}, k = ev.k, a = (z.ang || 0) * Math.PI / 180, D = z.dist || 20, sx = Math.sin(a), X = sx * D, Y = Math.cos(a) * D, of = OUTF[z.f], gr = (z.bt || 'G') === 'G', inf = gr && !of, up = !gr && (k === 'O' || k === 'SF' || k === 'LDP' || k === 'E'), mv = ev.moves || [], home = mv.some(m => m.from > 0 && m.to === 4), on = f.R.some(Boolean), J = f.jobs = new Map();
    const free = m => f.hid === id && !f.dead && f.fw && m && m.on && !m.off && !m.m && m.a.mode && /^(pose|loop)$/.test(m.a.mode.k) && !m.a.rch;
    /* m 이 w 초 뒤 한가하면 pts 를 따라 v(m/s)로 간다. p 는 멈춘 뒤의 자세 */
    const job = (m, w, pts, v, p = S.stand, o = {}) => { if (!m || J.has(m) || m.m) return; J.set(m, 1); st.wait(w).then(() => { if (!free(m)) return; const L = Array.isArray(pts[0]) ? round([m.x, m.y], pts) : [pts]; let d = 0, x = m.x, y = m.y; for (const q of L) { d += hyp(q[0] - x, q[1] - y); x = q[0]; y = q[1]; } if (d < .35) return; const T = d / v * 1.25 + .25; m.a.gest(null); m.go(L, T, { ta: cl(.55 / T, .12, .4), dec: cl(.75 / T, .2, .5), then: q => { if (f.hid !== id || f.dead) return; const b = f.bp; q.tr = o.to ? ang(o.to[0] - q.x, o.to[1] - q.y) : ang(b[0] - q.x, b[1] - q.y); q.a.pose(p, .38); } }); }); };
    const near = (m, x, y, r) => { const d = hyp(x - m.x, y - m.y), g = Math.min(1, r / Math.max(.01, d)); return [m.x + (x - m.x) * g, m.y + (y - m.y) * g]; }, R = (u, v) => rnd(u, v), self = F[z.f], P = F.P, c = F.C, U = f.U;
    if (inf) {
      /* 외야수는 던진 공이 빠질 자리로 달려 들어온다 */
      job(F.RF, R(.35, .6), near(F.RF, 31, 27, R(9, 13)), 5, S.stand); job(F.CF, R(.4, .8), near(F.CF, 1, 44, R(6, 11)), 4.2, S.stand); job(F.LF, R(.35, .7), near(F.LF, X < 0 ? X * 1.7 : -16, X < 0 ? Y * 1.5 : 44, R(7, 11)), 4.6, S.stand);
      /* 비어 있는 베이스로 */
      const b2 = [F.SS, F['2B']].find(m => m && m !== self && !m.m && (sx > 0) === (m === F.SS)); if (b2 && ![F.SS, F['2B']].some(m => m && m !== b2 && m.m && k !== 'O' && k !== 'E' && k !== '1B' && k !== 'SH')) job(b2, R(.25, .45), [sx > 0 ? -.9 : .9, 39.4], 5.4, S.catchCh, { to: [X, Y] }); if (F['3B'] !== self) job(F['3B'], R(.3, .55), [-19.2, 20.6], 4.6, S.stand); for (const m of [F.SS, F['2B']]) if (m && m !== self && m !== b2) job(m, R(.3, .6), near(m, X, Y, R(2.5, 4.5)), 4, S.stand);
      /* 투수: 오른쪽 땅볼이면 1루로 달린다. 아니면 마운드를 내려서며 본다 */
      if (P && self !== P) { if (sx > .05) job(P, R(.5, .62), [[7.4, 16.6], self === F['1B'] ? [16.8, 17.9] : [13.6, 17.4]], 6.2, S.stand, { to: [19.4, 19.4] }); else job(P, R(.7, 1.0), [P.x + R(-.9, 1.6), P.y - R(1.6, 2.8)], 2.2, S.stand); }
      /* 포수: 주자가 없으면 타자 주자의 바깥쪽을 따라 1루로 달린다 */
      if (c && self !== c && !c.m) { if (!on && D > 14) job(c, .62, [[2.6, .7], [10.2 + R(0, 3), 7.8 + R(0, 2)]], 5.4, S.knees, { to: [19.4, 19.4] }); else if (!home) job(c, .75, [R(-.5, .5), R(.8, 1.5)], 1.7, S.stand); }
      const u = U[1]; if (u) job(u, .3, near(u, 24.6, 17.2, R(1.8, 3)), 2.8, S.umpSet, { to: [19.4, 19.4] });
    } else if (!f.lateP) {
      /* 뒤로 빠진 타구: 투수는 홈 뒤를 받치러 가거나 돌아서서 본다. 나머지는 제 베이스로 */
      const w = up || k === 'HR' ? 1.1 : .8; if (P && self !== P && k !== 'HR') { if (home && !up && on) job(P, .6, [[5.4, 9], [6.2, -4.6]], 6.6, S.stand, { to: [0, 0] }); else job(P, R(w, w + .5), near(P, X * .2, 26, R(1, 2.4)), 1.7, S.stand); }
      if (of && k !== 'HR' && !up) { const s = X < 0 ? F.SS : F['2B'], o = X < 0 ? F['2B'] : F.SS, far = D > 75 && (k === '2B' || k === '3B' || home); if (s && !s.m && far) { const l = hyp(X, Y), r = cl(l * .52, 44, 58); job(s, .75, near(s, X / l * r, Y / l * r, 21), 6.6, S.relay || S.stand); } void o; if (F['1B'] && !mv.some(m => m.from === 0 && m.to > 1)) job(F['1B'], R(.5, .8), [20.7, 21.3], 3.6, S.stand); else job(F['1B'], R(.5, .8), near(F['1B'], 12, 24, R(3, 5)), 3.2, S.stand); if (!mv.some(m => m.to === 3)) job(F['3B'], R(.5, .9), [-18.7, 21.4], 3.6, S.stand); }
      else if (up) { /* 뜬공: 가까운 사람은 따라가다 멈추고, 멀리 있는 사람은 한두 걸음 옮기며 본다 */ for (const q in F) { const m = F[q]; if (!m || m === self || q === 'P' || q === 'C' || OUTF[q] || m.m) continue; const d = hyp(X - m.x, Y - m.y); job(m, R(.35, .8), near(m, X, Y, d < 24 ? cl(d - 5.5, 0, 9) : R(1.4, 3)), d < 24 ? 4.6 : 2.3, S.stand); } }
      /* 높은 공 밑에서는 가만히 서 있지 않는다: 떨어지는 자리를 맞추며 조금씩 발을 옮긴다 */
      if (up && self && z.bt !== 'L') { let x0 = null, y0; const move = n => { if (f.hid !== id || f.dead || !f.fw || f.bl.m !== 'fly') return; const left = f.bl.T - f.bl.t; if (!idle(self) || self.a.mode.p0 !== S.catchCh) { if (left > .9) st.wait(.12).then(() => move(n)); return; } if (x0 == null) { x0 = self.x; y0 = self.y; } if (left < 1.15) { if (hyp(self.x - x0, self.y - y0) > .02) { self.slip(x0, y0); self.a.pose(S.catchCh, .36); } return; } const q = rnd(0, 6.28), d = rnd(.16, .38); self.slip(x0 + Math.cos(q) * d, y0 + Math.sin(q) * d); self.a.vk = Math.random() * 4 | 0; self.a.pose(S.catchCh, .36); st.wait(rnd(.42, .8)).then(() => move(n + 1)); }; st.wait(.4).then(() => move(0)); }
      if (c && self !== c && !home && k !== 'HR') job(c, R(.9, 1.3), [R(-.7, .7), R(.9, 1.9)], 1.7, S.stand); if (k === 'HR') { if (c) st.wait(R(1.0, 1.5)).then(() => { if (free(c)) c.a.pose(S.hipsHand, .5); }); if (P) st.wait(R(2.6, 3.4)).then(() => { if (free(P)) { P.a.lkW = 0; P.a.pose(S.hipsHand, .6); P.a.gest('down', { sp: .6 }); } }); for (const q in F) if (q.length === 2 && !OUTF[q]) job(F[q], R(.9, 1.8), near(F[q], X, Y, R(.8, 2.4)), 1.5, Math.random() < .5 ? S.hipsHand : S.stand); }
      /* 방망이를 던진 타자는 그대로 1루로 뛰기 시작한다 */
      if (k === 'HR' && f.B) { const B = f.B; B.hr = 1; const see = c => st.wait(.1).then(() => { if (f.hid !== id || f.dead || !B.on || c > 160) { B.hr = 0; return; } if (B.a.mode && B.a.mode.src === C.fist && !B.m && B.y < 3) { st.wait(.30).then(() => { if (f.hid === id && !f.dead && !B.m && B.y < 3) B.go([[B.x + 1.1, B.y + .9], [B.x + 2.9, B.y + 3.2]], 1.6, { ta: .3, dec: .04, run: { arm: (B.a.hs >>> 4) % 3 ? 0 : 1 } }); }); st.wait(5).then(() => { B.hr = 0; }); return; } see(c + 1); }); see(0); }
      /* 홈으로 들어오는 주자가 있으면 구심은 비켜서서 본다 */
      if (home && U[0]) job(U[0], .55, [[1.7, -2.5], [2.9, -1.0]], 2.4, S.umpSet, { to: [0, .3] });
    }
    if (!ev.walkoff) for (const q of mv) { const m = q.out && (q.from === 0 ? f.B : f.R.find(x => x && x.id === q.id)); if (m) gone(f, m, id); }
    /* 가만히 있던 주자는 두어 걸음 나갔다가 베이스로 돌아간다 */
    if (gr) f.R.forEach((m, i) => { if (!m || mv.some(q => q.id === m.id && q.from > 0)) return; const b = BS[i + 1]; st.wait(R(1.1, 1.6)).then(() => { if (f.hid === id && !f.dead && f.fw && idle(m)) m.go(b, 1.5, { ta: .25, dec: .35, then: q => q.a.pose(S.hipsHand, .4) }); }); });
  };
  /* 아웃된 주자는 고개를 숙이고 제 더그아웃으로 돌아간다. 세 번째 아웃이면 수비수들도 들어간다 */
  const dug = (f, atk) => ((f.st.park && f.st.park.k && f.st.park.k.hs) || 1) * (f.s && f.s.top !== false ? -1 : 1) * (atk ? 1 : -1), off = (f, m, hs, v, p) => { const x = m.x, y = m.y, E = [hs * 21 + rnd(-1.5, 1.5), rnd(-3, 1)], L = y < 8 ? [E] : x * hs > 5 ? [[x * .92 + hs * 3.5, y * .52], E] : [[lerp(x, E[0], .42), lerp(y, E[1], .52)], E], P = round([x, y], L); let d = 0, a = [x, y]; for (const q of P) { d += hyp(q[0] - a[0], q[1] - a[1]); a = q; } m.a.gest(null); m.a.lkW = 0; m.go(P, d / v + .5, { ta: .1, dec: .08, then: q => q.a.pose(p || S.stand, .4) }); }, lerp = (a, b, t) => a + (b - a) * t;
  const gone = (f, m, id) => { let n = 0; const st = f.st, look = c => st.wait(.25).then(() => { if (f.hid !== id || f.dead || !m.on || c > 60) return; const p = idle(m) && m.a.mode.p0; if (p === S.stand || p === S.down || p === S.hipsHand) { if (++n >= 3) { off(f, m, dug(f, 1), rnd(2.3, 3.1)); return; } } else n = 0; look(c + 1); }); look(0); };
  const hit1 = Q.hit; Q.hit = function (ev, sp, info, late) { const r = hit1.call(this, ev, sp, info, late), id = this.hid; if (this.dead || !ev) return r; this.fw = 1; this.eye = ev.k === 'HR' ? null : this.F[(ev.z || {}).f] || null; if (!(sp > 2)) { this.lateP = !!late; play(this, ev); }
    /* 땅에 있는 공을 주우러 가는 사람 */ { const z = ev.z || {}, m = this.F[z.f], gr = (z.bt || 'G') === 'G'; if (m && m.m && ev.k !== 'HR' && (gr || /^[123]B$/.test(ev.k)) && !late) m.m.low = 1; } const end = () => { if (this.hid !== id) return; this.fw = 0; if (this.dead || sp > 2 || ev.walkoff || (ev.out0 || 0) + (ev.moves || []).filter(m => m.out).length < 3) return; for (const k in this.F) { const m = this.F[k]; this.st.wait(rnd(.1, 1.1)).then(() => { if (this.hid === id && !this.dead && idle(m)) off(this, m, dug(this, 0), k === 'P' ? rnd(1.6, 2.0) : k === 'C' ? 2.3 : rnd(2.6, 3.9)); }); } }; if (r && r.then) r.then(end, end); return r; };
  const tick1 = Q.tick; Q.tick = function (dt) { if (this.fw && !this.dead && this.F) turnTo(this); return tick1.call(this, dt); };
  /* 던진 사람은 던진 쪽으로 한두 걸음 더 나가고, 1루수는 공을 잡은 뒤 다리를 거두고 베이스에서 내려선다 */
  const toss1 = Q.toss; Q.toss = function (m, to, tr, v, o = {}, ok) { const st = this.st, id = this.hid, live = () => this.hid === id && !this.dead && this.fw, r = toss1.call(this, m, to, tr, v, o, ok); if (!this.fw) return r;
    r.then(() => { if (!live()) return; if (idle(m) && m.a.mode.p0 === S.stand && hyp(m.x - to.x, m.y - to.y) > 12) { const a = ang(to.x - m.x, to.y - m.y), d = rnd(.8, 1.7); m.go([m.x + Math.sin(a) * d, m.y - Math.cos(a) * d], d / 1.25 + .3, { ta: .25, dec: .45, then: q => q.a.pose(S.stand, .4) }); }
      if (o.str) return st.wait(.42).then(() => { if (!live() || !idle(to) || to.a.mode.p0 !== S.stretch) return; to.a.reach(null); const s = to.a.gh === 'L' ? 1 : -1; to.go([to.x - .9, to.y + .35 * s + .5], 1.05, { ta: .3, dec: .4, then: q => { const b = [0, 18.4]; q.tr = ang(b[0] - q.x, b[1] - q.y); q.a.pose(S.stand, .4); } }); }); });
    return r; };

  /* ---------- 달리다 서기 ---------- 달려와 설 때는 서너 걸음에 걸쳐 줄인다(도착하는 곳과 시각은 그대로다). 땅볼을 잡으러 가는 사람은 마지막 몇 걸음에서 몸을 낮춘다 */
  const go1 = Man.prototype.go; Man.prototype.go = function (pts, eta, o = {}) {
    if (!o.slide && o.ta == null && !(o.dec < .15) && eta > .6 && this.a.s.role !== 'bat') { const L = Array.isArray(pts[0]) ? pts : [pts]; let d = 0, x = this.x, y = this.y; for (const q of L) { d += hyp(q[0] - x, q[1] - y); x = q[0]; y = q[1]; } const ta = cl((eta > 3 ? 1.25 : .9) / eta, .08, .42), t0 = o.dec == null ? .18 : o.dec; let td = t0; for (let q = t0; q <= .54; q += .02) { const v = d / eta / (1 - ta / 2 - q / 2); if (v > 8.7 && q > t0) break; td = q; if (v / (q * eta) < 8.5) break; } if (td !== t0) o = Object.assign({}, o, { dec: td }); }
    return go1.call(this, pts, eta, o); };
  /* 홈런 친 타자가 홈으로 들어올 때는 이미 달리던 빠르기로, 선 채로 뛰어 들어온다 */
  const go2 = Man.prototype.go; Man.prototype.go = function (pts, eta, o = {}) { if (this.hr && Array.isArray(pts[0]) && pts.length === 3 && eta < 1.5 && !this.m) { eta = 1.75; o = Object.assign({}, o, { ta: .02, dec: .34 }); } return go2.call(this, pts, eta, o); };
  const mt1 = Man.prototype.tick; Man.prototype.tick = function (dt) { const g = this.m; this.a.low = g && g.low && g.t > 0 && !g.sl ? g.low * (1 - cl((g.T - g.t - .22) / .60, 0, 1)) : 0; return mt1.call(this, dt); };
  S.relay = G3.poseOf(S.catchCh, { hip: [0, .90, -.02], pel: [.04, 0, 0], spn: [.02, 0, 0], hed: [-.16, 0, 0], al: [.36, 1.93, .14], ar: [-.36, 1.90, .12], aw: [1, 1], el: [1, -.3, -.1], er: [-1, -.3, -.1] });
})(typeof window !== 'undefined' ? window : globalThis);

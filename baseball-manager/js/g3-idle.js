/* 공이 오가지 않는 동안의 사람들.
   야수는 무릎을 짚거나 허리를 펴고 글러브를 두드리고, 투수는 공을 받아 손에 익히고 사인을 본다. 포수는 사인을 내고 공을 돌려준다.
   모두 제각기 다른 때에 움직이고, 다음 공이 시작되면 곧바로 자세를 잡는다. 경기 결과에는 관여하지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC && FC.G3; if (!T || !G3 || !G3.Show || !FC.G4 || !FC.G4.GEST) return;
  const Q = G3.Show.prototype, S = G3.POSES, C = G3.CLIPS, { lerp } = FC, hyp = Math.hypot, rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.floor(Math.random() * L.length)], ang = (dx, dy) => Math.atan2(dx, -dy), GR = 9.81;

  /* 역할마다 하는 버릇. 앞에 있는 것일수록 자주 나온다 */
  const HAB = {
    fld: ['cap', 'punch', 'look', 'thigh', 'nose', 'look', 'neck', 'wipe', 'kick', 'belt', 'chest', 'sigh', 'punch'],
    pit: ['grip', 'cap', 'look', 'lick', 'thigh', 'wipe', 'sigh', 'nose', 'kick', 'belt', 'chest', 'neck'],
    run: ['helm', 'belt', 'strap', 'look', 'thigh', 'look', 'look', 'helm'],
    ump: ['count', 'look', 'belt', 'sigh', 'look', 'nose', 'neck'],
    cat: ['sign']
  };
  /* 지금 무엇을 하고 있든 끼어들어도 되는가 */
  const free = m => m && m.on && !m.off && !m.m && !m.a.gs && !m.a.rch && m.a.mode && /^(loop|pose|set)$/.test(m.a.mode.k);
  const side = m => [m.x + rnd(-14, 14), m.y + rnd(-14, 14), rnd(.8, 2.4)];

  /* 버릇 하나 */
  const habit = (f, m, k) => {
    const a = m.a; let n = any(HAB[k]); if (n === m.hb) n = any(HAB[k]); m.hb = n; const M = a.mode;
    if (n === 'look') { const p = Math.random() < .45 ? [0, 0, 1.4] : side(m); a.lookAt(p[0], p[1], p[2], rnd(.45, .85)); const h = m.lkh = (m.lkh || 0) + 1; f.st.wait(rnd(1.1, 2.6)).then(() => { if (m.lkh === h && f.qt > 0) a.lkW = 0; }); return; }
    /* 무릎을 짚고 있을 때는 손을 쓰는 버릇 대신 고개만 */
    if (M.lean) { a.gest(any(['nod', 'neck', 'down'])); return; } a.gest(n, { sp: rnd(.7, .92) });
  };
  /* 쉬는 자세로: 사람마다 좋아하는 자세가 있고 가끔 바꾼다 */
  const ease = (f, m, k) => {
    const a = m.a, h = (a.hs >>> 7) % 10, r = Math.random(); let p = S.stand, l = 0; a.vk = m.rs || Math.random() < .3 ? Math.random() * 7 | 0 : 0;
    if (k === 'fld' && (h < 4 ? r < .6 : r < .2)) { p = S.knees; l = 1; } else if (h > 7 && r < .55) p = S.hipsHand; if (k === 'ump') p = r < .6 ? S.hipsHand : S.stand; if (k === 'run') p = r < .5 ? S.hipsHand : S.stand;
    a.pose(p, rnd(.45, .75)); if (a.mode) a.mode.lean = l; m.rs = 1;
  };

  /* ---------- 공 돌려주기 ---------- 포수가 받은 공을 투수에게. 투수는 받아서 투수판으로 돌아간다 */
  const back = async f => {
    const st = f.st, c = f.F.C, p = f.F.P, id = f.hid, q = f.qn, ok = () => !f.dead && f.hid === id && f.qn === q && c.on && p.on; if (!c || !p) return;
    p.a.pose(S.stand, .5); p.face(0, 0); if (!ok()) return; c.a.relax(); const cl = c.a.tossCl ? c.a.tossCl() : C.toss; c.a.play(cl, { fade: .28, end: () => { if (ok()) { if (cl.mo) c.bake(); c.a.pose(S.catch, .5); } } }); f.hold(c, 't');
    await st.wait(cl.rel); if (!ok()) return; const a = c.hand(c.a.thr), b = p.loc(.10, 1.34, .40), d = hyp(a[0] - b[0], a[1] - b[1]), V = 21, Tt = d / V; p.a.gest(null); st.wait(Math.max(0, Tt - .34)).then(() => ok() && p.a.reach(b, 1, 11));
    await f.fly(t => { const u = t / Tt; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u) + GR * .5 * Tt * Tt * u * (1 - u)]; }, Tt, { o: .2, w: .8 }); if (!ok()) return; f.on('soft'); f.hold(p, 'g'); await st.wait(.22); if (!ok()) return; p.a.reach(null); f.gave = 1;
    if (hyp(p.x, p.y - 18.6) > .5) { p.go([rnd(-.1, .1), 18.75], 1.5, { ta: .2, dec: .3, then: m => { m.face(0, 0); m.a.pose(S.stand, .4); if (m.a.mode) m.a.mode.lean = 0; } }); }
  };

  /* ---------- 한 장면 ---------- */
  const tick0 = Q.tick; Q.tick = function (dt) {
    if (!this.dead && this.s && this.F) this.calmTick(dt); return tick0.call(this, dt);
  };
  Q.calmTick = function (dt) {
    if (this.lv || this.lv3) { if (this.qt) this.calmOff(); return; } const st = this.st, F = this.F, t = this.qt = (this.qt || 0) + dt; if (!this.qn) this.qn = 1;
    const go = (m, k, t0) => {
      if (!m || !m.on) return; if (m.qd == null) { m.qd = t0 + rnd(0, 1.5); m.qx = m.qd + rnd(.8, 5); m.rs = 0; } if (t < m.qd || m.m) return;
      if (!m.rs) { if (free(m)) ease(this, m, k); return; } if (t > m.qx) { m.qx = t + rnd(2.6, 8.5); if (!free(m)) return; if (Math.random() < .22) ease(this, m, k); else habit(this, m, k); }
    };
    for (const k in F) if (k !== 'P' && k !== 'C') go(F[k], 'fld', .7);
    for (const i in this.U) if (i !== '0') go(this.U[i], 'ump', .5); for (const m of this.R) go(m, 'run', .8);
    /* 구심은 허리를 펴고 섰다가 버릇을 보인다 */ const u = this.U[0]; if (u && u.on && !u.off) { if (u.qd == null) { u.qd = rnd(.7, 1.3); u.qx = u.qd + rnd(1.5, 5); u.rs = 0; } if (t > u.qd && !u.rs && free(u)) { u.rs = 1; u.a.pose(S.umpUp, .55); } if (u.rs && t > u.qx && free(u)) { u.qx = t + rnd(3, 8); u.a.gest(any(['count', 'neck', 'sigh', 'count', 'belt'])); } }
    /* 투수: 공을 받은 뒤 손에 익히고, 조금 지나면 투수판을 밟고 사인을 본다 */
    const p = F.P; if (p && p.on && !p.m) {
      if (p.qd == null) { p.qd = rnd(.3, .6); p.qx = p.qd + rnd(1, 2.2); p.rs = 0; p.sg = 0; }
      if (t > p.qd && !p.rs) { p.rs = 1; if (this.gave == null && F.C && this.bl.m === 'hand' && this.bl.man === F.C) back(this); else if (free(p)) p.a.pose(S.stand, .55); }
      else if (p.rs && t > p.qx && free(p)) { const sg = !p.sg && t > 4 && Math.random() < .5; p.qx = t + rnd(2.2, 5.4); if (sg) { p.sg = 1; p.a.lkW = 0; p.a.pose(S.sign, .6); const n = this.qn; st.wait(rnd(1.2, 1.8)).then(() => { if (this.qn === n && this.qt > 0 && p.on && !p.m) p.a.gest(Math.random() < .3 ? 'shake' : 'nod'); }); } else if (p.sg) { p.sg = 0; p.a.pose(S.stand, .7); } else habit(this, p, 'pit'); }
    }
    /* 포수: 앉아서 사인을 낸다 */
    const c = F.C; if (c && c.on && !c.m) { if (c.qd == null) { c.qd = rnd(2.4, 3.6); c.qx = c.qd; } if (t > c.qx && free(c)) { c.qx = t + rnd(3.4, 7.5); c.a.gest('sign', { sp: rnd(.9, 1.15) }); } }
  };
  /* 다시 공이 움직인다: 하던 버릇을 걷는다 */
  Q.calmOff = function () { this.qt = 0; this.qn = (this.qn || 0) + 1; this.gave = null; if (this.F && this.F.P && this.F.P.a.rch) this.F.P.a.reach(null); /* 공을 돌려받던 손을 놓는다 */ for (const m of this.live) { m.qd = null; m.rs = 0; if (m.lkh && !m.ex) { m.a.lkW = 0; m.lkh = 0; } if (m.a.gs) m.a.gest(null); } };
  const sync1 = Q.sync; Q.sync = function (o) { const r = sync1.call(this, o); if (!this.dead) this.calmOff(); return r; };
  const ready1 = Q.ready; Q.ready = function (f) { const ez = []; for (const k in this.F) { const m = this.F[k]; if (m.rs && k !== 'P' && k !== 'C' && !m.m) ez.push([m, k.length === 2 && k[1] === 'F' ? S.outfield : S.ready]); } this.calmOff(); const p = this.F && this.F.P; if (p && p.on && (p.m || hyp(p.x, p.y - 18.44) > .04)) { p.halt(); if (f) p.slip(0, 18.44, ang(0, -18.44)); else p.place(0, 18.44, ang(0, -18.44)); } const v = ready1.call(this, f); if (f) for (const [m, q] of ez) m.a.pose(q, Math.max(f, .5), { br: 1 }); return v; };
  /* 공이 살아 있는 동안에는 끼어들지 않는다 */
  for (const k of ['pitch', 'hit', 'walk', 'after', 'mob', 'cup', 'win', 'replay', 'card']) { const f0 = Q[k]; if (!f0) continue; Q[k] = function (...a) { this.lv = (this.lv || 0) + 1; if (k !== 'card') this.calmOff(); const r = f0.apply(this, a), z = () => { this.lv = Math.max(0, this.lv - 1); this.qt = 0; }; if (r && r.then) r.then(z, z); else z(); return r; }; }

  /* 선수 소개 화면: 타자는 절반쯤 방망이를 어깨에 걸치고 헬멧이나 소매를 만지며 코치의 사인을 본다. 투수는 공을 고쳐 쥔다 */
  const card1 = Q.card; Q.card = function (sec, who) {
    const v = card1.call(this, sec, who), B = this.B, P = this.F.P, id = this.hid;
    if (who === 'pit') { if (P && free(P)) this.st.wait(.25).then(() => { if (this.hid === id && !this.dead) P.a.gest('sigh' /* 이름 자막이 떠 있는 동안 고개를 숙이거나 손으로 얼굴을 가리지 않는다 */, { sp: rnd(.75, .9) }); }); }
    else if (B && B.on && Math.random() < .5) { const a = B.a; a.pose(S.cardBat, 0, { wag: 0 }); if (this.recut) this.recut(); /* 자세가 바뀌면 머리 자리도 옮겨 간다 */ if (Math.random() < .5) a.lookAt(-17, 21, 1.6, .85); this.st.wait(.12).then(() => { if (this.hid === id && !this.dead && B === this.B) a.gest(any(['helm', 'belt', 'nose', 'helm', 'thigh', 'neck']), { sp: rnd(.7, .85) }); }); }
    return v;
  };

  /* 직접 치고 던지는 화면: 투구 동작부터 공이 잡힐 때까지는 끼어들지 않는다 */
  const D = G3.Duel && G3.Duel.prototype; if (D && D.windup) {
    const w0 = D.windup; D.windup = function (o) { this.f.lv3 = 1; this.f.calmOff(); return w0.call(this, o); };
    const rest = (d, s) => { const f = d.f, id = d.id; f.st.wait(s).then(() => { if (!d.dead && d.id === id && !d.con) { f.lv3 = 0; f.qt = 0; } }); };
    const g0 = D.grab; D.grab = function (p) { g0.call(this, p); rest(this, .9); };
    const f0 = D.foul; D.foul = async function () { await f0.call(this); rest(this, .3); };
    const s0 = D.stop; D.stop = function () { s0.call(this); this.f.lv3 = 0; this.f.qt = 0; };
  }

  /* 공을 놓는 순간 야수들이 살짝 뛴다 */
  const pitch1 = Q.pitch; Q.pitch = function (sp, q, o = {}) {
    const h0 = this.hid, r = pitch1.call(this, sp, q, o), id = this.hid; if (id !== h0 && this.F.P) { const on = this.R.some(Boolean), cl = this.F.P.a.pitchClip(on), w = o.keep ? .15 : sp > 2 ? .18 : .42; for (const k in this.F) { if (k === 'P' || k === 'C') continue; const m = this.F[k]; this.st.wait(w + cl.rel + rnd(-.05, .13) + (k.length === 2 && k[1] === 'F' ? .12 : 0)).then(() => { if (this.hid === id && !this.dead && m.on && !m.m && m.a.mode && m.a.mode.k === 'pose') m.a.gest('hop', { sp: rnd(.9, 1.1) }); }); } }
    return r;
  };

  /* ---------- 공과 공 사이의 짧은 화면 ---------- 실제 중계처럼 투수, 타자, 주자, 포수를 번갈아 보여 준다 */
  Q.between = async function (sec = 1.7) {
    const st = this.st, id = this.hid, ok = () => !this.dead && this.hid === id, F = this.F, on = this.R.filter(Boolean); if (!F.P || !this.B) return; const L = ['back', 'pit', 'bat', 'pit']; if (on.length) L.push('run', 'run'); let k = any(L); if (k === this.bw) k = any(L); this.bw = k;
    /* 움직이는 사람을 화면 가운데에 두고 천천히 당긴다 */
    const track = (m, v, z, h0, h1, T, dx = 0) => { let t = 0; const g = () => { const u = Math.min(1, t / T); return Object.assign({}, v, { t: [m.x + dx, m.y, z + G3.gh(m.x, m.y)], h: lerp(h0, h1, u), w: lerp(h0, h1, u) * .95 }); }; st.cut(g()); st.follow(dt => { t += dt; return g(); }); };
    await st.wait(.35); if (!ok()) return; if (k === 'back') { await st.wait(Math.max(sec, 2.1)); return; }
    if (k === 'pit') { await st.wait(.7); if (!ok()) return; const P = F.P, n = this.qn; track(P, this.vPit(), 1.62, .92, .80, sec + 1); /* 공을 받은 다음에야 모자를 만지거나 공을 고쳐 쥔다 */ const go = c => { if (!ok() || this.qn !== n || c > 14) return; if (this.gave && !P.m && !P.a.gs && free(P)) P.a.gest(any(['cap', 'grip', 'wipe', 'lick', 'grip']), { sp: rnd(.7, .9) }); else st.wait(.15).then(() => go(c + 1)); }; go(0); await st.wait(Math.max(sec, 1.9)); }
    else if (k === 'bat') { const v = this.vBat(Math.random() < .6 ? 0 : 1); st.cut(Object.assign({}, v, { h: v.h * 1.1 })); st.go(v, sec * 1.2, u => u); await st.wait(sec); }
    else { const m = any(on), a = ang(-m.x, -m.y) + rnd(-.35, .35), d = 34; track(m, { p: [m.x + Math.sin(a) * d, m.y - Math.cos(a) * d, 4.2], s: 9, ap: 1.6, nr: 16 }, 1.18, 1.35, 1.2, sec + .6); if (free(m)) { ease(this, m, 'run'); const b = m.x > 0 ? [24.5, 15, 1.5] : [-24.5, 15, 1.5]; m.a.lookAt(b[0], b[1], b[2], .8); m.lkh = (m.lkh || 0) + 1; const n = this.qn; st.wait(sec * .4).then(() => { if (ok() && this.qn === n && free(m)) m.a.gest(any(['helm', 'belt', 'strap']), { sp: rnd(.75, .9) }); }); } await st.wait(sec); }
    if (ok()) st.cut(this.vPitch());
  };
})(typeof window !== 'undefined' ? window : globalThis);

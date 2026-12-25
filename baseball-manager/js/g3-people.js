/* 경기장을 채우는 사람들: 1·3루 코치와 대기 타석의 다음 타자.
   공이 오가지 않을 때는 사인을 내고 몸을 풀고, 타구가 나가면 공을 보며 주자에게 신호를 보낸다.
   경기 결과에는 관여하지 않는 배경이라, 화면 품질을 가장 낮추면 나오지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC && FC.G3; if (!T || !G3 || !G3.Show || !FC.G4) return;
  const { Actor, Man, POSES: S, CLIPS: C, poseOf: P, clip } = G3, G4 = FC.G4, Q = G3.Show.prototype, hyp = Math.hypot;
  const ang = (dx, dy) => Math.atan2(dx, -dy);

  /* ---------- 자세와 동작 ---------- */
  const CO = S.coach = P(S.stand, { hip: [.01, .958, 0], pel: [.03, 0, .02], spn: [.05, 0, -.03], fl: [.20, .092, .02, .28, 0], fr: [-.18, .092, -.02, -.26, 0], al: [.185, 1.03, .13], aw: [1, 0], el: [1, .05, -.55], wl: [0, 0, .4] });
  /* 사인: 모자챙, 가슴, 왼팔 쓸기, 귀, 벨트, 손뼉 두 번 */
  { const a = (x, y, z, o) => P(CO, Object.assign({ ar: [x, y, z], aw: [1, 1], er: [-1, -.55, -.05] }, o)), bw = { al: [.20, 1.12, .33], el: [.8, -.7, .1] }, cl = d => a(-.055 - d, 1.20, .33, { al: [.055 + d, 1.20, .33], el: [.9, -.5, .1] });
    C.signs = clip([[0, CO], [.30, a(-.07, 1.60, .20)], [.52, a(-.05, 1.61, .21)], [.78, a(-.02, 1.30, .22)], [.98, a(.05, 1.29, .22)], [1.22, a(.12, 1.20, .30, bw)], [1.55, a(.22, 1.11, .40, bw)], [1.80, a(-.17, 1.57, .10)], [2.02, a(-.17, 1.58, .09)], [2.30, a(-.03, 1.03, .22)], [2.55, a(.02, 1.28, .23)], [2.80, a(-.08, 1.60, .20)], [3.10, cl(.13)], [3.24, cl(0)], [3.40, cl(.12)], [3.54, cl(0)], [3.70, cl(.10)], [4.15, CO]]); C.signs.hd = 'open';
    C.clap = clip([[0, cl(.14)], [.16, cl(0)], [.34, cl(.13)], [.50, cl(0)], [.68, cl(.13)], [.84, cl(0)], [1.02, cl(.14)]]); C.clap.hd = 'open';
    /* 홈으로 돌리기: 왼팔을 크게 휘두른다 */
    const w = i => { const q = i / 8 * 6.2832, x = .30 + .27 * Math.sin(q), y = 1.42 + .53 * Math.cos(q); return a(-.20, .98, .14, { al: [x, y, .20 + .10 * Math.cos(q)], aw: [1, .4], el: [1, -.25, -.35], hip: [.02, .93 + .012 * Math.cos(q * 2), .02], pel: [.05, .06, 0], fl: [.27, .092, .10, .3, 0], fr: [-.22, .092, -.10, -.3, 0] }); };
    C.wave = clip([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [i * .082, w(i)])); C.wave.hd = 'open';
    /* 멈춰: 두 손바닥을 앞으로 */
    S.halt = P(CO, { hip: [0, .90, -.02], pel: [.05, 0, 0], fl: [.26, .092, .10, .25, 0], fr: [-.26, .092, -.04, -.25, 0], al: [.27, 1.60, .42], ar: [-.27, 1.60, .42], aw: [1, 1], el: [.8, -.7, 0], er: [-.8, -.7, 0], wl: [-.8, 0, 0], wr: [-.8, 0, 0] }); S.halt.hd = 'open';
    /* 2루로: 오른팔을 뻗어 가리킨다 */
    S.point = P(CO, { hip: [.02, .945, .02], pel: [.03, .10, 0], fl: [.22, .092, .10, .25, 0], ar: [-.60, 1.50, .34], aw: [1, 1], er: [-.8, -.6, -.1] }); }

  /* ---------- 사람 만들기 ---------- */
  const KEY = { 1: [22.9, 13.3], 3: [-22.9, 13.3] };
  const coach = (f, b, home) => {
    const tm = home ? f.o.home : f.o.away, id = `co${b}${tm}`, k = `${id}:coach:${home ? 1 : 0}`; let m = f.men.get(k); if (!m) {
      const R = new FC.Rng(FC.hash(id + 'nm')), kbo = FC.TID && FC.TID.includes(tm), n = kbo && FC.Nm && FC.Nm.ko ? FC.Nm.ko(R) : '', no = 70 + (FC.hash(id) % 29), by = 1970 + (FC.hash(id + 'y') % 15), L = G4.look({ id, n, no, team: tm, t: tm, role: 'bat', by }, { bgc: 0, elb: 0, shin: 0, gls: FC.hash(id + 'g') % 5 === 0 ? 'c' : 0, blk: 0, chain: 0, flap: 0 }); { const u = (FC.HEADS || []).filter(q => q.g === 'u'); if (kbo && u.length) L.head = u[FC.hash(id + 'h') % u.length].id; } L.fat = Math.max(L.fat || 0, .25 + (FC.hash(id + 'f') % 60) / 100);
      const a = new Actor({ id, n, no, team: tm, home, role: 'bat', bt: b === 1 ? 'R' : 'L', th: 'R', look: L }, { nobat: 1 }); f.st.sc.add(a.root); a.root.visible = false; m = new Man(a, id); m.ex = 'c' + b; }
    f.men.delete(k); f.men.set(k, m); return m;
  };
  const idle = (m, t) => { const a = m.a, h = (FC.hash(m.id) + Math.floor(t / 7)) % 4; m.nx = t + 4 + (FC.hash(m.id + Math.floor(t)) % 40) / 10; a.pose([S.coach, S.hipsHand, S.knees, S.cardArm][h], .5); };

  /* 품질이 허락하면 세운다. 공격하는 팀의 코치와 다음 타자 */
  const place = f => {
    const s = f.s, st = f.st, X = f.X = {}; if (!s || !s.bat || !s.bat.id || f.dead || st.q < 1 || f.noX || !st.park) return; const def = s.top !== false, hs = ((st.park.k && st.park.k.hs) || 1) * (def ? -1 : 1), t = st.time;
    for (const b of [3, 1]) { const m = coach(f, b, !def), [x, y] = KEY[b]; f.use(m); m.off = false; m.place(x, y, ang(-x, 9 - y)); m.a.relax().calm(); m.a.batFree = true; if (b === 3) { m.a.play(C.signs, { fade: 0, end: () => idle(m, st.time) }); m.nx = t + 12; } else idle(m, t); X[b] = m; }
    const p = (s.nx || [])[0]; if (p && p.id && p.id !== s.bat.id && !f.R.some(r => r && r.id === p.id)) { const m = f.man(p, 'bat', !def); f.use(m); m.off = false; m.place(hs * 11.4, -5.4, ang(-hs * 11.4, 5.6)); const a = m.a; a.relax().calm(); a.batFree = false; a.pose(S.cardBat, 0); m.nx = t + 2 + Math.random() * 3; X.d = m; }
  };
  const sync0 = Q.sync; Q.sync = function (o) { sync0.call(this, o); if (!this.dead) place(this); };
  /* 투구를 앞두면 코치는 무릎에 손을 얹고, 대기 타자는 투수를 본다 */
  const ready0 = Q.ready; Q.ready = function (f) { ready0.call(this, f); const X = this.X; if (!X) return; for (const b of [1, 3]) if (X[b] && X[b].on && !X[b].m) { X[b].a.pose(b === 3 || this.R[0] ? S.knees : S.coach, .5); X[b].nx = 1e9; } if (X.d && X.d.on) { X.d.a.lookAt(0, 18.4, 1.7, .9); X.d.nx = 1e9; X.d.a.pose(S.cardBat, .4); } };

  /* ---------- 움직임 ---------- */
  const tick0 = Q.tick; Q.tick = function (dt) {
    const X = this.X; if (X && !this.dead) { const st = this.st, t = st.time, b = this.st.ball.p, fly = this.busy && this.bl.m !== 'none';
      for (const k in X) { const m = X[k]; if (!m || !m.on || this.B === m) continue; const a = m.a;
        /* 수비수나 주자가 다가오면 비켜선다 */
        if (k !== 'd' && !m.m) for (const q of this.live) { if (q === m || q.ex || q.ump) continue; const d = hyp(q.x - m.x, q.y - m.y); if (d < 2.6 && (q.m || this.busy)) { const c = k === '1' ? 1 : -1; m.go([m.x + c * 2.6, m.y - 2.4], .9, { then: z => z.a.pose(S.coach, .3) }); break; } }
        if (fly) a.lookAt(b[0], b[1], Math.max(.8, b[2]), .92); else if (k !== 'd') a.lookAt(k === '3' ? -1 : 0, k === '3' ? .4 : 12, 1.6, .8);
        if (m.nx != null && t > m.nx && !this.busy) { if (k === 'd') { const sw = m.sw = !m.sw; m.nx = t + (sw ? 2.6 : 4 + Math.random() * 3); if (sw) { a.lkW = 0; a.pose(a.hc ? S.stance[0] : S.cardBat, .5, { wag: 1 }); st.wait(1.1).then(() => { if (m.on && !this.busy && this.B !== m && m.nx < 1e8) a.play(C.swing, { fade: .1, t: 0, end: () => m.on && this.B !== m && a.pose(S.cardBat, .6) }); }); } else a.pose(S.cardBat, .6); } else if (k === '3' && FC.hash(m.id + Math.floor(t)) % 3 === 0) { a.play(C.signs, { fade: .3, end: () => idle(m, st.time) }); m.nx = t + 11; } else idle(m, t); }
      } }
    return tick0.call(this, dt);
  };
  /* 타구가 나갔을 때: 3루 코치는 홈으로 돌리거나 세우고, 1루 코치는 2루를 가리킨다 */
  const hit0 = Q.hit; Q.hit = async function (ev, sp, info, late) {
    const X = this.X || {}, st = this.st, h = this.hid + 1, ok = m => m && m.on && !this.dead && this.hid === h, mv = ev.moves || [], home = mv.some(m => m.from >= 1 && m.to === 4 && !m.out), bat = mv.find(m => m.from === 0), hr = ev.k === 'HR';
    for (const b of [1, 3]) if (X[b] && X[b].on) { X[b].a.pose(S.coach, .3); X[b].nx = 1e9; }
    if (X.d && X.d.on && hr) { this.free(X.d); X.d = null; }
    if (X[3] && (home || hr)) st.wait(hr ? 5 : 1.5).then(() => { if (!ok(X[3])) return; if (hr) X[3].a.play(C.clap, { fade: .2, loop: 1 }); else { X[3].a.play(C.wave, { fade: .2, loop: 1 }); st.wait(2.6).then(() => ok(X[3]) && X[3].a.pose(S.coach, .4)); } });
    else if (X[3] && mv.some(m => m.to === 3)) st.wait(2.2).then(() => { if (ok(X[3])) { X[3].a.pose(S.halt, .25); st.wait(2.0).then(() => ok(X[3]) && X[3].a.pose(S.coach, .5)); } });
    if (X[1] && bat && !bat.out) st.wait(bat.to >= 2 ? 1.6 : 3.6).then(() => { if (!ok(X[1])) return; if (bat.to >= 2 && !hr) { X[1].a.pose(S.point, .25); st.wait(2).then(() => ok(X[1]) && X[1].a.play(C.clap, { fade: .3, loop: 1 })); } else X[1].a.play(C.clap, { fade: .3, loop: 1 }); });
    return hit0.call(this, ev, sp, info, late);
  };
  /* 투구 동작이 시작된 순간을 화면 쪽에 알린다(타자 소개 자막을 거두는 때) */
  const pitch0 = Q.pitch; Q.pitch = function (sp, q, o) { const r = pitch0.call(this, sp, q, o), h = this.hid; this.st.wait(.55).then(() => { if (h === this.hid && !this.dead) this.on('wind', q); }); return r; };
  /* 끝내기와 우승 장면은 코치와 대기 타자 없이 */
  for (const k of ['mob', 'win', 'cup']) { const f0 = Q[k]; if (f0) Q[k] = function (...a) { const X = this.X; if (X) for (const i in X) if (X[i] && X[i].on && X[i] !== this.B) this.free(X[i]); this.X = null; return f0.apply(this, a); }; }
})(typeof window !== 'undefined' ? window : globalThis);

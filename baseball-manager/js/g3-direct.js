/* 중계 연출자: 공이 오가지 않는 짧은 틈에 어느 카메라를 낼지 고른다.
   투수와 타자의 얼굴, 포수 사인, 대기 타석, 베이스의 주자와 코치, 더그아웃의 감독, 응원석, 전광판, 몸 푸는 불펜을
   지금 상황(점수, 회, 주자, 투구 수, 방금 나온 결과)에 맞춰 무게를 달아 고르고, 한 번 낸 화면은 한동안 다시 내지 않는다.
   1배 속도에서만, 투수가 움직이기 전에 끝난다. 경기 결과에는 관여하지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC && FC.G3; if (!T || !G3 || !G3.Show || !FC.G4 || !FC.G4.GEST) return;
  const { Actor, Man, POSES: S, CLIPS: C, poseOf: P, clip, BASE } = G3, { clamp, lerp } = FC, G4 = FC.G4, Q = G3.Show.prototype, hyp = Math.hypot, RT = Math.SQRT1_2, DEG = Math.PI / 180;
  const rnd = (a, b) => a + Math.random() * (b - a), any = L => L[Math.floor(Math.random() * L.length)], ang = (dx, dy) => Math.atan2(dx, -dy);
  /* 삼각대 위의 느린 당기기: 가만히 있다가 천천히 움직이기 시작해, 화면이 바뀔 때까지 멈추지 않는다 */
  const EZ = G3.EZ = u => (u < .3 ? u * u / .6 : u - .15) / .85;

  /* ---------- 자세 ---------- */
  /* 난간에 팔을 얹고 기댄다. 난간 손잡이는 발밑에서 1.17m, 몸 앞 0.4m */
  S.rail = P(S.stand, { hip: [0, .93, -.24], pel: [.32, 0, 0], spn: [.28, 0, 0], hed: [-.40, 0, 0], fl: [.17, .092, -.12, .2, 0], fr: [-.17, .092, -.28, -.2, 0], al: [.25, 1.205, .33], ar: [-.12, 1.215, .37], aw: [1, 1], el: [1, -.3, -.2], er: [-1, -.3, -.2] });
  /* 손바닥을 내민다(지나가는 동료와 손뼉) */
  S.five = P(S.stand, { hip: [0, .945, .02], pel: [.05, 0, 0], spn: [.12, 0, 0], hed: [-.06, 0, 0], fl: [.17, .092, .08, .2, 0], fr: [-.17, .092, -.10, -.25, 0], ar: [-.10, 1.60, .52], al: [.24, 1.18, .30], aw: [1, 1], er: [-.7, -.7, -.1], el: [1, -.3, -.2], wr: [-.9, 0, 0] }); S.five.hd = 'open'; S.five.ex = [.8, .4, 0];
  /* 주먹 맞대기: 두 사람이 1.05m 떨어져 마주 선다 */
  { const b = (z, y) => P(S.stand, { hip: [.01, .955, .01], pel: [.03, .10, 0], spn: [.05, .05, 0], ar: [-.01, y, z], aw: [0, 1], er: [-.8, -.7, -.2] }); C.bump = clip([[0, S.stand], [.34, S.stand], [.62, b(.36, 1.22)], [.80, b(.515, 1.27)], [1.00, b(.50, 1.27)], [1.24, b(.32, 1.16)], [1.58, S.stand]]); C.bump.hd = 'fist'; C.bump.ex = [.55, .2, 0]; }

  /* 코치 쪽 주먹 맞대기: 왼손은 허리에 두고 몸을 조금 숙인다. 주먹은 .515m 앞에서 만난다 */
  { const b = (z, y) => P(S.coach || S.stand, { hip: [.01, .945, 0], pel: [.05, .06, 0], spn: [.12, .06, 0], hed: [.05, 0, 0], ar: [-.01, y, z], aw: [1, 1], er: [-.8, -.7, -.2] }), z = S.coach || S.stand; C.bumpC = clip([[0, z], [.16, z], [.44, b(.36, 1.20)], [.62, b(.515, 1.27)], [.84, b(.50, 1.27)], [1.10, b(.30, 1.10)], [1.44, z]]); C.bumpC.hd = 'fist'; C.bumpC.ex = [.35, .1, 0]; }
  /* 손뼉 한 번: 들었다가 앞으로 내밀어 .30초에 마주친다 */
  { const h = (y, z, o) => P(S.five, Object.assign({ ar: [-.12, y, z] }, o)); C.five = clip([[0, h(1.30, .30)], [.16, h(1.70, .26, { spn: [.02, -.06, 0] })], [.30, S.five], [.42, h(1.50, .54)], [.72, P(S.stand, {})]]); C.five.hd = 'open'; C.five.ex = [.9, .5, 0]; }

  /* 끌어안고 등을 두드린다. .55m 앞에 선 사람의 등에 두 손이 닿는다 */
  { const h = S.hug = P(S.stand, { hip: [0, .925, .05], pel: [.06, 0, 0], spn: [.14, .06, .05], hed: [.10, .30, .08], fl: [.17, .092, .10, .2, 0], fr: [-.17, .092, -.10, -.25, 0], al: [.24, 1.44, .44], ar: [-.22, 1.30, .46], aw: [1, 1], el: [1, -.25, -.1], er: [-1, -.35, -.1] }); C.hug = clip([[0, h], [.30, P(h, { spn: [.16, -.04, .02], al: [.22, 1.52, .42], ar: [-.22, 1.22, .46] })], [.60, P(h, { hip: [.03, .905, .05], ar: [-.22, 1.34, .40] })], [.90, h]]); C.hug.hd = 'open'; C.hug.ex = [1, .35, 0]; }

  /* ---------- 도우미 ---------- */
  /* 머리 가운데 [x, y, z] */
  const head = m => { const a = m.a, r = a.rig, k = a.sc || 1, g = G3.gh(m.x, m.y) + (m.dz || 0); if (!r || !a.mode) return [m.x, m.y, 1.66 * k + g]; const p = r.at(G4.B.HD), c = Math.cos(m.ry), s = Math.sin(m.ry); return [m.x + p[0] * c + p[2] * s, m.y - p[2] * c + p[0] * s, p[1] + .08 + g]; };
  /* 사람을 좇는 카메라맨: 눈을 화면 위에서 38% 높이에 두고, 움직이면 한 박자 늦게 따라가며 아주 천천히 당긴다.
     o: {p 자리, h → h1 반높이, w 반너비 비율, wt 세로 화면의 반너비 비율, dx dy 옮김, T 당기는 시간, k 눈높이(0 가운데)} */
  const track = (f, m, o) => {
    const st = f.st, T0 = st.time, L = Array.isArray(m) ? m : [m]; for (const q of L) if (!o.live) q.a.tick(.001);
    const g = () => { const H = L.map(head), n = H.length, c = [0, 1, 2].map(i => H.reduce((a, q) => a + q[i], 0) / n), u = EZ(clamp((st.time - T0) / (o.T || 3.4), 0, 1)), h = lerp(o.h, o.h1 || o.h, u), tall = f.tall, w = h * (tall ? o.wt || .86 : o.w || .9), hh = Math.max(h, w * st.H / Math.max(1, st.W)); return { p: o.p, t: [c[0] + (o.dx || 0), c[1] + (o.dy || 0), c[2] - hh * (o.k == null ? .24 : o.k)], h, w, s: o.s || 7, ap: o.ap || 1.5, nr: o.nr || 14, ox: tall ? 0 : o.ox || 0 }; };
    st.cut(g()); st.follow(g, o.kf || 2.4, false);
  };
  /* 타석의 타자 얼굴. n 0 가까이, 1 조금 넓게. 왼쪽 아래 선수 소개를 비켜 오른쪽에 둔다 */
  Q.camB = function (n, sec) { const v = this.vBat(n); track(this, this.B, { p: v.p, h: v.h * 1.10, h1: v.h, w: v.w / v.h, wt: v.w / v.h, T: sec * 1.25, nr: v.nr, s: v.s, ap: v.ap, ox: v.ox || 0, k: n && !this.tall ? .46 : .26, kf: 3 }); };
  /* 더그아웃 난간 위의 자리: u 0 홈 쪽 끝 ~ 1 외야 쪽 끝, r 난간에서 안쪽으로 잰 거리(음수는 그라운드 쪽) */
  const rail = (s, u, r) => { const a = G3.DGS, ss = lerp(a[0], a[1], u), o = G3.FOf(ss) + r; return [s * RT * (ss + o), RT * (ss - o)]; };
  const sideOf = (f, home) => ((f.st.park && f.st.park.k.hs) || 1) * (home ? 1 : -1);
  /* 난간 앞의 종이 인형을 잠깐 치운다(그 자리에 진짜 선수를 세운다). 돌려주는 함수를 부르면 제자리로 */
  const clear = (f, s, u0, u1) => { const A = rail(s, u0, 0), B = rail(s, u1, 0); return hide(f, A, B, [s * RT, -RT], 1.5); };
  /* A 에서 B 까지, 안쪽(n) 으로 r1 까지의 종이 인형을 감춘다 */
  const hide = (f, A, B, n, r1) => {
    const pk = f.st.park, mt = pk && pk.dgm, e = mt && pk.g.children.find(o => o.material === mt), a = e && e.geometry.attributes.iP; if (!a) return () => { };
    const l = hyp(B[0] - A[0], B[1] - A[1]) || 1, t = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], L = []; for (let i = 0; i < a.count; i++) { const x = a.getX(i) - A[0], y = -a.getZ(i) - A[1], d = x * t[0] + y * t[1], r = x * n[0] + y * n[1]; if (r > -1 && r < r1 && d > -.75 && d < l + .75) { L.push([i, a.getY(i)]); a.setY(i, -90); } } if (L.length) a.needsUpdate = true;
    return () => { for (const [i, y] of L) a.setY(i, y); if (L.length) a.needsUpdate = true; };
  };

  /* 세로 화면은 폭이 좁아 출입구나 계단 통로가 한가운데를 차지하기 쉽다. 응원석을 따라 몇 걸음씩 옮겨 보고 사람이 가장 많이 앉은 자리로 카메라를 옮긴다 */
  const crowdAt = (pk, v) => {
    const D = (pk.decks || [])[0]; if (!D || !D.seats) return; const dx = v.t[0] - v.p[0], dy = v.t[1] - v.p[1], l = hyp(dx, dy) || 1, t = [dy / l, -dx / l], X = [0, 2.6, -2.6, 4.6, -4.6, 6.6, -6.6], N = X.map(() => 0);
    for (let i = 0; i < D.rows; i++) D.seats(i, (x, y, z) => { if (Math.abs(z - v.t[2] - .9) > 3) return; const a = x - v.t[0], b = y - v.t[1], u = a * t[0] + b * t[1]; if (Math.abs(a * dx / l + b * dy / l) > 9) return; for (let j = 0; j < X.length; j++) if (Math.abs(u - X[j]) < 1.5) N[j]++; });
    let j = 0; N.forEach((n, i) => { if (n > N[j] * 1.12) j = i; }); for (const q of [v.p, v.t]) { q[0] += t[0] * X[j]; q[1] += t[1] * X[j]; }
  };

  /* ---------- 감독 ---------- 구단마다 지어낸 얼굴 하나. 경기 중에 처음 필요해질 때 하나씩 만든다 */
  const boss = (f, home) => {
    const tm = home ? f.o.home : f.o.away, id = `mg${tm}`, k = `${id}:coach:${home ? 1 : 0}`; let m = f.men.get(k); if (!m) {
      const R = new FC.Rng(FC.hash(id + 'nm')), kbo = FC.TID && FC.TID.includes(tm), n = kbo && FC.Nm && FC.Nm.ko ? FC.Nm.ko(R) : '', no = 70 + (FC.hash(id) % 29), by = 1966 + (FC.hash(id + 'y') % 12), L = G4.look({ id, n, no, team: tm, t: tm, role: 'bat', by }, { bgc: 0, elb: 0, shin: 0, gls: FC.hash(id + 'g') % 3 === 0 ? 'c' : 0, blk: 0, chain: 0, flap: 0 }); { const u = (FC.HEADS || []).filter(q => q.g === 'u'); if (kbo && u.length) L.head = u[(FC.hash(id + 'h') + 1) % u.length].id; } L.fat = Math.max(L.fat || 0, .45 + (FC.hash(id + 'f') % 50) / 100);
      const a = new Actor({ id, n, no, team: tm, home, role: 'bat', bt: 'R', th: 'R', look: L }, { cap: 1, nobat: 1 }); f.st.sc.add(a.root); a.root.visible = false; m = new Man(a, id); m.ex = 'mg'; }
    f.men.delete(k); f.men.set(k, m); return m;
  };
  const crew = f => { const d = dm(f); if (f.st.q < 1) return; if (d.cast) { if (f.st.time - d.cast > 20) { d.cast = f.st.time; boss(f, true); boss(f, false); } /* 보관함에서 밀려나지 않게 */ return; } d.cast = f.st.time || .01; f.st.wait(.2).then(() => { if (!f.dead) boss(f, true); return f.st.wait(.5); }).then(() => { if (!f.dead) boss(f, false); }); };
  const mgr = (f, home) => { const tm = home ? f.o.home : f.o.away, m = f.men.get(`mg${tm}:coach:${home ? 1 : 0}`); return m && m.a.ok ? m : null; };
  /* 난간 안쪽에 세운다 */
  const stand = (f, m, s, u, r, pose, look) => { const q = rail(s, u, r); f.use(m); m.off = false; m.dz = r > .05 ? -.06 : 0; m.halt(); const a = m.a; a.relax().calm(); a.batFree = true; if (a.bat) a.bat.visible = false; m.place(q[0], q[1], ang(-q[0] * .9 - (s > 0 ? 2 : -2), 12 - q[1])); a.pose(pose, 0, { br: 1 }); if (look) a.lookAt(look[0], look[1], look[2], .8); a.tick(.02); return m; };
  const leave = (f, m) => { if (!m) return; m.dz = 0; m.a.onTick = null; f.free(m); };

  /* ---------- 화면 목록 ----------
     cd 다시 낼 수 있을 때까지(경기 시계의 초), q 필요한 화질, w 지금 상황에서의 무게(0 이면 못 쓴다), go 카메라와 사람을 세운다. 끝나면 되돌리는 함수를 돌려준다
     상황 s: k 자리(pre 투구 앞, gap 공 사이, after 결과 뒤), lv 중요도, inn, out, on 주자 수, d 공격 팀의 점수 차, np 투구 수 비율, runs 방금 난 점수, ev 방금 나온 결과, bat 공격하는 팀이 홈인가 */
  const SH = {
    pit: {
      cd: 15, w: (f, s) => !f.F.P ? 0 : (s.k === 'after' ? s.runs || s.hit || s.bb ? 2 : 0 : 2.1) + (s.np > .8 ? .9 : 0) + (s.lv > 1.5 ? .8 : 0),
      go(f, s) {
        const p = f.F.P, a = p.a, L = a.s.th === 'L' ? 1 : -1, bad = s.k === 'after' || s.np > 1; if (s.k === 'after') { p.halt(); a.relax().calm(); p.place(rnd(-.15, .15), 18.2, ang(L * rnd(.5, 5), -18)); a.pose(any([S.hipsHand, S.stand, S.down]), 0, { br: 1 }); } else { a.pose(S.stand, 0, { br: 1 }); }
        /* 셋에 한 번은 얼굴만 바짝. 그때는 고개를 숙이지 않고 포수 쪽을 본다 */ const near = s.k !== 'after' && Math.random() < .34; a.lkW = 0; if (near) a.lookAt(L * 3, 2, 2.3, .95); a.gest(near ? any(['sigh', 'neck', 'sigh', 'nod']) : any(bad ? ['sigh', 'cap', 'neck', 'shake', 'thigh'] : ['cap', 'grip', 'neck', 'lick', 'grip', 'cap', 'grip']), { sp: rnd(.85, 1) }); a.tick(.3);
        track(f, p, { p: [L * (!near && Math.random() < .3 ? -21 : 19), -12, near ? 2.6 : 3.4], h: near ? .43 : .70, h1: near ? .37 : .60, w: .95, wt: near ? .84 : .76, T: 3.4, nr: 18, s: 6, ap: near ? 2 : 1.6, ox: near ? -.12 : -.04 }); return () => { a.lkW = 0; };
      }
    },
    bat: {
      cd: 13, w: (f, s) => f.B && s.k !== 'after' ? s.k === 'pre' ? 2.7 : 1.7 : 0,
      go(f, s, sec) {
        const m = f.B, a = m.a, r = Math.random(); if (r < .6) { a.pose(S.cardBat, 0, { wag: 0 }); a.gest(any(['helm', 'belt', 'nose', 'thigh', 'neck', 'helm']), { sp: rnd(.8, .95) }); a.tick(.2); }
        if (Math.random() < .4) a.lookAt(-17, 21, 1.6, .8); else a.lookAt(0, 18.4, 1.7, .5); const z = Math.random(); if (z < .28) { const v = f.vBat(0); /* 헬멧 아래 눈만 바짝 */ track(f, m, { p: v.p, h: v.h * .70, h1: v.h * .60, w: 1.05, wt: .95, T: sec * 1.25, nr: v.nr, s: v.s, ap: 2, ox: f.tall ? 0 : .12, k: .20, kf: 3 }); } else f.camB(z < .76 ? 0 : 1, sec * 1.1); return () => { a.lkW = 0; };
      }
    },
    /* 포수가 내는 사인: 중견수 뒤 카메라에서 바짝 당긴다 */
    sign: {
      cd: 45, w: (f, s) => f.F.C && s.k !== 'after' ? 1.1 : 0,
      go(f) { const c = f.F.C, a = c.a, v = f.vPitch(1), T0 = f.st.time; f.nk = 1; a.relax(); a.pose(S.catch, 0); a.gest('sign', { sp: 1 }); a.tick(.35); const x = c.x + (f.tall ? .04 : f.L ? .44 : -.12), g = () => { const u = EZ(clamp((f.st.time - T0) / 3, 0, 1)); return { p: v.p, t: [x, c.y, f.tall ? .86 : .80], h: lerp(1.0, .92, u), w: lerp(.80, .74, u), s: 7, nr: 63 }; }; f.st.cut(g()); f.st.follow(g, 3, false); return () => { f.nk = 0; }; }
    },
    /* 대기 타석의 다음 타자 */
    deck: {
      cd: 80, w: (f, s) => f.X && f.X.d && f.X.d.on && s.k !== 'after' ? .9 + (s.on ? .4 : 0) + (s.lv > 1.4 ? .4 : 0) : 0,
      go(f) { const m = f.X.d, a = m.a, s = a.s.bt === 'L' ? -1 : 1; m.nx = f.st.time + 9; a.relax(); if (Math.random() < .5) { a.pose(S.stance[0], 0, { wag: 1 }); f.st.wait(.35).then(() => { if (m.on && f.X && f.X.d === m && !f.busy) a.play(C.swing, { fade: .1, end: () => m.on && f.B !== m && a.pose(S.cardBat, .6) }); }); } else { a.pose(S.cardBat, 0); a.lookAt(0, 18.4, 1.7, .9); a.gest(any(['helm', 'belt', 'helm']), { sp: .9 }); } a.tick(.05); track(f, m, { p: [m.x + s * 21, m.y + 29, 2.1], h: 1.02, h1: .92, w: .95, wt: .74, T: 3.2, nr: 16, ap: 1.7, k: .18, ox: .05 }); return () => { m.nx = f.st.time + 2; }; }
    },
    /* 베이스 위의 주자. 1루와 3루에서는 코치와 주먹을 맞대고 이야기를 나눈다 */
    run: {
      cd: 42, w: (f, s) => s.k !== 'after' && f.R.some(Boolean) ? 1.5 + (s.hit ? 1.6 : 0) : 0, /* 플레이 직후에는 누 위의 사람이 아직 앞 상황이다 */
      go(f, s) {
        const L = f.R.map((m, i) => m && [i + 1, m]).filter(Boolean), [b, m] = (s.hit && L.find(q => q[1].id === s.hit)) || any(L); return f.talk(b, m, 4);
      }
    },
    /* 더그아웃의 감독 */
    dug: {
      cd: 95, q: 1, w: (f, s) => mgr(f, true) || mgr(f, false) ? 1.0 + (s.lv > 1.5 ? 1.1 : 0) + (s.np > .85 ? .9 : 0) + (s.k === 'after' && (s.runs || s.err) ? 1.2 : 0) : 0,
      go(f, s) {
        const d = dm(f); let h = s.k === 'after' ? (s.runs ? (Math.random() < .5 ? s.bat : !s.bat) : !s.bat) : s.np > .85 && Math.random() < .7 ? !s.bat : d.bh != null ? !d.bh : !s.bat; if (!mgr(f, h)) h = !h; d.bh = h; const m = mgr(f, h); if (!m) return 0; const sd = sideOf(f, h), u = .420 + any([-1, 0, 0, 1]) / 7 + rnd(-.006, .012), good = s.runs && h === s.bat, bad = s.k === 'after' && !good, back = clear(f, sd, u - .02, u + .07);
        const lk = [rnd(-1, 1), s.k === 'after' ? 9 : 17, 1.4]; stand(f, m, sd, u, .40, good ? S.stand : any([S.rail, S.rail, S.cardArm, S.hipsHand]), lk); if (good) m.a.play(C.clap, { fade: 0, loop: 1 }); else m.a.gest(any(bad ? ['shake', 'sigh', 'nose', 'cap'] : ['nod', 'nose', 'cap', 'nod', 'chest']), { sp: .9 }); m.a.tick(.12); const L = [m];
        /* 곁에 선 사람: 이미 불러 둔 다음 타자 가운데 하나 */
        if (h === s.bat) { const q = (f.s.nx || [])[1], w = q && q.id && f.men.get(`${q.id}:bat:${h ? 1 : 0}`); if (w && !w.on && w.a.ok) { stand(f, w, sd, u + .052, .42, S.rail, lk); w.a.gest('neck'); L.push(w); } }
        track(f, L, { p: [-sd * 24, 9, 2.0], h: L.length > 1 ? .84 : .76, h1: L.length > 1 ? .76 : .66, w: L.length > 1 ? 1.25 : .98, wt: L.length > 1 ? .94 : .60, nr: 24, s: 6, ap: 1.7, k: f.tall ? .20 : .26 }); return () => { back(); L.forEach(q => leave(f, q)); };
      }
    },
    /* 응원석. 점수가 난 뒤에는 그 팀 쪽 */
    fans: {
      cd: 70, w: (f, s) => f.st.park && f.st.park.fanCam && (s.crowd == null || s.crowd > .3) ? s.k === 'after' ? s.runs ? 2.4 : s.hit ? .7 : .25 : 1.2 + (s.lv > 1.3 ? .8 : 0) : 0,
      go(f, s) {
        const pk = f.st.park, d = dm(f), own = s.runs || s.hit || s.bb ? s.bat : s.k === 'after' ? !s.bat : d.fo == null ? s.bat : !d.fo, kn = s.runs ? ['fans', 'stage'] : ['stage', 'fans', 'home', 'fans'].filter(k => k !== d.fk), k = any(kn), v = pk.fanCam(k, own ? 1 : 0), T0 = f.st.time, z = Math.random() < .5 ? [1.10, .92] : [.94, 1.08], x = rnd(-.5, .5); if (!v) return 0; if (f.tall && k !== 'stage') crowdAt(pk, v); d.fo = own; d.fk = k; if (pk.roar && (s.runs || s.lv > 1.2)) pk.roar(own ? 1 : 0, s.runs ? 1 : .7, 3);
        const g = () => { const u = EZ(clamp((f.st.time - T0) / 3.4, 0, 1)), q = lerp(z[0], z[1], u), h = v.h * q * (f.tall ? .62 : .86), w = v.w * q * (f.tall ? .27 : .86); return { p: v.p, t: [v.t[0] + x * u * 2, v.t[1] + x * u, v.t[2] + (u - .5) * .15 + (f.tall ? .9 : 0)], h, w, s: v.s || 16, ap: .8, nr: 8 }; };
        /* 낮에 그늘진 자리를 찍을 때는 실제 카메라처럼 조리개를 연다 */ const E = pk.E, nx = v.t[0] - v.p[0], ny = v.t[1] - v.p[1], nl = hyp(nx, ny), sun = E.k === 'day' && pk.sunAt ? [[5.5, 3.6], [11, 6.2]].reduce((a, q) => a + pk.sunAt(nx / nl, ny / nl, q[0], q[1], 'in') / 2, 0) : 1; if (sun < 1) f.st.r.toneMappingExposure = E.ex * lerp(2.6, 1, sun);
        f.st.cut(g()); f.st.follow(g, 3, false); return () => { f.st.r.toneMappingExposure = E.ex; };
      }
    },
    /* 전광판 */
    board: {
      cd: 260, w: (f, s) => f.st.park && f.st.park.bp ? s.k === 'after' ? (s.runs ? .8 : 0) : .45 + (s.inn >= 7 ? .4 : 0) : 0,
      go(f) { const b = f.st.park.bp, asp = f.st.W / Math.max(1, f.st.H), l = hyp(b.x, b.y), T0 = f.st.time, full = Math.max(b.h * .5, b.w * .5 / asp), part = f.tall ? .62 : .96, g = () => { const u = EZ(clamp((f.st.time - T0) / 3.2, 0, 1)), q = lerp(1.22, 1.06, u) * part, sx = f.tall ? lerp(-.17, .17, u) * b.w : 0; return { p: [b.x / l * -30, -30, 13], t: [b.x + b.y / l * sx, b.y - b.x / l * sx, b.z], h: b.h * .5 * q, w: b.w * .5 * q, s: 30, ap: 0, nr: 40 }; }; void full; f.st.cut(g()); f.st.follow(g, 3, false); }
    },
    /* 몸을 푸는 불펜: 투수를 바꿀 때가 가까울 때 */
    pen: {
      cd: 170, q: 1, w: (f, s) => { const m = s.rl && f.men.get(`${s.rl.id}:pit:${s.bat ? 0 : 1}`); return m && m.a.ok && !m.on && f.penAt(!s.bat) ? s.np > .92 ? 3 : 1.6 : 0; },
      go(f, s) {
        const e = f.penAt(!s.bat), m = f.man(s.rl, 'pit', !s.bat); if (!m.a.ok) return 0; f.use(m); m.off = false; m.halt(); m.a.relax().calm(); /* 담장의 기둥은 가운데(c)에서 2.5m 마다 선다. 내딛는 몸이 두 기둥 사이에 들도록 서고, 카메라는 담장을 똑바로 마주 본다(비스듬하면 기둥이 투수를 가린다) */ const at = (d, r) => [e.c[0] + e.t[0] * d + e.n[0] * r, e.c[1] + e.t[1] * d + e.n[1] * r], M0 = at(-2.05, 1.15), back = hide(f, at(-2.6, 0), at(.2, 0), e.n, 1.95); m.place(M0[0], M0[1], ang(e.t[0], e.t[1])); const a = m.a, cl = a.pitchClip(0); a.play(cl, { fade: 0, t: Math.max(0, cl.rel - 1.15), end: () => { if (m.on) { m.bake(); a.pose(S.stand, .5); } } }); f.hold(m, 't'); f.st.wait(Math.min(1.15, cl.rel)).then(() => { if (f.bl.man === m) f.ball('none'); });
        track(f, m, { p: [...at(1.5, -38), 2.8], h: 1.10, h1: 1.0, w: 1.15, wt: .72, nr: 20 /* 담장에서 스무 걸음 안쪽에 선 외야수는 지나쳐 본다 */, s: 8, ap: 1.2, k: .10, kf: 4, dx: e.t[0] * .22, dy: e.t[1] * .22 }); return () => { back(); f.ball('none'); f.free(m); };
      }
    },
    /* 기다리는 야수 */
    field: {
      cd: 75, w: (f, s) => s.k === 'after' ? s.err ? 2 : 0 : .55,
      go(f, s) { const ks = ['SS', '2B', '3B', '1B', 'CF', 'LF', 'RF'].filter(k => f.F[k] && f.F[k].on), k = s.err && f.F[s.err] ? s.err : any(ks), m = f.F[k], a = m.a; m.halt(); a.relax(); m.tr = m.ry = ang(-m.x, -m.y); a.pose(s.err ? S.down : any([S.knees, S.hipsHand, S.stand]), 0, { br: 1 }); a.gest(s.err ? 'shake' : any(['cap', 'punch', 'nose', 'punch', 'chest']), { sp: .9 }); a.tick(.2); track(f, m, { p: [m.x * .2 + rnd(-7, 7), -30, 6.5], h: 1.0, h1: .88, w: .95, wt: .68, nr: 20, ap: 1.4, k: .2, s: 8 }); }
    },
    /* 지붕 위에서 본 구장 전체 */
    sky: {
      cd: 420, w: (f, s) => s.k === 'after' ? 0 : .22 + (s.inn >= 7 ? .1 : 0),
      go(f, s, sec) { const k = Math.random() < .5 ? 1 : -1, T0 = f.tall; f.st.cut({ p: [k * 31, -25, 37], t: [k * -8, 44, 2], h: 42, w: T0 ? 30 : 60, s: 62 }); f.st.go({ p: [k * 26, -29, 36], t: [k * -5, 46, 3.5], h: 39, w: T0 ? 28 : 56, s: 62, mv: 1 }, sec * 1.4, EZ); }
    },
    ump: {
      cd: 280, q: 1, w: (f, s) => f.U[0] && f.U[0].on && s.k !== 'after' ? .16 : 0,
      go(f) { const u = f.U[0], a = u.a, v = f.vPitch(1); f.nk = 1; a.pose(S.umpUp, 0, { br: 1 }); a.gest(any(['count', 'belt', 'neck']), { sp: .9 }); a.tick(.3); track(f, u, { p: v.p, h: .80, h1: .72, w: .9, wt: .8, nr: 63, ap: 1.2, k: .2 }); return () => { f.nk = 0; }; }
    },
    /* 점수가 난 뒤 더그아웃의 손뼉 */
    five: { cd: 60, q: 1, w: (f, s) => s.k === 'after' && s.runs && s.scr ? 2.6 : 0, go(f, s) { return f.slaps(s.scr, s.bat); } }
  };

  /* 베이스의 주자와 코치 */
  Q.talk = function (b, m, T1 = 4) {
    const f = this, B0 = BASE[b], X = this.X && this.X[b], c = b !== 2 && X && X.on ? X : null, sd = b === 3 ? -1 : 1, a = m.a; m.halt(); a.calm(); a.batFree = true; if (a.bat) a.bat.visible = false; a.lkW = 0;
    if (!c) { const h = ang(-m.x, -m.y) + rnd(-.35, .35), D = 36; a.pose(any([S.hipsHand, S.stand]), 0, { br: 1 }); a.gest(any(['strap', 'helm', 'belt']), { sp: .9 }); a.lookAt(m.x > 0 ? 24 : -24, 15, 1.5, .8); a.tick(.2); track(this, m, { p: [m.x + Math.sin(h) * D, m.y - Math.cos(h) * D, 4.2], h: .98, h1: .88, w: .95, wt: .8, nr: 16, s: 8, T: T1 }); return () => { a.lkW = 0; const q = f.lead(b); m.place(q[0], q[1], ang(-q[0] * .55, (b === 2 ? 6 : 12) - q[1])); a.pose(S.hipsHand, 0); }; }
    /* 주자는 베이스를 밟고, 코치는 파울 쪽에서 마주 본다. 카메라는 홈 쪽 관중석의 낮은 자리 */
    const fk = b === 3 ? '3B' : '1B', fm = this.F[fk]; if (fm && fm.on) { fm.halt(); fm.place(B0[0] * .80, B0[1] + 6.5, ang(-B0[0], -B0[1])); fm.a.pose(S.hipsHand, 0, { br: 1 }); } const n = [sd * RT, -RT], x = B0[0] - n[0] * .10, y = B0[1] - n[1] * .10, K = [c.x, c.y, c.ry]; /* 둘이 거울처럼 마주 서지 않게, 코치는 카메라 쪽으로 35도쯤 몸을 연다. 주먹이 만나는 자리(F)는 그대로다 */ const h = [-RT * sd, -RT], F = [x + n[0] * .53, y + n[1] * .53], cf = [-n[0] * .82 + h[0] * .57, -n[1] * .82 + h[1] * .57]; m.place(x, y, ang(n[0] + h[0] * .16, n[1] + h[1] * .16)); c.halt(); c.a.relax(); c.nx = this.st.time + 9; c.place(F[0] - cf[0] * .53, F[1] - cf[1] * .53, ang(cf[0], cf[1])); this.X[b] = null; /* 코치의 비켜서기·공 보기(g3-people.js)를 이 화면 동안만 쉰다 */ const z = 1.6; a.lookAt(c.x, c.y, z, .8); c.a.lookAt(m.x, m.y, z, .9);
    a.play(C.bump, { fade: 0, end: () => { if (m.on) { a.pose(S.stand, .4, { br: 1 }); a.lkW = 0; a.gest('strap', { sp: 1 }); } } }); c.a.play(C.bumpC, { fade: 0, end: () => { if (c.on) { c.a.pose(S.cardArm, .5, { br: 1 }); c.a.lookAt(0, 18.4, 1.6, .8); } } }); a.tick(.16); c.a.tick(.02);
    const e = [-RT * sd + .42 * n[0], -RT + .42 * n[1]], l = hyp(e[0], e[1]), D = 38; track(this, [m, c], { p: [x + e[0] / l * D, y + e[1] / l * D, 3.8], h: .80, h1: .72, w: 1.25, wt: 1.02, nr: 17, s: 8, T: T1, k: .22, ox: -.07 });
    return () => { if (fm && fm.on) { const q = f.spot(fk); fm.place(q[0], q[1], ang(-q[0], -q[1])); } if (f.X && !f.X[b]) f.X[b] = c; a.lkW = c.a.lkW = 0; c.nx = f.st.time + 2; c.place(K[0], K[1], K[2]); c.a.pose(S.coach, 0); const q = f.lead(b); m.place(q[0], q[1], ang(-q[0] * .55, 12 - q[1])); a.batFree = false; a.pose(S.hipsHand, 0); };
  };

  /* 더그아웃 앞 손뼉 맞이: 득점한 선수가 난간을 따라 걸으며 동료들과 손뼉을 마주친다 */
  Q.slaps = function (who, home, o = {}) {
    const f = this, st = this.st, sd = sideOf(this, home), u0 = .40, M = [], K = (this.s.nx || []).slice(1).map(p => p && p.id && this.men.get(`${p.id}:bat:${home ? 1 : 0}`)), Z = [...K, ...(o.pals || [])].filter((m, i, A) => m && m !== who && m.a.ok && A.indexOf(m) === i && (!m.on || o.take)).slice(0, st.q > 1 ? 3 : 2), bs = mgr(this, home); if (bs && !bs.on) Z.splice(1, 0, bs); if (!who || !who.a.ok || !Z.length) return 0;
    const back = clear(this, sd, u0 - .05, u0 + .22); Z.forEach((m, i) => { stand(this, m, sd, u0 + [0, .048, .130, .176][i], .40, S.five); m.tr = m.ry = ang(-sd * RT - sd * .35, RT - .35); m.a.joy(.9); M.push(m); });
    const w = who, a = w.a; this.use(w); w.off = false; w.halt(); w.dz = 0; a.relax().calm(); a.batFree = true; if (a.bat) a.bat.visible = false; a.joy(1); a.fc[2] = 0; const A = rail(sd, u0 - .13, -.78), E = rail(sd, u0 + .42, -.80); w.place(A[0], A[1], ang(E[0] - A[0], E[1] - A[1])); w.go(E, 4.3, { ta: .02, dec: .05 }); w.tick(.02); a.tick(.05);
    a.onTick = this.palm(w, M, sd > 0 ? 'R' : 'L');
    const G0 = rail(sd, .55, 0), c0 = [G0[0] + sd * RT * 21 - sd * RT * 19, G0[1] + RT * 21 + RT * 19]; track(this, w, { p: [c0[0], c0[1], 1.9], h: .98, h1: .90, w: 1.3, wt: .94, nr: 14, s: 8, ap: 1.5, kf: 3.2, dx: sd * .42, dy: .42, k: .16 });
    return () => { back(); a.onTick = null; M.forEach(m => leave(f, m)); if (!o.keep) leave(f, w); };
  };

  /* w 의 손(hs)을 뻗어 M 가운데 가장 가까운 사람의 손바닥에 댄다. 자세를 입힌 다음 매번 부를 함수를 돌려준다. g 는 뻗는 힘(0~1)이고, 없으면 지나는 내내 손을 들고 있다 */
  Q.palm = function (w, M, hs, g) {
    const a = w.a, k = hs === 'L' ? 1 : -1, cl = hs === 'L' ? G4.B.LCL : G4.B.RCL; let wt = 0; return dt => { const e = g ? g() : 1; if (e <= 0 && wt < .02) { wt = 0; return; } const r = a.rig, s = a.sc || 1; let n = null, b = 9; for (const m of M) { const l = hyp(m.x - w.x, m.y - w.y), q = m.hand('R'), v = [q[0] - w.x, q[1] - w.y], c = Math.cos(w.ry), z = Math.sin(w.ry), lx = v[0] * c + v[1] * z, lz = v[0] * z - v[1] * c; if (l < b && lz > -.25 && lz < 1.0) { b = l; n = [lx, q[2], lz]; } } wt = lerp(wt, (n ? clamp(1.35 - Math.abs(n[2] - .32) * 1.1, .55, 1) : g ? 0 : .35) * e, 1 - Math.exp(-dt * (g ? 20 : 11))); const s0 = r.at(cl + 1), h = n || [k * .52, 1.5 * s, .42]; r.arm(hs, h[0], h[1] - .02, Math.min(h[2], .60), wt, null, [s0[0] + k * .5, s0[1] - .4, s0[2] - .2]); };
  };

  /* 불펜 자리: 담장 안쪽 가운데 c, 담장을 따라가는 방향 t, 담장 바깥 방향 n */
  Q.penAt = function (home) {
    const pk = this.st.park, s = sideOf(this, home), L = pk && (pk.penp || []).filter(q => q[0] * s > 0); if (!L || !L.length || G3.STAGE_NOPEN) return null; const a = s * (pk.k.pen || 33), F = q => { const r = G3.fence(this.o.park, q); return [Math.sin(q * DEG) * r, Math.cos(q * DEG) * r]; }, c = F(a), b = F(a + .4), l = hyp(b[0] - c[0], b[1] - c[1]) || 1, t = [(b[0] - c[0]) / l, (b[1] - c[1]) / l], n = [-t[1], t[0]], o = n[0] * c[0] + n[1] * c[1] > 0 ? 1 : -1; return { c, t, n: [n[0] * o, n[1] * o] };
  };

  /* ---------- 고르기 ----------
     한 타석에 평균 0.7초쯤만 쓰도록 쌓아 두었다가 꺼내 쓴다. 그래서 화면이 다채로워져도 경기가 늘어지지 않는다 */
  const dm = f => f.dm || (f.dm = { last: {}, log: [], on: '', bank: 1.6, n: 0 });
  Q.pick = function (k, s) {
    const d = dm(this), st = this.st; if (this.dead || this.busy && k === 'pre' || st.sp > 1 || st.hur > 1 || !this.F || !this.F.P) return null; crew(this); if (s.rl && d.rl !== s.rl.id && st.q > 0 && this.penAt(!s.bat)) { d.rl = s.rl.id; st.wait(.3).then(() => { if (!this.dead) this.man(s.rl, 'pit', !s.bat); }); } /* 몸을 풀 투수를 미리 불러 둔다 */ s.k = k; const t = st.time;
    if (k === 'pre') { d.bank = Math.min(3.2, d.bank + .86); const p = .72 + (s.lv > 1.5 ? .15 : 0) + (s.first ? .15 : 0) - (t - (d.at || -99) < 9 ? .30 : 0); if (d.bank < .7 || Math.random() > p) return null; }
    if (k === 'after' && !s.runs) { const p = (s.hit ? .34 : s.err ? .8 : s.bb ? .28 : .16) + (s.lv > 1.5 ? .2 : 0); if (d.bank < .9 || Math.random() > p) return null; }
    const L = []; let z = 0; for (const n in SH) { const q = SH[n]; if (q.q != null && st.q < q.q || (d.two || []).includes(n)) continue; const age = d.last[n] == null ? 1e3 : t - d.last[n]; if (age < q.cd) continue; let w = 0; try { w = q.w(this, s); } catch (e) { w = 0; } if (!(w > 0)) continue; w *= Math.min(1.8, .6 + age / q.cd * .3); L.push([n, w]); z += w; }
    if (!L.length) return null; let r = Math.random() * z, n = L[0][0]; for (const [a, w] of L) { r -= w; if (r <= 0) { n = a; break; } } return { n, s, sec: k === 'after' ? s.runs ? 1.7 : 1.3 : n === 'pen' ? 1.7 : /^(run|dug|fans|board)$/.test(n) ? 1.6 : 1.45 };
  };
  /* 고른 화면을 낸다. 시간이 다 되거나 cutEnd() 가 불리면 끝난다. 다음 화면으로 넘기는 일은 부른 쪽이 한다 */
  Q.aside = async function (c, sec, cost) {
    const d = dm(this), st = this.st, q = SH[c.n]; sec = sec || c.sec; let un = null; try { un = q.go(this, c.s, sec); } catch (e) { un = 0; if (root.console) console.error(e); } if (un === 0) return false;
    const t = d.last[c.n] = d.at = st.time; d.on = c.n; d.two = [c.n, ...(d.two || [])].slice(0, 2); /* 바로 앞의 두 화면은 되풀이하지 않는다 */ d.n++; d.log.push([c.s.k, c.n, sec.toFixed(1)]); if (d.log.length > 400) d.log.shift(); d.bank -= cost == null ? sec : cost; const end = new Promise(r => { d.stop = r; }); await Promise.race([st.wait(sec), end]); if (d.last[c.n] === t) { d.on = ''; d.stop = null; } if (typeof un === 'function' && !this.dead) un(); return true;
  };
  /* 조작 단추를 누르거나 속도를 바꾸면 곧바로 경기 화면으로 */
  Q.cutEnd = function () { const d = this.dm; if (d && d.stop) d.stop(); };

  /* 공과 공 사이(모든 공을 보는 방식) */
  const btw = Q.between; Q.between = async function (sec = 1.6, s) {
    const st = this.st, id = this.hid; if (!s || Math.random() < .28) { if (this.dm) this.dm.on = 'back'; await btw.call(this, sec); if (this.dm) this.dm.on = ''; return; } await st.wait(.4); if (this.dead || this.hid !== id) return; const c = this.pick('gap', s); if (!c) return; await this.aside(c, sec, 0); if (!this.dead && this.hid === id) st.cut(this.vPitch());
  };

  /* 투수 교체: 새 투수가 불펜 쪽에서 마운드로 뛰어 들어온다. 다음 장면 준비(sync) 때 마운드에 선다 */
  Q.jogIn = async function (sec) {
    const st = this.st, P = this.F && this.F.P; if (!P || !P.a.ok || st.sp > 1) return false; const s = sideOf(this, this.s.top !== false), x = s * rnd(15, 20), y = rnd(49, 55), d = hyp(x, y - 18.4), u = [-x / d, (18.4 - y) / d]; this.ball('none'); P.halt(); P.a.relax().calm(); P.a.lkW = 0; P.place(x, y, ang(u[0], u[1])); P.go([x + u[0] * d * .9, y + u[1] * d * .9], d * .9 / 3.3, { ta: .02, dec: .2 }); P.tick(.05);
    track(this, P, { p: [s * -4, -31, 7.5], h: 1.12, h1: 1.0, w: .95, wt: .8, nr: 20, s: 8, ap: 1.4, k: .2, kf: 3.4, dx: u[0] * .25, dy: u[1] * .25, ox: -.05 }); await st.wait(sec); return true;
  };

  /* ---------- 화면 전환 ----------
     우리 중계의 전환 그림: 홈 구단 색 띠가 앞뒤로 달리고, 가운데 어두운 판에 붉은 실밥 두 줄과 27 이 지나간다. 화면이 다 덮인 순간 mid() 를 부른다 */
  Q.wipe = function (mid) {
    const st = this.st; return new Promise(res => { const w = this.wp = { t: 0, D: .74, m: 0 }, un = st.late(() => { w.t += (st.real || .016) * Math.max(1, st.hur); if (!w.m && w.t >= w.D * .46) { w.m = 1; if (!this.dead && mid) mid(); res(); } if (w.t >= w.D || this.dead) { un(); if (this.wp === w) { this.wp = null; if (st.clearOv) st.clearOv(); } if (!w.m) res(); } }); });
  };
  const seam = (c, x, H, k) => { c.strokeStyle = '#C8232C'; c.lineCap = 'round'; const R = H * 1.15, cx = x + k * R * .93; c.lineWidth = H * .006; c.beginPath(); c.arc(cx, H / 2, R, k > 0 ? Math.PI - .52 : -.52, k > 0 ? Math.PI + .52 : .52); c.stroke(); c.lineWidth = H * .0105; for (let i = -9; i <= 9; i++) { const a = (k > 0 ? Math.PI : 0) + i * .052, s = R * .030, X = cx + Math.cos(a) * R, Y = H / 2 + Math.sin(a) * R; for (const e of [-1, 1]) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + e * s, Y - s * .85); c.stroke(); } } };
  Q.wipeDraw = function (c, W, H) {
    const w = this.wp; if (!w || !c) return; const u = clamp(w.t / w.D, 0, 1), tm = FC.TEAMS[this.o.home] || {}, sl = H * .30, L = W + sl * 2 + W * .30, eo = x => { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }, ei = x => { x = clamp(x, 0, 1); return x * x * x; }, xr = lerp(-sl - W * .16, W + sl + W * .16, eo(u / .44)), xl = lerp(-sl - W * .16, W + sl + W * .16, ei((u - .50) / .50)); void L;
    const band = (a, b, col) => { if (b <= a) return; c.fillStyle = col; c.beginPath(); c.moveTo(a + sl / 2, 0); c.lineTo(b + sl / 2, 0); c.lineTo(b - sl / 2, H); c.lineTo(a - sl / 2, H); c.closePath(); c.fill(); }, C1 = tm.c || '#7A1420', q = Math.max(W, H) * .010;
    c.save(); band(xl + q * 9, xr - q * 9, '#12161A'); band(xr - q * 9, xr - q * 2.2, C1); band(xr - q * 1.2, xr, '#F1F3F0'); band(xl + q * 2.2, xl + q * 9, C1); band(xl, xl + q * 1.2, '#F1F3F0');
    /* 어두운 판 위의 실밥과 숫자 */ c.beginPath(); { const a = xl + q * 9, b = xr - q * 9; if (b > a) { c.moveTo(a + sl / 2, 0); c.lineTo(b + sl / 2, 0); c.lineTo(b - sl / 2, H); c.lineTo(a - sl / 2, H); c.closePath(); c.clip(); const M = Math.min(W, H * 1.25), x = W / 2 + (u - .47) * W * .16; seam(c, x - M * .34, H, -1); seam(c, x + M * .34, H, 1); c.fillStyle = '#F1F3F0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(x, H * .515); c.transform(1, 0, -.12, 1, 0, 0); c.font = `700 ${Math.round(M * .34)}px 'Barlow Condensed', Pretendard, sans-serif`; c.fillText('27', 0, 0); } }
    c.restore();
  };
  const kz = Q.kzone; Q.kzone = function (c, W, H) { if (this.wp) { if (this.st.clearOv) this.st.clearOv(); this.kw = false; const k = this.nk; this.wipeDraw(c, W, H); this.nk = k; return; } kz.call(this, c, W, H); };

  /* 홈런 다시 보기: 전환 그림을 사이에 두고 중견수 뒤와 옆, 두 자리에서 느리게. on(1) 표를 띄우고 on(0) 걷는다. back 이 있으면 관중석 대신 그 장면으로 돌아간다(끝내기) */
  Q.reel = async function (ev, q, on, back) {
    const st = this.st, ok = () => !this.dead; let r = null; this.busy = true; await this.wipe(() => { if (back) st.fx.clear(); /* 엉겨 붙을 때 뿌린 꽃가루가 다시 보기에 남지 않게 */ on(1); r = this.replay(ev, q, 2.0, 1); }); await r; if (!ok()) return;
    await this.wipe(() => { r = this.replay(ev, q, 4.4); /* 끝에 방망이 던지기까지 */ }); await r; if (!ok()) return; this.busy = true; await this.wipe(() => { on(0); st.sp = 1; if (back) { back(); return; } const s = { k: 'after', runs: 1, bat: !ev.top, lv: 1 }; try { (st.park.fanCam ? SH.fans : SH.board).go(this, s, 2); } catch (e) { st.cut(this.vPitch()); } }); await st.wait(back ? 1.2 : .45); if (!back) this.busy = false;
  };

  /* 경기를 시작할 때와 수비가 바뀔 때: 야수들이 자리로 뛰어가고 투수는 몸을 푼다. sec 안에 모두 자리에 선다 */
  Q.takeField = function (sec) {
    const F = this.F, s = sideOf(this, this.s.top !== false), A = rail(s, .5, -1.5), st = this.st; let i = 0; for (const k in F) { const m = F[k]; if (k === 'P' || k === 'C') continue; const X = m.x, Y = m.y, d = hyp(X - A[0], Y - A[1]), T1 = sec * rnd(.55, .95) + (i % 3) * .1, run = Math.min(d * .8, T1 * rnd(3.4, 4.8)), u = run / Math.max(1, d), dx = (A[0] - X) * u, dy = (A[1] - Y) * u; i++; m.halt(); m.place(X + dx + rnd(-.8, .8), Y + dy + rnd(-.8, .8)); m.ry = m.tr = ang(X - m.x, Y - m.y); m.go([X, Y], T1, { ta: .02, dec: .25, then: q => { q.face(0, 0); q.a.pose(any([S.stand, S.hipsHand, S.stand]), .4, { br: 1 }); q.a.gest(any(['punch', 'cap', 'punch', 'thigh']), { sp: .9 }); } }); }
    /* 연습 투구 한 개 */
    const p = F.P, c = F.C; if (p && c) { const a = p.a, cl = a.pitchClip(0), id = this.hid, ok = () => !this.dead && this.hid === id && p.on; c.a.relax(); c.a.pose(S.catch, 0); this.hold(p, 't'); st.wait(.25).then(() => { if (!ok()) return; a.play(cl, { fade: .2, end: () => { if (ok()) { p.bake(); a.pose(S.stand, .5); } } }); return st.wait(cl.rel); }).then(() => { if (!ok() || this.bl.man !== p) return; const h = p.hand(a.thr), z = [rnd(-.2, .2), -1.05, rnd(.6, .95)], Tt = .56; c.a.reach(z, 1, 9); return this.fly(t => { const u = t / Tt; return [lerp(h[0], z[0], u), lerp(h[1], z[1], u), lerp(h[2], z[2], u) + .32 * 4 * u * (1 - u)]; }, Tt, { o: .3 }); }).then(() => { if (ok() && this.bl.m === 'fly') { this.hold(c, 'g'); c.a.reach(null); } }); }
  };
  Object.assign(G3, { SHOTS: SH, track });
})(typeof window !== 'undefined' ? window : globalThis);

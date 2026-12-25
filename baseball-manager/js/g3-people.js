/* 경기장을 채우는 사람들: 1·3루 코치와 대기 타석의 다음 타자.
   공이 오가지 않을 때는 사인을 내고 몸을 풀고, 타구가 나가면 공을 보며 주자에게 신호를 보낸다.
   경기 결과에는 관여하지 않는 배경이라, 화면 품질을 가장 낮추면 나오지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC && FC.G3; if (!T || !G3 || !G3.Show || !FC.G4) return;
  const { Actor, Man, POSES: S, CLIPS: C, poseOf: P, clip } = G3, G4 = FC.G4, Q = G3.Show.prototype, hyp = Math.hypot;
  const ang = (dx, dy) => Math.atan2(dx, -dy);
  /* 공이 아직 놓일 자리가 없으면 좌표가 숫자가 아니다. 그런 곳을 보라고 하면 고개의 값이 망가져 머리가 사라진다 */
  const look0 = Actor.prototype.lookAt; Actor.prototype.lookAt = function (x, y, z, w) { return x + y + z - (x + y + z) === 0 ? look0.call(this, x, y, z, w) : undefined; };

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
      if (G4.oldHead) L.head = G4.oldHead(id, tm, !kbo, L) || L.head; /* 코치는 나이 든 얼굴 */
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
    if (X[1] && bat && !bat.out) st.wait(bat.to >= 2 ? 1.6 : 1.3).then(() => { /* 단타에도 손 놓고 서 있지 않는다: 2루를 가리키며 돌게 하다가 손뼉을 친다 */ if (!ok(X[1])) return; if (!hr) { X[1].a.pose(S.point, .25); st.wait(bat.to >= 2 ? 2 : 1.9).then(() => ok(X[1]) && X[1].a.play(C.clap, { fade: .3, loop: 1 })); } else X[1].a.play(C.clap, { fade: .3, loop: 1 }); });
    return hit0.call(this, ev, sp, info, late);
  };
  /* 투구 동작이 시작된 순간을 화면 쪽에 알린다(타자 소개 자막을 거두는 때) */
  const pitch0 = Q.pitch; Q.pitch = function (sp, q, o) { const r = pitch0.call(this, sp, q, o), h = this.hid; this.st.wait(.55).then(() => { if (h === this.hid && !this.dead) this.on('wind', q); }); return r; };
  /* 활짝 웃으면 볼이 눈을 밀어 올려, 중계 거리에서는 눈이 없는 사람으로 보인다. 웃음을 조금 줄이고, 깜박이는 때가 아니면 윗눈꺼풀을 그만큼 더 연다 */
  const expr0 = Actor.prototype.expr; Actor.prototype.expr = function (dt) { expr0.call(this, dt); const m = this.man.face, s = m[1]; if (s <= .3) return; const o = .20 * Math.min(1, (s - .3) / .4); m[1] = Math.min(s, .60); m[0] = this.bk < 0 ? m[0] * (1 + o) - o : (m[3] > .3 ? m[3] * .35 : 0) - o; };
  /* 새로 놓인 사람은 첫 장면부터 지금 자세의 옷을 입는다. 화질을 가장 낮추면 옷 모양과 몸 그늘을 두 번에 한 번만 고치므로, 한 장만 그리는 선수 사진이 앞 자세의 그늘에 덮여 어둡게 나왔다 */
  const atick0 = Actor.prototype.tick; Actor.prototype.tick = function (dt, ...a) { if (this.first && this.man) this.man.cn = 9; return atick0.call(this, dt, ...a); };

  /* 타자 소개: 화면을 잡은 뒤에 몸을 세우거나 타석에서 반 걸음 물러나면, 좁은 세로 화면에서는 몸이 화면 끝에 걸린다. 카메라가 목을 따라 천천히 돈다 */
  const neckAt = m => { const p = m.a.rig.at(G4.B.NK), k = m.a.sc || 1, c = Math.cos(m.ry), s = Math.sin(m.ry); return [m.x + (p[0] * c + p[2] * s) * k, m.y - (p[2] * c - p[0] * s) * k]; };
  const card0 = Q.card; Q.card = function (sec, who) {
    const r = card0.call(this, sec, who), st = this.st, w = st.tw, m = this.B; if (who === 'pit' || !w || !m || !m.on || !m.a.rig || !m.a.mode) return r;
    const A = w.a.t, B = w.b.t, n0 = neckAt(m); let d = null;
    const un = st.every(dt => { if (st.tw !== w || this.B !== m || !m.on) return un(); const n = neckAt(m), x = n[0] - n0[0], y = n[1] - n0[1], e = d ? 1 - Math.exp(-dt * 3.2) : 1; if (!(Math.abs(x) + Math.abs(y) < 1.6)) return; d = d || [0, 0]; d[0] += (x - d[0]) * e; d[1] += (y - d[1]) * e; w.a = Object.assign({}, w.a, { t: [A[0] + d[0], A[1] + d[1], A[2]] }); w.b = Object.assign({}, w.b, { t: [B[0] + d[0], B[1] + d[1], B[2]] }); });
    return r;
  };

  /* ---------- 우승컵 ---------- 새로 그린 모양(실제 대회의 컵을 본뜨지 않았다). 금속은 비치는 것이 곧 겉모습이라, 밤 구장의 조명탑·관중석·둘러선 선수·중계 조명을 그린 작은 둘레 그림을 따로 비춘다 */
  const sheen = r => {
    const W = 512, H = 256, d = new Float32Array(W * H * 3), R = new FC.Rng(2027), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, el = y => ((y + .5) / H - .5) * 180, az = x => (x + .5) / W * 360, near = (u, w, s) => a => ss(w, w - s, Math.abs((a - u + 540) % 360 - 180));
    /* fa 방위에 따른 세기, fe 높이에 따른 세기, c 밝기. add: 덮지 않고 더한다 */
    const put = (fa, fe, c, add) => { const X = []; for (let x = 0; x < W; x++) { const m = fa(az(x)); if (m > .002) X.push([x, m]); } for (let y = 0; y < H; y++) { const k = fe(el(y)); if (k > .002) for (const [x, m] of X) { const q = k * m, i = (y * W + x) * 3; for (let j = 0; j < 3; j++) d[i + j] = add ? d[i + j] + q * c[j] : d[i + j] * (1 - q) + q * c[j]; } } };
    /* 밤하늘, 관중석과 띠 전광판, 조명을 받은 그라운드 */
    for (let y = 0, i = 0; y < H; y++) { const e = el(y), g = .15 + .16 * ss(-60, -6, e); for (let x = 0; x < W; x++, i += 3) { const q = R.next(); if (e > 15) { d[i] = .008; d[i + 1] = .010; d[i + 2] = .017; } else if (Math.abs(e - 6.2) < .8) { d[i] = .95; d[i + 1] = .80; d[i + 2] = .62; } else if (e > -2) { const k = .20 + .10 * Math.sin(az(x) * .0524 + .7) + .10 * q; d[i] = k * 1.03; d[i + 1] = k * .94; d[i + 2] = k * .88; } else { const k = g * (.92 + .16 * q); d[i] = k; d[i + 1] = k * .92; d[i + 2] = k * .62; } } }
    for (const [u, w, a, b, k] of [[20, 8, -50, 4, .62], [52, 10, -56, 6, .70], [88, 9, -52, 5, .55], [124, 11, -58, 6, .72], [158, 8, -50, 4, .60], [188, 6, -40, 2, .5], [352, 6, -42, 2, .5]]) { put(near(u, w, 2.5), e => ss(a - 6, a + 4, e) * ss(b, b - 1.5, e), [k, k, k * 1.03]); put(near(u, w * .45, 1.5), e => e > b - 1 && e < b + 5 ? 1 : 0, [.30, .17, .12]); }
    /* 컵을 든 사람의 어깨 */ put(a => .75 + .25 * Math.sin(a * .0349), e => ss(-60, -68, e), [.50, .50, .52]);
    /* 카메라 쪽의 중계 조명과 번쩍임 */ for (const [u, w, a, b, k] of [[224, 7, -66, 20, 3.4], [309, 4.2, -58, 19, 2.4], [262, 1.6, -20, 12, 1.6]]) put(near(u, w, w * .65), e => ss(a - 8, a + 14, e) * ss(b + 2, b - 3, e), [k, k * .97, k * .92], 1);
    /* 조명탑 */ for (let i = 0; i < 6; i++) put(near(12 + i * 60, 6.2, .4), e => Math.abs(e - 26 - (i % 2) * 4) < 3.6 ? 1 : 0, [40, 41, 43]);
    const o = new Uint16Array(W * H * 4), hf = T.DataUtils.toHalfFloat, one = hf(1); for (let i = 0; i < W * H; i++) { for (let j = 0; j < 3; j++) o[i * 4 + j] = hf(d[i * 3 + j]); o[i * 4 + 3] = one; }
    const t = new T.DataTexture(o, W, H, T.RGBAFormat, T.HalfFloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; const pm = new T.PMREMGenerator(r), e = pm.fromEquirectangular(t); pm.dispose(); t.dispose(); return e;
  };
  const cupOf = (tm, r) => {
    const g = new T.Group(), E = sheen(r), M = (color, roughness, metalness = 1) => new T.MeshStandardMaterial({ color, roughness, metalness, envMap: E.texture, envMapIntensity: 1, side: T.DoubleSide }), gold = M('#F2C566', .13), rim = M('#F7D98F', .07), etch = M('#D9A648', .34), silver = M('#E4E6E8', .16), black = M('#0D0C0C', .16, .1), rb = [new T.MeshStandardMaterial({ color: tm.c, roughness: .5, side: T.DoubleSide }), new T.MeshStandardMaterial({ color: '#F1F1EE', roughness: .5, side: T.DoubleSide })], add = (q, m, f) => { const o = new T.Mesh(q, m); o.castShadow = true; if (f) f(o); g.add(o); return o; };
    gold.addEventListener('dispose', () => E.dispose()); const turn = (P, n = 56) => new T.LatheGeometry(new T.SplineCurve(P.map(p => new T.Vector2(p[0], p[1]))).getPoints(P.length * 5), n);
    add(new T.CylinderGeometry(.099, .104, .052, 48), black, o => o.position.y = .026); add(new T.CylinderGeometry(.086, .090, .044, 48), black, o => o.position.y = .076); for (const [q, y] of [[.0985, .053], [.0862, .0985]]) add(new T.TorusGeometry(q, .0032, 8, 56), rim, o => { o.position.y = y; o.rotation.x = Math.PI / 2; });
    for (let i = 0; i < 6; i++) add(new T.CylinderGeometry(.1022, .1052, .030, 6, 1, true, i * Math.PI / 3 - .22, .44), silver, o => o.position.y = .027);
    add(turn([[.001, .099], [.072, .099], [.077, .106], [.066, .117], [.038, .130], [.023, .150], [.018, .176], [.027, .192], [.034, .204], [.027, .216], [.018, .226], [.029, .243], [.064, .266], [.102, .304], [.127, .354], [.139, .410], [.144, .462], [.153, .494]]), gold); add(turn([[.153, .494], [.161, .502], [.160, .509], [.151, .505]]), rim); add(turn([[.151, .505], [.141, .470], [.134, .410], [.118, .345], [.080, .295], [.001, .272]]), gold);
    add(turn([[.1306, .362], [.1348, .378], [.1376, .394], [.1395, .408]]), etch, o => o.scale.set(1.016, 1, 1.016)); for (const y of [.361, .409]) add(new T.TorusGeometry(y < .4 ? .1322 : .1412, .0026, 8, 56), rim, o => { o.position.y = y; o.rotation.x = Math.PI / 2; });
    for (const s of [-1, 1]) { const V = [[.142, .452], [.178, .482], [.217, .472], [.234, .430], [.222, .382], [.190, .348], [.152, .332], [.116, .326]].map(p => new T.Vector3(p[0] * s, p[1], 0)); add(new T.TubeGeometry(new T.CatmullRomCurve3(V), 44, .0082, 10), rim);
      for (const k of [0, 1, 2]) { const q = new T.PlaneGeometry(.021, .20 + k * .035, 1, 14), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) - .10 - k * .0175; P.setXYZ(i, P.getX(i) + s * (.206 + k * .013) + Math.sin(y * 21 + k * 2) * .012 * Math.min(1, -y * 8), .392 + y, (k - 1) * .016 + Math.cos(y * 17 + k) * .013); } q.computeVertexNormals(); add(q, rb[k === 1 ? 1 : 0]); } }
    return g;
  };
  /* 컵을 드는 순간: 허리 위를 크게 잡아 얼굴과 컵을 보이고, 천천히 물러나며 둘러선 사람들과 전광판을 담는다. 모두가 같은 몸짓을 하지 않게 손뼉 치는 사람을 섞는다 */
  const lift = (f, L, home) => {
    const st = f.st, t0 = st.time, mix = (a, b, k) => a + (b - a) * k, v = () => { const t = st.time - t0, T = f.tall, u = Math.max(0, Math.min(1, (t - 3) / 7)), e = u * u * (3 - 2 * u), a = -.30 + Math.sin(t * .24) * .44, d = T ? 6.6 : 6; return { p: [Math.sin(a) * d, 9.9 - Math.cos(a) * d, 2.25 /* 조금 위에서: 뒤가 검은 하늘이 아니라 관중석과 그라운드가 되게 */], t: [0, 9.9, T ? mix(1.86, 1.62, e) : mix(1.88, 1.62, e)], h: T ? mix(1.65, 2.2, e) : mix(1.10, 1.46, e), w: T ? 1.0 : 1.7, s: 9, oy: f.cy || 0, ap: .8, nt: 1 }; };
    st.cut(v()); st.follow(v, 6, false); for (let i = 1; i < 10; i++) { const m = L[i] && f.man(L[i], 'dug', home); if (!m || !m.on || !f.live.has(m)) continue; if (i === 3 || i === 6 || i === 8) m.a.play(C.clap, { fade: 0, t: i * .29 % 1, loop: 1 }); if (i % 3) m.a.lookAt(0, 9.3, 2.5, .7); /* 컵을 올려다보는 사람과 앞을 보는 사람을 섞는다 */ }
  };
  const cup0 = Q.cup; Q.cup = function (L, home = true) {
    if (!this.cm && !this.dead) { this.cm = cupOf(FC.TEAMS[home ? this.o.home : this.o.away], this.st.r); this.st.sc.add(this.cm); }
    const on0 = this.on, n = this.cupN = (this.cupN || 0) + 1; this.on = (k, d) => { if (k === 'cup') { this.on = on0; if (n === this.cupN) lift(this, L, home); } return on0(k, d); }; return cup0.call(this, L, home);
  };

  /* 끝내기와 우승 장면은 코치와 대기 타자 없이 */
  for (const k of ['mob', 'win', 'cup']) { const f0 = Q[k]; if (f0) Q[k] = function (...a) { const X = this.X; if (X) for (const i in X) if (X[i] && X[i].on && X[i] !== this.B) this.free(X[i]); this.X = null; return f0.apply(this, a); }; }
})(typeof window !== 'undefined' ? window : globalThis);

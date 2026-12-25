/* 3D 경기 연출: 엔진이 낸 결과를 투구, 타구, 수비, 송구, 주루, 판정, 카메라로 옮긴다.
   2D 화면(FC.Field)과 같은 이름의 함수를 갖고 있어 경기 진행 코드는 둘을 구별하지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3;
  if (!T || !G3) return;
  const { clamp, lerp } = FC, { Actor, POSES: S, CLIPS: C, CH } = G3, G4 = FC.G4, DEG = Math.PI / 180, V3 = T.Vector3, _v = new V3(), _w = new V3();
  const POS = { P: [0, 18.44], C: [0, -1.62], '1B': [22.5, 27.2], '2B': [10.6, 36.6], SS: [-11.2, 36.6], '3B': [-23.4, 27], LF: [-38, 78], CF: [0, 93], RF: [38, 78] };
  const BASE = [[0, 0], [19.4, 19.4], [0, 38.8], [-19.4, 19.4], [0, 0]], BASEC = [[0, .2], [19.2, 19.2], [0, 38.6], [-19.2, 19.2], [0, .2]];
  const OUTF = { LF: 1, CF: 1, RF: 1 }, UMP = { 0: [-.32, -2.55], 1: [27, 22], 2: [5.5, 46], 3: [-27, 22] };
  const ang = (dx, dy) => Math.atan2(dx, -dy), hyp = Math.hypot, wrap = a => { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; }, G = 9.81;

  /* ---------- 선수 한 명의 이동 ---------- */
  /* 구간 길이를 따지는 매끄러운 곡선(점마다 n 등분) */
  const bend = (X, n = 6) => { const Q = [X[0]]; for (let i = 0; i < X.length - 1; i++) { const p1 = X[i], p2 = X[i + 1], p0 = i ? X[i - 1] : null, p3 = X[i + 2] || null, h = Math.max(.01, hyp(p2[0] - p1[0], p2[1] - p1[1])), D = (u, v, k) => (v[k] - u[k]) / Math.max(.01, hyp(v[0] - u[0], v[1] - u[1])), h0 = p0 ? hyp(p1[0] - p0[0], p1[1] - p0[1]) : 0, h2 = p3 ? hyp(p3[0] - p2[0], p3[1] - p2[1]) : 0, m1 = [0, 1].map(k => p0 ? (D(p0, p1, k) * h + D(p1, p2, k) * h0) / (h + h0) : D(p1, p2, k)), m2 = [0, 1].map(k => p3 ? (D(p1, p2, k) * h2 + D(p2, p3, k) * h) / (h + h2) : D(p1, p2, k)); for (let j = 1; j <= n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t, f = k => (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * h * m1[k] + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * h * m2[k]; Q.push([f(0), f(1)]); } } return Q; };

  /* 길 위의 속도를 정한다. 굽은 곳에서는 발이 버틸 수 있을 만큼 미리 줄이고(가속도 7), 달리던 속도에서 이어 간다. 도착 시각은 그대로다 */
  const plan = m => {
    let P = m.P; const T = m.T; if (P.length > 2) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 1.1); for (let j = 1; j <= n; j++) Q.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); } if (Q.length > 1) P = m.P = Q; }
    const L = m.L = [0], n = P.length - 1; for (let i = 1; i <= n; i++) L.push(L[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const lim = new Array(n + 1).fill(1e6), D = 13; let any = 0;
    for (let i = 1; i < n; i++) { const ax = P[i][0] - P[i - 1][0], ay = P[i][1] - P[i - 1][1], bx = P[i + 1][0] - P[i][0], by = P[i + 1][1] - P[i][1], th = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)); if (th > .03) { any = 1; lim[i] = 7 * Math.max(.3, (hyp(ax, ay) + hyp(bx, by)) / 2 / th); } }
    if (any) { for (let i = 1; i <= n; i++) lim[i] = Math.min(lim[i], lim[i - 1] + D * (L[i] - L[i - 1])); for (let i = n - 1; i >= 0; i--) lim[i] = Math.min(lim[i], lim[i + 1] + D * (L[i + 1] - L[i])); }
    let W = L, r0 = 0, k = 1; for (let r = 0; r < 5; r++) { k = 1 / (1 - m.ta * (1 - r0) / 2 - m.td / 2); const v = W[n] / T * k; r0 = m.v0 ? clamp(m.v0 / Math.max(.5, v), 0, 1.3) : 0; if (!any) continue; const c = lim.map(q => Math.max(1, Math.min(v, 9.6) / Math.sqrt(q))); W = [0]; for (let i = 1; i <= n; i++) W.push(W[i - 1] + (L[i] - L[i - 1]) * (c[i - 1] + c[i]) / 2); }
    m.W = W; m.r0 = r0; m.k = 1 / (1 - m.ta * (1 - r0) / 2 - m.td / 2); return m;
  };
  class Man {
    constructor(a, id) { this.a = a; this.id = id; this.x = this.y = 0; this.ry = this.tr = 0; this.m = null; this.on = false; }
    place(x, y, ry) { this.m = null; this.a.ff = null; this.x = x; this.y = y; if (ry != null) { this.ry = this.tr = ry; this.w = 0; } return this.sync(); }
    /* 화면에 보이는 몸은 그대로 두고 기준점만 옮긴다. 이어지는 자세로 부드럽게 옮겨 간다(발은 한 발씩) */
    slip(x, y, ry = this.ry) { const c = Math.cos(ry), n = Math.sin(ry), wx = this.x - x, wy = this.y - y, s = this.a.sc, d = wrap(this.ry - ry), A = this.a; if (hyp(wx, wy) > 1.2 || A.first || !A.cur) return this.place(x, y, ry); for (const P of [A.cur, A.prv]) P.place(d, (wx * c + wy * n) / s, 0, (wx * n - wy * c) / s); A.bl.on = false; A.sw = true; A.pend = Math.max(A.pend || 0, .4); this.m = null; this.x = x; this.y = y; this.ry = this.tr = ry; this.w = 0; return this.sync(); }
    sync() { const r = this.a.root; r.position.set(this.x, G3.gh(this.x, this.y) + (this.dz || 0) /* 더그아웃 바닥 */, -this.y); r.rotation.y = this.ry; return this; }
    /* 옷에 묻은 흙 [왼쪽 옆, 오른쪽 옆, 앞, 무릎]. 미끄러지거나 몸을 날리면 묻고 경기가 끝날 때까지 남는다 */
    soil(...v) { const s = this.a.soil || (this.a.soil = [0, 0, 0, 0]); for (let i = 0; i < 4; i++) s[i] = Math.min(1, s[i] + (v[i] || 0) * (1 - s[i] * .5)); return this; }
    soiled() {
      const A = this.a, q = A.mode, c = q && q.k === 'clip' ? q.src || q.c : null, sl = c === C.slide, dv = c === C.dive; if (!sl && !dv) this.dq = null; else if (this.dq !== c && q.t > .3) { this.dq = c; if (dv) this.soil(.12, .12, .75, .5); else { const B = G4.B, l = A.rig.at(B.LTH + 1)[1], r = A.rig.at(B.RTH + 1)[1]; this.soil(l < r ? .8 : .22, l < r ? .22 : .8, 0, .2); } }
      if (A.soil) { const u = A.man && A.man.km && A.man.km.userData.u; if (u && u.uSoil) u.uSoil.value.fromArray(A.soil); }
    }
    /* 발밑 땅의 높이(기준점에서). 마운드 비탈에서 쓴다 */
    gy() { this.a.gy = (lx, lz) => { const c = Math.cos(this.ry), n = Math.sin(this.ry); return G3.gh(this.x + lx * c + lz * n, this.y - lz * c + lx * n) - G3.gh(this.x, this.y); }; return this; }
    face(x, y) { this.tr = ang(x - this.x, y - this.y); return this; }
    get act() { return this.a; }
    /* 길(점 목록)을 따라 eta 초 안에 간다. o: delay, slide, then, dec(끝에서 줄이는 비율), run */
    go(pts, eta, o = {}) {
      let P = [[this.x, this.y], ...(Array.isArray(pts[0]) ? pts : [pts])]; const v0 = this.m && this.m.go && !this.m.sl ? this.m.v : 0; if (v0 > 1 && o.delay) { eta += o.delay; o = Object.assign({}, o, { delay: 0 }); }
      if (v0 > 2.5 && P.length > 1) { /* 달리던 사람이 방향을 바꿀 때: 가던 쪽으로 조금 더 나가면서 휘어 돈다 */ const hx = Math.sin(this.ry), hy = -Math.cos(this.ry), l = hyp(P[1][0] - P[0][0], P[1][1] - P[0][1]) || 1, cs = (hx * (P[1][0] - P[0][0]) + hy * (P[1][1] - P[0][1])) / l; if (cs < .93 && l > 1) { const r = Math.min(l * .45, v0 * lerp(.16, .30, (1 - cs) / 2)), sd = Math.sign(hx * (P[1][1] - P[0][1]) - hy * (P[1][0] - P[0][0])) || 1, w = r * .55; P = bend([P[0], [P[0][0] + hx * r - hy * sd * w * .5, P[0][1] + hy * r + hx * sd * w * .5], ...P.slice(1, 2)]).concat(P.slice(2)); } if (o.ta != null && o.ta < .1) o = Object.assign({}, o, { ta: null }); }
      const ta = o.ta == null ? clamp((eta > 3 ? 1.25 : .9) / eta, .08, .42) : o.ta, td = o.dec == null ? .18 : o.dec; if (this.m && this.m.res) this.m.res(); this.m = plan({ P, T: Math.max(.05, eta), t: -(o.delay || 0), ta, td, o, v: v0, v0 }); return new Promise(r => { this.m.res = r; });
    }
    /* 달려가 몸을 날린다: t 초 뒤 몸(허리)이 pt 를 지나고, 그 힘으로 미끄러져 멈춘다 */
    lunge(pt, t, dl = .15) { const d = hyp(pt[0] - this.x, pt[1] - this.y), u = [(pt[0] - this.x) / Math.max(.01, d), (pt[1] - this.y) / Math.max(.01, d)], T1 = Math.max(.12, t - dl), ts = .62, tA = Math.min(.9, T1 * .5), v = Math.min(8.6, d / (T1 - tA / 2)), l = v * ts / 2, T = T1 + ts; return this.go([pt[0] + u[0] * l, pt[1] + u[1] * l], T, { delay: dl, ta: tA / T, dec: ts / T }); }
    /* 가던 길을 마저 미끄러지듯 가면서 다음 동작(공 줍기 등)을 시작한다 */
    glide() { if (this.m && this.m.t >= 0) this.m.sl = 1; else this.halt(); return this; }
    halt() { if (this.m) { const m = this.m; this.m = null; if (m.res) m.res(); } return this; }
    tick(dt) {
      const m = this.m; if (m) {
        m.t += dt; if (m.t >= 0) {
          if (!m.go) { m.go = 1; const k = this.a.mode; if (k && k.k !== 'run') { this.bake(true); m.P[0] = [this.x, this.y]; plan(m); } }
          /* 멈출 때는 부드럽게 줄이기 시작해 부드럽게 선다(직선으로 줄일 때와 가는 거리는 같다) */ const u = clamp(m.t / m.T, 0, 1), { ta, td, k, r0, P, L, W } = m, n = L.length - 1, len = L[n], y = (1 - u) / Math.max(td, 1e-4), pr = u < ta ? r0 * u + (1 - r0) * u * u / (2 * ta) : u < 1 - td ? u - ta * (1 - r0) / 2 : 1 - ta * (1 - r0) / 2 - td / 2 - td * y * y * y * (1 - y / 2), s = W[n] * clamp(pr * k, 0, 1);
          let i = 1; while (i < n && s > W[i]) i++; const a = P[i - 1], b = P[i], f = (s - W[i - 1]) / Math.max(1e-6, W[i] - W[i - 1]), v = W[n] / m.T * k * (u < ta ? lerp(r0, 1, u / ta) : u < 1 - td ? 1 : y * y * (3 - 2 * y)) * (L[i] - L[i - 1]) / Math.max(1e-6, W[i] - W[i - 1]); this.x = lerp(a[0], b[0], f); this.y = lerp(a[1], b[1], f); m.v = v;
          if (!m.sl) { this.a.run(Math.max(.6, v), .16, m.o.run); if (len > .15) this.tr = ang(b[0] - a[0], b[1] - a[1]); }
          if (m.o.slide && !m.sl && m.T - m.t < .42) { m.sl = 1; this.ry = this.tr; this.a.play(C.slide, { fade: .1, end: () => { this.bake(); this.a.pose(S.stand, .2); } }); if (m.o.dust) m.o.dust(this); }
          if (u >= 1) { this.m = null; if (m.o.then) m.o.then(this); m.res(); }
        }
      }
      /* 몸 돌리기: 힘을 주어 돌기 시작하고 부드럽게 멈춘다. 뛰면서는 빠르게, 서서는 발을 옮길 수 있는 만큼만 */
      const g = this.m, run = !!(g && g.t >= 0 && !g.sl), W = (run ? 9.5 : 5) * (this.turn || 13) / 13, A = run ? 95 : 46, d = wrap(this.tr - this.ry), w0 = this.w || 0, lim = Math.min(W, Math.sqrt(2 * A * Math.abs(d)) * .85), w1 = clamp(d * 10.5, -lim, lim);
      if (Math.abs(d) < .002 && Math.abs(w0) < .08) { this.ry = this.tr; this.w = 0; } else { this.w = w0 + clamp(w1 - w0, -A * dt, A * dt); this.ry += this.w * dt; }
      /* 뛸 때: 굽은 길에서는 안쪽으로, 속도를 올릴 때는 앞으로 기운다 */
      const a = this.a, v = run ? g.v : 0, ac = run && dt > 0 ? clamp((v - (this.v0 || 0)) / dt, -7, 9) : 0; this.v0 = v; a.lean += (clamp(-v * this.w / 9.81 * .8, -.24, .24) - a.lean) * (1 - Math.exp(-dt * 7)); a.acc += (ac - a.acc) * (1 - Math.exp(-dt * 6)); if (Math.abs(a.lean) < .002) a.lean = 0;
      this.sync(); if (this.on) this.a.tick(dt);
    }
    /* 동작 안에서 앞으로 나간 만큼 발밑 기준점을 옮긴다 */
    bake(turn) { const [ox, oz, yw] = this.a.rebase(turn), cs = Math.cos(this.ry), sn = Math.sin(this.ry); this.x += ox * cs + oz * sn; this.y -= oz * cs - ox * sn; this.ry += yw; return this.sync(); }
    /* 선수 좌표 → 경기 좌표. x 는 글러브 손 쪽이 양수 */
    loc(x, y, z, ry = this.tr) { const s = this.a.sc, k = this.a.gh === 'R' ? -1 : 1, cs = Math.cos(ry), sn = Math.sin(ry); x *= k; return [this.x + (x * cs + z * sn) * s, this.y - (z * cs - x * sn) * s, y * s + G3.gh(this.x, this.y)]; }
    hand(L) { this.a.hand(L, _v); return [_v.x, -_v.z, _v.y]; }
    /* 경기 좌표 → 선수 좌표 */
    inv(x, y, z) { const c = Math.cos(this.ry), n = Math.sin(this.ry), a = x - this.x, b = y - this.y; return [a * c + b * n, z - G3.gh(this.x, this.y), a * n - b * c]; }
  }

  /* ---------- 타구의 생김새: 속도(km/h), 발사각, 거리. 중계 화면에 쓰는 값 ---------- */
  const evOf = (z, id = '') => { if (z.ev) return z.ev; const h = k => (FC.hash(id + k + z.dist + z.ang) % 1000) / 1000, D = z.dist || 20, hr = z.k === 'HR'; let v, a; if (hr) { a = 23 + h('a') * 13; v = 155 + (D - 110) * .78 + Math.abs(a - 28) * .5; } else if (z.bt === 'F') { a = 30 + h('a') * 17; v = 116 + (D - 65) * .82 + h('v') * 9; } else if (z.bt === 'L') { a = 9 + h('a') * 12; v = 128 + (D - 55) * .62 + h('v') * 14; } else if (z.bt === 'P') { a = 54 + h('a') * 22; v = 92 + D * .55 + h('v') * 12; } else { a = -14 + h('a') * 17; v = z.bnt ? 38 + h('v') * 18 : (D < 16 ? 74 : 112) + h('v') * 34 + (z.dist > 50 ? 16 : 0); } z.ev = { v: Math.round(clamp(v, 30, 190)), a: Math.round(a), d: Math.round(D) }; return z.ev; };
  FC.evOf = evOf;

  /* 경기 시작 때 카메라가 출발하는 곳. 아홉 구장 모두 관중석에 가리지 않는 자리 */
  const IN0 = G3.IN0 = { p: [-32, -34, 25], t: [5, 40, 4], h: 24, w: 44, s: 60, nr: 22 /* 관중석 복도 안에 서게 되는 구장이 있다. 가까운 벽과 지붕은 지나쳐 본다 */ };
  const KZ = { B: '#2E9E4F', L: '#D08F00', S: '#D08F00', F: '#D9661F', X: '#2F6FD0', H: '#D63B31' };
  /* 우승컵: 받침, 몸통, 손잡이 두 개, 구단 색 리본. 실제 대회의 컵을 본뜨지 않고 새로 그린 모양이다 */
  const trophy = tm => {
    const g = new T.Group(), gold = new T.MeshStandardMaterial({ color: '#E8B63C', metalness: .95, roughness: .22, side: T.DoubleSide, envMapIntensity: 1.7 }), dk = new T.MeshStandardMaterial({ color: '#201b18', metalness: .05, roughness: .45 }), rb = new T.MeshStandardMaterial({ color: tm.c, roughness: .55, side: T.DoubleSide }), V = (x, y) => new T.Vector2(x, y), add = (q, m, f) => { const o = new T.Mesh(q, m); o.castShadow = true; if (f) f(o); g.add(o); return o; };
    add(new T.CylinderGeometry(.088, .102, .075, 32), dk, o => o.position.y = .0375); add(new T.LatheGeometry([V(.001, .075), V(.080, .075), V(.076, .090), V(.036, .112), V(.024, .145), V(.036, .170), V(.024, .195), V(.050, .218), V(.106, .262), V(.138, .330), V(.150, .410), V(.156, .480), V(.166, .487), V(.160, .496), V(.148, .484), V(.140, .410), V(.124, .330), V(.001, .262)], 44), gold);
    for (const s of [-1, 1]) { add(new T.TorusGeometry(.074, .0115, 10, 28, Math.PI * 1.12), gold, o => { o.position.set(s * .140, .372, 0); o.rotation.z = s > 0 ? -Math.PI * .56 : Math.PI * .44; }); for (const k of [-1, 1]) add(new T.PlaneGeometry(.026, .20, 1, 1), rb, o => { o.position.set(s * (.196 + k * .014), .235, k * .012); o.rotation.set(0, k * .5, s * .10 + k * .10); }); }
    return g;
  };
  class Show {
    /* o: {home, away, park, time 'day|dusk|night', crowd, on(종류, 자료)} */
    constructor(el, o) {
      this.o = o; this.on = o.on || (() => { }); const st = this.st = G3.stage(); this.is3 = true; this.dead = false; this.men = new Map(); this.F = {}; this.R = [null, null, null]; this.B = null; this.U = {}; this.bl = { m: 'none' }; this.hid = 0; this.live = new Set();
      st.sp = 1; st.slow = st.hur = 1; st.setPark({ park: o.park, home: o.home, away: o.away, time: o.time, crowd: o.crowd }); st.park.base = [.08, .10]; st.mount(el); const o1 = st.every(dt => this.tick(dt)), o2 = st.late(() => this.see()); this.off = () => { o1(); o2(); }; st.cut(IN0);
      if (st.park.join) st.park.join(this); /* 관중: 경기마다 다시 앉히고, 안타·호수비·득점 소식을 듣게 한다(g4-crowd.js) */
      this.prop = null; this.kl = []; this.pnt = (c, W, H) => this.kzone(c, W, H); st.post = this.pnt;
    }
    stop() { if (this.dead) return; this.dead = true; this.hid++; this.off(); { const r = this.bl.res; this.bl.res = null; if (r) r(); } this.men.forEach(m => m.a.dispose()); this.men.clear(); if (this.prop) this.st.sc.remove(this.prop); if (this.cm) { this.st.sc.remove(this.cm); this.cm.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.cm = null; } this.st.unmount(); }
    draw() { }

    /* ---------- 선수 불러오기 ---------- */
    team(top, def) { return (top === def) ? this.o.home : this.o.away; }
    man(p, role, home) {
      const team = p.tm || (role === 'ump' ? 'UM' : home ? this.o.home : this.o.away), k = `${p.id}:${role}:${home ? 1 : 0}`; let m = this.men.get(k); if (!m) { const dg = role === 'dug', a = new Actor({ id: p.id, n: p.n, no: p.no, team, home, role: dg ? 'bat' : role, bt: p.side || p.bt || 'R', th: p.th || 'R', gear: p.gear, look: G4.look(Object.assign({}, p.p || p, { team, role: dg ? 'bat' : role })) }, dg ? { cap: 1, nobat: 1 } : {}); this.st.sc.add(a.root); a.root.visible = false; m = new Man(a, p.id); { const D = this.dirt || (this.dirt = new Map()), h = FC.hash(p.id + 'd') % 100 / 100; if (!D.has(p.id)) D.set(p.id, role === 'cat' ? [.12, .12, 0, .30 + h * .25] : role === 'fld' ? [0, 0, 0, h * .22] : [0, 0, 0, 0]); if (role !== 'ump' && !dg) a.soil = D.get(p.id); /* 다시 만들어도 흙 자국은 남는다 */ } if (role === 'pit') m.gy(); this.men.set(k, m); if (this.men.size > 58) for (const [q, x] of this.men) { if (!x.on && x !== m) { x.a.dispose(); this.men.delete(q); break; } } } else if (role === 'bat' && p.side && m.a.s.bt !== p.side) { this.men.delete(k); m.a.dispose(); return this.man(p, role, home); }
      this.men.delete(k); this.men.set(k, m); return m;
    }
    use(m) { m.on = true; this.live.add(m); m.a.root.visible = true; return m; }
    free(m) { if (!m) return; m.on = false; m.halt(); this.live.delete(m); m.a.root.visible = false; m.a.relax().calm(); m.a.lkW = 0; }

    /* st: {def:{자리:{id,n,no,th}}, bat:{id,n,no,side}, on:[..3], top} */
    set(s) { this.s = s; this.dirty = true; if (!this.busy) this.sync(); }
    /* 모두 제자리로 */
    sync(o = {}) { if (this.st.drop) this.st.ease(); /* 미뤄 둔 화질 낮추기는 다음 타자가 들어올 때 */
      this.unsoft(); if (this.unS) { const u = this.unS; this.unS = null; u(); }
      const s = this.s; if (!s || this.dead) return; this.dirty = false; this.hid++; this.mb = null; for (const k in this.U) this.U[k].off = false; const home = s.top !== false, use = new Set(), F = {};
      if (s.def) for (const k in POS) { const p = s.def[k]; if (!p || !p.id) continue; const m = this.man(p, k === 'P' ? 'pit' : k === 'C' ? 'cat' : 'fld', home); use.add(m); F[k] = m; }
      const bat = s.bat && s.bat.id ? this.man(s.bat, 'bat', !home) : null; if (bat) use.add(bat); const R = (s.on || []).map(p => { if (!p || !p.id) return null; const m = this.man(p, 'bat', !home); use.add(m); return m; });
      for (const m of [...this.live]) if (!use.has(m) && !m.ump) this.free(m); use.forEach(m => this.use(m)); this.F = F; this.B = bat; this.R = R; this.ball('none'); if (this.prop) this.prop.visible = false;
      this.home(true); if (!Object.keys(this.U).length) this.umps();
    }
    /* 수비와 주자를 처음 자리로. hard: 바로, 아니면 걸어서 */
    home(hard) {
      const s = this.s, L = s.bat && s.bat.side === 'L'; for (const k in this.F) { const m = this.F[k], [x, y] = this.spot(k); m.a.relax().calm(); m.a.lkW = 0; m.turn = 13; if (hard || hyp(m.x - x, m.y - y) > 9) { m.place(x, y, ang(-x, (k === 'C' ? 18 : 0) - y)); m.a.pose(k === 'P' ? S.sign : k === 'C' ? S.catch : S.stand, 0); } }
      /* 홈런 맞이 장면 등에서 비켜서 있던 심판도 제자리로 */ for (const i in this.U) { const m = this.U[i], [x, y] = i === '0' ? [this.L ? .30 : -.30, -2.32] /* 구심은 타자 쪽 어깨 너머로 본다 */ : UMP[i], h = i === '0'; if (hyp(m.x - x, m.y - y) > .2) { m.halt(); m.place(x, y, h ? Math.PI : ang(-x, 4 - y)); m.a.pose(h ? S.umpUp : S.hipsHand, 0); } }
      this.R.forEach((m, i) => { if (!m) return; const [x, y] = this.lead(i + 1); m.halt(); m.place(x, y); m.ry = m.tr = ang(-x * .55, (i === 1 ? 6 : 12) - y); m.a.batFree = false; m.a.calm(); m.a.pose(S.hipsHand, 0); });
      if (this.B) { const m = this.B; m.halt(); m.place(L ? .97 : -.97, .10, L ? -Math.PI / 2 : Math.PI / 2); m.a.batFree = false; m.a.calm(); m.a.lookAt(0, 18.4, 1.6, 0); m.a.pose(this.stance(), 0, { wag: 1 }); }
    }
    stance() { const l = this.B.a.look, n = S.stance.length; return S.stance[(typeof l.st === 'number' ? l.st : FC.hash(this.B.id || 'x')) % n]; }
    lead(b) { const A = BASE[b], N = BASE[b + 1], k = b === 1 ? .125 : b === 2 ? .15 : .11, o = b === 3 ? 1.1 : 0; return [lerp(A[0], N[0], k) - o * .7, lerp(A[1], N[1], k) + o * .4]; }
    spot(k) { const s = this.s, L = s.bat && s.bat.side === 'L', on = s.on || []; let [x, y] = POS[k]; if (k === 'P') return [0, 18.44]; if (k === 'C') return [x, y]; if (k === '1B' && on[0] && !on[1]) return [20.2, 20.6]; if (!OUTF[k]) { x += L ? 1.6 : -1.2; if (s.inf === 'in') { x *= .86; y *= .82; } if (k === '2B' && on[0]) { x -= .6; y -= 1.4; } if (k === 'SS' && on[0]) { x += .8; y -= 1.4; } } else x += L ? 3 : -3; return [x, y]; }
    umps() { if (this.st.q < 1) return; for (const i of this.st.q > 1 ? [0, 1, 2, 3] : [0]) { const m = this.man({ id: 'ump' + i, n: '', no: '', gear: i === 0 }, 'ump', this.umH == null ? this.umH = FC.hash(this.o.home + this.o.away + ((FC.UI && FC.UI.S && FC.UI.S.d) || 0)) % 5 < 3 : this.umH); m.ump = true; this.use(m); const [x, y] = UMP[i]; m.place(x, y, i ? ang(-x, 4 - y) : Math.PI); m.a.pose(i ? S.hipsHand : S.umpUp, 0); this.U[i] = m; } }

    /* ---------- 공 ---------- */
    ball(m, o = {}) { this.bl = Object.assign({ m }, o); const b = this.st.ball; if (m === 'none') { b.show(false); return; } b.show(true); if (m === 'hand') b.tail(null); this.moveBall(0); }
    /* fn(t) → [x,y,z]. T 초 동안 */
    fly(fn, T, o = {}) { return new Promise(res => { if (this.hb) { this.hb.ball = 0; this.hb = null; } const old = this.bl.res; this.bl = { m: 'fly', fn, T, t: 0, res, o }; if (old) old(); const b = this.st.ball, h = o.c === null ? null : this.tint; b.show(true); /* 꼬리는 셔터 동안 번진 만큼만 */ b.tail(h || '#ffffff', h ? .5 : Math.min(o.o == null ? .36 : o.o, .36), Math.min(o.w || .95, 1), h ? .2 : Math.min(o.k || .065, .08)); this.moveBall(0); }); }
    moveBall(dt) { const q = this.bl, b = this.st.ball; if (q.m === 'hand') { const p = q.man.hand(q.h); if (q.off) { p[0] += q.off[0]; p[1] += q.off[1]; p[2] += q.off[2]; } b.at(...p); } else if (q.m === 'fly') { q.t += dt; const u = Math.min(q.t, q.T); b.at(...q.fn(u)); if (q.t >= q.T && !q.done) { q.done = 1; const r = q.res; q.res = null; if (r) r(); } } }
    hold(m, h) { if (this.hb) this.hb.ball = 0; this.hb = m.a; m.a.ball = h !== 'g'; this.ball('hand', { man: m, h: h === 'g' ? m.a.gh : m.a.thr }); }
    get bp() { return this.st.ball.p; }

    tick(dt) { if (this.dead) return; const st = this.st; for (const m of this.live) m.tick(dt); this.moveBall(dt); if (this.pd) this.propTick(dt); if (this.cm) this.cupTick(); }
    /* 화면에 드는 선수만 그린다 */
    see() { if (this.dead) return; const st = this.st; for (const m of this.live) { const was = m.a.root.visible, v = m.a.root.visible = !m.off && st.sees(m.x, m.y, 1); if (v) { m.a.size(st.px(m.x, m.y)); m.soiled();
        /* 화면이 바뀌어 새로 보이는 사람: 안 보이는 동안 뼈대만 움직였으므로 지금 자세를 바로 입힌다(첫 장면에 옛 자세가 비치지 않게) */ if (!was && !m.a.first) m.a.push(.016); } } this.shade();
      if (G4.star) { G4.star(this.live, G3.gh, st); G4.smear(this.live, st); } }

    /* 발밑 그림자: 두 발과 몸통 아래 */
    shade() { const L = this.ft = this.ft || []; L.length = 0; for (const m of this.live) { if (!m.a.root.visible || !m.a.rig) continue; const c = Math.cos(m.ry), n = Math.sin(m.ry), g = G3.gh(m.x, m.y), k = m.a.sc || 1, f = i => { const q = m.a.rig.at(i), X = q[0] * k, Z = q[2] * k; return [m.x + X * c + Z * n, m.y - Z * c + X * n, q[1] * k]; }, a = f(G4.B.LFO), b = f(G4.B.RFO), h = Math.max(0, Math.min(a[2], b[2]) - .12); L.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, g, Math.max(.35, 1 - h * .8), 1]); for (const q of [a, b]) if (q[2] < .30) L.push([q[0], q[1], g, .42 * (1 - Math.max(0, q[2] - .11) * 3.4), 0]); } this.st.feet(L); }

    /* 놓은 방망이 */
    drop(m, v = [0, 0, 0], sp = 4) {
      const a = m.a; if (!a.bat || a.batFree) return; if (this.prop) this.st.sc.remove(this.prop); const p = this.prop = G4.bat(a.look.bat, '#1b1b1d'); this.st.sc.add(p); a.root.updateMatrixWorld(true); a.bat.updateWorldMatrix(true, false); const q = new T.Quaternion().setFromRotationMatrix(_m.extractRotation(a.bat.matrixWorld)), c = new V3(0, .52 * a.sc, 0).applyQuaternion(q).add(_v.setFromMatrixPosition(a.bat.matrixWorld)); p.scale.setScalar(a.sc); p.visible = true; a.batFree = true; a.bat.visible = false;
      this.pd = { v: v.slice(), w: sp, ax: new V3(Math.random() - .5, .25, Math.random() - .5).normalize(), t: 0, c, q, s: a.sc }; this.propTick(0);
    }
    propTick(dt) {
      const p = this.prop, d = this.pd, c = d.c; d.t += dt; d.v[2] -= G * dt; c.x += d.v[0] * dt; c.z -= d.v[1] * dt; c.y += d.v[2] * dt; _v.set(0, 1, 0).applyQuaternion(d.q); const lo = .035 + Math.abs(_v.y) * .34;
      if (c.y < lo) { c.y = lo; d.v = [d.v[0] * .55, d.v[1] * .55, Math.abs(d.v[2]) * .28]; d.w *= .5; _v.y *= .15; _v.normalize(); d.q.slerp(_q.setFromUnitVectors(_w.set(0, 1, 0), _v), .45); if (Math.abs(d.v[2]) > .5) this.on('clank'); if (d.t > 2.4) { this.pd = null; } } else if (dt) d.q.premultiply(_q.setFromAxisAngle(d.ax, d.w * dt)).normalize();
      p.quaternion.copy(d.q); p.position.set(0, -.52 * d.s, 0).applyQuaternion(d.q).add(c);
    }

    /* 투구 화면 위에 그리는 존과 공 자리(중계 화면처럼). kl: 이번 타석에 들어온 공 */
    kzone(c, W, H) {
      const st = this.st, v = st.v, on = v.p[1] > 96 && v.h < 3.7 && !this.nk && !this.zx; /* zx: 공이 맞아 나간 뒤에는 존과 공 자리를 지운다 */ if (!on && !this.kw) return; st.clearOv(); this.kw = on; if (!on) return; const P = (x, y) => st.pr2(x * .25, .2, .77 + y * .285), a = P(-1, 1), b = P(1, -1), x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = a[1], y1 = b[1], w = x1 - x0, h = y1 - y0; if (w < 14) return;
      c.save(); c.lineWidth = Math.max(1.5, h * .018); c.strokeStyle = 'rgba(255,255,255,.82)'; c.strokeRect(x0, y0, w, h); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.26)'; c.beginPath(); for (const k of [1 / 3, 2 / 3]) { c.moveTo(x0 + w * k, y0); c.lineTo(x0 + w * k, y1); c.moveTo(x0, y0 + h * k); c.lineTo(x1, y0 + h * k); } c.stroke();
      const r = Math.min(15, Math.max(8, h * .098)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${Math.round(r * 1.35)}px 'Barlow Condensed', Pretendard, sans-serif`; const L = this.kl || [];
      L.forEach((q, i) => { const last = i === L.length - 1, [x, y] = P(clamp(q.x, -2.6, 2.6), clamp(q.y, -2.1, 2.1)); c.globalAlpha = last ? 1 : .72; c.beginPath(); c.arc(x, y, last ? r * 1.12 : r, 0, 7); c.fillStyle = KZ[q.r] || '#999'; c.fill(); if (last) { c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); } c.fillStyle = '#fff'; c.fillText(i + 1, x, y + r * .07); }); c.restore();
    }

    /* ---------- 카메라 보기 ---------- */
    get L() { return this.s.bat && this.s.bat.side === 'L'; }
    get tall() { return this.st.W < this.st.H * .8; }
    /* 중견수 뒤 카메라(홈에서 126m): 투수는 왼쪽 아래에 크게, 타자·포수·구심은 가운데 위. 뒤는 백스톱 광고판. u 는 당긴 정도(0 투수까지 다 보임 ~ 1 타석에 바짝) */
    vPitch(u = 0) { const T = this.tall, st = this.st, c = T ? 9.5 : lerp(9.5, 12, clamp((st.W / Math.max(1, st.H) - 1.1) / .4, 0, 1)); /* 가로 화면에서는 더 왼쪽 외야에서 찍어 투수가 타자를 가리지 않게 한다 */ return { p: [-c, 126, 8.1], t: [(c + lerp(.68, this.L ? .43 : 0, u)) * .93492 - c, 8.2, lerp(1.36, T ? 1.16 : 1.22, u)], h: lerp(2.12, 1.28, u) /* 맞는 순간 타자가 화면 높이의 6할 남짓: 실제 중계 화면에 맞춘 당김 */, w: T ? lerp(1.95, 1.74, u) : 2.2 * (1 - u), s: lerp(15, 12, u), nr: 63 }; }
    /* 투구 때 카메라맨의 손: 투수가 움직이면 천천히 당기기 시작해 공이 닿을 즈음 멎는다. cut 이 아니면 지금 화면에서 이어 간다 */
    push(t0, t1, cut) { const st = this.st, T = st.time; st.follow(() => { const u = clamp((st.time - T - t0) / (t1 - t0), 0, 1); return this.vPitch(u * u * (3 - 2 * u)); }, 7, cut); }
    /* 공 하나가 끝나면 다시 넓게 */
    pull(d = 1.1) { const st = this.st, T = st.time, h = st.v.h; if (st.v.p[1] < 96 || h > 2.4) return; st.follow(() => { const u = clamp((st.time - T) / d, 0, 1); return this.vPitch(1 - u * u * (3 - 2 * u)); }, 5, false); }
    /* 목이 실제로 있는 곳 [x, y]. 타격·투구 자세는 실제 사람의 동작이라 선 자리에서 물러난 만큼(0.4~0.6m)이 선수마다 다르다 */
    neck(m) { const a = m.a, r = a.rig, k = a.sc || 1; if (!r || !a.mode) return [m.x, m.y]; a.tick(.001); const p = r.at(G4.B.NK), c = Math.cos(m.ry), s = Math.sin(m.ry); return [m.x + (p[0] * c + p[2] * s) * k, m.y - (p[2] * c - p[0] * s) * k]; }
    /* 타자: 1·3루 쪽 낮은 자리(더그아웃 옆) 두 곳과 중견수 뒤에서 당겨 찍기. L 은 타석의 반대쪽(가슴이 보이는 쪽) */
    vBat(k = 0) { const L = this.L ? 1 : -1, q = this.B ? this.neck(this.B) : [L * .97, -.35], V = [{ p: [-L * 27, 22, 3.0], t: [q[0], q[1], 1.46], h: .60, w: .56, s: 6, ap: 1.6 }, { p: [-L * 31, 11, 1.9], t: [q[0], q[1], 1.08], h: 1.16, w: .9, s: 6, ap: 1.7 }, { p: [L * 15, -23, 4.2], t: [-L * .2, 8, 1.5], h: 3.3, w: 2.2, s: 12 }][k % 3]; if (k % 3 < 2) { if (this.tall) V.w *= 1.2; else V.ox = L > 0 ? .09 : .06; /* 왼쪽 아래 선수 소개를 비켜 선다 */ } V.nr = 14; return V; }
    /* 투수: 가슴이 보이는 쪽(우투수는 3루 쪽) 홈 옆 관중석 앞자리에서 */
    vPit() { const s = this.F.P && this.F.P.a.s.th === 'L' ? 1 : -1; const q = this.F.P ? this.neck(this.F.P) : [0, 18.44]; return { p: [s * 19, -12, 3.4], t: [q[0], q[1], 1.80], h: .62, w: .58, s: 6, ap: 1.6, nr: 18, ox: this.tall ? 0 : -.05 }; }
    /* 한 사람: 얼굴이 보이는 방향(side)으로 물러나 긴 렌즈로 잡는다 */
    vMan(m, d = 5, h = 1.1, side = .5, up = 1.5) { const a = m.tr + side, x = Math.sin(a), y = -Math.cos(a); return { p: [m.x + x * d, m.y + y * d, up], t: [m.x, m.y, (h < 1.1 ? 1.44 : 1.32) + G3.gh(m.x, m.y)], h, w: h * .85, s: 7, ap: 1.6 }; }
    vBase(b, o = {}) { const [x, y] = BASE[b], c = { 1: [-16, -19, 10.5], 2: [15, -24, 12], 3: [16, -19, 10.5], 4: [-25, -21, 8] }[b]; return Object.assign({ p: c, t: [x, y, .8], h: 2.9, w: 2.6, s: 9 }, o); }
    /* 도루를 고를 때: 리드를 잡은 주자와 베이스를 정면에서 */
    vLead(b) { const [x, y] = this.lead(b), B = BASE[b]; return { p: { 1: [-19, -17, 8], 2: [12, -31, 11], 3: [21, -14, 7] }[b] || [0, -33, 12], t: [lerp(x, B[0], .38), lerp(y, B[1], .38), 1.02], h: 1.55, w: 2.5, s: 7 }; }
    /* 타구를 쫓는 보기: 홈 뒤 위층의 카메라 한 대가 돌고 당기며 따라간다. 공이 점수판에 가리지 않게 화면 위 20% 아래에 둔다. 홈런은 공을 가운데 조금 위에 두고 담장과 관중석이 아래에 걸리게 한다 */
    /* 카메라맨이 미리 내다보는 공의 자리: 카메라가 한 박자 늦게 따라가는 만큼(약 .96/k 초) 앞을 겨눠야 솟는 공이 화면 위로 빠지지 않는다 */
    ahead() { const B = this.bl; return B.m === 'fly' && B.fn ? B.fn(Math.min(B.T, (B.t || 0) + .86 / (this.st.k || 5))) : this.bp; }
    vHit() {
      const h0 = this.hc || {}, hr0 = !!h0.hr, m = !hr0 && h0.f && h0.f.on ? h0.f : null; if (m || hr0 && h0.W) {
        const st = this.st, b = this.ahead(), tl = h0.T == null ? 9 : h0.t0 + h0.T - st.time, P = [h0.sx || 0, -34, 15.5], asp = st.W / Math.max(1, st.H), tall = this.tall, A = (x, y, z) => { const d = hyp(x - P[0], y - P[1]); return [Math.atan2(x - P[0], y - P[1]), Math.atan2(z - P[2], d), d]; }, X = A(b[0], b[1], b[2]), u = !h0.W ? 0 : hr0 ? 1 : clamp((tl - .2) / .9, 0, 1), sky = u * u * (3 - 2 * u); let el = 0, ah = .1, D = X[2], dz = 0;
        if (m && sky < 1) { /* 공과 그 공을 잡으러 가는 야수를 한 화면에: 처음에는 공이 가는 쪽을 넓게 열어 두고, 둘이 가까워질수록 당겨 잡는 순간 야수가 화면 높이의 3분의 1이 된다. 둘을 다 담을 수 없으면 공이 먼저이고, 높이 뜬 공은 막바지에 야수가 먼저라서 공은 위에서 들어온다 */
        const Y = A(m.x, m.y, .95), nr = 1 - clamp((tl - .2) / 1.8, 0, 1), K = tall ? 1.5 : 1, fw = h0.W ? nr : 0; D = lerp(X[2], Y[2], .5 + .5 * nr);
        const hi = Math.max(X[1] + 1.5 / X[2], Y[1] + 1.7 / Y[2]), lo = Math.min(X[1] - 1.2 / X[2], Y[1] - 1.7 / Y[2]), mn = (h0.mn || lerp(2.75, 6.2, clamp((tl - .25) / 1.8, 0, 1))) * K, mx = lerp(9.6, 13.5, clamp((b[2] - 9) / 18, 0, 1)) * K, up = X[1] > Y[1], z1 = Math.abs(Y[0] - X[0]), Hq = clamp(Math.max(Math.tan((hi - lo) / 2) * D, (Math.tan(z1 / 2) * D + 1.7) / asp), mn, mx), H = b[2] > this.bp[2] + .05 ? (h0.hm = Math.max(h0.hm || 8.8 * K, Hq)) /* 공이 솟는 동안에는 당기지 않고 넓혀 가기만 한다 */ : Hq; dz = Y[0] - X[0]; ah = Math.atan(H / D); el = clamp((hi - lo) / 2 <= ah ? (hi + lo) / 2 : up ? lerp(hi - ah, lo + ah, fw) : lo + ah, X[1] - ah * (.80 + fw * 8), X[1] + ah * .50); }
        if (sky) { /* 높이 뜬 공: 화면을 공이 아니라 담장에 걸어 둔다. 담장 밑동은 아래에서 5분의 1 남짓한 곳에 두고 공이 위쪽 가장자리 안에 들 만큼만 연다. 그래야 하늘만 남지 않고 관중석과 쫓아가는 야수가 늘 아래에 깔린다. 세로 화면에서는 공이 점수판 아래에 오게 더 내려 둔다 */
        const W = A(h0.W[0], h0.W[1], 0), Y = m && A(m.x, m.y, 0), ft = tall ? .28 : .22, f2 = tall ? .18 : .13, tp = tall ? .20 : .09; let a = clamp(Math.max((X[1] - W[1]) / (2 - 2 * tp - 2 * ft), Y ? (X[1] - Y[1]) / (2 - 2 * tp - 2 * f2) : 0), (tall ? 5 : 4.2) * DEG, (tall ? 16 : hr0 ? 12.5 : 13.5) * DEG); if (b[2] > this.bp[2] + .05) a = h0.am = Math.max(h0.am || (tall ? 13 : 10.5) * DEG, a); /* 솟는 동안에는 당기지 않는다 */ const now = this.bp;
        const e = Math.max(Math.min(W[1] + (1 - 2 * ft) * a, Y ? Y[1] + (1 - 2 * f2) * a : 9, X[1] + .74 * a, A(now[0], now[1], now[2])[1] + .84 * a), X[1] - (1.04 - 2 * tp) * a); if (Y) dz = Y[0] - X[0]; el = lerp(el, e, sky); ah = lerp(ah, a, sky); D = lerp(D, W[2] * .8, sky); }
        const H = D * Math.tan(ah), room = Math.atan(Math.max(.6, H * asp - 2.2) / D), az = X[0] + clamp(dz / 2, -room, room), c = Math.cos(el);
        return { p: P, t: [P[0] + D * Math.sin(az) * c, P[1] + D * Math.cos(az) * c, P[2] + D * Math.sin(el)], h: H, w: H * asp, s: 34 };
      }
      const b = this.ahead(), h = this.hc || {}, deep = clamp((b[1] - 26) / 60, 0, 1), hr = h.hr ? 1 : 0, H = lerp(7.4, hr ? 6.4 : 4.7, deep) + b[2] * .36; return { p: [h.sx || 0, -34, 15.5], t: [b[0] * .94, Math.max(9, b[1] * .97), Math.max(.6, b[2] * (hr ? 0 : .55), b[2] - H * (hr ? .24 : .3))], h: H, w: lerp(8.4, 6, deep), s: 34 };
    }

    /* ---------- 경기 시작·이닝 교대 ---------- */
    /* 넓은 구장에서 시작해, 야수들이 자리로 뛰어가고 투수가 몸을 푸는 그라운드로 넘어간다 */
    async intro(sec = 2.6) { const st = this.st, id = this.hid, k = Math.random() < .5 ? 1 : -1, a = Math.max(1.75, sec * .52); if (this.takeField) this.takeField(sec + .5); st.cut(this.tall ? Object.assign({}, IN0, { w: 24 }) /* 세로 화면에서 발밑의 잘린 관중석이 드러나지 않게 좁혀 본다 */ : IN0); st.go({ p: [18, -37, 23], t: [0, 32, 1.5], h: 18, w: this.tall ? 20 : 31, s: 55, nr: 22, mv: 1 }, sec * 1.15); await st.wait(a); if (this.dead || id !== this.hid) return; const T = this.tall, v = (x, h) => ({ p: [k * 21, -28, 7.6], t: [x, 21.5, T ? 2.4 : 1.7], h: T ? h * 1.35 : h, w: T ? h * .62 : h * 1.6, s: 34, nr: 22 }); st.cut(v(k * -3.4, 4.7)); st.go(Object.assign(v(k * -1.2, 3.9), { mv: 1 /* mv 가 없으면 가까운 것을 지나쳐 보는 거리(nr)가 풀려 관중석 안쪽 벽이 화면을 막는다 */ }), (sec - a) * 1.3, G3.EZ); await st.wait(sec - a); }
    /* 이닝 사이: 구장 옆모습, 공격하는 팀의 응원석, 외야에서 본 관중석 가운데 하나. 같은 것이 잇따라 나오지 않게 한다 */
    async sweep(sec = 1.8) {
      const st = this.st, k = Math.random() < .5 ? 1 : -1, pk = st.park, hs = (pk && pk.k.hs || 1) * (this.s.top ? -1 : 1), bp = pk && pk.bp, T = this.tall, W = [
        [{ p: [k * 66, 34, 20], t: [0, 42, 4], h: 12, w: 13, s: 55, nr: 20 }, { p: [k * 52, 8, 15], t: [0, 34, 3], h: 13, w: 14, s: 55, nr: 20 }],
        [{ p: [hs * 7, 40, 5], t: [hs * 34, -34, 13], h: 9, w: 9, s: 30 }, { p: [hs * 14, 34, 7], t: [hs * 6, -44, 13], h: 10, w: 10, s: 30 }],
        [{ p: [k * 24, 101, 23], t: [0, -6, 7], h: 18, w: 26, s: 60 }, { p: [k * 9, 88, 17], t: [0, -8, 7], h: 16, w: 23, s: 60 }],
        /* 지붕 앞 끝에서 내려다본 구장과 그 너머(지붕보다 뒤에 서면 지붕 판이 구장을 가린다) */ [{ p: [k * 32, -24, 37], t: [k * -9, 44, 2], h: 42, w: T ? 30 : 60, s: 62 }, { p: [k * 23, -31, 35], t: [k * -4, 46, 4], h: 38, w: T ? 27 : 55, s: 62 }],
        /* 전광판에서 내려와 그라운드로 */ bp ? [{ p: [0, -34, 17], t: [bp.x, bp.y, bp.z], h: bp.h * .8, w: T ? bp.w * .4 : bp.w * .8, s: 40, nr: 22 }, { p: [0, -34, 17], t: [bp.x * .6, bp.y * .72, 6], h: 15, w: T ? 11 : 22, s: 55, nr: 22 }] : null];
      const L = [0, 1, 2, 3, 4].filter(n => W[n] && !(this.sws || []).includes(n)), n = L[Math.floor(Math.random() * L.length)], v = W[n]; this.sws = [n, ...(this.sws || [])].slice(0, 2); if (n !== 1 && this.takeField) this.takeField(sec); st.cut(v[0]); st.go(Object.assign(v[1], { mv: 1 }), sec * 1.25, G3.EZ); await st.wait(sec);
    }
    /* 타자 소개 */
    async card(sec = 1.3, who = 'bat') {
      const st = this.st, h = this.hid; this.ready(0); const n = FC.hash((this.B && this.B.id) + this.hid) % 2, P = who === 'pit' && this.F.P; if (P) P.a.lookAt((P.a.s.th === 'L' ? 1 : -1) * 2.2, 6, 2.9, .95); /* 카메라 쪽으로 살짝, 챙 밑 얼굴이 보이게 턱을 든다 */
      /* 타자는 머리를 보고 따라간다(camB, g3-direct.js). 이 화면에서 자세를 바꾸는 쪽(g3-idle.js)은 바꾼 뒤에 recut 을 부른다 */
      if (who !== 'pit' && this.camB && this.B) { this.camB(n, sec); this.recut = () => this.camB(n, sec); } else { const v = who === 'pit' ? Object.assign(this.vPit(), this.tall ? {} : { ox: -.17 }) /* 오른쪽 이름 자막에 팔이 가리지 않게 */ : this.vBat(n); st.cut(Object.assign({}, v, { h: v.h * 1.12 })); st.go(v, sec * 1.25, G3.EZ); }
      await st.wait(sec); this.recut = null; if (P) P.a.lkW = 0; return h === this.hid;
    }

    /* ---------- 투구 ---------- */
    ready(f = .25) { const s = this.s; this.zx = 0; for (const k in this.F) { const m = this.F[k]; if (k === 'P' || k === 'C') continue; if (m.m) continue; m.a.pose(OUTF[k] ? S.outfield : S.ready, f, { br: 1 }); m.face(0, 0); } this.R.forEach((m, i) => { if (m) { m.a.pose(S.lead, f); } }); const c = this.F.C; if (c) { c.a.pose(S.catch, f); c.tr = Math.PI; } const p = this.F.P; if (p) { p.a.pose(S.set, f, { br: .6 }); this.hold(p, 't'); this.st.ball.show(false); } const u = this.U[0]; if (u) u.a.pose(S.ump, f); if (this.B) this.B.a.pose(this.stance(), f, { wag: 1 }); void s; }
    /* 공의 길. u 는 손을 떠난 뒤 홈플레이트까지 0~1, 1 을 넘으면 포수 미트까지 */
    path(q, r0) {
      const P = FC.PITCH[q.c] || {}, L = this.F.P && this.F.P.a.s.th === 'L' ? 1 : -1, x1 = q.x * .25, z1 = .77 + q.y * .285, bx = (P.mx || 0) * .25 * L * .95, bz = (P.my || 0) * .3 * .85, a = [r0[0], r0[1], r0[2]], e = [x1, .2, z1];
      const f = u => [lerp(a[0], e[0] - bx, u) + bx * Math.pow(u, 2.3), lerp(a[1], e[1], u), lerp(a[2], e[2] - bz, u) + bz * Math.pow(u, 2.3) + (u - u * u) * .20];
      return u => { if (u <= 1) return f(u); const A = f(1), B = f(.98), k = (u - 1) * 50; return [A[0] + (A[0] - B[0]) * k, A[1] + (A[1] - B[1]) * k, Math.max(.08, A[2] + (A[2] - B[2]) * k * .8)]; };
    }
    flyT(q) { return 16.9 / (q.v / 3.6 * .93); }
    /* 공 하나. q: {c, v, x, y, r, b, s}. 타격(X)이면 맞는 순간 끝난다. o: {bunt, big 스윙 크기} */
    async pitch(sp, q, o = {}) {
      const st = this.st; st.sp = sp; if (this.dirty) this.sync(); const id = ++this.hid, ok = () => id === this.hid && !this.dead, F = this.F, P = F.P, B = this.B, r = q.r; if (!P || !B) return;
      this.busy = true; const cf = st.v.p[1] > 96 && st.v.h < 2.4, same = cf && (o.keep || st.fn); if (!o.keep && !same) st.cut(this.vPitch()); this.ready(o.keep || same ? .3 : 0); const on = this.R.some(Boolean), cl = P.a.pitchClip(on), wait = o.keep ? .15 : sp > 2 ? .18 : .42;
      if (!o.keep || cf) this.push(wait + .25, wait + cl.rel + this.flyT(q) + .1, !same);
      this.ball('none'); await st.wait(wait); if (!ok()) return; const Tf = this.flyT(q) * (o.fly || 1), arr = cl.rel + Tf, sw = r === 'S' || r === 'F' || r === 'X', aw = o.bunt || q.bnt;
      P.a.play(cl, { fade: .12, end: () => { if (ok() || !this.dead && F.P === P && this.F.P === P && P.on && !P.m) { P.bake(); P.a.pose(S.ready, .42); const md = P.a.mode; /* 숙인 채로 오래 있지 않고 곧 몸을 세운다 */ st.wait(.62).then(() => { if (P.a.mode === md && P.on && !P.m && !this.dead) P.a.pose(S.stand, .6); }); } } }); this.hold(P, 't'); /* 공이 맞은 뒤에도 던지고 숙인 채로 굳지 않게 */
      /* 타자: 준비 → 휘두르기 */
      const late = r === 'S' ? (q.x * q.x + q.y > .9 ? .05 : -.02) : r === 'F' ? .018 : 0, t0 = arr - C.swing.hit; const T1 = t => st.wait(t);
      if (aw) T1(Math.max(0, arr - .75)).then(() => { if (ok()) { B.a.play(C.bunt, { fade: .1 }); B.tr = this.L ? -1.2 : 1.2; } });
      else { const ld = B.a.loadD ? B.a.loadD() : .7; T1(Math.max(0, t0 + late - ld)).then(() => { if (ok()) B.a.play(C.load, { fade: .12, d: ld, r1: sw ? 1 : .25 }); }); }
      if (!aw) T1(t0 + late).then(() => { if (!ok()) return; if (sw) { B.a.play(o.big || q.big ? C.swingP : q.sm ? C.swingS : C.swing, { fade: .03, end: () => { if (ok() && r !== 'X') B.a.pose(this.stance(), .45, { wag: 1 }); } }); this.aimBat(B, r === 'S' ? Object.assign({}, q, { y: q.y + ((q.x * 7919 | 0) % 2 ? .62 : -.55) }) : r === 'F' ? Object.assign({}, q, { y: q.y - .16 }) : q); if (r === 'S') st.wait(.05).then(() => ok() && this.on('whiff')); } else B.a.play(C.take, { fade: .08, end: () => { if (ok()) B.a.pose(this.stance(), .3, { wag: 1 }); } }); });
      /* 포수 미트 */
      const c = F.C; if (c) this.mitt(c, q, arr);
      await st.wait(cl.rel); if (!ok()) return; const r0 = P.hand(P.a.thr), pa = this.path(q, r0), mU = 1 + (1.02 + .2) / (r0[1] - .2); this.pa = pa; this.mz = pa(mU); this.on('rel', q);
      const fl = { c: '#fff', o: .34, w: .95, k: .075 }; /* 중계 화면의 공: 셔터 동안의 짧은 흰 줄 */
      if (r === 'X' || r === 'F') { this.fly(t => pa(t / Tf), Tf, fl); await st.wait(Tf); if (!ok()) return; const p = pa(1); this.cp = p; st.fx.puff(p[0], p[1], p[2]); if (r === 'F') { this.on('foul', q); await this.foul(p, ok); } return; }
      this.fly(t => pa(t / Tf), Tf * mU, fl).then(() => { if (!ok()) return; if (r === 'H') { this.on('hbp', q); this.fly(t => [p1[0] + (p1[0] > 0 ? 1 : -1) * -.6 * t, p1[1] - 1.2 * t, Math.max(.06, p1[2] - 3 * t * t)], 1.2, { c: null, o: 0 }); return; } if (c) { this.hold(c, 'g'); st.fx.dust(q.x * .25, -1.15, pa(mU)[2], 3, [.8, .75, .66], .4); } this.on('mitt', q); }); const p1 = pa(mU);
      if (r === 'H') { st.wait(Tf * .9).then(() => ok() && B.a.play(G3.CLIPS.hbp || C.take, { fade: .06 })); await st.wait(Tf + .7); return; }
      await st.wait(Tf * mU + .12); if (!ok()) return; const u = this.U[0], k3 = q.s >= 3; if (u) { if (r === 'L') u.a.play(k3 ? C.punch : C.strike, { fade: .1, end: () => ok() && u.a.pose(S.umpUp, .2) }); else if (r === 'S') u.a.play(k3 ? C.punch : C.strike, { fade: .1, end: () => ok() && u.a.pose(S.umpUp, .2) }); }
      this.on('call', q); if (!k3 && q.b < 4) st.wait(.34).then(() => ok() && this.pull(.8)); await st.wait(k3 || q.b >= 4 ? .5 : .62);
    }
    /* 방망이가 공이 오는 곳을 지나가게 한다 */
    aimBat(m, q) { const a = m.inv(q.x * .25, .2, .77 + q.y * .285); m.a.aim(a.map((v, i) => v / m.a.sc - (m.a.hm && i === 0 ? -1 : 1) * m.a.hc.sweet[i])); }
    /* 포수: 미트를 보여 주다가 공이 손을 떠날 즈음 낮게 풀어 두고, 공이 오는 곳으로 아래에서 올린다. 잡은 뒤에는 존 쪽으로 살짝 당겨 멈춘다. arr 는 홈플레이트까지 남은 시간 */
    mitt(c, q, arr) {
      const a = c.a, t0 = a.t, x = q.x * .25, z = clamp(.77 + q.y * .285, .12, 1.8), S0 = [clamp(x, -.3, .3) * .7, -1.02, clamp(lerp(.58, z, .45), .3, .95)], LO = [S0[0] * .8, -1.12, .27], ee = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, one = a.cst && a.cst !== G3.POSES.catch, fr = [clamp(clamp(x, -.17, .17) - x, -.09, .09), clamp(clamp(z, .56, .98) - z, -.08, .08)], far = Math.abs(x) > .52 || z > 1.32 || z < .26, bp = this.st.ball; this.mz = null;
      a.reach(() => { const T = a.t - t0 - arr, e = this.mz || [x * 1.08, -1.02, z - .05], w = ee((T + .27) / .25), d = ee((T + 1.02) / .36), k = T > .04 ? .055 * (T - .04) / .05 * Math.exp(1 - (T - .04) / .05) : 0, p = far ? 0 : ee((T - .11) / .17), E = [clamp(e[0], -.95, .95), S0[1], clamp(e[2], .1, 1.95)]; return [lerp(lerp(S0[0], LO[0], d), E[0], w) + fr[0] * p, lerp(lerp(S0[1], LO[1], d), E[1], w) - k, lerp(lerp(S0[2], LO[2], d), E[2], w) - k * .3 + fr[1] * p]; }, 1, 7);
      a.mod = o => { const T = a.t - t0 - arr, w = ee((T + .34) / .32), h = CH.hip[0], n = CH.spn[0], X = clamp(-x, -.6, .6); o[h] += X * (one ? .27 : .45) * w; o[n + 2] -= X * (one ? .50 : .28) * w; if (z > 1.05) o[h + 1] += (z - 1.05) * .75 * w; else if (z < .52) { o[h + 1] -= (.52 - z) * (one ? .10 : .22) * w; o[n] += (.52 - z) * .55 * w; o[CH.hed[0]] -= (.52 - z) * .30 * w; } /* 눈은 공을 끝까지 따라가 미트까지 본다 */ if (T > -.5 && T < .34 && bp.vis) a.lookAt(bp.p[0], bp.p[1], bp.p[2], .75); else if (T >= .34 && a.lkW === .75) a.lkW = 0; };
    }
    async foul(p, ok) { const st = this.st, k = Math.random(), s = Math.random() < .5 ? -1 : 1, v = k < .5 ? [s * (3 + Math.random() * 5), -13 - Math.random() * 6, 11 + Math.random() * 6] : k < .8 ? [s * (17 + Math.random() * 6), 5 + Math.random() * 6, 11 + Math.random() * 7] : [s * 12, 7, -1.5]; this.fly(t => [p[0] + v[0] * t, p[1] + v[1] * t, Math.max(.05, p[2] + v[2] * t - G * t * t * .5)], 2.2, { o: .4 }); const c = this.F.C; if (c && k < .5) st.wait(.12).then(() => { if (ok()) { c.a.relax(); c.a.pose(S.catchUp, .3); c.a.lookAt(p[0] + v[0] * 2, p[1] + v[1] * 2, 14, .8); } }); await st.wait(.95); if (c) c.a.lkW = 0; }

    /* ---------- 주자 길 ---------- 베이스를 바깥쪽으로 부풀려 돈다 */
    route(from, to, m, o = {}) { const P = []; let a = from === 0 ? [m.x, m.y] : [m.x, m.y]; const n = to - from; if (from === 0) P.push([this.L ? 1.6 : .6, .9]); for (let i = 0; i < n; i++) { const b = from + i + 1, B0 = BASE[b], last = i === n - 1; const A0 = BASE[b - 1], dx = B0[0] - A0[0], dy = B0[1] - A0[1], l = hyp(dx, dy), ux = dx / l, uy = dy / l, ox = uy, oy = -ux; if (!last) { P.push([lerp(A0[0], B0[0], .55) + ox * 1.6, lerp(A0[1], B0[1], .55) + oy * 1.6], [lerp(A0[0], B0[0], .86) + ox * 2.4, lerp(A0[1], B0[1], .86) + oy * 2.4], [B0[0] - ux * .15, B0[1] - uy * .15]); } else if (o.thru) P.push([lerp(A0[0], B0[0], .52) + ox * .55, lerp(A0[1], B0[1], .52) + oy * .55], [B0[0] + ox * .25, B0[1] + oy * .25], [B0[0] + ux * o.thru + ox * .4, B0[1] + uy * o.thru + oy * .4]); else if (o.turn) P.push([lerp(A0[0], B0[0], .6) + ox * 1.5, lerp(A0[1], B0[1], .6) + oy * 1.5], [lerp(A0[0], B0[0], .88) + ox * 2.2, lerp(A0[1], B0[1], .88) + oy * 2.2], [B0[0] + ox * .1, B0[1] + oy * .1], [B0[0] - uy * 3.4 + ux * 1.6, B0[1] + ux * 3.4 + uy * 1.6]); else { const s = o.slide ? .95 : .2, e = o.slide ? (b === 4 ? .55 : .12) : .5; P.push([B0[0] - ux * s + ox * e, B0[1] - uy * s + oy * e]); } } return bend([a, ...P]).slice(1); }
    /* 베이스까지 걸리는 시간(초) */
    legT(from, to, sp = .5) { const k = 1.07 - .14 * sp; let t = 0; for (let i = from; i < to; i++) t += (i === 0 ? 3.95 : i === from ? 3.35 : 3.45) * k; return t; }

    /* ---------- 수비 도우미 ---------- */
    /* 베이스에 들어가 공을 받을 준비 */
    cover(m, b, eta, from, o = {}) { const [bx, by] = b === 4 ? [.95, 1.05] : BASE[b], a = ang(from[0] - bx, from[1] - by), str = o.str, k = str ? .42 : .30, x = bx + Math.sin(a) * k * (b === 4 ? 0 : 1), y = by - Math.cos(a) * k * (b === 4 ? 0 : 1), d = hyp(m.x - x, m.y - y), t = Math.max(eta, d / 8.4 + .2); m.a.relax(); if (d < .4) { m.tr = a; m.a.pose(S.catchCh, .25); return 0; } m.go([x, y], t, { delay: o.delay || .12, then: q => { q.tr = a; q.a.pose(S.catchCh, .2); } }); return t; }
    /* 글러브로 공이 들어올 자리 */
    pocket(m, str) { return str ? m.loc(.10, 1.02, 1.0) : m.loc(.06, 1.20, .46); }
    /* m 이 to 에게 던진다. tr 놓는 시각(지금부터), v 초속. 돌려주는 값: 도착할 때까지의 약속 */
    toss(m, to, tr, v, o = {}, ok) {
      const st = this.st, tgt = () => this.pocket(to, o.str), far = hyp(m.x - to.x, m.y - to.y), cl = far > 46 && tr > .7 ? C.throwL : tr < .52 ? C.throwQ : C.throw, b0 = Math.max(0, tr - cl.rel), g = o.miss ? null : to.a; st.wait(b0 * .5).then(() => { if (ok()) m.face(to.x, to.y); });
      return st.wait(b0).then(() => { if (!ok()) return; m.halt(); m.a.relax(); m.bake(true); m.face(to.x, to.y); m.a.play(cl, { fade: .12, end: () => { if (ok()) { m.bake(); m.a.pose(S.stand, .35); } } }); return st.wait(.08).then(() => { if (ok()) this.hold(m, 't'); return st.wait(Math.max(0, tr - b0 - .08)); }).then(() => { if (!ok()) return; const a = m.hand(m.a.thr), b = o.at || tgt(), d = hyp(a[0] - b[0], a[1] - b[1]), Tt = Math.max(.22, d / v); if (o.str) st.wait(Math.max(0, Tt - .30)).then(() => ok() && to.a.pose(S.stretch, .26)); if (g) st.wait(Math.max(0, Tt - .28)).then(() => ok() && g.reach(b, 1, 13)); this.on('throw'); this.tint = null; return this.fly(t => { const u = t / Tt; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u) + G * .5 * Tt * Tt * u * (1 - u) * (o.arc || 1)]; }, Tt, { o: .42, w: .9 }); }).then(() => { if (!ok()) return; if (!o.miss) { this.hold(to, 'g'); st.wait(.14).then(() => g.reach(null)); this.on('mitt', { th: 1 }); } }); });
    }
    call(b, out, ok) { const u = this.U[b === 4 ? 0 : b]; if (u) { u.a.play(out ? C.out : C.safe, { fade: .1, end: () => ok() && u.a.pose(S.umpUp, .2) }); } this.on('judge', { b, out }); }

    /* ---------- 타구 ---------- */
    /* late: 결과를 나중에 정하는 승부처(ui-clutch.js). kind dive 몸 날리기, send 홈 승부, tag 태그업 */
    async hit(ev, sp, info, late) {
      const st = this.st, id = ++this.hid, ok = () => id === this.hid && !this.dead, z = ev.z, k = ev.k, bt = z.bt || 'G', a = (z.ang || 0) * DEG, D = z.dist || 20, dx = Math.sin(a), dy = Math.cos(a), F = this.F, f = F[z.f] || F.CF, of = !!OUTF[z.f], hr = k === 'HR'; st.sp = sp; this.busy = true; st.ball.sz = 1;
      const p0 = this.cp || [0, .3, .9], E = evOf(z, ev.b), wall = G3.fence(this.o.park, z.ang || 0), t0 = st.time, now = () => st.time - t0, at = (t, fn) => st.wait(Math.max(0, t - now())).then(() => { if (ok()) return fn(); });
      this.cp = null; for (const m of Object.values(F)) m.a.relax(); this.on('contact', { ev, E }); this.hc = { hr, sx: (Math.random() - .5) * 6, f, t0 };
      const inn = bt === 'G' && !of, air = bt !== 'G', caught = air && (k === 'O' || k === 'SF' || k === 'LDP' || (k === 'E')), B = this.B, rs = this.runners(ev, info); const lookers = Object.values(F).concat(this.R.filter(Boolean));
      this.zx = 1; if (hr || (bt === 'F' || bt === 'P') && (caught || of || D >= 45)) this.hc.W = [dx * (wall || 110), dy * (wall || 110)]; /* 높이 뜬 공을 쫓는 카메라가 기댈 담장 자리(vHit) */
      const soft = this.soft, cam = () => { if (soft) { const o = this.bl.o || {}; soft.off(); st.ball.tw = o.w || 1; st.ball.tk = o.k || .28; } st.follow(() => this.vHit(), 5.5); if (air && D > 60 && !hr) st.k = 4.2; }; this.soft = null; this.tint = soft && soft.bat && this.hue || null; if (!soft) st.shake(hr ? .9 : E.v > 150 ? .5 : .2);
      if (soft && soft.bat && sp <= 1) { /* 직접 친 공은 타석 뒤에서 뻗어 나가는 것을 보고 나서 넘어간다 */
        const v = st.v, p = v.p.slice(), q = v.t.slice(), h = v.h, w = v.w, ox = v.ox || 0, T = soft.hs > 1 ? .46 : .36; at(T, cam); st.follow(() => { st.ball.tw = .4; st.ball.tk = .15; const b = this.bp, u = clamp(now() / T, 0, 1), e = u * u * (3 - 2 * u), k = 7.2 / Math.max(1, hyp(b[0] - p[0], b[1] - p[1], b[2] - p[2])), t = p.map((x, i) => lerp(q[i], x + (b[i] - x) * k, e * .82)); return { p, t, h: h * (1 + e), w: w * (1 + e), s: 16, ap: .16, nb: .3, ox: ox * (1 - e), nt: 1 }; }, 16, false);
      } else if (st.v.p[1] > 96 && sp <= 2) at(.2, cam); /* 연출자처럼: 맞는 순간은 외야 카메라로 보여 주고 바로 넘긴다 */ else cam(); if (soft && soft.hs) setTimeout(() => { if (ok()) st.slow = 1; }, soft.hs > 1 ? 230 : 100);
      const track = on => lookers.forEach(m => { if (m !== f || !on) m.a.lkW = on ? .9 : 0; }), tk = st.every(() => { const b = this.bp; for (const m of lookers) m.a.lk.set(b[0], b[2], -b[1]); }); track(true); this.off2 = tk;
      let end = 0; const P = [dx * D, dy * D];
      if (hr) end = await this.homer(ev, { ok, at, now, p0, P, D, dx, dy, wall, rs, E });
      else if (caught) end = await this.flyOut(ev, { ok, at, now, p0, P, D, dx, dy, wall, rs, f, bt, k, late, info });
      else if (inn || (of === false && D < 45 && !caught)) end = await this.infield(ev, { ok, at, now, p0, P, D, dx, dy, rs, f, bt, k, z });
      else end = await this.outfield(ev, { ok, at, now, p0, P, D, dx, dy, wall, rs, f, bt, k, late, info });
      tk(); if (!ok()) return; track(false); void end; this.busy = false; st.hur = 1;
    }
    /* 이번 타구로 움직이는 주자들: 타자 포함 */
    runners(ev, info) { const L = []; for (const m of ev.moves) { const man = m.from === 0 ? this.B : this.R.find(x => x && x.id === m.id) || null; if (!man) continue; const w = info ? info(m.id) || {} : {}; L.push({ m, man, from: m.from, to: m.to, out: !!m.out, sp: clamp(((w.spd == null ? 50 : w.spd) - 30) / 60, 0, 1) }); } L.sort((a, b) => b.from - a.from); L.bat = L.find(x => x.from === 0); L.stay = this.R.filter(x => x && !L.some(q => q.man === x)); return L; }
    /* 타자가 방망이를 놓고 1루로 */
    leave(B, d = .30, v) { const st = this.st, h = this.hid; return st.wait(d + .06).then(() => { if (h !== this.hid) return; this.drop(B, v || [this.L ? 1.3 : -1.3, -.7, .9], 5); return st.wait(.05); }); }

    /* 뜬공, 직선타를 잡는 장면 */
    async flyOut(ev, q) {
      const { ok, at, now, p0, P, D, rs, f, bt, k, wall, late: Lt, info } = q, st = this.st, F = this.F, of = !!OUTF[ev.z.f], err = k === 'E'; const Tt = bt === 'L' ? .55 + D * .0235 : bt === 'P' ? 3.6 + Math.min(1.4, D * .028) : D < 45 ? 3.9 : 3.0 + D * .0195, H = G * Tt * Tt / 8 * (bt === 'L' ? .92 : 1), r = Math.min(D, wall - 1.1), Q = [P[0] * r / D, P[1] * r / D];
      if (this.hc) this.hc.T = Tt; let zc = bt === 'L' ? (of ? 1.0 : 1.35) : 1.86; const c = bt === 'L' ? .25 : .5, e1 = 1 - Math.exp(-c), pos = t => { const u = t / Tt, s = (1 - Math.exp(-c * u)) / e1; return [lerp(p0[0], Q[0], s), lerp(p0[1], Q[1], s), lerp(p0[2], zc, u) + H * 4 * u * (1 - u)]; };
      /* 잡으러 가기: 빠듯하면 처음 자리를 조금 옮겨 두고, 그래도 빠듯하면 몸을 날린다 */
      let d = hyp(f.x - Q[0], f.y - Q[1]); const tv = Tt - .42, mx = 8.3 * Math.max(.3, tv - .15); let dive = false; if (d > mx) { const g = mx / d; f.place(lerp(Q[0], f.x, g), lerp(Q[1], f.y, g)); d = mx; if (bt !== 'P' && Tt > .8 && d > 4) dive = FC.hash(ev.b + D) % 3 !== 0; } if (dive) zc = .55;
      const back = Q[1] > f.y + 2, fa = back ? ang(-Q[0], -Q[1]) : ang(-Q[0], -Q[1]), off = dive ? .95 : .30, dir = dive ? [Q[0] - f.x, Q[1] - f.y].map(v => v / Math.max(.01, d)) : [-Math.sin(fa) * -1, Math.cos(fa) * -1], stand = dive ? [Q[0] - dir[0] * off, Q[1] - dir[1] * off] : [Q[0] - Math.sin(fa) * off, Q[1] + Math.cos(fa) * off], eta = dive ? Tt - .30 : clamp(d / 6.4 + .3, .25, tv);
      if (dive) f.lunge(stand, Tt, Math.min(.22, tv * .2)); else if (d > .6) f.go(stand, eta, { delay: Math.min(.22, tv * .2), dec: .3, then: m => { m.tr = fa; m.a.pose(S.catchCh, .25); } }); else f.a.pose(S.ready, .2);
      this.fly(pos, Tt, { o: .5, k: .34 }); at(Tt - (dive ? .16 : .30), () => f.a.reach(() => pos(Tt), 1, dive ? 16 : 11)); at(Tt - (dive ? .28 : .27), () => { f.glide(); if (dive) { f.a.play(C.dive, { fade: .12, end: () => { if (ok()) { f.bake(); f.a.pose(S.stand, .3); } } }); st.fx.dust(Q[0], Q[1], .05, 16, of ? [.36, .55, .28] : [.72, .52, .36]); } else if (bt === 'L') { f.tr = fa; f.a.pose(S.catchCh, .16); } else { f.tr = fa; f.a.play(C.catchHi, { fade: .12, end: () => ok() && f.a.pose(S.stand, .3) }); } });
      /* 나머지 수비 */
      this.backup(ev, Q, f); const lead = rs.filter(x => x.from > 0 && x.to > x.from), dbl = rs.find(x => x.from > 0 && x.out);
      /* 타자와 주자 */
      this.leave(rs.bat ? rs.bat.man : this.B, .34).then(() => { if (ok() && rs.bat) { if (err) this.runTo(rs.bat, this.legT(0, rs.bat.to, rs.bat.sp), { turn: 1 }, ok); else rs.bat.man.go([[9, 9.4], [15.5, 15.6]], 4.6, { dec: .4, then: m => m.a.pose(S.stand, .3) }); } });
      const r3 = Lt && this.R.find(m => m && m.id === Lt.id); if (r3) { r3.go([BASE[3][0], BASE[3][1]], .8, { delay: .2, then: m => { m.a.pose(S.lead, .2); m.tr = ang(-BASE[3][0], -BASE[3][1]); } }); at(.5, () => Lt.open({ t0: .5, t1: Tt - .04, now })); at(Tt - .8, () => { if (!Lt.hit) st.slow = .5; }); }
      for (const m of rs.stay.concat(dbl ? [dbl.man] : [])) if (m !== r3 && !err && Tt > 1.5) { const b = this.R.indexOf(m) + 1, A = BASE[b], N = BASE[b + 1]; m.go([lerp(A[0], N[0], .3), lerp(A[1], N[1], .3)], 1.2, { delay: .3, then: x => { x.a.pose(S.ready, .2); x.lookB = 1; } }); at(Tt + .1, () => m.go([A[0], A[1]], 1.3, { then: x => x.a.pose(S.hipsHand, .3) })); }
      const tag = lead.filter(x => !x.out); for (const x of tag) { const b = BASE[x.from]; if (!err) { x.man.go([b[0], b[1]], .8, { delay: .2, then: m => { m.a.pose(S.lead, .2); m.tr = ang(BASE[x.from + 1][0] - b[0], BASE[x.from + 1][1] - b[1]); } }); } }
      const run0 = tag[0], tl = run0 ? this.legT(run0.from, run0.to, run0.sp) + .12 : 0, tgtB = run0 ? run0.to : dbl ? dbl.from : 0; let rcv = null;
      if (tgtB) { rcv = tgtB === 4 ? F.C : tgtB === 3 ? F['3B'] : tgtB === 2 ? (Q[0] > 0 ? F.SS : F['2B']) : F['1B']; if (rcv === f) rcv = F.P; this.cover(rcv, tgtB, Tt * .9, Q); }
      await st.wait(Tt); if (!ok()) return 0;
      if (err) { this.on('catch', { ev, err: 1 }); const g = [Q[0], Q[1], zc]; f.a.reach(null); f.a.pose(S.scoop, .3); this.fly(t => [g[0] + dy1(Q) * t * 1.4, g[1] - 2 * t, Math.max(.05, g[2] + 1 * t - 5 * t * t)], 1.0, { o: .2 }); for (const x of rs) if (x.from > 0) this.runTo(x, this.legT(x.from, x.to, x.sp), {}, ok); await st.wait(1.0); if (!ok()) return 0; this.hold(f, 'g'); await st.wait(1.4); return 0; }
      this.hold(f, 'g'); st.wait(.16).then(() => f.a.reach(null)); this.on('catch', { ev, dive, wall: D > wall - 6 && bt === 'F' });
      if (r3) { /* 잡는 순간 달릴지 정해진다 */
        st.slow = 1; ev = Lt.fin(Lt.hit ? Lt.hit.v : 'auto'); const mv = ev.moves.find(m => m.id === Lt.id && m.to === 4), w = info ? info(Lt.id) || {} : {}, x = mv && { m: mv, man: r3, from: 3, to: 4, out: !!mv.out, sp: clamp(((w.spd == null ? 50 : w.spd) - 30) / 60, 0, 1) };
        this.on('send', { go: !!x, tag: 1 }); if (x) { const T = this.legT(3, 4, x.sp) + .10, far = hyp(Q[0], Q[1]), v = clamp(far / 2.35, 24, 38), fl = far / v, rel = clamp(T + (x.out ? -.16 : .20) - fl, .62, 2.6); this.cover(F.C, 4, 1.2, Q); this.runTo(x, T - .10, { slide: 1 }, ok, .10); at(now() + .45, () => st.follow(() => this.vHit(), 3, false)); at(now() + Math.max(rel + fl * .45, T - 1.3), () => { this.hc = null; st.follow(() => this.vBase(4), 6, sp1(st)); }); await this.toss(f, F.C, rel, v, { arc: .8 }, ok); if (!ok()) return 0; this.call(4, x.out, ok); if (!x.out) this.on('run', mv); await st.wait(1.0); return 0; }
        r3.a.pose(S.hipsHand, .4); }
      if (dbl) { await st.wait(.12); if (!ok()) return 0; st.follow(() => Object.assign(this.vBase(dbl.from), { h: 4, w: 4 }), 4, false); await this.toss(f, rcv, .55, 32, { str: 1 }, ok); if (!ok()) return 0; this.call(dbl.from, true, ok); await st.wait(1.0); return 0; }
      if (run0) { const far = hyp(Q[0] - rcv.x, Q[1] - rcv.y), v = clamp(far / 2.35, 24, 38), slide = tgtB === 4 || Math.random() < .5; for (const x of tag) this.runTo(x, this.legT(x.from, x.to, x.sp), { slide: x === run0 && slide }, ok, .10); const arr = tl + .22, fl = far / v, rel = clamp(arr - fl, .62, 2.2); at(Tt + .5, () => st.follow(() => this.vHit(), 3, false)); at(Tt + Math.max(rel + fl * .45, tl - 1.3), () => { this.hc = null; st.follow(() => this.vBase(tgtB), 6, sp1(st)); }); await this.toss(f, rcv, rel, v, { arc: .8 }, ok); if (!ok()) return 0; if (tgtB === 4 || run0.to < 4) this.call(tgtB, false, ok); if (tgtB === 4) this.on('run', run0.m); await st.wait(.95); return 0; }
      const big = D > wall - 9 || dive; if (st.sp <= 2) { await st.wait(.35); if (!ok()) return 0; st.cut(this.vMan(f, 6.5, 1.25, .35, 1.7)); st.follow(() => this.vMan(f, 5.6, 1.12, .35, 1.6), 1.6, false); if (big) f.a.play(C.fist, { fade: .2, end: () => ok() && f.a.pose(S.stand, .3) }); await st.wait(big ? 1.25 : .8); } else await st.wait(.35); return 0;
    }

    /* 내야 땅볼과 번트 */
    async infield(ev, q) {
      const { ok, at, p0, P, D, dx, dy, rs, f, bt, k, z } = q, st = this.st, F = this.F, self = z.f, bat = rs.bat, safe1 = k === '1B' || k === 'E', slow = k === '1B' || z.bnt; let Tt = D < 15 ? .95 + D / 14 : .72 + D / (slow ? 21 : 31); if (bt === 'P' || bt === 'L') Tt = Math.max(Tt, 1.4 + D * .02); const tb = this.legT(0, 1, bat ? bat.sp : .5) + .42;
      if (k === '1B' && self !== '1B') Tt = clamp(tb + .18 - hyp(P[0] - 19.4, P[1] - 19.4) / 34 - .74, Tt, 3.5); if (this.hc) this.hc.T = Tt;
      const n = Math.max(2, Math.round(D / 7.5)), A = z.bnt ? .35 : D < 15 ? .8 : .62, fh = Math.min(5.5, D * .28), pos = t => { const u = t / Tt, s = (1 - Math.exp(-.62 * u)) / (1 - Math.exp(-.62)), r = D * s, x = p0[0] * (1 - s) + dx * r, y = p0[1] * (1 - s) + dy * r; if (r < fh) return [x, y, lerp(p0[2], .05, Math.pow(r / fh, 1.3))]; const w = (r - fh) / (D - fh), h = Math.abs(Math.sin(w * Math.PI * n)) * A * Math.pow(1 - w * .8, 1.4); return [x, y, .05 + h]; };
      /* 공 잡을 자리로 */
      const fa = ang(-dx, -dy), st0 = [P[0] + dx * .5, P[1] + dy * .5]; let d = hyp(f.x - st0[0], f.y - st0[1]); const mx = 6.4 * Math.max(.2, Tt - .3); if (d > mx && self !== 'P' && self !== 'C') { const g = mx / d; f.place(lerp(st0[0], f.x, g), lerp(st0[1], f.y, g)); d = mx; }
      const late = self === 'P' || self === 'C'; if (late) Tt = Math.max(Tt, .45 + d / 5.6); if (d > .4) f.go(st0, Math.max(.2, Tt - (late ? .3 : .2)), { delay: late ? .32 : .12, dec: .25, then: m => { m.tr = fa; } });
      this.fly(pos, Tt, { o: .4, w: 1.2, k: .22 }); at(Tt * .3, () => st.fx.dust(dx * fh, dy * fh, .04, 6, [.72, .52, .36], .6)); at(Math.max(.05, Tt - .24), () => { f.glide(); f.tr = fa; f.a.play(C.scoop, { fade: .1, end: () => { } }); f.a.reach(() => pos(Tt), 1, 12); });
      const near = ev.moves.filter(m => m.out && m.from > 0), tgt = k === 'DP' || k === 'FC' ? near[0] || { from: 1, to: 2 } : null, b1 = tgt ? tgt.to : 1; this.leave(bat ? bat.man : this.B, z.bnt ? .08 : .28).then(() => { if (ok() && bat) this.runTo(bat, tb - .42, { thru: safe1 && ev.moves.find(m => m.from === 0).to > 1 ? 0 : 5.5 }, ok); });
      /* 커버 */
      const cov = {}; if (b1 === 1 || k === 'DP') { if (self !== '1B') { this.cover(F['1B'], 1, Math.min(1.5, Tt), P, { str: 1 }); cov[1] = F['1B']; } else if (F.P) { cov[1] = null; } }
      if (tgt && tgt.to === 2) { const w = self === 'SS' || self === '3B' || self === 'P' || self === 'C' ? (self === 'P' && dx < 0 ? 'SS' : '2B') : 'SS'; cov[2] = F[w === self ? (w === 'SS' ? '2B' : 'SS') : w]; this.cover(cov[2], 2, Math.min(1.6, Tt + .1), P); }
      if (tgt && tgt.to === 3) { cov[3] = self === '3B' ? F.SS : F['3B']; this.cover(cov[3], 3, Math.min(1.8, Tt), P); } if (tgt && tgt.to === 4) { cov[4] = self === 'C' ? null : F.C; if (cov[4]) this.cover(cov[4], 4, .8, P); }
      if (self !== 'C' && F.C && !cov[4]) at(.35, () => { F.C.a.pose(S.catchUp, .3); });
      for (const x of rs) if (x.from > 0) { const ls = this.legT(x.from, x.to, x.sp); this.runTo(x, Math.max(ls, 2.9), { slide: x.out || x.to < 4 }, ok, .16); }
      await st.wait(Tt); if (!ok()) return 0;
      if (k === 'E') { f.a.reach(null); const g = [P[0], P[1], .3], s = Math.random() < .5 ? -1 : 1, wide = FC.hash(ev.b + D) % 2 && self !== '1B' && cov[1]; if (!wide) { this.on('bobble', { ev }); this.fly(t => [g[0] + (dy * s * 2.2 + dx * .9) * t, g[1] + (-dx * s * 2.2 + dy * .9) * t, Math.max(.05, .3 + 2.4 * t - 5 * t * t)], .85, { o: .2 }); f.a.pose(S.scoop, .25); await st.wait(.7); if (!ok()) return 0; const b = this.bp; f.go([b[0], b[1]], .55, { then: m => m.a.pose(S.scoop, .15) }); await st.wait(.65); if (!ok()) return 0; this.hold(f, 'g'); await st.wait(.2); f.a.pose(S.stand, .4); } else { this.hold(f, 'g'); const to = cov[1], pk = this.pocket(to, 1); await this.toss(f, to, .6, 30, { at: [pk[0] + 1.2, pk[1] + 1.8, 2.5], miss: 1 }, ok); if (!ok()) return 0; this.on('bobble', { ev, wide: 1 }); to.a.pose(S.jump, .12); const b = this.bp.slice(); this.fly(t => [b[0] + 13 * t, b[1] - 7 * t, Math.max(.05, b[2] + .5 * t - 5 * t * t)], .9, { o: .3 }); } st.follow(() => Object.assign(this.vBase(1), { h: 5, w: 5 }), 3, false); await st.wait(1.25); return 0; }
      this.hold(f, 'g'); st.wait(.10).then(() => f.a.reach(null)); this.on('field', { ev }); const t1 = Tt; let rel = .56 + (z.bnt || D < 12 ? .12 : 0);
      if (k === 'DP' || k === 'FC') { const to = cov[b1], us = !to || to === f; if (us) { f.go([BASE[b1][0], BASE[b1][1]], .7, { then: m => m.a.pose(S.stand, .2) }); await st.wait(.72); } else { const di = hyp(f.x - to.x, f.y - to.y), v = clamp(di / .62, 15, 31); st.wait(rel * (b1 === 4 ? .8 : 1)).then(() => ok() && (b1 === 4 ? st.follow(() => Object.assign(this.vBase(4), { h: 2.7, w: 2.5 }), 6, sp1(st)) : st.follow(() => { const b = this.bp; return { p: [b[0] * .3, -20, 11], t: [b[0] * .85 + (k === 'DP' ? 3 : 0), Math.max(18, b[1] * .92), 1], h: 5.4, w: 6.6, s: 24, kp: 3 }; }, 5, false))); await this.toss(f, to, rel, v, { arc: .7 }, ok); } if (!ok()) return 0; this.call(b1, true, ok);
        if (k === 'DP') { const who = to || f, one = cov[1] || F['1B']; if (one !== who) { await this.toss(who, one, .46, 33, { str: 1, arc: .8 }, ok); if (!ok()) return 0; await st.wait(.02); this.call(1, true, ok); } else { who.go(BASE[1], 1.1); await st.wait(1.1); if (!ok()) return 0; this.call(1, true, ok); } } await st.wait(1.0); return 0; }
      /* 1루 승부 */
      const one = cov[1]; st.wait(rel * .95).then(() => ok() && st.follow(() => { const b = this.bp, k = clamp((b[0] + 6) / 22, 0, 1); return { p: [1 + b[0] * .2, -15, 9], t: [lerp(b[0], 19.4, .25 + .5 * k), lerp(b[1], 19.4, .25 + .5 * k), .9], h: lerp(5.8, 4.2, k), w: lerp(6.6, 4.8, k), s: 22, kp: 3 }; }, 4.5, false));
      if (!one) { const di = hyp(f.x - 19.4, f.y - 19.4), eta = safe1 ? tb - t1 + .35 : clamp(di / 5.6 + .3, .4, Math.max(.45, tb - t1 - .35)); f.go([18.9, 19.2], eta, { delay: .32, then: m => m.a.pose(S.stand, .2) }); await st.wait(eta + .32); }
      else { const di = hyp(f.x - one.x, f.y - one.y), ta = safe1 ? tb + .16 - t1 : Math.min(tb - .28 - t1, 1.75), v = clamp(di / .95, 16, 35); let r2 = Math.max(rel, ta - di / v); await this.toss(f, one, r2, v, { str: 1, arc: .8 }, ok); }
      if (!ok()) return 0; if (safe1) await st.wait(.02); this.call(1, !safe1, ok); await st.wait(safe1 ? 1.1 : .85); return 0;
    }

    /* 외야로 빠지는 안타 */
    async outfield(ev, q) {
      const { ok, at, now, p0, D, dx, dy, wall, f, bt, k, late: Lt, info } = q, st = this.st, F = this.F, g = bt === 'G', dvA = Lt && Lt.kind === 'dive' && !g, dvG = Lt && Lt.kind === 'dive' && g; let rs = q.rs, bat = rs.bat, nb = bat ? bat.to : 1, cut = 0; const Tt = g ? .95 + D / 29 : bt === 'L' ? .62 + D * .0235 : bt === 'P' ? 3.7 : 2.4 + D * .0205, H = G * Tt * Tt / 8 * .94, roll = k === '3B' ? 30 : k === '2B' ? 21 : g ? 4 : 9; const r1 = Math.min(D, wall - .5); let r2 = Math.min(D + roll, wall - 1.4), hitW = D + roll > wall + 3 && !g; const back = hitW ? 6.5 : 0, Tr = g ? .01 : k === '1B' ? 1.05 : k === '2B' ? 2.1 : 3.0, e1 = 1 - Math.exp(-(g ? .7 : .4));
      const n = Math.round(D / 8), pos = t => { if (t <= Tt) { const u = t / Tt, s = (1 - Math.exp(-(g ? .7 : .4) * u)) / e1, r = r1 * s, x = p0[0] * (1 - s) + dx * r, y = p0[1] * (1 - s) + dy * r; if (g) { const fh = 7; if (r < fh) return [x, y, lerp(p0[2], .05, r / fh)]; const w = (r - fh) / (r1 - fh); return [x, y, .05 + Math.abs(Math.sin(w * Math.PI * n)) * .8 * Math.pow(1 - w * .85, 1.6)]; } return [x, y, lerp(p0[2], D >= wall - .6 ? 1.6 : .05, u) + H * 4 * u * (1 - u)]; } const w = clamp((t - Tt) / Tr, 0, 1), e = 1 - Math.pow(1 - w, 1.9); let r; const kk = hitW ? .45 : 1; if (hitW) r = e < kk ? lerp(r1, wall - .4, e / kk) : lerp(wall - .4, wall - .4 - back, (e - kk) / (1 - kk)); else r = lerp(r1, r2, e); return [dx * r, dy * r, .05 + Math.abs(Math.sin(Math.pow(w, .7) * 11)) * (bt === 'F' ? 2.2 : 1.3) * Math.pow(1 - w, 1.7)]; };
      const rf = hitW ? wall - .4 - back : r2, X0 = [dx * r1, dy * r1]; let Q = [dx * rf, dy * rf], tf = Tt + Tr, M0 = null; if (this.hc) this.hc.T = tf; const fa = ang(-Q[0], -Q[1]), S0 = [Q[0] + dx * .5, Q[1] + dy * .5]; let d = hyp(f.x - S0[0], f.y - S0[1]); const mx = 8.2 * (tf - .5); if (d > mx) { const u = mx / d; f.place(lerp(S0[0], f.x, u), lerp(S0[1], f.y, u)); d = mx; }
      if (g) f.go(S0, tf - .22, { delay: .18, dec: .22, then: m => { m.tr = fa; } });
      else { /* 뜬 안타: 떨어지는 순간 야수는 아직 몇 걸음 모자라다 */
        const lat = f.x * dy - f.y * dx, sd = Math.abs(lat) > 2.5 ? Math.sign(lat) : FC.hash(ev.b + D) % 2 ? 1 : -1, near = k === '1B' ? 5.5 : 4.2; M0 = [X0[0] + dy * sd * near * .8 + dx * (k === '1B' ? near : -near * .6), X0[1] - dx * sd * near * .8 + dy * (k === '1B' ? near : -near * .6)]; if (dvA) { /* 몸을 날리면 닿을 자리 */ const l = Math.max(.1, hyp(f.x - X0[0], f.y - X0[1])); M0 = [X0[0] + (f.x - X0[0]) / l * .95, X0[1] + (f.y - X0[1]) / l * .95]; } else /* 공이 떨어질 때 아직 몇 걸음 남아 있다 */ { const l = Math.max(.1, hyp(f.x - S0[0], f.y - S0[1])), g = clamp((tf - .38 - Tt) * 4.6, 1.5, 11); M0 = [S0[0] + (f.x - S0[0]) / l * g, S0[1] + (f.y - S0[1]) / l * g]; } let e = hyp(f.x - M0[0], f.y - M0[1]); const need = (dvA ? 7.2 : 6.4) * Math.max(.4, Tt - (dvA ? .60 : .45)); if (e > .1) { const u = clamp(need / e, .1, 1.5); f.place(lerp(M0[0], f.x, u), lerp(M0[1], f.y, u)); } if (dvA) f.lunge(M0, Tt, .2); else f.go(S0, Math.max(.6, tf - .38), { delay: .2, dec: .24, then: m => { m.tr = fa; } });
      } this.fly(pos, tf, { o: .45, w: 1.1, k: .3 }); if (!g && !dvA) at(Tt, () => { st.fx.dust(dx * r1, dy * r1, .05, 5, [.40, .60, .30], .5); this.on('land', { ev }); }); if (hitW) at(Tt + Tr * .24, () => { this.on('wall', { ev }); st.fx.dust(dx * (wall - .4), dy * (wall - .4), 1, 6, [.6, .6, .6], .5); });
      if (!dvA) at(tf - .24, () => { if (cut) return; f.glide(); f.tr = fa; f.a.play(C.scoop, { fade: .1 }); f.a.reach(() => pos(tf), 1, 12); });
      /* 내야를 지나는 타구에 몸을 날린다 */
      if (g && !dvG) { const s = z2(ev) < -12 ? 'SS' : z2(ev) > 12 ? '2B' : Math.random() < .5 ? 'SS' : '2B', m = F[s], rr = 35, t = Tt * .42, tx = dx * rr, ty = dy * rr, dd = hyp(m.x - tx, m.y - ty), go = Math.min(dd - 1.5, 6.2 * Math.max(.2, t - .2)); if (go > .5) { const u = go / dd, X2 = [lerp(m.x, tx, u), lerp(m.y, ty, u)]; if (dd - go < 4) { m.lunge(X2, t); at(t - .26, () => { m.glide(); m.a.play(C.dive, { fade: .12, end: () => { if (ok()) { m.bake(); m.a.pose(S.stand, .3); } } }); }); } else m.go(X2, t + .5, { delay: .15, dec: .35, then: x => { x.a.pose(S.stand, .4); x.face(Q[0], Q[1]); } }); } }
      this.backup(ev, Q, f); this.leave(bat ? bat.man : this.B, .28).then(() => { if (ok() && bat) this.runTo(bat, this.legT(0, nb, bat.sp), nb === 1 ? { turn: 1 } : { slide: nb >= 2 && k !== 'E' && Math.random() < .75 }, ok); }); for (const x of rs) if (x.from > 0) { if (dvA && !Lt.two) { /* 잡힐지 모르니 중간까지만 */ const A = BASE[x.from], N = BASE[x.from + 1]; x.man.go([lerp(A[0], N[0], .3), lerp(A[1], N[1], .3)], 1.3, { delay: .25, then: m => { m.a.pose(S.ready, .2); } }); } else this.runTo(x, this.legT(x.from, x.to, x.sp), { slide: x.out || (Lt && Lt.kind === 'send' && x.m.id === Lt.id) }, ok, .12); }
      const tm = x => x.at != null ? x.at : .12 + this.legT(x.from, x.to, x.sp), again = () => { const old = rs; rs = this.runners(ev, info); bat = rs.bat; nb = bat ? bat.to : 1; for (const x of rs) { const y = old.find(o => o.man === x.man); if (y && y.to === x.to && y.out === x.out && !(dvA && !Lt.two && x.from > 0)) continue; this.redo(x, now, ok, x.from === 0 ? (x.to === 1 ? (x.out ? { thru: 5.5 } : { turn: 1 }) : { slide: x.to < 4 }) : { slide: x.out || x.to < 4 }); } for (const y of old) if (y.from > 0 && !rs.some(x => x.man === y.man)) { const b = BASE[y.from]; y.man.go([b[0], b[1]], clamp(hyp(y.man.x - b[0], y.man.y - b[1]) / 6, .5, 2.4), { ta: .2, then: m => m.a.pose(S.hipsHand, .3) }); } };
      if (Lt && Lt.kind === 'dive') {
        const m = g ? F[Lt.f] : f, rr = Lt.f === '1B' || Lt.f === '3B' ? 27 : 34, u = g ? -Math.log(1 - Math.min(.98, rr / r1) * e1) / .7 : 1, Tx = Tt * u, X = g ? [dx * rr, dy * rr] : X0; let M = M0;
        if (g) { const l = Math.max(.1, hyp(m.x - X[0], m.y - X[1])); M = [X[0] + (m.x - X[0]) / l * .95, X[1] + (m.y - X[1]) / l * .95]; let e = hyp(m.x - M[0], m.y - M[1]); const need = 6.6 * Math.max(.3, Tx - .50); if (e > need) m.place(lerp(M[0], m.x, need / e), lerp(M[1], m.y, need / e)); m.go(M, Math.max(.3, Tx - .30), { delay: .12, dec: .02 }); if (Lt.f !== '1B') this.cover(F['1B'], 1, 1.4, X, { str: 1 }); }
        const r = await this.diveTry(Lt, m, X, M, Tx, g ? .22 : .42, { ok, now, at, of: !g }); if (!ok() || r == null) return 0; ev = Lt.fin(r);
        if (r === 'ok') { cut = 1; if (g) { f.halt(); f.a.pose(S.stand, .3); } again(); return g ? this.diveThrow(ev, { ok, at, now, rs, m, X }) : this.diveEnd(ev, { ok, rs, m, X }); }
        if (!g) { st.fx.dust(X0[0], X0[1], .05, 6, [.40, .60, .30], .6); this.on('land', { ev }); const T0 = now(); if (r === 'no') { tf = T0 + .34; Q = M0; this.fly(t => { const w = clamp(t / .34, 0, 1); return [lerp(X0[0], M0[0], w), lerp(X0[1], M0[1], w), .05 + 1.7 * w * (1 - w) + .30 * w]; }, .34, { o: .4 }); f.halt(); f.a.play(C.scoop, { fade: .1 }); f.a.reach(() => [M0[0], M0[1], .38], 1, 14); } else { /* 빠뜨린 공은 뒤로 구른다 */ const L0 = Math.min(r1 + 17, wall - 1.5), Y = [dx * L0, dy * L0]; tf = T0 + 1.45 + hyp(Y[0] - m.x, Y[1] - m.y) / 7.4 + .35; Q = Y; this.fly(t => { const w = clamp(t / 2.3, 0, 1), e = 1 - Math.pow(1 - w, 2.1), r = lerp(r1, L0, e); return [dx * r, dy * r, .05 + Math.abs(Math.sin(Math.pow(w, .7) * 11)) * 1.2 * Math.pow(1 - w, 1.7)]; }, 2.4, { o: .4 }); at(T0 + 1.42, () => { f.go([Y[0] - dx * .5, Y[1] - dy * .5], tf - T0 - 1.42 - .2, { ta: .2, dec: .25 }); }); at(tf - .24, () => { f.glide(); f.tr = ang(Y[0] - f.x, Y[1] - f.y); f.a.play(C.scoop, { fade: .1 }); f.a.reach(() => [Y[0], Y[1], .06], 1, 12); }); } st.follow(() => this.vHit(), 3.5, false); }
        else st.follow(() => this.vHit(), 3.5, false); again();
      }
      if (Lt && Lt.kind === 'send') { /* 앞 베이스에 닿기 전까지 정한다 */
        const x = rs.find(r => r.m.id === Lt.id), td = Math.min(tf - .06, .12 + this.legT(x.from, 3, x.sp) - .24), t0 = Math.min(.58, td * .4); at(t0, () => { Lt.open({ t0, t1: td, now }); st.follow(() => this.vSend(x.man), 3, false); }); at(td - .85, () => { if (!Lt.hit) st.slow = .45; }); this.cover(Q[0] > 0 ? F.SS : F['2B'], 2, tf * .8, Q);
        await st.wait(Math.max(0, td - now())); st.slow = 1; if (!ok()) return 0; ev = Lt.fin(Lt.hit ? Lt.hit.v : 'auto'); rs = this.runners(ev, info); bat = rs.bat; nb = bat ? bat.to : 1; const y = rs.find(r => r.m.id === Lt.id);
        this.on('send', { go: y && y.to === 4 }); if (!y || y.to < 4) { const m = x.man, B0 = BASE[3], l = Math.max(.1, hyp(B0[0] - m.x, B0[1] - m.y)); m.go([[B0[0] - .3, B0[1] - .2], [lerp(B0[0], 0, .13) - .9, lerp(B0[1], 0, .13)]], l / 7.4 + .75, { ta: .03, dec: .6, then: q => q.go([B0[0], B0[1]], 1.2, { ta: .3, then: r => r.a.pose(S.hipsHand, .3) }) }); if (y) y.at = 99; }
      }
      /* 어디로 던지나 */
      const far = rs.filter(x => x.from > 0 && !x.out && x.at !== 99);
      const lead = far.filter(x => x.to - x.from >= 2 || x.to === 4).map(x => ({ x, t: tm(x) })).filter(x => x.t > tf + (x.x.to === 4 ? .9 : .1)).sort((a, b) => b.x.to - a.x.to)[0], score = far.filter(x => x.to === 4).map(x => ({ x, t: tm(x) })).sort((a, b) => b.t - a.t)[0], outR = rs.find(x => x.out && x.from >= 0), tb = outR ? outR.to : lead ? lead.x.to : nb >= 2 ? Math.min(3, nb) : 2, rcv = tb === 4 ? F.C : tb === 3 ? F['3B'] : Q[0] > 0 ? F.SS : F['2B']; if (!Lt || tb !== 2) this.cover(rcv, tb, Lt ? Math.max(.7, tf - now()) : tf * .8, Q);
      /* 홈 승부가 아니어도 포수는 홈 앞에 서고 구심은 허리를 편다 */
      if (tb !== 4) { const c = F.C, u = this.U[0]; if (c && !c.m) { if (score) this.cover(c, 4, 1.3, Q); else c.a.pose(S.catchUp, .4); } if (u) u.a.pose(S.umpUp, .4); }
      /* 끝내기: 결승 주자가 홈을 밟으면 바로 세리머니로 넘어간다 */
      if (ev.walkoff && score && tb !== 4 && !outR && st.sp <= 2) { for (const x of far) if (x.to === 4) at(tm(x), () => this.on('run', x.m)); at(Math.max(Tt + .25, score.t - 1.35), () => st.follow(() => Object.assign(this.vBase(4), { h: 2.5, w: 2.2 }), 7)); await st.wait(Math.max(.1, score.t + .45 - now())); return 0; }
      await st.wait(Math.max(0, tf - now())); if (!ok()) return 0; this.hold(f, 'g'); st.wait(.10).then(() => f.a.reach(null)); const di = hyp(f.x - rcv.x, f.y - rcv.y), v = clamp(di / 2.2, 24, 37), ta = outR ? tm(outR) - .22 : lead ? lead.t + .28 : nb >= 2 ? this.legT(0, nb, bat ? bat.sp : .5) + .42 + .3 : tf + .6 + di / v, rel = clamp(ta - tf - di / v, .58, 3), tA = tf + rel + di / v;
      for (const x of far) if (x.to === 4) at(Math.max(tf, tm(x)), () => this.on('run', x.m)); const show4 = score && tb !== 4 && score.t > tf - .3 && st.sp <= 2; if (show4) at(Math.max(tf + .1, score.t - 1.25), () => { st.follow(() => Object.assign(this.vBase(4), { h: 2.5, w: 2.2 }), 7); });
      const close = !show4 && (tb !== 2 || nb >= 2); st.wait(rel * .7).then(() => { if (!ok() || show4) return; if (this.hc) { this.hc.f = rcv; this.hc.mn = this.tall ? 3 : 4.4; } st.follow(() => this.vHit(), 3.2, false); }); if (close) at(Math.max(tf + .5, tA - 1.35), () => { st.follow(() => this.vBase(tb), 7, sp1(st)); }); await this.toss(f, rcv, rel, v, { arc: .75 }, ok); if (!ok()) return 0; if (outR) this.call(tb, true, ok); else if (close) this.call(tb, false, ok);
      if (show4 && score.t + .5 > now()) await st.wait(score.t + .5 - now()); await st.wait(close ? .75 : .2); if (!ok()) return 0;
      /* 타자 얼굴 */
      if (st.sp <= 2 && bat && !bat.out && !ev.walkoff) { const m = bat.man; m.halt(); if (nb === 1 && this.talk && this.X && this.X[1] && this.X[1].on) { m.a.joy(.6); m.a.fc[2] = 0; this.unS = this.talk(1, m, 3); if (this.dm) this.dm.last.run = st.time; await st.wait(1.3); return 0; } const b = BASE[nb] || BASE[1]; m.place(b[0] + (nb === 1 ? .7 : 0), b[1] - .3); m.tr = m.ry = ang(-m.x, -8 - m.y); m.a.joy(.7); m.a.fc[2] = 0; m.a.play(C.fist, { fade: 0, end: () => ok() && m.a.pose(S.hipsHand, .3) }); const v = (d, h) => Object.assign(this.vMan(m, d, h, .42, 1.5), { oy: .07 }); /* 위쪽 글자에 얼굴이 가리지 않게 조금 내려 잡는다 */ st.cut(v(5.2, .80)); st.follow(() => v(4.7, .72), 1.4, false); await st.wait(1.15); } return 0;
    }

    /* 뛰던 주자의 목적지가 바뀌었을 때, 지금 자리에서 이어 달린다 */
    redo(x, now, ok, o = {}) {
      const m = x.man, b = x.from === 0 ? [this.L ? .9 : -.9, .4] : BASE[x.from], P = this.route(x.from, x.to, { x: b[0], y: b[1] }, o), D0 = x.from ? .12 : .39, LT = this.legT(x.from, x.to, x.sp); let i = 0, n = 1e9; P.forEach((p, j) => { const d = hyp(p[0] - m.x, p[1] - m.y); if (d < n) { n = d; i = j; } }); const R = P.slice(Math.min(P.length - 1, i + 1)); let l = hyp(R[0][0] - m.x, R[0][1] - m.y); for (let j = 1; j < R.length; j++) l += hyp(R[j][0] - R[j - 1][0], R[j][1] - R[j - 1][1]);
      const run = m.m && m.m.v > 3, T = Math.max(D0 + LT * (o.thru ? 1.355 : o.turn && x.to === 1 ? 1.24 : 1) - now(), l / 8.4 + (run ? 0 : .35)); x.at = Math.max(D0 + LT, now() + T - (o.thru ? LT * .355 : o.turn && x.to === 1 ? LT * .24 : 0)); this.runTo(x, T, Object.assign({}, o, { P: R, ta: run ? .03 : .16 }), ok);
    }
    /* 달리는 주자와 공이 한 화면에 들어오게: 두 곳을 보는 각도의 가운데를 겨눈다 */
    vSend(m) { const P = [0, -31, 17], b = this.bp, A = (x, y, z) => [Math.atan2(x - P[0], y - P[1]), Math.atan2(z - P[2], hyp(x - P[0], y - P[1]))], p = A(m.x, m.y, .9), q = A(b[0], b[1], Math.min(b[2], 9)), az = (p[0] + q[0]) / 2, el = (p[1] + q[1]) / 2, d = 58, c = Math.cos(el), cv = clamp(this.cov || .3, 0, .5), T0 = .13, vis = 1 - cv - T0; return { p: P, t: [P[0] + d * Math.sin(az) * c, P[1] + d * Math.cos(az) * c, P[2] + d * Math.sin(el)], h: d * Math.tan(Math.abs(p[1] - q[1]) / 2 + .034) / vis, w: d * Math.tan(Math.abs(p[0] - q[0]) / 2 + .075), s: 46, oy: -(cv - T0) / 2, kp: 3 }; }
    vDive(m) { const b = this.bp, d = hyp(b[0] - m.x, b[1] - m.y); if (this.tall) /* 세로 화면은 폭이 좁다. 공을 다 담으려 하지 않고 몸을 날리는 야수를 크게 잡는다 */ return { p: [m.x * .62, m.y - 25, 5.4], t: [m.x + clamp((b[0] - m.x) * .36, -.7, .7), lerp(m.y, b[1], .22), 1.5 + Math.min(b[2] * .16, 1.4)], h: 3.4, w: clamp(1.45 + d * .06, 1.5, 2.3), s: 24, kp: 3 }; return { p: [m.x * .62, m.y - 25, 5.4], t: [lerp(m.x, b[0], .36), lerp(m.y, b[1], .30), 1.0 + b[2] * .24], h: clamp(1.75 + d * .115, 1.9, 5.6), w: clamp(2.0 + d * .17, 2.2, 7.4), s: 24, kp: 3 }; }
    /* 몸을 날릴 순간. T1 에 날아야 공이 닿는 T 에 맞는다. 돌려주는 값: ok 잡음, bad 헛손질, no 그대로 둠 */
    diveTry(L, m, X, M, T, h, { ok, now, at, of }) {
      const st = this.st, T1 = T - .27, t0 = Math.max(.10, T1 - .72); let d = null; at(Math.max(.05, t0 - .1), () => { st.slow = .36; st.follow(() => this.vDive(m), 5, false); L.open({ t0, t1: T1, now, px: () => st.pr2(m.x, m.y, .95) }); });
      return new Promise(res => { let un = null; const end = r => { un(); st.slow = 1; L.shut(r); res(r); }; un = st.every(() => {
        if (!ok()) return end(null); const t = now();
        if (L.hit && !d) { const e = L.hit.e, good = Math.abs(e) <= L.W, a = Math.max(.1, hyp(X[0] - m.x, X[1] - m.y)), u = [(X[0] - m.x) / a, (X[1] - m.y) / a]; d = { t, good, a: [m.x, m.y], b: good ? M : [m.x + u[0] * Math.min(a, 1.5), m.y + u[1] * Math.min(a, 1.5)] }; m.halt(); m.tr = m.ry = ang(u[0], u[1]); this.on('leap', { ok: good }); m.a.play(C.dive, { fade: .1, end: () => { if (!ok()) return; m.bake(); if (good && of) m.a.play(C.fist, { fade: .2, end: () => ok() && m.a.pose(S.stand, .3) }); else m.a.pose(S.stand, .3); } }); if (good) m.a.reach(() => [X[0], X[1], h], 1, 20); st.wait(.16).then(() => ok() && st.fx.dust(X[0], X[1], .05, 18, of ? [.36, .55, .28] : [.72, .52, .36])); }
        if (!d && !L.late && t > T1 + L.W + .01) { L.late = 1; m.go([[lerp(m.x, X[0], .8), lerp(m.y, X[1], .8)]], .5, { ta: .04, dec: .4, then: q => q.a.pose(S.stand, .3) }); m.a.reach(() => this.bp, .85, 9); st.wait(.42).then(() => m.a.reach(null)); } /* 놓치면 글러브만 뻗어 본다 */
        if (d) { /* 날아간 힘으로 잔디 위를 더 미끄러진다 */ const mv = q => { const w = q - d.t, k = w < .2 ? w / .2 : 1 + (1 - Math.exp(-(w - .2) / .17)) * .85; m.x = d.a[0] + (d.b[0] - d.a[0]) * k; m.y = d.a[1] + (d.b[1] - d.a[1]) * k; m.sync(); }; mv(t); if (t >= T && !d.go) { d.go = 1; const f2 = st.every(() => { if (!ok() || m.m || now() > d.t + 1) f2(); else mv(now()); }); } } if (t >= T) { if (d && !d.good) this.on('miss', {}); end(d ? d.good ? 'ok' : 'bad' : 'no'); }
      }); });
    }
    /* 몸을 날려 잡은 뜬공 */
    async diveEnd(ev, { ok, rs, m, X }) {
      const st = this.st, b = this.B; this.hold(m, 'g'); st.wait(.16).then(() => m.a.reach(null)); this.on('catch', { ev, dive: 1 }); st.shake(.5); if (b && b.m) b.go([[lerp(b.x, 19, .25), lerp(b.y, 19, .25)]], 1.3, { ta: .03, dec: .8, then: q => q.a.pose(S.hipsHand, .4) }); void rs; void X;
      await st.wait(.45); if (!ok()) return 0; st.cut(this.vMan(m, 6.4, .95, .35, .55)); st.follow(() => this.vMan(m, 5.6, 1.0, .35, 1.3), 1.6, false); await st.wait(1.9); return 0;
    }
    /* 몸을 날려 잡은 땅볼: 일어나 1루로 던진다 */
    async diveThrow(ev, { ok, now, rs, m, X }) {
      const st = this.st, one = this.F['1B'], bat = rs.bat; this.hold(m, 'g'); st.wait(.16).then(() => m.a.reach(null)); this.on('field', { ev, dive: 1 }); st.shake(.4); const tb = .39 + this.legT(0, 1, bat ? bat.sp : .5), me = m === one; void X; st.follow(() => this.vMan(m, 7.5, 1.9, .5, 2.0), 3.2, false);
      if (me) { const e = Math.max(.6, tb - .22 - now() - .95); await st.wait(.95); if (!ok()) return 0; m.go([18.9, 19.1], e, { then: q => q.a.pose(S.stand, .2) }); await st.wait(e); }
      else { const di = hyp(m.x - one.x, m.y - one.y), v = clamp(di / .92, 18, 37), rel = Math.max(1.42, tb - .13 - now() - di / v); st.wait(rel * .86).then(() => ok() && st.follow(() => { const b = this.bp, k = clamp((b[0] + 6) / 22, 0, 1); return { p: [1 + b[0] * .2, -15, 9], t: [lerp(b[0], 19.4, .3 + .5 * k), lerp(b[1], 19.4, .3 + .5 * k), .9], h: lerp(5.8, 4.2, k), w: lerp(6.6, 4.8, k), s: 22, kp: 3 }; }, 5, false)); await this.toss(m, one, rel, v, { str: 1, arc: .8 }, ok); }
      if (!ok()) return 0; this.call(1, true, ok); await st.wait(.95); if (!ok() || st.sp > 2) return 0; m.halt(); m.tr = m.ry = ang(-m.x * .6, 6 - m.y); m.a.play(C.fist, { fade: 0, end: () => ok() && m.a.pose(S.stand, .3) }); st.cut(this.vMan(m, 5.4, 1.0, .4, 1.5)); st.follow(() => this.vMan(m, 4.8, .9, .4, 1.5), 1.4, false); await st.wait(1.2); return 0;
    }

    /* 홈런 */
    async homer(ev, q) {
      const { ok, at, p0, P, D, dx, dy, wall, rs, E } = q, st = this.st, F = this.F, f = F[ev.z.f] || F.CF, B = this.B, wH = G3.wallH(this.o.park, ev.z.ang || 0); const Tt = 3.35 + D * .0145, land = clamp(wH + (D - wall) * .42, wH + .8, 15); let H = G * Tt * Tt / 8; const c = .55, e1 = 1 - Math.exp(-c), mk = () => t => { const u = t / Tt, s = (1 - Math.exp(-c * u)) / e1; return [p0[0] * (1 - s) + P[0] * s, p0[1] * (1 - s) + P[1] * s, lerp(p0[2], land, u) + H * 4 * u * (1 - u)]; }; let pos = mk(); /* 담장을 넉넉히 넘게 */
      let tw = Tt; for (let i = 0; i < 6; i++) { for (let t = Tt * .5; t < Tt; t += .02) { const b = pos(t); if (hyp(b[0], b[1]) >= wall) { tw = t; break; } } if (pos(tw)[2] > wH + 1.6) break; H *= 1.12; pos = mk(); } st.wait(.1).then(() => ok() && this.on('gone', { ev, E })); const m0 = st.ball.min; st.ball.min = Math.max(m0 || 0, 3); this.fly(pos, Tt, { c: '#FFE9A8', o: .8, w: 1.5, k: .7 }).then(() => { st.ball.min = m0; }); const us = ev.top ? 0 : 1;
      const Q = [dx * (wall - 1.4), dy * (wall - 1.4)]; let d = hyp(f.x - Q[0], f.y - Q[1]); f.go(Q, Math.min(Tt * .92, d / 7 + .4), { delay: .3, dec: .35, then: m => { m.tr = ang(dx, dy); m.a.pose(S.stand, .3); } }); this.backup(ev, Q, f);
      /* 타자는 타구를 바라보다 방망이를 놓는다. 이때 화면은 공을 쫓는 중이라, 던지는 모습은 다시 보기가 옆에서 천천히 보여 준다(replay) */
      const s = this.L ? 1 : -1; st.wait(.52).then(() => { if (!ok()) return; B.a.pose(S.admire, .35, { br: .6 }); B.a.lookAt(P[0], P[1], 26, .85); return st.wait(.7).then(() => ok() && this.drop(B, [s * .7, 1.2, 4.6], 11)); }); for (const x of rs) if (x.from > 0) x.man.go(this.route(x.from, Math.min(4, x.from + 1), x.man, { turn: 1 }).slice(0, 10), 4, { delay: .3, dec: .3 });
      at(tw - .15, () => { this.on('over', { ev, E }); st.park.roar(us, 1, 7); st.park.flash('홈런', FC.TEAMS[us ? this.o.home : this.o.away].c); }); await st.wait(Tt); if (!ok()) return 0; this.ball('none');
      /* 홈에서 맞이할 다음 타자들은 화면이 멈추거나 바뀌는 순간에 한 명씩 불러 둔다 */
      const nx = (this.s.nx || []).slice(0, Math.min(2, Math.max(1, 3 - this.R.filter(Boolean).length))), pal = [], call = () => { const p = nx.shift(); if (p && p.id && p.id !== B.id) { const m = this.man(p, 'bat', !(this.s.top !== false)); if (!m.on) pal.push(m); } }; if (st.sp <= 2) call();
      await st.wait(.35); if (!ok()) return 0; this.hc = null;
      if (st.sp > 2) { if (us) st.fx.confetti(FC.TEAMS[this.o.home], 0, 30, 34, 120); await st.wait(1.2); return 0; }
      /* 중계의 순서대로: 공이 떨어지면 곧바로 1루를 도는 타자로 넘어간다. 맞은 뒤 대여섯 초, 마침 1루를 밟을 때다. 타석으로 되돌아가 방망이를 던지면 시간이 거꾸로 흐른다 */
      const f1 = F['1B'], T0 = [17.7, 14.9]; if (f1) { f1.halt(); f1.place(24.4, 24.8, ang(-24, -20)); f1.a.pose(S.hipsHand, 0, { br: 1 }); }
      B.halt(); B.a.relax(); B.a.lkW = 0; B.a.batFree = true; if (B.a.bat) B.a.bat.visible = false; B.place(T0[0], T0[1], ang(1.5, 4.2)); B.go(bend([T0, [19.2, 19.1], [18.5, 22.4], [14.6, 27.2], [7.6, 33.6]]).slice(1), 5, { ta: .02, dec: .02, run: { arm: 1 } }); B.tick(.02); B.a.tick(.1);
      { let lx = B.x, ly = B.y, l0 = st.time, ux = 0, uy = 0; /* 카메라가 늦는 만큼(달리는 빠르기에 비례) 앞을 겨눠 선수를 화면 가운데에 둔다 */ st.follow(() => { const x = B.x, y = B.y, d = st.time - l0; if (d > 1e-4) { const e = Math.min(1, d * 12); ux += ((x - lx) / d - ux) * e; uy += ((y - ly) / d - uy) * e; lx = x; ly = y; l0 = st.time; } return { p: [x - 6.4, y - 4.6 + 1.5, 1.5], t: [x + .1 + ux * .17, y + .1 + uy * .17, 1.5], h: 1.75, w: 1.35, s: 9 }; }, 7); } this.on('trot', { ev });
      /* 폭죽과 꽃가루는 홈 팀이 쳤을 때만 */ if (us) for (let i = 0; i < 7; i++) st.wait(.12 + i * .34).then(() => { if (!this.dead) { const x = (Math.random() - .5) * 90; st.fx.boom(x, 134, 34 + Math.random() * 16, ['#FFD45A', '#FF7B5A', '#8FD0FF', '#FFFFFF'][i % 4]); this.on('boom'); } }); if (us) st.fx.confetti(FC.TEAMS[this.o.home], 10, 24, 22, 150);
      await st.wait(2.4); if (!ok() || ev.walkoff) return 0;
      /* 관중석 */ const SF = G3.SHOTS && G3.SHOTS.fans; if (SF && st.sp < 2 && st.park.fanCam && (this.o.crowd == null || this.o.crowd > .3)) { SF.go(this, { k: 'after', runs: 1, bat: !ev.top, lv: 2 }); call(); await st.wait(1.25); if (!ok()) return 0; }
      /* 홈에서 맞이하기: 앞선 주자와 다음 타자가 한 걸음씩 나와 차례로 손뼉을 마주치고, 마지막 사람은 헬멧을 두드린다. O 는 타자가 서는 자리, 자리는 카메라에서 서로 가리지 않게 잡았다 */
      call(); const O = [-.02, .14], SP = [[.62, -1.36, .35, -.76], [-.82, -1.32, -.50, -.74], [-1.75, -.95, -.60, -.10]], mates = [...this.R.filter(Boolean), ...pal].slice(0, 3), c0 = F.C, u0 = this.U[0], tA = 1.1, hit = [tA + .06, tA + .46], F5 = C.five || C.clap, w0 = i => { const t = st.time - tw0; return clamp((t - hit[i] + .24) / .2, 0, 1) * clamp((hit[i] + .24 - t) / .16, 0, 1); }, tw0 = st.time;
      mates.forEach((m, i) => { const [x, y, x1, y1] = SP[i], A = m.a; this.use(m); m.halt(); m.place(x, y, ang(-2.4 - x, 2.6 - y)); A.relax(); A.batFree = true; if (A.bat) A.bat.visible = false; A.joy(1); A.lookAt(B.x, B.y, 1.6, 0); if (i === 1) A.play(C.pump, { fade: 0, loop: true }); else A.play(C.clap, { fade: 0, t: i * .4, loop: true }); A.tick(.05); st.wait(i < 2 ? hit[i] - .52 : tA + .2).then(() => { if (!ok() || !m.on) return; m.go([x1, y1], .42, { dec: .5, then: () => { if (!ok()) return; m.face(O[0], O[1]); if (i > 1) A.play(C.pat, { fade: .14, loop: true }); } }); }); if (i < 2) st.wait(hit[i] - .3).then(() => { if (ok() && m.on) { m.glide(); m.face(O[0], O[1]); A.play(F5, { fade: .12, end: () => ok() && A.play(C.clap, { fade: .2, loop: true }) }); } }); });
      if (c0) { c0.place(4.2, -1.2, ang(-3, 2)); c0.a.pose(S.hipsHand, 0); } if (u0) { /* 구심은 비켜서서 지켜본다 */ u0.a.relax(); u0.a.pose(S.hipsHand, 0, { br: 1 }); u0.place(-3.95, -.72, ang(3.8, .9)); }
      B.halt(); B.a.relax(); B.a.joy(1); B.place(-3.0, 3.2, ang(3, -3.1)); B.go([[-1.2, 1.35], [-.45, .55], O], tA, { ta: .02, dec: .5, then: m => { if (ok()) { m.face(mates[1] ? -.1 : .3, -1.2); m.a.pose(S.stand, .2); } } }); B.tick(.02); B.a.tick(.1);
      if (this.palm) { const h = [mates[0] && this.palm(B, [mates[0]], 'L', () => w0(0)), mates[1] && this.palm(B, [mates[1]], 'R', () => w0(1))].filter(Boolean); B.a.onTick = dt => h.forEach(f => f(dt)); }
      st.cut({ p: [5.4, 5.9, 1.5], t: [-.75, .30, 1.2], h: 1.7, w: this.tall ? 1.2 : 1.6, s: 9 }); st.go({ p: [4.9, 6.2, 1.45], t: [-.25, -.05, 1.2], h: 1.5, w: this.tall ? 1.05 : 1.4, s: 9 }, 2.6, u => u); at(q.now() + tA - .1, () => this.on('run', { id: B.id, all: ev.sc1 })); const slap = this.slaps && st.sp < 2; await st.wait(slap ? 2.2 : 2.6); B.a.onTick = null; if (!ok() || !slap) return 0;
      /* 더그아웃 앞에서 동료들과 손뼉 */ const un = this.slaps(B, !ev.top, { pals: pal, take: 1, keep: 1 }); if (un) { this.unS = un; await st.wait(1.7); } return 0;
    }
    /* 다시 보기: 옆에서 본 느린 스윙과 타구 */
    /* k 0·2 타자 옆 낮은 자리, 1 중견수 뒤 투구 카메라 */
    async replay(ev, qz, sec = 2.6, k = 0) { const cf = k === 1; if (this.unS) { this.unS(); this.unS = null; } const st = this.st, id = ++this.hid, ok = () => id === this.hid && !this.dead, B = this.B, E = evOf(ev.z, ev.b), s = this.L ? 1 : -1; this.busy = true; if (this.F.C) { this.F.C.place(0, -1.62, Math.PI); this.F.C.a.pose(S.catch, 0); } for (const m of [...this.live]) if (m !== B && m !== this.F.C && m !== this.F.P && !m.ump) this.free(m); this.home(true); const q = qz || { c: 'FF', v: 145, x: 0, y: 0 }, pa = this.path(q, [s * .5, 16.9, 1.8]), Tf = this.flyT(q), a = ev.z.ang * DEG, la = E.a * DEG, v = E.v / 3.6, p = pa(1); this.pd = null; if (this.prop) this.prop.visible = false; B.a.batFree = false; B.a.play(C.load, { fade: 0, d: .01 }); B.a.tick(.02); st.sp = 1; st.slow = cf ? .26 : .20; if (k < 2) this.on('replay', { ev, E }); const t0 = cf ? .25 : .17; if (cf) { this.nk = 1; const P = this.F.P, v = this.vPitch(1); if (P) { const c0 = P.a.pitchClip(false); P.place(0, 18.44, ang(0, -18.44)); P.a.play(c0, { fade: 0, t: c0.rel + Tf - t0, end: () => { if (P.on) { P.bake(); P.a.pose(S.ready, .4); } } }); P.a.ball = false; } st.cut(Object.assign(v, { h: v.h * 1.06, w: v.w * 1.06 })); } else st.cut({ p: [s * -5.6, 1.6, 1.25], t: [s * .2, .55, 1.2], h: 1.35, w: 1.25, s: 7 }); this.fly(t => pa(1 - (t0 - Math.min(t, t0)) / Tf), t0, { c: '#fff', o: .6, w: 1.2, k: .12 }).then(() => { if (!ok()) return; st.fx.puff(p[0], p[1], p[2], 1.4); st.shake(.8); this.on('bat', { v: E.v, rp: 1 }); this.fly(t => [p[0] + Math.sin(a) * Math.cos(la) * v * t, p[1] + Math.cos(a) * Math.cos(la) * v * t, p[2] + Math.sin(la) * v * t - G * t * t / 2], 3, { c: '#FFE9A8', o: .8, w: 1.5, k: .2 }); /* 공을 따라 열리되 친 선수는 화면에 남긴다 */ if (!cf) st.go({ p: [s * -6.4, -.3, 1.05], t: [s * -.35, 1.75, 1.85], h: 1.95, w: 1.55, s: 8 }, 1.9); }); st.wait(Math.max(0, t0 - .16)).then(() => { if (ok()) { B.a.play(C.swing, { fade: .02 }); this.aimBat(B, q); } }); await st.wait(t0 + .27); if (ok()) { st.slow = .5; if (sec > 4 && !cf) this.flipBat(s, E, a, ev, ok); await st.wait(Math.max(cf ? .02 : .1, (sec - 2.2) * .5)); } st.slow = 1; this.nk = 0; if (!ok()) return; this.busy = false; this.ball('none'); }

    /* 다시 보기의 끝: 타구를 바라보다 방망이를 던지고 주먹을 쥔다 */
    flipBat(s, E, a, ev, ok) {
      const st = this.st, B = this.B, A = B.a; A.pose(S.admire, .30, { br: .6 }); A.lkW = 0; A.lookAt(Math.sin(a) * 90, Math.cos(a) * 90, 30, .8); st.go({ p: [s * -6.4, .2, 1.15], t: [s * -.10, .75, 1.42], h: 1.42, w: 1.25, s: 7 }, .9);
      st.wait(.34).then(() => { if (!ok()) return; A.play(G3.clip([[0, S.admire], [.14, G3.poseOf(S.admire, { hip: [.10, .90, .02], bg: [.40, .90, .22] })], [.34, S.flip], [.6, S.flip]]), { fade: .1 }); return st.wait(.30); }).then(() => { if (!ok()) return; this.drop(B, [s * .7, 1.2, 4.6], 11); A.play(C.fist, { fade: .22 }); this.on('flip', { ev }); });
    }

    /* 뒤를 받치는 움직임 */
    backup(ev, Q, f) { const F = this.F; for (const k of ['LF', 'CF', 'RF']) { const m = F[k]; if (!m || m === f || m.m) continue; const d = hyp(Q[0] - m.x, Q[1] - m.y); if (Q[1] < 45 && d > 60) continue; const g = Math.min(.42, 13 / d); m.go([lerp(m.x, Q[0], g), lerp(m.y, Q[1] + 5, g)], 2.6, { delay: .3, dec: .4, then: x => { x.a.pose(S.stand, .4); x.face(Q[0], Q[1]); } }); } const c = F.C, p = F.P; if (c && !c.m && ev.k !== 'HR') this.st.wait(.35).then(() => { if (c && !c.m && ev.k) { c.a.relax(); } }); if (p && !p.m) this.st.wait(.75).then(() => { if (this.F.P === p && !p.m) { p.a.pose(S.stand, .42); p.face(Q[0], Q[1]); } }); }
    /* 주자 한 명을 목표 베이스까지 */
    runTo(x, eta, o, ok, delay = 0) { const m = x.man, b = x.to, t = o.P ? eta : Math.max(.6, eta) * (o.thru ? 1.355 : o.turn && b === 1 ? 1.24 : 1); m.a.lkW = 0; if (!o.P && !delay && !m.m && m.a.mode && m.a.mode.k !== 'run') m.bake(true); /* 휘두르며 옮겨 간 몸의 자리에서 출발 */ m.go(o.P || this.route(x.from, b, m, o), t, { delay, ta: o.ta, slide: o.slide, dec: o.slide ? .06 : o.thru ? .25 : .16, dust: q => this.st.fx.dust(q.x, q.y, .05, 16), then: q => { if (!ok()) return; if (x.out) { q.a.pose(o.slide ? S.stand : S.down, .5); return; } if (b === 4) { if (!o.slide) { q.go([[q.x - .8, q.y - 3.5]], .9, { dec: .6, then: r => r.a.play(C.fist, { fade: .2 }) }); } } else if (!o.slide) q.a.pose(S.hipsHand, .35); } }); }

    /* 걸어 나가기(볼넷), 도루, 폭투 */
    async walk(moves, sp, info, run, how) {
      const st = this.st, id = ++this.hid, ok = () => id === this.hid && !this.dead; st.sp = sp; if (this.dirty) this.sync(); this.busy = true; moves = moves.map(m => Object.assign({}, m, { from: m.from == null ? m.to - 1 : m.from })); const F = this.F, get = m => m.from === 0 ? this.B : this.R.find(x => x && x.id === m.id);
      if (!run) { const B = this.B; if (moves.some(m => m.from === 0)) { this.drop(B, [this.L ? 1.5 : -1.5, -1.6, 1.4], 4); B.a.pose(S.stand, .2); { const b = this.B; st.cut({ p: [9.6, 6.2, 1.7], t: [b.x + .4, b.y + .5, 1.12], h: 1.75, w: 1.5, s: 12 }); } } for (const m of moves) { const q = get(m); if (q) q.go(this.route(m.from, m.to, q, {}), 5.6, { delay: m.from === 0 ? .25 : 0, dec: .2, then: x => x.a.pose(S.hipsHand, .3) }); } const p = F.P; if (p) { p.a.pose(S.hipsHand, .4); } if (F.C) { F.C.a.relax(); F.C.a.pose(S.catchUp, .4); } if (this.B) st.follow(() => { const b = this.B; return { p: [9.6 + b.x * .25, 6.2 + b.y * .1, 1.7], t: [b.x + .3, b.y + .3, 1.12], h: 1.6, w: 1.4, s: 12 }; }, 4, false); await st.wait(1.7); this.busy = false; return; }
      /* 도루: 투구 동작과 함께 출발한다 */
      const e = moves[0], r = get(e), P = F.P, c = F.C; if (!r || !P || !c) { this.busy = false; return; } const b = e.to, cl = P.a.pitchClip(1); this.ready(.1); const wide = { 2: { p: [-9, -26, 11], t: [7.5, 25, .8], h: 9.2, w: 9.6, s: 40 }, 3: { p: [10, -24, 11], t: [-8, 25, .8], h: 9, w: 9.4, s: 40 }, 4: { p: [9, -14, 7], t: [-7, 9, .8], h: 7, w: 7, s: 30 } }[b]; if (moves.length > 1) Object.assign(wide, { p: [3, -30, 13], t: [.5, 26, .8], h: 11.5, w: 15 }); /* 두 주자가 다 보이게 */ st.cut(wide); await st.wait(.4); if (!ok()) return; P.a.play(cl, { fade: .1, end: () => { if (ok()) { P.bake(); P.a.pose(S.ready, .2); } } }); this.hold(P, 't'); this.on('go', e); const tr = 3.18; r.go(this.route(e.from, b, r, { slide: 1 }), tr, { delay: .16, slide: 1, dec: .05, dust: q => st.fx.dust(q.x, q.y, .05, 18) }); for (const m of moves.slice(1)) { const q = get(m); if (q) q.go(this.route(m.from, m.to, q, {}), tr + .3, { delay: .24, dec: .18, then: x => { if (ok()) x.a.pose(S.hipsHand, .35); } }); } const rc = b === 4 ? c : b === 3 ? F['3B'] : this.L ? F.SS : F['2B']; if (b !== 4) this.cover(rc, b, 1.9, [0, 0], { delay: .25 }); await st.wait(cl.rel); if (!ok()) return; const q = { c: 'FF', v: 143, x: .5, y: .5 }, pa = this.path(q, P.hand(P.a.thr)), Tf = this.flyT(q); this.mitt(c, q, Tf); await this.fly(t => pa(t / Tf), Tf * 1.07, { o: .4 }); if (!ok()) return; this.hold(c, 'g'); this.on('mitt', q); c.a.relax(); if (b === 4) { await st.wait(Math.max(0, tr + .16 - cl.rel - Tf)); if (!ok()) return; this.call(4, e.out, ok); await st.wait(1); this.busy = false; return; }
      c.a.pose(S.catchUp, .18); const gone = cl.rel + Tf * 1.07, need = .16 + tr + (e.out ? -.16 : .20), di = hyp(c.x - rc.x, c.y - rc.y), rel = .60, v = di / Math.max(.6, need - gone - rel); st.wait(rel * .9).then(() => ok() && st.go(Object.assign(this.vBase(b), { h: 3.4, w: 3.2 }), .9)); await this.toss(c, rc, rel, v, { arc: .75 }, ok); if (!ok()) return; rc.a.pose(S.scoop, .12); await st.wait(e.out ? .16 : .02); if (!ok()) return; this.call(b, e.out, ok); await st.wait(1.05); this.busy = false;
    }
    /* 삼진 뒤 */
    async after(k, sp, big) { const st = this.st, h = this.hid, ok = () => h === this.hid && !this.dead; if (st.sp > 2) { await st.wait(.3); return; } const B = this.B, P = this.F.P; if (k === 'K' && B && !big && G3.track && Math.random() < .36) { /* 고개를 떨구고 더그아웃으로 */ const d = (st.park && st.park.k.hs || 1) * (this.s.top !== false ? -1 : 1); await st.wait(.12); if (!ok()) return; B.halt(); B.a.relax().calm(); B.a.batFree = false; B.place(d * 1.5, -.5, ang(d * 6, -1.6)); B.go([d * 9, -2.6], 5.4, { ta: .02, run: { carry: 1 } }); B.a.lookAt(d * 8, -2.4, .3, .7); B.tick(.05); G3.track(this, B, { p: [d * 13, 27, 2.3], h: .98, h1: .86, w: .92, wt: .8, nr: 15, kf: 3.4, dx: d * .1 }); await st.wait(1.25); if (ok()) B.a.lkW = 0; return; }
      if (k === 'K' && P) { P.a.pose(S.stand, .5); await st.wait(.1); if (!ok()) return; P.bake(true); P.a.pose(S.stand, 0); /* 얼굴이 위쪽 글자에 가리지 않게 내려 잡는다 */ st.cut(Object.assign(this.vMan(P, 5.4, .88, .35, 1.75), { oy: .10 })); P.a.joy(big ? 1 : .4); P.a.fc[2] = 0; P.a.play(big ? C.pump : C.fist, { fade: .2, end: () => ok() && P.a.pose(S.stand, .3) }); await st.wait(big ? 1.45 : .95); void B; } }

    /* 2D 화면과 맞추기 위한 함수들: 글자는 화면 쪽(HTML)이 띄운다 */
    async catchBall() { } say() { } clear() { }
    async anim(ms, f) { f(1); await this.st.wait(ms / 1000); }
    async flash(t, c, sp = 1, hold = 460) { this.on('flash', { t, c, ms: (hold + 350) / sp }); await this.st.wait((hold + 350) / 1000); }
    party(tm) { this.st.fx.confetti(tm, 0, 26, 34, 220); for (let i = 0; i < 8; i++) this.st.wait(.2 + i * .4).then(() => { if (!this.dead) { this.st.fx.boom((Math.random() - .5) * 100, 130, 34 + Math.random() * 18, [tm.c, '#FFD45A', '#FFFFFF'][i % 3]); this.on('boom'); } }); }
    /* 경기 끝: 수비로 이기면 모두 마운드로 달려와 투수를 둘러싼다 */
    async win(top) {
      const st = this.st, tm = FC.TEAMS[top ? this.o.home : this.o.away]; if (this.dirty) this.sync(); const id = ++this.hid, ok = () => id === this.hid && !this.dead, F = this.F, P = F.P; if (!P) return; this.busy = true; st.slow = 1; this.ball('none'); if (this.prop) this.prop.visible = false; this.pd = null;
      const X = [.2, 16.4], u = [-.50, -.866], n = [-u[1], u[0]], M = ['C', '1B', '2B', 'SS', '3B', 'RF', 'CF', 'LF'].map(k => F[k]).filter(Boolean), N = M.length, ring = this.ring(X, u, N), cam = this.round(X, u), tall = this.tall, side = m => { const x = m.x - X[0], y = m.y - X[1]; return Math.atan2(-(x * n[0] + y * n[1]), -(x * u[0] + y * u[1])); }; this.mb = { X }; for (const q in this.U) this.U[q].off = true; for (const m of [this.B, ...this.R]) if (m) this.free(m); this.B = null; this.R = [];
      P.halt(); P.a.relax(); P.place(X[0], X[1], ang(u[0], u[1])); P.a.joy(1); P.a.play(C.fist, { fade: 0, end: () => ok() && P.a.play(C.hop, { fade: .15, loop: true }) });
      M.sort((a, b) => side(a) - side(b)).forEach((m, i) => { m.halt(); m.a.relax(); m.a.lkW = 0; m.a.joy(1); const d = hyp(m.x - X[0], m.y - X[1]), D = m === F.C ? 11 : 8.5 + (i % 3) * 1.6, e = ring(i); if (d > D) m.place(X[0] + (m.x - X[0]) * D / d, X[1] + (m.y - X[1]) * D / d); m.tr = m.ry = ang(e[0] - m.x, e[1] - m.y); m.a.pose(S.stand, 0); m.go(e, 1.75 + (i % 3) * .16, { delay: .15, ta: .12, dec: .12, run: { arm: i % 2 }, then: () => { if (ok()) this.glad(m, X, i); } }); });
      st.cut(cam(4.9, .12, 1.45, tall ? 1.75 : 1.3, tall ? 1.72 : 1.5)); st.go(cam(5.3, .02, 1.35, tall ? 1.85 : 1.4, tall ? 1.7 : 1.48), 1.8, q => q); await st.wait(1.85); if (!ok()) return; st.shake(.4); st.fx.confetti(tm, X[0], X[1], 2.8, 70, 2.8, 5); st.cut(cam(5.0, -.46, 1.2, tall ? 1.85 : 1.35, tall ? 1.66 : 1.42)); st.go(cam(4.7, .44, 1.35, tall ? 1.75 : 1.28, tall ? 1.6 : 1.4), 6, q => q);
    }
    /* 우승: 우승컵을 들어 올린다. L: 선수들(맨 앞이 컵을 드는 선수) */
    async cup(L, home = true) {
      const st = this.st, id = ++this.hid, ok = () => id === this.hid && !this.dead, tm = FC.TEAMS[home ? this.o.home : this.o.away], tall = () => st.W < st.H * .9; this.busy = true; this.ball('none'); const M = L.slice(0, st.q > 0 ? 10 : 7).map(p => this.man(p, 'dug', home)); await Promise.race([Promise.all(M.map(m => m.a.up)), new Promise(r => setTimeout(r, 9000))]); if (!ok()) return;
      for (const m of [...this.live]) this.free(m); const X = [0, 9.4], SL = [[0, 0], [-.66, .20], [.68, .24], [-1.30, .46], [1.33, .42], [-.36, .86], [.40, .90], [-1.86, .92], [1.88, .86], [1.00, 1.16]] /* 어깨가 닿게 붙어 선다 */, A = [C.hop, C.pump, C.hop, C.pump]; if (!this.cm) { this.cm = trophy(tm); st.sc.add(this.cm); } this.cb = M[0];
      M.forEach((m, i) => { this.use(m); const [x, y] = SL[i]; m.halt(); m.place(X[0] + x, X[1] + y); m.ry = m.tr = ang(-x * .34, -1) + (i ? x * .05 : 0); m.a.batFree = true; m.a.relax(); m.a.lkW = 0; m.a.joy(1); if (i) m.a.play(A[i % 4], { fade: 0, t: i * .31 % .72, loop: true }); else { m.a.hs2 = ['ball', 'ball']; m.a.play(C.lift, { fade: 0, end: () => { if (ok()) m.a.play(C.lifted, { fade: .05, loop: true }); } }); } });
      const t0 = st.time, v = () => { const t = st.time - t0, a = -.30 + Math.sin(t * .24) * .44, k = Math.min(1, t / 5), T = tall(), d = T ? 6.6 : 6.0 - k * .5; return { p: [X[0] + Math.sin(a) * d, X[1] + .8 - Math.cos(a) * d, 1.15], t: [X[0], X[1] + .8, T ? 1.5 : 1.5], h: T ? 2.35 : 1.62 - k * .1, w: T ? 1.5 : 2.2, s: 9, oy: this.cy || 0, ap: .8, nt: 1 }; }; st.cut(v()); st.follow(v, 6, false); this.on('cup', {});
      await st.wait(1.2); let n = 0; while (ok()) { st.fx.confetti(tm, X[0], X[1] + 1, 3.4, 70, 3.4, 5); if (n % 2 === 0) { st.park.flash('우승', tm.c); st.park.roar(home ? 1 : 0, 1, 6); } for (let i = 0; i < 3; i++) st.wait(.2 + i * .6).then(() => { if (ok()) { st.fx.boom((Math.random() - .5) * 90, 128, 26 + Math.random() * 22, [tm.c, '#FFD45A', '#FFFFFF'][i]); this.on('boom', { n }); } }); n++; await st.wait(2.2); }
    }
    cupTick() { const m = this.cb, c = this.cm; if (!m || !m.on) return; const a = m.hand('L'), b = m.hand('R'), q = Math.atan2(b[0] - a[0], -(b[1] - a[1])); c.position.set((a[0] + b[0]) / 2, (a[2] + b[2]) / 2 - .045, -(a[1] + b[1]) / 2); c.rotation.set(0, q + Math.PI / 2, clamp((a[2] - b[2]) * 2, -.3, .3)); }
    /* 모여서 기뻐하기에 쓰는 것들. X: 가운데, u: 가운데에서 카메라 쪽, N: 둘러설 사람 수 */
    ring(X, u, N) { return i => { const a = (i - (N - 1) / 2) / Math.max(1, N - 1) * 4.3, r = [.78, 1.22, .56, 1.34][i % 4] /* 어깨가 닿게 엉겨 붙는다 */, c = Math.cos(a) * r, q = Math.sin(a) * r; return [X[0] - u[0] * c + u[1] * q, X[1] - u[1] * c - u[0] * q]; }; }
    glad(m, X, i) { /* 가장 가까운 두 사람은 끌어안고, 나머지는 두드리고 뛰고 손뼉을 친다. 옆 사람과 같은 동작이 겹치지 않는다 */ const c = [C.pat, C.hop, C.hug || C.pat, C.pump, C.pat, C.clap || C.pump, C.hug || C.pat, C.hop][i % 8]; m.tr = ang(X[0] - m.x, X[1] - m.y); m.a.play(c, { fade: .12, t: i * .23 % c.d, loop: true }); }
    round(X, u) { return (d, a, z, h, up) => { const c = Math.cos(a), q = Math.sin(a), vx = u[0] * c - u[1] * q, vy = u[1] * c + u[0] * q; return { p: [X[0] + vx * d, X[1] + vy * d, z], t: [X[0], X[1], up], h, w: h * .92, s: 10, nt: 1 }; }; }
    /* 끝내기: 더그아웃에서 동료들이 달려 나와 타자를 둘러싼다. pals: 달려 나올 선수들. mob 의 re: 다시 보기를 보고 돌아온 때라, 이미 엉겨 붙어 있는 모습에서 시작한다 */
    pals(L, home) { let i = 0; const f = () => { if (this.dead || i >= L.length) return; const p = L[i++]; if (p && p.id && !this.men.has(`${p.id}:dug:${home ? 1 : 0}`)) { this.man(p, 'dug', home); this.st.wait(.12).then(f); } else f(); }; f(); }
    async mob(ev, L = [], re = 0) {
      const st = this.st, B = this.B; if (!B || this.dead || st.sp > 2) return; const id = ++this.hid, ok = () => id === this.hid && !this.dead, home = !ev.top, hr = ev.k === 'HR', k = st.park && st.park.k, hs = ((k && k.hs) || 1) * (home ? 1 : -1), tm = FC.TEAMS[home ? this.o.home : this.o.away], X = hr ? [0, .4] : [11.0, 28.9], A = hr ? [-6.4, 7.0] : [17.6, 21.9], u = (l => [(X[0] - A[0]) / l, (X[1] - A[1]) / l])(hyp(X[0] - A[0], X[1] - A[1])), n = [-u[1], u[0]]; void hs;
      this.busy = true; this.mb = { X }; this.ball('none'); st.slow = 1; if (this.prop) this.prop.visible = false; this.pd = null;
      /* 진 팀은 고개를 숙이고 걸어 나간다 */
      for (const q in this.F) { const m = this.F[q]; m.halt(); m.a.relax(); if (hyp(m.x - X[0], m.y - X[1]) < 9 || hyp(m.x - A[0], m.y - A[1]) < 6) { this.free(m); continue; } m.a.pose(S.down, .4); st.wait(.6 + Math.random()).then(() => ok() && m.go([lerp(m.x, -hs * 17, .22), lerp(m.y, 6, .22)], 9, { dec: .1, then: x => x.a.pose(S.down, .4) })); } for (const q in this.U) if (hyp(this.U[q].x - X[0], this.U[q].y - X[1]) < 7) this.U[q].off = true;
      const on = this.R.filter(m => m && m !== B), M = [...on, ...L.filter(p => p && p.id && p.id !== B.id && !on.some(m => m.id === p.id)).map(p => this.man(p, 'dug', home))].filter((m, i, a) => a.indexOf(m) === i).slice(0, st.q > 1 ? 8 : st.q > 0 ? 6 : 5), N = M.length, bare = m => { m.a.batFree = true; if (m.a.bat) m.a.bat.visible = false; m.a.relax(); m.a.lkW = 0; m.a.joy(1); };
      const ring = this.ring(X, u, N), jump = (m, i) => { if (ok()) this.glad(m, X, i); }, tall = this.tall, cam = this.round(X, u), wide = cam(7.0, .12, 1.5, tall ? 2.9 : 2.1, tall ? 2.1 : 1.8); B.halt(); bare(B);
      if (re) { B.place(X[0], X[1], ang(u[0], u[1])); B.a.play(C.pump, { fade: 0, loop: true }); M.forEach((m, i) => { const e = ring(i); this.use(m); m.halt(); bare(m); m.place(e[0], e[1], ang(X[0] - e[0], X[1] - e[1])); jump(m, i); }); st.cut(cam(5.4, .42, 1.25, tall ? 2.0 : 1.6, tall ? 1.7 : 1.42)); st.go(cam(5.0, .16, 1.2, tall ? 1.9 : 1.5, tall ? 1.6 : 1.38), 2.6, q => q); this.mb.w = wide; return; }
      B.place(A[0], A[1], ang(u[0], u[1]));
      M.forEach((m, i) => {
        this.use(m); m.halt(); bare(m); const e = ring(i), g = i / Math.max(1, N - 1) - .5;
        if (hr) { m.place(X[0] + (e[0] - X[0]) * 2 - u[0] * .4, X[1] + (e[1] - X[1]) * 2 - u[1] * .4); m.tr = m.ry = ang(A[0] - m.x, A[1] - m.y); m.a.play(C.hop, { fade: 0, t: i * .27 % .84, loop: true }); st.wait(1.2 + i * .03).then(() => { if (ok()) m.go(e, .5, { ta: .2, dec: .3, run: { arm: 1 }, then: () => jump(m, i) }); }); }
        else { const q = 3.0 + (i * 7 % 5) * .75; m.place(A[0] - u[0] * q - n[0] * g * 6.4, A[1] - u[1] * q - n[1] * g * 6.4); m.tr = m.ry = ang(e[0] - m.x, e[1] - m.y); m.go(e, 1.85 + (i % 3) * .14, { ta: .05, dec: .1, run: { arm: i % 2 }, then: () => jump(m, i) }); }
      });
      B.go(X, hr ? 1.55 : 1.7, { ta: .06, dec: .35, run: { arm: 1 }, then: () => { if (ok()) { B.tr = ang(u[0], u[1]); B.a.play(C.hop, { fade: .15, loop: true }); st.wait(1.5).then(() => { if (ok()) B.a.play(C.pump, { fade: .2, loop: true }); }); } } }); this.on('mob', { ev });
      if (hr) { st.cut(cam(5.4, .30, 1.3, tall ? 2.0 : 1.75, tall ? 1.7 : 1.45)); st.go(cam(5.0, .12, 1.2, tall ? 1.8 : 1.5, tall ? 1.55 : 1.35), 1.7, q => q); }
      else { const v = () => ({ p: [B.x + u[0] * 5 + n[0] * .5, B.y + u[1] * 5 + n[1] * .5, 1.15], t: [B.x, B.y, tall ? 1.55 : 1.35], h: tall ? 1.75 : 1.4, w: tall ? 1.35 : 1.4, s: 9, nt: 1 }); st.cut(v()); st.follow(v, 9, false); }
      for (let i = 0; i < 6; i++) st.wait(.3 + i * .5).then(() => { if (ok()) { st.fx.boom(X[0] - u[0] * 60 + (Math.random() - .5) * 60, X[1] - u[1] * 60 - 30, 34 + Math.random() * 14, [tm.c, '#FFD45A', '#FFFFFF'][i % 3]); this.on('boom'); } });
      await st.wait(1.75); if (!ok()) return; st.shake(.5); st.fx.confetti(tm, X[0], X[1], 2.8, 80, 2.6, 5);
      /* 물세례: 뒤에 선 두 사람이 정수리 뒤로 뿌린다(얼굴을 가리지 않게) */
      const wet = [M[N >> 1], M[(N >> 1) - 1]].filter(Boolean), pour = i => { if (!ok() || i > 40 || !wet.length) return; const m = wet[i % wet.length], sc = B.a.sc || 1, H = [X[0] - u[0] * .13, X[1] - u[1] * .13, 1.88 * sc], r = k => (Math.random() - .5) * k, c = [.88, .95, 1]; for (let j = 0; j < 4; j++) { const t = .30 + Math.random() * .08, x = m.x + r(.1), y = m.y + r(.1), z = 2.05 + r(.1); st.fx.add(0, { x, y, z, vx: (H[0] + r(.16) - x) / t, vy: (H[1] + r(.16) - y) / t, vz: (H[2] - z) / t + 4.9 * t, g: -9.8, d: .02, l: t, s: .035, s1: .05, c, a: .8 }); } if (i > 5) for (let j = 0; j < 3; j++) { const a = Math.random() * 3.6 - 1.8, v = .7 + Math.random() * 1.1; st.fx.add(0, { x: H[0], y: H[1], z: H[2] + .04, vx: -(u[0] * Math.cos(a) + n[0] * Math.sin(a)) * v, vy: -(u[1] * Math.cos(a) + n[1] * Math.sin(a)) * v, vz: .8 + Math.random() * 1.4, g: -9.8, d: .3, l: .42, s: .022, s1: .03, c, a: .8 }); } st.wait(.05).then(() => pour(i + 1)); }; st.wait(.35).then(() => pour(0));
      st.cut(cam(4.6, -.50, .95, tall ? 1.72 : 1.24, tall ? 1.5 : 1.22)); st.go(cam(4.3, .42, 1.1, tall ? 1.6 : 1.14, tall ? 1.42 : 1.2), 3.4, q => q); await st.wait(3.2); if (ok()) this.mb.w = wide;
    }
    /* 끝난 화면에 글자가 얹힐 때: 뒤로 물러나 모두 보이게 한다 */
    mobOut() { if (!this.mb || !this.mb.w) return false; this.st.go(this.mb.w, 1.6); return true; }
    /* 타구 연출로 이어지지 않은 채 끝났을 때 */
    unsoft() { if (this.soft) { this.soft.off(); this.soft = null; this.st.slow = 1; } }
    idle() { const st = this.st; this.tint = null; this.unsoft(); if (!this.busy) st.follow(dt => { this.ia = (this.ia || 0) + dt * .05; const a = Math.sin(this.ia) * .55; return { p: [Math.sin(a) * 42, 20 - Math.cos(a) * 46, 17.5], t: [0, 32, 1.5], h: 13, w: 14, s: 50, mv: 1 }; }, 2, true); }
  }
  const _q = new T.Quaternion(), _m = new T.Matrix4(), dy1 = Q => Q[0] > 0 ? 1 : -1, z2 = ev => ev.z.ang || 0, sp1 = st => st.sp <= 2;
  Object.assign(G3, { Show, Man, POS, BASE, evOf });
})(typeof window !== 'undefined' ? window : globalThis);

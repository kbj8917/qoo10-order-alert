/* 타석 안의 공 하나하나: 선수 모드에서 직접 치고 던질 때 쓴다.
   볼카운트별 존 비율과 스윙 비율은 2023~2026 시즌 투구 자료에서 계산했다.
   좌표: 스트라이크존 기준 -1~1, x 는 포수가 보는 왼쪽(-)·오른쪽(+), y 는 낮음(-)·높음(+) */
(function (root) {
  'use strict';
  const FC = root.FC, { clamp, logit, sig, r2 } = FC;
  const AB = FC.AB = {};
  const CT = AB.CT = { '00': [.468, .268], '01': [.394, .453], '02': [.269, .496], '10': [.498, .401], '11': [.458, .525], '12': [.347, .596], '20': [.523, .344], '21': [.507, .560], '22': [.427, .676], '30': [.524, .036], '31': [.534, .473], '32': [.490, .710] };
  const ZIN = logit(.653), ZOUT = logit(.292), SW = {};
  for (const k in CT) { const [z, s] = CT[k]; let lo = -4, hi = 4; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (z * sig(ZIN + m) + (1 - z) * sig(ZOUT + m) < s) lo = m; else hi = m; } SW[k] = lo; }
  const FB = c => c === 'FF' || c === 'SI' || c === 'FC';
  AB.fb = FB;
  AB.inz = q => Math.abs(q.x) <= 1.04 && Math.abs(q.y) <= 1.04;

  /* 타자가 강한 코스와 약한 코스. 아홉 칸(위에서 아래로, 포수가 보는 왼쪽에서 오른쪽으로) -1~1, 평균 0.
     실제 투구 자료가 충분한 선수는 그 값을 쓰고, 나머지는 능력치와 선수 번호로 정한다 */
  const HZ = new Map(), REAL = b => FC.Tr && FC.Tr.raw(b.id);
  AB.hot = (b, side) => {
    const k = b.id + side; let z = HZ.get(k); if (z) return z; const w = REAL(b); if (w && w.hot[side]) { HZ.set(k, w.hot[side]); return w.hot[side]; } const h = i => FC.hash(k + 'z' + i) % 1000 / 1000 - .5, o = side === 'R' ? 1 : -1, pull = (b.a.pow - b.a.con) * .035, low = h('l') * .9; z = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = (c - 1) * o; z.push((r === 1 && c === 1 ? .55 : r === 1 || c === 1 ? .12 : -.22) - x * (pull + h('p') * .5) + (r - 1) * low + h(r * 3 + c) * .75); }
    const m = z.reduce((a, v) => a + v, 0) / 9; z = z.map(v => clamp(r2(v - m), -1, 1)); if (HZ.size > 400) HZ.clear(); HZ.set(k, z); return z;
  };
  const hz = (s, q) => AB.inz(q) ? s.hot[clamp(Math.floor((1 - q.y) * 1.5), 0, 2) * 3 + clamp(Math.floor((q.x + 1) * 1.5), 0, 2)] : 0;

  /* 타석 시작. out: 타자 바깥쪽 방향 */
  AB.begin = g => {
    const b = g.batter, p = g.pitcher, c = g.ctx(b, p), st = g.fld.pst;
    return { g, b, p, c, side: c.side, out: c.side === 'R' ? 1 : -1, B: 0, S: 0, seq: [], np0: st.np, lim: st.lim, hot: AB.hot(b, c.side), kL: logit(c.k) - logit(.1944), bL: logit(c.bb) - logit(.0935), last: null };
  };
  const tired = s => Math.max(0, (s.np0 + s.seq.length) / s.lim - .8) * 6;

  /* ---------- 상대 투수의 공 ---------- */
  AB.pitch = (s, adj = 0) => {
    const r = s.g.r, p = s.p, c = FC.Tx.pickPitch(p, s.B, s.S, r), d = p.rep[c] || [0, p.a.vel, 10], fb = FB(c), o = s.out, q = { c, v: Math.round(d[1] + r.g(0, 1.2) - tired(s)) };
    if (r.next() < s.c.hb / 3.8) { q.x = -o * r.f(2.3, 2.6); q.y = r.f(-.7, 1); q.hbp = 1; return q; }
    if (r.next() < clamp(CT[s.B + '' + s.S][0] - s.bL * .11 + adj, .12, .9)) {
      if (r.next() < clamp(.52 + (p.a.ctl - 10) * .03, .2, .85)) { q.x = (r.p(.66) ? o : -o) * r.f(.55, .98); q.y = fb ? r.f(-.7, .96) : r.f(-.98, .5); if (r.p(.35)) { q.y = fb && r.p(.6) ? r.f(.6, .98) : r.f(-.98, -.6); q.x = r.f(-.8, .8); } }
      else { q.x = r.f(-.62, .62); q.y = r.f(-.62, .62); }
    } else {
      const f = clamp(1.1 + Math.abs(r.g(0, .42)), 1.1, 2.15), t = r.next();
      if (!fb && t < .62) { q.y = -f; q.x = o * r.f(-.4, 1.25); } else if (fb && t < .34) { q.y = f; q.x = r.f(-.95, .95); } else if (t < .84) { q.x = o * f; q.y = r.f(-1.1, .7); } else { q.x = -o * Math.min(f, 1.6); q.y = r.f(-.8, .9); }
    }
    return q;
  };
  /* 방망이를 내지 않았을 때 */
  AB.take = q => q.hbp ? 'H' : AB.inz(q) ? 'L' : 'B';

  /* ---------- 직접 치기 ---------- */
  /* e: 빗나간 정도(0 정확, 1 이상 헛스윙) */
  const judge = (s, q, e, dir, md) => {
    const r = s.g.r, u = e / .62; q.e = e;
    if (e > 1) return 'S';
    if (r.next() < (u > 1 ? .8 : .1 + .12 * u)) return 'F';
    q.q = clamp((u > 1 ? -.85 : 1.05 - 1.8 * u * u) - (AB.inz(q) ? 0 : .22) + hz(s, q) * .08, -1, 1); q.pf = u < .36 ? 1 : 0; q.dir = clamp(dir, -1, 1);
    if (md === 'p') q.hm = 1.55; else if (md === 'c') { q.hm = .55; q.ha = .05; }
    return 'X';
  };
  AB.MD = { n: ['보통 스윙', 1], p: ['크게 휘두르기', .84], c: ['짧게 맞히기', 1.2] };
  AB.LV = [['쉬움', 1.22], ['보통', 1], ['어려움', .8]];
  AB.win = (s, u) => { const k = AB.MD[u.md || 'n'][1] * AB.LV[u.lv == null ? 1 : u.lv][1] * Math.exp(-s.kL * .42); return { W: 92 * k, R: .7 * k * (u.touch ? 1.2 : 1) }; };
  /* u: {dt: 타이밍 차이(ms, - 빠름 + 늦음), dl: 위치 차이(존 반폭 단위), md, lv, touch} */
  AB.swing = (s, q, u) => {
    const w = AB.win(s, u); let e = Math.hypot(u.dt / w.W, u.dl / w.R); if (!AB.inz(q)) e = e * 1.1 + .06;
    return judge(s, q, e, u.dt / w.W * 1.5, u.md);
  };
  /* 노림수: t 'fb' 빠른 공, 'br' 변화구, 'zn' 존에 오면, 'take' 지켜보기 */
  AB.guess = (s, q, u) => {
    const r = s.g.r, inz = AB.inz(q), fb = FB(q.c), hit = u.t === 'fb' ? fb : u.t === 'br' ? !fb : null, far = Math.max(0, Math.max(Math.abs(q.x), Math.abs(q.y)) - 1.04);
    if (u.t === 'take' || q.hbp) return AB.take(q);
    const two = s.S === 2, base = inz ? (hit === null ? .8 : hit ? .95 : two ? .78 : .34) : sig(-.35 + (hit ? .4 : -.3) + (two ? .5 : 0) - far * 2.6 + s.bL * -.5);
    if (r.next() >= base) return AB.take(q);
    const sd = hit === null ? .6 : hit ? .47 : .78, m = AB.MD[u.md || 'n'][1] * Math.exp(-s.kL * .42), a = r.g(0, sd) / m, b = r.g(0, sd) / m;
    let e = Math.hypot(a, b); if (!inz) e = e * 1.15 + .1;
    return judge(s, q, e, a * 1.5, u.md);
  };

  /* ---------- 직접 던지기 ---------- */
  /* t: {c: 구종, x, y: 노린 곳, err: 손에서 놓는 타이밍(-1 이름 ~ +1 늦음)} */
  AB.spread = s => clamp(.5 - (s.p.a.ctl - 10) * .028 + tired(s) * .035, .2, .95);
  AB.release = (s, t) => {
    const r = s.g.r, d = s.p.rep[t.c] || [0, s.p.a.vel, 10], a = Math.abs(t.err), sd = AB.spread(s) * (.66 + a * 1.4), ql = clamp(1 - a * 1.1, 0, 1);
    const q = { c: t.c, v: Math.round(d[1] + (ql - .6) * 3 + r.g(0, .8) - tired(s)), x: clamp(t.x + r.g(0, sd), -2.7, 2.7), y: clamp(t.y + r.g(0, sd) - t.err * .45, -2.4, 2.4), ql };
    if (-q.x * s.out > 2.02 && Math.abs(q.y) < 1.9 && r.p(.62)) q.hbp = 1;
    return q;
  };
  /* 컴퓨터 타자의 반응 */
  AB.batAI = (s, q) => {
    if (q.hbp) return 'H';
    const r = s.g.r, cn = s.B + '' + s.S, inz = AB.inz(q), dx = Math.max(Math.abs(q.x), Math.abs(q.y)), far = Math.max(0, dx - 1.04), fb = FB(q.c), pr = s.last, ql = q.ql == null ? .6 : q.ql;
    const dv = pr ? Math.abs(pr.v - q.v) : 0, same = pr && pr.c === q.c && Math.hypot(pr.x - q.x, pr.y - q.y) < .55;
    const zr = s.zr == null ? 0 : clamp(s.zr - .5, -.1, .3), ls = inz ? ZIN + SW[cn] + (dx < .55 ? .3 : -.12) + zr * 2.4 : ZOUT + SW[cn] + 1.05 - far * 2.75 - s.bL * .5 + (!fb && q.y < -1 ? .2 : 0);
    if (r.next() >= sig(ls)) return inz ? 'L' : 'B';
    const rp = (s.p.rep[q.c] || [0, 0, 10])[2], w = sig(logit(inz ? .128 : .378) - .42 + s.kL * .8 + (rp - (s.p.a.stf + s.p.a.brk) / 2) * .035 + (ql - .6) * .85 + (dv >= 12 ? .26 : 0) - (same ? .34 : 0) + (dx > .75 ? .16 : -.16) + (fb && q.y > .6 ? .15 : 0) - hz(s, q) * .30);
    const x = r.next(); if (x < w) return 'S'; if (x < w + (1 - w) * (inz ? .46 : .56)) return 'F';
    q.q = clamp(r.g(.05 + (dx < .45 ? .34 : dx > .75 ? -.2 : 0) - (inz ? 0 : .3) - (ql - .6) * .35 + (same ? .1 : 0) - (dv >= 12 ? .06 : 0) + hz(s, q) * .17, .42), -1, 1);
    q.dir = clamp(r.g(q.x * s.out * .35 + (fb ? .12 : -.2), .5), -1, 1);
    return 'X';
  };

  /* ---------- 카운트 진행. 타석이 끝나면 엔진에 넘길 결과를 돌려준다 ---------- */
  AB.push = (s, q, r) => {
    if (r === 'B') s.B++; else if (r === 'L' || r === 'S') s.S++; else if (r === 'F') s.S = Math.min(2, s.S + 1);
    s.seq.push({ c: q.c, v: q.v, x: r2(q.x), y: r2(q.y), r, b: Math.min(4, s.B), s: Math.min(3, s.S) }); s.last = q;
    const np = s.seq.length;
    if (s.S >= 3) return { k: 'K', look: r === 'L', np };
    if (s.B >= 4) return { k: 'BB', np };
    if (r === 'H') return { k: 'HBP', np };
    if (r !== 'X') return null;
    const z = s.g.contact(Object.assign({}, s.c, { q: q.q || 0, dir: q.dir || 0, hr: s.c.hr * (q.hm || 1), hit: s.c.hit + (q.ha || 0) })); z.np = np; return z;
  };
  /* 남은 공을 자동으로 마무리 */
  AB.rest = s => { for (let i = 0; i < 40; i++) { const q = AB.pitch(s), z = AB.push(s, q, AB.batAI(s, q)); if (z) return z; } return { k: 'O', bt: 'G', ang: 0, f: 'P', dist: 14, np: s.seq.length }; };
})(typeof window !== 'undefined' ? window : globalThis);

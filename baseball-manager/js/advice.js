/* 작전별 예상 결과와 코치 의견. 경기 엔진과 같은 확률식을 써서 한 타석의 결과를 모두 펼쳐 계산한다 */
(function (root) {
  'use strict';
  const FC = root.FC, { clamp, josa } = FC, Rt = FC.Rt, sig = x => 1 / (1 + Math.exp(-x)), logit = p => Math.log(p / (1 - p));
  const Adv = FC.Adv = {};
  /* 주자·아웃별 이닝 기대 득점. 주자는 1루 1, 2루 2, 3루 4 를 더한 값 */
  const RE = Adv.RE = [[.53, .28, .11], [.93, .56, .24], [1.17, .72, .34], [1.55, .98, .46], [1.40, 1.0, .38], [1.85, 1.22, .52], [2.05, 1.43, .61], [2.4, 1.62, .79]];
  /* 공격하는 팀의 승리 확률. add 더 낸 점수, b 주자, o 아웃 */
  const wp = Adv.wp = (g, add, b, o) => {
    let i = g.inn, top = g.top, a = g.a.r + (top ? add : 0), h = g.h.r + (top ? 0 : add); const me = p => g.top ? 1 - p : p;
    if (!top && i >= 9 && h > a) return 1;
    if (o >= 3) { if (top) { if (i >= 9 && h > a) return me(1); top = false; } else { if (i >= 9 && h !== a) return h > a ? 1 : 0; if (i >= g.max) return .5; top = true; i++; } b = 0; o = 0; }
    const d = h - a + (top ? RE[0][0] - RE[b][o] : RE[b][o]), left = Math.max(0, 9 - i) + (top ? 1 : .5) * (1 - o / 6);
    return me(clamp(sig(1.7 * (d + .12) / Math.sqrt(Math.max(.18, left) * 3.3)), .003, .997));
  };
  /* 결과 나열: [확률, 득점, 주자, 아웃] 을 모은다 */
  class Bag {
    constructor(g) { this.g = g; this.w = 0; this.rn = 0; this.ob = 0; this.sum = 0; }
    add(p, r, b, o, on) { if (p <= 0) return; this.w += p * wp(this.g, r, b, o); this.sum += p; if (r > 0) this.rn += p; if (on) this.ob += p; }
  }
  const force = b => b & 1 ? (b & 2 ? (b & 4 ? [1, 7] : [0, 7]) : [0, b | 2]) : [0, b | 1]; /* 밀어내기 */
  /* 한 타석. k 배수로 확률을 곱해 봉투에 더한다 */
  const swing = (g, B, m, b, o, ord) => {
    const o0 = g.ord; g.ord = ord; const c = g.ctx(g.batter, g.pitcher); g.ord = o0; const E = c.B, P = c.P, hnr = ord.off === 'hnr', ip = Math.max(0, 1 - c.k - c.bb - c.hb), two = o === 2;
    if (hnr && b === 1 && o < 2) { B.add(m * c.k * .5, 0, 2, o + 1); B.add(m * c.k * .5, 0, 0, o + 2); } else B.add(m * c.k, 0, b, o + 1);
    { const [r, n] = force(b); B.add(m * (c.bb + c.hb), r, n, o, 1); }
    const cnt = (b & 1) + (b >> 1 & 1) + (b >> 2 & 1), hr = Math.min(.3, c.hr); B.add(m * ip * hr, cnt + 1, 0, o, 1);
    const R = m * ip * (1 - hr), gb = clamp((P.gb || .44) - (E.pow - 10) * .007 + (E.spd - 11) * .003, .26, .64), ld = clamp(.212 + (E.hit - 10) * .0018, .1, .42), pu = clamp(.07 - (E.con - 10) * .0015, .01, .16), fb = 1 - gb - ld - pu;
    const xt = x => clamp(sig(logit(x) + .03 * (E.gap - 10)), .01, .8); let h1 = 0, h2 = 0;
    for (const [w, base, xb] of [[gb, .2615, .052], [ld, .702, .238], [fb, .152, .53], [pu, .018, .1]]) { const h = w * sig(logit(base) + c.hit), x = xt(xb); h2 += h * x; h1 += h * (1 - x); }
    /* 2루타 */
    { const r = (b >> 2 & 1) + (b >> 1 & 1), s = b & 1 ? (two ? .575 : .36) + (hnr ? .3 : 0) : 0; B.add(R * h2 * (1 - s), r, 2 | (b & 1 ? 4 : 0), o, 1); if (s) B.add(R * h2 * s, r + 1, 2, o, 1); }
    /* 단타 */
    { const r3 = b >> 2 & 1, s2 = b & 2 ? (two ? .845 : .535) + (hnr ? .15 : 0) : 0, t = b & 1 ? .27 + (hnr ? .3 : 0) : 0; for (const [q, r, up] of b & 2 ? [[s2, r3 + 1, 0], [1 - s2, r3, 4]] : [[1, r3, 0]]) { if (b & 1) { if (up) B.add(R * h1 * q, r, 7, o, 1); else { B.add(R * h1 * q * t, r, 1 | 4, o, 1); B.add(R * h1 * q * (1 - t), r, 3, o, 1); } } else B.add(R * h1 * q, r, 1 | up, o, 1); } }
    /* 땅볼 아웃 */
    { const G0 = R * gb * (1 - sig(logit(.2615) + c.hit)); if (two) B.add(G0, 0, b, 3); else {
      const dp = b & 1 && !hnr ? clamp(.42 - (ord.inf === 'in' ? .08 : 0), 0, .7) : 0; B.add(G0 * dp, o === 0 && b & 4 ? 1 : 0, b & 2 && o === 0 ? 4 : 0, o + 2); const G1 = G0 * (1 - dp), s3 = b & 4 ? (ord.inf === 'in' ? .26 : .63) : 0;
      const up = (b & 1 ? 2 : 0) | (b & 2 ? (b & 1 ? 4 : 0) : 0), keep = b & 2 && !(b & 1); /* 주자 진루 */
      if (keep) { for (const [q, z] of [[.5, 4], [.5, 2]]) { if (b & 4) { B.add(G1 * q * s3, 1, z, o + 1); B.add(G1 * q * (1 - s3), 0, 6, o + 1); } else B.add(G1 * q, 0, z, o + 1); } }
      else if (b & 1 && !hnr) { const f = .56; /* 2루 포스아웃 */ B.add(G1 * f * (b & 4 ? s3 : 1), b & 4 ? 1 : 0, 1 | (b & 2 ? 4 : 0), o + 1); if (b & 4) B.add(G1 * f * (1 - s3), 0, 5, o + 1); B.add(G1 * (1 - f) * (b & 4 ? s3 : 1), b & 4 ? 1 : 0, up, o + 1); if (b & 4) B.add(G1 * (1 - f) * (1 - s3), 0, 4 | (b & 2 ? 2 : 0) | (b & 2 ? 0 : 2), o + 1); }
      else { B.add(G1 * (b & 4 ? s3 : 1), b & 4 ? 1 : 0, up, o + 1); if (b & 4) B.add(G1 * (1 - s3), 0, 4 | (up & 2), o + 1); } } }
    /* 뜬공·직선타 아웃 */
    { const F0 = R * (ld * (1 - sig(logit(.702) + c.hit)) + fb * (1 - sig(logit(.152) + c.hit)) + pu * (1 - sig(logit(.018) + c.hit))), s = b & 4 && !two ? .47 : 0; B.add(F0 * s, 1, b & 3, o + 1); B.add(F0 * (1 - s), 0, b, o + 1); }
    return c;
  };
  const bunt = (g, B, m, b, o, safety) => {
    const a = g.ef(g.bat, g.batter.id), n = (b & 1) + (b >> 1 & 1) + (b >> 2 & 1), s = clamp(.60 + (a.bnt - 9) * .026 - (n > 1 ? .07 : 0), .3, .92), ph = clamp((safety ? .20 : .055) + Math.max(0, a.spd - 10) * (safety ? .022 : .008) + (a.bnt - 10) * .006, 0, .6), up = (b & 1 ? 2 : 0) | (b & 2 ? 4 : 0);
    B.add(m * ph, b & 4 ? .72 : 0, 1 | up, o, 1); const r = m * (1 - ph);
    if (b & 4) { B.add(r * s * .75, 1, up, o + 1); B.add(r * s * .25, 0, 4 | (up & 2), o + 1); } else B.add(r * s, 0, up, o + 1);
    const f = r * (1 - s), top = b & 4 ? 4 : b & 2 ? 2 : 1; if (!b) { B.add(f, 0, 0, o + 1); return ph; } B.add(f * .5, 0, b === 1 ? 1 : b === 2 ? 1 : (b & ~top) << 1 & 7 | 1, o + 1, 1); B.add(f * .5, 0, b, o + 1);
    return ph + (1 - ph) * s;
  };
  /* 도루 성공 확률 */
  Adv.steal = (g, i) => { const u = g.bs[i], f = g.fld, a = g.bat.pl[u.id].a, P = g.ef(f, f.P), c = f.pl[f.def.C], arm = c ? c.a.arm : 11; return clamp(.715 + .021 * (a.stl - 12) - .0125 * (arm - 11.5) - .012 * (P.hld - 10) + (g.pl(f, f.P).th === 'L' && i === 0 ? -.02 : .01) - (i === 1 ? .05 : 0) - (a.stl < 9 ? .06 : 0), .25, .95); };
  const evalO = (g, ord, b = g.bases, o = Math.min(2, g.out), m = 1, B = new Bag(g)) => { swing(g, B, m, b, o, ord); return B; };
  /* 고를 수 있는 작전마다 {k, w 승리 확률, d 강공(평소)과의 차이, p 성공 예상, ob 출루, rn 득점} */
  Adv.off = g => {
    const b = g.bases, o = Math.min(2, g.out), L = [], put = (k, B, p) => L.push({ k, w: B.w, ob: B.ob, rn: B.rn, p }); put('', evalO(g, {}));
    if (b && o < 2) { const B = new Bag(g), p = bunt(g, B, 1, b, o, false); put('bunt', B, p); } else if (!b) { const B = new Bag(g), a = g.ef(g.bat, g.batter.id); bunt(g, B, 1, 0, o, true); put('sbunt', B, clamp(.20 + Math.max(0, a.spd - 10) * .022 + (a.bnt - 10) * .006, 0, .6)); }
    const s1 = b & 1 && !(b & 2), s2 = b & 2 && !(b & 4) && !s1; if (s1 || s2) { const p = Adv.steal(g, s1 ? 0 : 1), nb = s1 ? b & ~1 | 2 : b & ~2 | 4, B = new Bag(g); evalO(g, {}, b & 1 && s2 ? 6 : nb, o, p, B); if (o === 2) B.add(1 - p, 0, 0, 3); else evalO(g, {}, s1 ? b & ~1 : b & ~2, o + 1, 1 - p, B); put('steal', B, p); }
    if (b & 1 && !(b & 2) && o < 2) put('hnr', evalO(g, { off: 'hnr' })); put('agg', evalO(g, { off: 'agg' })); put('wait', evalO(g, { off: 'wait' }));
    const w0 = L[0].w; L.forEach(x => { x.d = x.w - w0; }); return L;
  };
  Adv.def = g => {
    const b = g.bases, o = Math.min(2, g.out), L = [], put = (k, B) => L.push({ k, w: 1 - B.w, ob: B.ob, rn: B.rn }); for (const k of ['', 'atk', 'cau']) put(k, evalO(g, { def: k })); { const B = new Bag(g), [r, n] = force(b); B.add(1, r, n, o, 1); put('ibb', B); }
    if (b & 4 && o < 2) put('in', evalO(g, { inf: 'in' })); const w0 = L[0].w; L.forEach(x => { x.d = x.w - w0; }); return L;
  };

  const pc = x => Math.round(x * 100);
  /* 대타·투수 교체 추천 */
  Adv.pinch = (g, s) => { const sl = g.slot, b = g.batter, th = g.pitcher.th, cur = g.batVal(s, b, th); let r = null, v = cur + 9; for (const id of s.bench) { const p = s.pl[id]; if (p.k !== 'B') continue; const x = g.batVal(s, p, th); if (x > v && (Rt.fam(p, sl.pos) >= .7 || g.canCover(s, sl.pos, id))) { v = x; r = p; } } return r; };
  Adv.relief = (g, s) => { const lead = s.r - s.opp.r, i = g.inn; let r = null, bv = -1e9, nl = 0; for (let k = 0; k < 3; k++) { const b = s.opp.pl[s.opp.order[(s.opp.idx + k) % 9].id]; nl += b.bt === 'L' ? 1 : b.bt === 'R' ? -1 : 0; } for (const id of s.pen) { const p = s.pl[id], role = (s.role && s.role[id]) || 'MR', fat = p.fat || 0; let v = p.ov * .6 - fat * .4 + (p.th === 'L' ? nl : -nl) * 2; const cl = i >= 9 && lead > 0 && lead <= 3; v += role === 'CP' ? (cl ? 60 : -60) : role === 'SU' ? (i >= 7 && lead >= -1 && lead <= 3 ? 26 : 0) : role === 'LR' ? (i <= 5 ? 34 : -4) : 8; if (p.ps[0] === 'SP' && role !== 'LR') v -= 15; if (v > bv) { bv = v; r = p; } } return r; };
  /* 코치 의견: {k 추천 작전, t 문장, sub 추천 교체} */
  Adv.say = (g, side) => {
    const s = side, b = g.batter, p = g.pitcher, off = g.bat === s, L = off ? Adv.off(g) : Adv.def(g), best = L.slice().sort((x, y) => y.w - x.w)[0], base = L[0], o = { L, k: '', t: '' };
    if (off) {
      const ph = g.inn >= 6 || g.lev() > 2 ? Adv.pinch(g, s) : null, run = g.bs.map((u, i) => u && [i, s.pl[u.id]]).filter(Boolean);
      if (ph && g.inn >= 6 && g.batVal(s, ph, p.th) - g.batVal(s, b, p.th) > 14) { o.sub = { k: 'ph', id: ph.id }; o.t = `${p.th === 'L' ? '좌완' : '우완'} 상대라면 ${josa(ph.n, '이/가')} 낫습니다. 대타를 생각해 볼 만합니다.`; return o; }
      if (best.k && best.d > .004) {
        o.k = best.k; const r = run[run.length - 1], q = best.k === 'steal' ? run.find(x => !g.bs[x[0] + 1]) || r : r;
        o.t = best.k === 'bunt' ? `한 점이 급합니다. ${josa(b.n, '이/가')} 번트를 댈 확률은 ${pc(best.p)}% 정도입니다.` : best.k === 'steal' ? `${q[1].n}의 발이면 뛸 만합니다. 성공 확률은 ${pc(best.p)}% 정도입니다.` : best.k === 'hnr' ? `${b.n}의 콘택트를 믿고 주자를 움직여 볼 만합니다.` : best.k === 'agg' ? '카운트를 끌지 말고 초구부터 노리게 하시죠.' : best.k === 'wait' ? `${p.n}의 제구가 흔들립니다. 공을 보게 하시죠.` : '1루가 비었으니 기습번트도 괜찮습니다.'; return o;
      }
      const bu = L.find(x => x.k === 'bunt'); o.t = bu && g.out === 0 && Math.abs(g.h.r - g.a.r) <= 2 && g.inn >= 6 ? `번트보다 강공이 낫습니다. ${josa(b.n, '이/가')} 출루할 확률이 ${pc(base.ob)}%입니다.` : base.ob > .38 ? `${b.n}에게 맡기시죠. 출루 확률이 ${pc(base.ob)}%로 높습니다.` : base.ob < .27 ? `쉽지 않은 승부입니다. 출루 확률은 ${pc(base.ob)}% 정도로 봅니다.` : `그대로 가시죠. 출루 확률은 ${pc(base.ob)}% 정도입니다.`; return o;
    }
    const x = s.pst.np / s.pst.lim, rl = s.pen.length ? Adv.relief(g, s) : null, nx = s.opp.pl[s.opp.order[(s.opp.idx + 1) % 9].id];
    if (rl && (x > .95 || (x > .82 && g.lev() > 2.1))) { o.sub = { k: 'cp', id: rl.id }; o.t = `${p.n}의 힘이 떨어졌습니다. ${josa(rl.n, '이/가')} 준비돼 있습니다.`; return o; }
    if (best.k === 'ibb' && best.d > .004) { o.k = 'ibb'; o.t = `1루를 채우고 다음 타자 ${josa(nx.n, '과/와')} 승부하는 편이 유리합니다.`; return o; }
    if (best.k && best.d > .0025) { o.k = best.k; o.t = best.k === 'atk' ? '볼넷이 더 아픕니다. 정면으로 들어가시죠.' : best.k === 'cau' ? `${b.n}의 장타를 조심해야 합니다. 유인구로 가시죠.` : '3루 주자를 막아야 합니다. 내야를 당기시죠.'; return o; }
    o.t = g.bases & 6 ? `${p.n}에게 맡기시죠. 실점 없이 막을 확률은 ${pc(1 - base.rn)}% 정도입니다.` : `${p.n}에게 맡기시죠. 출루를 막을 확률은 ${pc(1 - base.ob)}% 정도입니다.`; return o;
  };
})(typeof window !== 'undefined' ? window : globalThis);

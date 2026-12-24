/* 경기 엔진: 타석 단위 시뮬레이션.
   decide() 가 결과를 정하고 apply() 가 주자·득점·기록을 처리한다.
   선수 모드는 decide() 대신 사람이 만든 결과를 apply() 에 넘긴다. */
(function (root) {
  'use strict';
  const FC = root.FC, Rt = FC.Rt, Tr = FC.Tr, { clamp, logit, sig, sum } = FC;
  const LG = Rt.LG, L = Rt.L, KS = Rt.KS;

  FC.BS = ['G', 'PA', 'AB', 'R', 'H', 'D', 'T', 'HR', 'RBI', 'BB', 'IB', 'HB', 'SO', 'SB', 'CS', 'SH', 'SF', 'GD', 'E'];
  FC.PS = ['G', 'GS', 'W', 'L', 'SV', 'HD', 'O', 'BF', 'H', 'HR', 'BB', 'HB', 'SO', 'R', 'ER', 'NP', 'WP', 'QS', 'BS', 'CG', 'SHO'];
  const zb = () => { const o = {}; for (const k of FC.BS) o[k] = 0; return o; };
  const zp = () => { const o = {}; for (const k of FC.PS) o[k] = 0; return o; };
  FC.zb = zb; FC.zp = zp;

  /* 리그 평균(2026)에 맞춘 보정값: tools/sim-check.js 로 맞춘다 */
  const CAL = FC.CAL = { K: -.022, BB: .112, HR: -.018, HIT: .036, XB: .052 };

  /* 투구 수 분포(2026 실측) */
  const NPK = [[3, .176], [4, .282], [5, .253], [6, .173], [7, .071], [8, .029], [9, .011], [10, .005]];
  const NPB = [[4, .212], [5, .305], [6, .255], [7, .121], [8, .047], [9, .021], [10, .012]];
  const NPH = [[1, .276], [2, .186], [3, .173], [4, .149], [5, .115], [6, .067], [7, .03]];
  const NPI = [[1, .141], [2, .214], [3, .201], [4, .167], [5, .133], [6, .084], [7, .037], [8, .014], [9, .006]];
  const NPS = [[1, .53], [2, .29], [3, .14], [4, .04]];

  /* 타구 방향 분포: 우타 기준(좌타는 좌우 반전) */
  const GBD = [['P', .085], ['C', .012], ['1B', .10], ['2B', .195], ['SS', .335], ['3B', .273]];
  const LDD = [['LF', .285], ['CF', .27], ['RF', .215], ['3B', .06], ['SS', .075], ['2B', .05], ['1B', .035], ['P', .01]];
  const FBD = [['LF', .325], ['CF', .365], ['RF', .295], ['SS', .005], ['2B', .005], ['1B', .005]];
  const PUD = [['C', .17], ['1B', .2], ['2B', .22], ['SS', .22], ['3B', .17], ['P', .02]];
  const MIR = { '1B': '3B', '3B': '1B', '2B': 'SS', SS: '2B', LF: 'RF', RF: 'LF' };
  const ANG = { P: 0, C: 0, '3B': -37, SS: -15, '2B': 15, '1B': 37, LF: -27, CF: 0, RF: 27 };
  FC.ANG = ANG;
  const AVGF = { P: 10, C: 10.8, '1B': 9.6, '2B': 11.4, '3B': 10.6, SS: 12.4, LF: 9.4, CF: 12.8, RF: 10.4 };
  const ERRW = { P: 1, C: .8, '1B': .5, '2B': .85, '3B': 1.25, SS: 1.15, LF: .9, CF: .7, RF: .8 };

  /* 컨디션·피로·사기를 반영한 경기용 능력치 */
  /* add: 팀에 더해지는 능력치, men: 팀에 더해지는 멘탈(감독의 지도력) */
  FC.effOf = (p, add, men) => {
    const a = Object.assign({}, p.a);
    const d = (p.cond || 0) * .5 - Math.max(0, (p.k === 'P' ? 0 : p.fat || 0) - 45) * .03 + ((p.mor == null ? 60 : p.mor) - 60) * .008 + (p.adj || 0) + (add || 0);
    if (men) a.men += men;
    if (p.k === 'P') { a.stf += d; a.brk += d; a.ctl += d; a.mov += d * .5; }
    else { a.con += d; a.hit += d; a.pow += d * .8; a.eye += d * .6; }
    a.kx = Rt.kidx(a);
    return a;
  };

  class Game {
    /* o: {home, away, park, rng, max, live, post, neutral} — home/away 는 mkSide 결과 */
    constructor(o) {
      this.r = o.rng || FC.R;
      this.h = o.home; this.a = o.away;
      this.park = typeof o.park === 'string' ? FC.PARKS[o.park] : o.park;
      this.len = o.len || 9; this.max = o.max || (this.len < 9 ? this.len + 2 : 11); this.live = !!o.live; this.post = !!o.post; this.neutral = !!o.neutral;
      this.inn = 1; this.top = true; this.out = 0; this.bs = [null, null, null];
      this.over = false; this.rec = 0; this.pa = 0;
      this.log = []; this.wpa = []; this.eff = {};
      this.w = { win: null, lose: null, lead: 0 };
      this.wind = o.wind || 0;
      this.xhr = Math.log(this.park.hr) + this.wind; this.xhit = Math.log(this.park.h) * 1.46; this.xxb = Math.log(this.park.xb) * 1.25;
      for (const s of [this.h, this.a]) {
        s.r = 0; s.hits = 0; s.err = 0; s.lob = 0; s.line = []; s.idx = 0; s.bat = {}; s.pit = {}; s.used = {}; s.porder = []; s.def = {}; s.ent = []; s.slotOf = {}; s.posOf = {};
        s.starters = s.order.map(x => x.id);
        s.order.forEach((x, i) => { this.enterB(s, x.id); s.slotOf[x.id] = i; s.posOf[x.id] = x.pos; x.st = 1; });
        this.setDef(s); this.enterP(s, s.sp, true);
      }
      this.h.home = true; this.a.home = false;
      this.h.opp = this.a; this.a.opp = this.h;
      this.newHalf = true;
      this.ord = null; /* 이번 타석 작전 */
      this.a.line.push(0);
    }
    get bat() { return this.top ? this.a : this.h; }
    get fld() { return this.top ? this.h : this.a; }
    get slot() { const s = this.bat; return s.order[s.idx]; }
    get batter() { return this.pl(this.bat, this.slot.id); }
    get pitcher() { return this.pl(this.fld, this.fld.P); }
    get bases() { return (this.bs[0] ? 1 : 0) + (this.bs[1] ? 2 : 0) + (this.bs[2] ? 4 : 0); }
    pl(s, id) { return s.pl[id]; }
    ef(s, id) { return this.eff[id] || (this.eff[id] = FC.effOf(s.pl[id], s.adj, s.men)); }
    enterB(s, id) { if (!s.bat[id]) { s.bat[id] = zb(); s.bat[id].G = 1; s.ent.push(id); } s.used[id] = 1; }
    enterP(s, id, start) {
      if (!s.pit[id]) { s.pit[id] = zp(); s.pit[id].G = 1; }
      if (start) s.pit[id].GS = 1;
      s.used[id] = 1; s.P = id; s.porder.push(id); s.def.P = id;
      const p = s.pl[id], a = p.a, sp = start || p.ps[0] === 'SP';
      const lim = (sp ? 61.5 + a.sta * 2.65 + 5 * Tr.lv(p, 'sta') : 11 + a.sta * 3.1) - (p.fat || 0) * (sp ? .35 : .18);
      const lead = s.r - (s.opp ? s.opp.r : 0);
      s.pst = { np: 0, lim: Math.max(8, lim), out0: 0, r: 0, start: !!start, enter: lead, runners: this.bs.filter(Boolean).length, inn: this.inn, bf: 0, tto: {} };
      s.pinfo = s.pinfo || {}; s.pinfo[id] = s.pst;
    }
    setDef(s) { const P = s.P; s.def = {}; for (const x of s.order) if (x.pos !== 'DH') s.def[x.pos] = x.id; if (P) s.def.P = P; }
    fr(s, pos) { /* 수비 위치의 실효 수비력 */
      const id = s.def[pos]; if (!id) return 6;
      const p = s.pl[id];
      if (pos === 'P') return p.a.fld;
      const k = id + pos; s._f = s._f || {};
      return s._f[k] != null ? s._f[k] : (s._f[k] = Rt.fldAt(p, pos) + (p.ps[0] === pos ? .7 * Tr.lv(p, 'gld') : 0));
    }

    /* ---------- 확률 계산 ---------- */
    ctx(b, p) {
      const B = this.ef(this.bat, b.id), P = this.ef(this.fld, p.id), st = this.fld.pst, o = this.ord || {};
      const side = b.bt === 'S' ? (p.th === 'L' ? 'R' : 'L') : b.bt, same = side === p.th;
      const pm = (p.ang ? 1.75 : 1) * (side === 'L' ? 1.1 : .9);
      let k = L.K - KS.con * (B.con - 10) + KS.kidx * (P.kx - 10) + CAL.K;
      let bb = L.BB + KS.eye * (B.eye - 10) - KS.ctl * (P.ctl - 10) + CAL.BB;
      let hr = Math.log(LG.HRC) + Math.log(Rt.powMul(B.pow)) - KS.mov * (P.mov - 10) + this.xhr + CAL.HR;
      let hit = .0266 * (B.hit - 10) - .0102 * (P.mov - 10) + this.xhit + CAL.HIT;
      if (b.bt !== 'S') { const m = same ? pm : -pm; k += .07 * m; bb -= .06 * m; hr -= .09 * m; hit -= .035 * m; }
      else { k -= .02; hit += .01; }
      /* 타순이 돌수록 타자가 유리 */
      const t = st.tto[b.id] || 0;
      if (st.start) { if (t === 0) { k += .05; hr -= .04; } else if (t === 2) { k -= .06; hr += .07; hit += .03; } else if (t >= 3) { k -= .11; hr += .12; hit += .05; } }
      /* 투구 수 피로 */
      const x = st.np / st.lim;
      if (x > .8) { const e = Math.min(2.6, (x - .8) / .2); k -= .10 * e; bb += .11 * e; hr += .10 * e; hit += .045 * e; }
      /* 홈 이점 */
      if (!this.neutral) { const h = this.top ? -1 : 1; k -= .017 * h; bb += .017 * h; hr += .015 * h; hit += .017 * h; }
      /* 승부처 멘탈 */
      const lv = this.lev();
      if (lv > 1.6) { const m = ((B.men - 11.5) - (P.men - 11.5)) * .011 * Math.min(2, lv - .6); k -= m; hit += m; hr += m * .8; }
      /* 작전 */
      if (o.off === 'agg') { bb -= .22; k -= .03; hr += .02; } else if (o.off === 'wait') { bb += .20; k += .10; hr -= .07; }
      if (o.def === 'atk') { bb -= .30; hr += .09; hit += .03; } else if (o.def === 'cau') { bb += .34; hr -= .17; k += .05; hit -= .035; }
      if (o.inf === 'in') hit += .10;
      if (o.off === 'hnr') { k -= .10; hr -= .35; hit += .10; }
      /* 특수능력 */
      const q = Tr.ctx(this, b, p, side, t); k += q.k; bb += q.bb; hr += q.hr; hit += q.hit;
      return { B, P, side, k: sig(k), bb: sig(bb), hb: LG.HBP * (B.hb || 1) * Math.exp(-.04 * (P.ctl - 10)), hr: Math.exp(hr), hit };
    }
    /* 9회 경기로 치면 몇 회인가. 3·5이닝 경기에서도 마무리와 작전이 제때 나오게 한다 */
    get iv() { return this.inn + 9 - this.len; }
    /* 상황 중요도(대략적인 레버리지) */
    lev() {
      const d = Math.abs(this.h.r - this.a.r), i = Math.min(this.iv, 10);
      let v = d >= 5 ? .25 : (1.15 - d * .17) * (.55 + i * .13);
      const n = (this.bs[0] ? 1 : 0) + (this.bs[1] ? 1.4 : 0) + (this.bs[2] ? 1.5 : 0);
      return v * (1 + n * .38) * (this.out === 2 ? .92 : 1);
    }

    decide() {
      const r = this.r, o = this.ord || {}, b = this.batter, p = this.pitcher;
      if (o.def === 'ibb') return { k: 'IBB', np: 0 };
      if (o.off === 'bunt' || o.off === 'sbunt') return this.bunt(b, o.off === 'sbunt');
      const c = this.ctx(b, p); this.c = c;
      const x = r.next();
      if (x < c.k) return { k: 'K', look: r.p(.24), np: r.w(NPK) };
      if (x < c.k + c.bb) return { k: 'BB', np: r.w(NPB) };
      if (x < c.k + c.bb + c.hb) return { k: 'HBP', np: r.w(NPH) };
      const z = this.contact(c); z.np = r.w(NPI) + (o.off === 'agg' && r.p(.4) ? -1 : 0) + (Tr.lv(b, 'grd') && r.p(.35) ? 1 : 0) - (Tr.lv(p, 'atk') && r.p(.3) ? 1 : 0); if (z.np < 1) z.np = 1;
      return z;
    }
    /* 배트에 맞은 타구. c.q(-1~1)는 선수 모드의 타격 질 보정 */
    contact(c) {
      const r = this.r, B = c.B, P = c.P, s = this.fld, q = c.q || 0, left = c.side === 'L';
      const hr = c.hr * Math.exp(q * 1.25), sgn = left ? 1 : -1; /* sgn: 당겨친 방향 각도 부호 */
      if (r.next() < hr) {
        const g = c.dir ? clamp(-c.dir * .8 + r.g(.12, .25), -.8, .85) : r.w([[.62, .55], [.05, .28], [-.6, .17]]), ang = clamp(sgn * (g * 34) + r.g(0, 6), -42, 42);
        const f = this.fence(ang);
        return { k: 'HR', bt: r.p(.16) ? 'L' : 'F', ang, dist: Math.round(f + 3 + Math.abs(r.g(0, 1)) * (6 + (B.pow - 8) * .8)), f: ang < -14 ? 'LF' : ang > 14 ? 'RF' : 'CF' };
      }
      let gb = clamp((P.gb || .44) - (B.pow - 10) * .007 + (B.spd - 11) * .003 - q * .06, .26, .64);
      const ld = clamp(.212 + (B.hit - 10) * .0018 + q * .09, .1, .42), pu = clamp(.07 - (B.con - 10) * .0015 - q * .05, .01, .16);
      const x = r.next(), bt = x < gb ? 'G' : x < gb + ld ? 'L' : x < gb + ld + pu ? 'P' : 'F';
      let D = bt === 'G' ? GBD : bt === 'L' ? LDD : bt === 'P' ? PUD : FBD; if (c.dir) D = D.map(([k, w]) => [k, w * Math.exp(c.dir * ANG[k] / 30)]); /* 빠르면 당겨지고 늦으면 밀린다 */
      let f = r.w(D);
      if (left) f = MIR[f] || f;
      const ang = clamp(ANG[f] + r.g(0, f === 'P' || f === 'C' ? 5 : 7.5), -44.5, 44.5);
      const base = bt === 'G' ? .2615 : bt === 'L' ? .702 : bt === 'F' ? .152 : .018;
      const fv = this.fr(s, f), of = f === 'LF' || f === 'CF' || f === 'RF';
      let dv = fv - AVGF[f];
      if (of) dv = dv * .62 + (s.pl[s.def[f]] ? s.pl[s.def[f]].a.spd - 12 : 0) * .3;
      const fast = bt === 'G' && !of ? .10 * Tr.lv(this.batter, 'inf') : 0, ph = sig(logit(base) + c.hit + fast + q * .55 - dv * (bt === 'G' ? .040 : bt === 'F' ? .055 : .018) + (bt === 'G' ? (B.spd - 11) * .018 : 0));
      if (r.next() < ph) {
        /* 안타: 몇 루타인지 */
        const px = bt === 'G' ? .052 : bt === 'L' ? .238 : bt === 'F' ? .53 : .1;
        if (r.next() < sig(logit(px) + KS.gap * (B.gap - 10) + this.xxb + CAL.XB)) {
          const t3 = .082 * Math.exp(.15 * (B.spd - 11)) * (f === 'LF' || f === '3B' ? .45 : 1.3);
          const k = bt !== 'G' && r.next() < t3 ? '3B' : '2B';
          const of2 = of ? f : ang < 0 ? 'LF' : 'RF';
          const a2 = of ? ang + (r.p(.5) ? 1 : -1) * r.f(3, 11) : ang < 0 ? -41 : 41;
          return { k, bt, ang: clamp(a2, -44, 44), f: of2, dist: Math.round(bt === 'G' ? r.f(70, 95) : r.f(82, this.fence(ang) - 2)) };
        }
        if (bt === 'G' && !of && r.next() < .15 + (B.spd - 11) * .014 + .08 * Tr.lv(this.batter, 'inf')) return { k: '1B', inf: 1, bt, ang, f, dist: Math.round(r.f(18, 34)) };
        const of1 = of ? f : ang < -12 ? 'LF' : ang > 12 ? 'RF' : 'CF';
        return { k: '1B', bt, ang: of ? ang : clamp(ang + r.g(0, 4), -43, 43), f: of1, dist: Math.round(bt === 'G' ? r.f(58, 74) : bt === 'P' ? r.f(42, 55) : r.f(56, 80)) };
      }
      const dist = Math.round(bt === 'G' ? (f === 'P' ? 14 : f === 'C' ? 4 : r.f(27, 38)) : bt === 'P' ? (f === 'C' ? r.f(4, 14) : r.f(24, 40)) : of ? (bt === 'L' ? r.f(68, 90) : r.f(70, this.fence(ang) - 3)) : r.f(28, 40));
      /* 실책 */
      const pe = (bt === 'G' ? .0345 : bt === 'P' ? .008 : .0095) * ERRW[f] * Math.exp(-.095 * (fv - AVGF[f]));
      if (r.next() < pe) return { k: 'E', bt, ang, f, dist };
      return { k: 'O', bt, ang, f, dist };
    }
    fence(ang) { return FC.fence(this.park, ang); }

    /* ---------- 승부처 조작 ---------- 화면(ui-clutch.js)이 결과를 정하기 전에 물어본다 */
    /* 타구 z 로 홈까지 달려 볼 만한 주자. p: 보냈을 때 살 확률 */
    sendOdds(z) {
      const s = this.bat, f = this.fld, bs = this.bs, two = this.out === 2, of = z.f === 'LF' || z.f === 'CF' || z.f === 'RF', af = f.pl[f.def[z.f]], arm = af ? af.a.arm + 1.5 * Tr.lv(af, 'arm') : 11, sp = u => s.pl[u.id].a.spd, hnr = this.ord && this.ord.off === 'hnr' ? .3 : 0; let i, pr, c;
      if (z.k === '1B' && !z.inf && !z.bnt && bs[1]) { i = 1; c = two ? .95 : .96; pr = (two ? .845 : .535) + hnr * .5 + (z.bt === 'G' ? .03 : -.02) + (sp(bs[1]) - 11) * .022 - (arm - 11) * .014; }
      else if (z.k === '2B' && bs[0]) { i = 0; c = .955; pr = (two ? .575 : .36) + hnr + (sp(bs[0]) - 11) * .022 - (arm - 11) * .014; }
      else if (z.k === 'O' && of && this.out < 2 && bs[2] && (z.bt === 'L' || z.bt === 'F')) { i = 2; c = .97; pr = (z.bt === 'L' ? .52 : .42 + (z.dist - 66) * .020) + (sp(bs[2]) - 11) * .02 - (arm - 11) * .018; }
      else return null;
      const r = [0, 1, 2].filter(k => k > i && bs[k]).length; if (z.k !== 'O' && !this.top && this.inn >= this.len && this.h.r + r > this.a.r) return null; /* 앞 주자만으로 끝난다 */
      pr = clamp(pr, .03, .985); return { from: i + 1, id: bs[i].id, pr, c, p: pr * c + (1 - pr) * .4 };
    }
    /* 보내면 살 것인가. go 0 이면 멈춘다 */
    send(o, go) { const r = this.r; return { go: !!go, safe: !!go && (r.next() < o.pr ? r.next() < o.c : r.next() < .4) }; }
    /* 몸을 날리면 잡을 수도 있는 타구. {f 야수, bt, ang, dist, z: {ok 잡음, no 안전하게 처리, bad 헛손질}} */
    diveOf(z) {
      const r = this.r, hit = z.k === '1B', dk = this.len < 9 ? 1.5 : 1; /* 짧은 경기에서는 더 자주 */ if (z.bnt || z.inf || (!hit && z.k !== 'O') || !this.fld.def) return null; const a = clamp(z.ang, -41, 41), o1 = a < -12 ? 'LF' : a > 12 ? 'RF' : 'CF', np = z.np;
      if (z.bt === 'G') {
        if (!hit && !/SS|2B|3B/.test(z.f)) return null; if (r.next() >= (hit ? .42 : .20) * dk) return null; const f = hit ? (a < -30 ? '3B' : a < -1 ? 'SS' : a < 29 ? '2B' : '1B') : z.f, h = { k: '1B', bt: 'G', ang: a, f: o1, dist: hit ? z.dist : Math.round(r.f(58, 74)), np };
        return { f, bt: 'G', ang: a, z: { ok: { k: 'O', bt: 'G', ang: a, f, dist: 34, np, dv: 1 }, no: h, bad: h } };
      }
      if (!/LF|CF|RF/.test(z.f) || (z.bt !== 'L' && z.bt !== 'F') || (!hit && z.dist > 86) || r.next() >= (hit ? .42 : z.bt === 'L' ? .34 : .16) * dk) return null;
      const D = clamp(z.dist, 58, 82), b = { bt: z.bt, ang: z.ang, f: z.f, np }; return { f: z.f, bt: z.bt, ang: z.ang, z: { ok: Object.assign({}, b, { k: 'O', dist: D, dv: 1 }), no: Object.assign({}, b, { k: '1B', dist: D }), bad: Object.assign({}, b, { k: '2B', dist: D, dvx: 1 }) } };
    }

    bunt(b, safety) {
      const r = this.r, a = this.ef(this.bat, b.id), np = r.w(NPS), n = this.bs.filter(Boolean).length;
      const bq = Tr.lv(b, 'bnt'), g = clamp(.60 + .07 * bq + (a.bnt - 9) * .026 - (n > 1 ? .07 : 0), .3, .92), f = r.w([['P', .4], ['3B', .25], ['1B', .22], ['C', .13]]);
      const ang = ANG[f] * .8 + r.g(0, 6), dist = f === 'C' ? 4 : r.i(8, 17), x = r.next();
      const ph = (safety ? .20 : .055) + Math.max(0, a.spd - 10) * (safety ? .022 : .008) + (a.bnt - 10) * .006 + .03 * bq;
      if (x < ph) return { k: '1B', inf: 1, bnt: 1, bt: 'G', ang, f, dist, np };
      if (r.next() < g) return { k: 'SH', bt: 'G', ang, f, dist, np };
      return r.w([[{ k: 'FCB', bt: 'G', ang, f, dist, np }, .5], [{ k: 'O', bt: 'P', bnt: 1, ang, f, dist, np }, .27], [{ k: 'K', bnt: 1, np: 3 }, .23]]);
    }

    /* ---------- 타석 전 ---------- */
    /* 투구 전 주자 움직임. 이벤트 배열을 돌려준다 */
    runners() {
      const r = this.r, ev = [], bs = this.bs, o = this.ord || {}, s = this.bat, f = this.fld;
      if (!bs[0] && !bs[1] && !bs[2]) return ev;
      const P = this.ef(f, f.P), c = f.pl[f.def.C], carm = c ? c.a.arm : 11, tac = s.tac || {};
      /* 도루 */
      const tryAt = (i, force) => {
        const u = bs[i], a = s.pl[u.id].a, hq = Tr.lv(this.pl(f, f.P), 'hld'), sq = Tr.lv(s.pl[u.id], 'stl'), cq = c ? Tr.lv(c, 'arm') : 0;
        let pr = i === 0 ? .078 * Math.exp(.128 * (a.stl - 9)) : .014 * Math.exp(.16 * (a.stl - 10));
        const d = this.bat.r - this.fld.r;
        pr *= (1 + .10 * sq - .12 * hq - .06 * cq) * [.25, .6, 1, 1.5, 2.1][tac.steal == null ? 2 : tac.steal] * (Math.abs(d) >= 6 ? .25 : 1) * (this.out === 2 ? 1.1 : 1) * Math.exp(-.05 * (carm - 11.5) - .04 * (P.hld - 10));
        if (!force && (o.off === 'nosteal' || r.next() >= pr)) return false;
        const ok = clamp(.715 + (s.run || 0) + .025 * sq - .035 * hq - .03 * cq + .021 * (a.stl - 12) - .0125 * (carm - 11.5) - .012 * (P.hld - 10) + (this.pl(f, f.P).th === 'L' && i === 0 ? -.02 : .01) - (i === 1 ? .05 : 0) - (force && a.stl < 9 ? .06 : 0), .25, .95);
        const st = s.bat[u.id];
        if (r.next() < ok) { st.SB++; bs[i + 1] = u; bs[i] = null; ev.push({ t: 'sb', id: u.id, to: i + 2 }); return true; }
        st.CS++; bs[i] = null; this.out++; this.rec++; f.pit[f.P].O++; ev.push({ t: 'cs', id: u.id, to: i + 2 }); return true;
      };
      const force = o.off === 'steal';
      if (bs[0] && !bs[1]) tryAt(0, force && !(bs[2] && false));
      else if (bs[1] && !bs[2] && (force || this.out === 1)) tryAt(1, force && !bs[0]);
      else if (force && bs[0] && bs[1] && !bs[2]) { if (tryAt(1, true) && this.out < 3 && bs[0] && !bs[1]) { const u = bs[1] = bs[0], e = ev[ev.length - 1]; bs[0] = null; e.w = u.id; if (e.t === 'sb') s.bat[u.id].SB++; /* 앞 주자가 잡히면 뒤 주자의 도루는 인정하지 않는다 */ } }
      if (this.out >= 3) return ev;
      /* 폭투·포일. 끝내기 점수가 될 자리에서는 내지 않는다(경기가 한 타석 더 이어지지 않게) */
      if ((bs[0] || bs[1] || bs[2]) && !(bs[2] && !this.top && this.inn >= this.len && this.h.r >= this.a.r) && r.next() < .021 * Math.exp(-.05 * (P.ctl - 10) - .03 * (this.fr(f, 'C') - 11))) {
        f.pit[f.P].WP++; const e = { t: 'wp', runs: [] };
        for (let i = 2; i >= 0; i--) if (bs[i]) { const u = bs[i]; bs[i] = null; if (i === 2) { this.score(u, null, e.runs); } else bs[i + 1] = u; }
        ev.push(e);
      }
      return ev;
    }

    /* ---------- 결과 적용 ---------- */
    score(u, batterId, list) {
      const s = this.bat, f = this.fld;
      s.r++; s.line[this.inn - 1]++; s.bat[u.id].R++;
      const q = f.pit[u.p] || f.pit[f.P]; q.R++; if (f.pinfo[u.p]) f.pinfo[u.p].r++;
      if (u.er && this.rec < 3) q.ER++;
      if (batterId) s.bat[batterId].RBI++;
      if (list) list.push(u.id);
      /* 승패 투수 후보 */
      const d = this.h.r - this.a.r, sg = Math.sign(d);
      if (sg !== this.w.lead) {
        this.w.lead = sg;
        if (!sg) { this.w.win = this.w.lose = null; }
        else { this.w.win = s.P; this.w.lose = u.p; }
      }
    }
    apply(z) {
      const r = this.r, s = this.bat, f = this.fld, b = this.batter, p = this.pitcher, bs = this.bs, S = s.bat[b.id], Q = f.pit[p.id], st = f.pst;
      /* 끝내기 장타는 결승 주자가 홈까지 온 베이스 수만큼만 인정한다(공식 기록 규칙) */
      if ((z.k === '2B' || z.k === '3B') && !this.top && this.inn >= this.len) { const w = [2, 1, 0].filter(i => bs[i])[this.a.r - this.h.r]; if (w != null && 3 - w < +z.k[0]) z = Object.assign({}, z, { k: 3 - w + 'B' }); }
      const ev = { t: 'pa', inn: this.inn, top: this.top, out0: this.out, bases0: this.bases, bs0: bs.map(u => u && u.id), b: b.id, p: p.id, z, runs: [], moves: [], sc0: [this.a.r, this.h.r], np0: st.np };
      const o = this.ord || {}, out0 = this.out, me = { id: b.id, p: p.id, er: true };
      S.PA++; Q.BF++; st.np += z.np; Q.NP += z.np; st.bf++; st.tto[b.id] = (st.tto[b.id] || 0) + 1;
      this.pa++;
      const spd = u => s.pl[u.id].a.spd;
      const mv = (u, from, to, out) => ev.moves.push({ id: u.id, from, to, out: !!out });
      const home = (u, from, rbi) => { mv(u, from, 4); this.score(u, rbi ? b.id : null, ev.runs); };
      const outs = n => { this.out += n; this.rec += n; Q.O += n; st.out0 += n; };
      const walkoff = () => !this.top && this.inn >= this.len && this.h.r > this.a.r;
      const force = () => { /* 밀어내기 */
        if (bs[0]) { if (bs[1]) { if (bs[2]) home(bs[2], 3, true); bs[2] = bs[1]; mv(bs[1], 2, 3); } bs[1] = bs[0]; mv(bs[0], 1, 2); }
        bs[0] = me; mv(me, 0, 1);
      };
      let k = z.k;
      if (k === 'K') { S.AB++; S.SO++; Q.SO++; outs(1);
        if (o.off === 'hnr' && bs[0] && !bs[1] && this.out < 3) { const u = bs[0], ok = r.next() < .5 + (spd(u) - 11) * .03; if (ok) { bs[1] = u; bs[0] = null; s.bat[u.id].SB++; mv(u, 1, 2); } else { bs[0] = null; s.bat[u.id].CS++; mv(u, 1, 2, true); outs(1); ev.sho = 1; } }
      }
      else if (k === 'BB' || k === 'IBB') { S.BB++; Q.BB++; if (k === 'IBB') S.IB++; force(); }
      else if (k === 'HBP') { S.HB++; Q.HB++; force(); }
      else if (k === 'HR') { S.AB++; S.H++; S.HR++; Q.H++; Q.HR++; s.hits++; for (let i = 2; i >= 0; i--) if (bs[i]) { home(bs[i], i + 1, true); bs[i] = null; } home(me, 0, true); }
      else if (k === '1B' || k === '2B' || k === '3B') {
        S.AB++; S.H++; Q.H++; s.hits++; if (k === '2B') S.D++; else if (k === '3B') S.T++;
        const af = f.pl[f.def[z.f]], arm = af ? af.a.arm + 1.5 * Tr.lv(af, 'arm') : 11, two = out0 === 2, hnr = o.off === 'hnr' ? .3 : 0;
        const adv = (u, pr) => r.next() < clamp(pr + (spd(u) - 11) * .022 - (arm - 11) * .014, .03, .99);
        if (k === '3B') { for (let i = 2; i >= 0; i--) if (bs[i]) { home(bs[i], i + 1, true); bs[i] = null; if (walkoff()) break; } bs[2] = me; mv(me, 0, 3); }
        else if (k === '2B') {
          if (bs[2]) { home(bs[2], 3, true); bs[2] = null; }
          if (bs[1] && !walkoff()) { home(bs[1], 2, true); bs[1] = null; }
          if (bs[0] && !walkoff()) {
            const u = bs[0]; bs[0] = null;
            if (z.snd ? z.snd.go : adv(u, (two ? .575 : .36) + hnr)) { if (z.snd ? z.snd.safe : r.next() < .955) home(u, 1, true); else { mv(u, 1, 4, true); outs(1); ev.oh = 1; } } else { bs[2] = u; mv(u, 1, 3); }
          } else if (bs[0]) { bs[2] = bs[0]; bs[0] = null; mv(bs[2], 1, 3); }
          bs[1] = me; mv(me, 0, 2);
        } else {
          const inf = z.inf;
          if (bs[2] && (!inf || (bs[0] && bs[1]) || r.next() < .72)) { home(bs[2], 3, true); bs[2] = null; } /* 만루면 밀려서라도 들어온다 */
          if (bs[1] && !walkoff()) {
            const u = bs[1];
            if (inf) { if (!bs[2]) { bs[1] = null; bs[2] = u; mv(u, 2, 3); } }
            else if (z.snd ? z.snd.go : adv(u, (two ? .845 : .535) + hnr * .5 + (z.bt === 'G' ? .03 : -.02))) { bs[1] = null; if (z.snd ? z.snd.safe : r.next() < .95 + (two ? 0 : .01)) home(u, 2, true); else { mv(u, 2, 4, true); outs(1); ev.oh = 1; } }
            else if (!bs[2]) { bs[1] = null; bs[2] = u; mv(u, 2, 3); }
          } else if (bs[1] && !bs[2]) { bs[2] = bs[1]; bs[1] = null; mv(bs[2], 2, 3); }
          if (bs[0]) {
            const u = bs[0];
            if (this.out < 3 && !z.snd && !bs[1] && !bs[2] && !inf && !walkoff() && adv(u, (two ? .33 : .25) + hnr + (z.f === 'RF' ? .16 : z.f === 'LF' ? -.09 : .02))) { bs[0] = null; bs[2] = u; mv(u, 1, 3); }
            else if (!bs[1]) { bs[0] = null; bs[1] = u; mv(u, 1, 2); }
          }
          if (!bs[0]) bs[0] = me; mv(me, 0, 1);
        }
      }
      if ((k === '1B' || k === '2B') && !z.snd && !walkoff() && this.out < 3 && (bs[1] || bs[2]) && r.next() < .024) {
        /* 송구 실책으로 한 베이스 더 */
        const e = f.def[z.f]; f.err++; if (e && f.bat[e]) f.bat[e].E++; ev.xe = z.f;
        for (let i = 2; i >= 0; i--) if (bs[i]) { const u = bs[i]; bs[i] = null; const m = ev.moves.find(x => x.id === u.id && !x.out); if (i === 2) { if (m) m.to = 4; else mv(u, 3, 4); u.er = false; this.score(u, null, ev.runs); } else { bs[i + 1] = u; if (m) m.to = i + 2; else mv(u, i + 1, i + 2); } }
      }
      if (k === 'K' || k === 'BB' || k === 'IBB' || k === 'HBP' || k === 'HR' || k === '1B' || k === '2B' || k === '3B') { /* 처리 끝 */ }
      else if (k === 'E') {
        S.AB++; f.err++; const e = f.def[z.f]; if (e && f.bat[e]) f.bat[e].E++;
        this.rec++; me.er = false; const extra = r.next() < (z.f === 'LF' || z.f === 'CF' || z.f === 'RF' ? .8 : .2) ? 1 : 0;
        for (let i = 2; i >= 0; i--) if (bs[i]) { const u = bs[i], to = i + 2 + (walkoff() ? 0 : extra); bs[i] = null; if (to >= 4) { home(u, i + 1, false); } else { bs[to - 1] = u; mv(u, i + 1, to); } }
        const t = extra && !walkoff() ? 2 : 1; bs[t - 1] = me; mv(me, 0, t);
      }
      else if (k === 'SH') {
        if (!bs[0] && !bs[1] && !bs[2]) { S.AB++; outs(1); mv(me, 0, 1, true); }
        else {
          S.SH++; const sq = bs[2] && ((bs[0] && bs[1]) || r.next() < .75); outs(1); mv(me, 0, 1, true);
          if (this.out < 3) { if (bs[2] && sq) { home(bs[2], 3, true); bs[2] = null; } if (bs[1] && !bs[2]) { bs[2] = bs[1]; mv(bs[1], 2, 3); bs[1] = null; } if (bs[0] && !bs[1]) { bs[1] = bs[0]; mv(bs[0], 1, 2); bs[0] = null; } }
        }
      }
      else if (k === 'FCB') { /* 번트 실패: 선행주자 아웃 */
        S.AB++; outs(1); const i = bs[2] ? 2 : bs[1] ? 1 : 0;
        if (bs[i]) { mv(bs[i], i + 1, i + 2, true); bs[i] = null; if (i === 1 && bs[0]) { bs[1] = bs[0]; mv(bs[0], 1, 2); bs[0] = null; } if (i === 2 && bs[0]) { if (bs[1]) { bs[2] = bs[1]; mv(bs[1], 2, 3); } bs[1] = bs[0]; mv(bs[0], 1, 2); } bs[0] = me; mv(me, 0, 1); }
        else mv(me, 0, 1, true);
        k = 'FC';
      }
      else if (z.bt === 'G') {
        S.AB++;
        const gq = Tr.lv(p, 'gbr'), df = f.pl[f.def['2B']], ds = f.pl[f.def.SS], piv = ((df ? df.a.fld : 11) + (ds ? ds.a.fld : 12)) / 2;
        if (bs[0] && out0 < 2 && !z.bnt && !z.dv && o.off !== 'hnr' && r.next() < clamp(.455 + .05 * gq - (this.ef(s, b.id).spd - 11) * .013 + (piv - 11.9) * .012 + (z.f === 'P' ? -.12 : z.f === '1B' ? -.16 : 0) - (o.inf === 'in' ? .08 : 0), .08, .75)) {
          /* 병살 */
          S.GD++; ev.dp = 1; const u = bs[0]; bs[0] = null; mv(u, 1, 2, true); mv(me, 0, 1, true);
          const r3 = bs[2], r2 = bs[1]; bs[1] = bs[2] = null; outs(2);
          if (this.out < 3) { if (r3) home(r3, 3, false); if (r2) { bs[2] = r2; mv(r2, 2, 3); } }
          k = 'DP';
        } else if (out0 === 2) { outs(1); mv(me, 0, 1, true); }
        else {
          const r3 = bs[2], full = bs[0] && bs[1] && r3; /* 만루면 3루 주자는 들어오거나 홈에서 잡힌다 */
          let scored = false;
          if (full && z.dv) scored = true;
          else if (r3 && !z.dv) { const pr = o.inf === 'in' ? .26 : .63; if (r.next() < pr + (spd(r3) - 11) * .015) scored = true; else if (full || (o.inf === 'in' && r.next() < .45)) { /* 홈 승부 아웃 */ bs[2] = null; mv(r3, 3, 4, true); outs(1); ev.oh = 1; if (bs[1] && bs[0]) { bs[2] = bs[1]; mv(bs[1], 2, 3); bs[1] = null; } if (bs[0]) { bs[1] = bs[0]; mv(bs[0], 1, 2); } bs[0] = me; mv(me, 0, 1); k = 'FC'; } }
          if (k !== 'FC') {
            if (bs[0] && !z.dv && o.off !== 'hnr' && r.next() < .56 && this.out < 2) { /* 2루 포스아웃 */
              k = 'FC'; const u = bs[0]; mv(u, 1, 2, true); outs(1); bs[0] = me; mv(me, 0, 1);
              if (scored && r3) { home(r3, 3, true); bs[2] = null; } if (bs[1] && !bs[2]) { bs[2] = bs[1]; mv(bs[1], 2, 3); bs[1] = null; }
            } else {
              outs(1); mv(me, 0, 1, true);
              if (scored && r3) { home(r3, 3, true); bs[2] = null; }
              if (bs[1] && !bs[2] && (bs[0] || r.next() < (z.f === '2B' || z.f === '1B' ? .78 : .3))) { bs[2] = bs[1]; mv(bs[1], 2, 3); bs[1] = null; }
              if (bs[0] && !bs[1]) { bs[1] = bs[0]; mv(bs[0], 1, 2); bs[0] = null; }
            }
          }
        }
      }
      else { /* 뜬공·직선타 */
        S.AB++; outs(1); mv(me, 0, 1, true);
        const of = z.f === 'LF' || z.f === 'CF' || z.f === 'RF';
        if (this.out < 3 && of) {
          const arm = f.pl[f.def[z.f]] ? f.pl[f.def[z.f]].a.arm : 11;
          if (bs[2]) { const pr = clamp((z.bt === 'L' ? .52 : .42 + (z.dist - 66) * .020) + (spd(bs[2]) - 11) * .02 - (arm - 11) * .018, .03, .985);
            if (z.dv ? 0 : z.snd ? z.snd.go : r.next() < pr) { const u = bs[2]; bs[2] = null; if (z.snd ? z.snd.safe : r.next() < .97) { home(u, 3, true); S.AB--; S.SF++; k = 'SF'; } else { mv(u, 3, 4, true); outs(1); ev.oh = 1; } } }
          if (this.out < 3 && !z.dv && !z.snd && bs[1] && !bs[2] && z.dist > 82 && z.f !== 'LF' && r.next() < .34 + (spd(bs[1]) - 11) * .03) { bs[2] = bs[1]; mv(bs[1], 2, 3); bs[1] = null; }
        } else if (this.out < 3 && z.bt === 'L' && bs[0] && r.next() < .06) { const u = bs[0]; bs[0] = null; mv(u, 1, 1, true); outs(1); ev.dp = 1; k = 'LDP'; }
      }
      ev.k = k; ev.out1 = Math.min(3, this.out); ev.bs1 = bs.map(u => u && u.id); ev.sc1 = [this.a.r, this.h.r];
      s.idx = (s.idx + 1) % 9; this.ord = null; this.newHalf = false;
      if (walkoff()) { ev.walkoff = 1; this.finish(); }
      if (ev.runs.length || ev.walkoff) this.log.push({ inn: this.inn, top: this.top, b: b.id, p: p.id, k, n: ev.runs.length, sc: [this.a.r, this.h.r], f: z.f });
      return ev;
    }
    /* 이닝 교대 */
    checkHalf() {
      if (this.over || this.out < 3) return null;
      const s = this.bat; s.lob += this.bs.filter(Boolean).length;
      const ev = { t: 'half', inn: this.inn, top: this.top, r: s.line[this.inn - 1] };
      this.out = 0; this.rec = 0; this.bs = [null, null, null];
      if (this.top) {
        this.top = false;
        if (this.inn >= this.len && this.h.r > this.a.r) { this.finish(); ev.end = 1; return ev; }
        this.h.line.push(0);
      } else {
        if (this.inn >= this.len && this.h.r !== this.a.r) { this.finish(); ev.end = 1; return ev; }
        if (this.inn >= this.max) { this.finish(); ev.end = 1; return ev; }
        this.top = true; this.inn++; this.a.line.push(0);
      }
      this.newHalf = true;
      return ev;
    }
    finish() {
      this.over = true;
      const d = this.h.r - this.a.r;
      const all = [this.h, this.a];
      for (const s of all) for (const id of s.porder) {
        const q = s.pit[id], i = s.pinfo[id];
        if (i.start && q.O >= 18 && q.ER <= 3) q.QS = 1;
        if (i.start && s.porder.length === 1 && q.O >= 24) { q.CG = 1; if (!s.opp.r) q.SHO = 1; }
      }
      if (!d) { this.res = { tie: true }; return; }
      const ws = d > 0 ? this.h : this.a, ls = ws.opp;
      let win = this.w.win, lose = this.w.lose;
      if (!win || !ws.pit[win]) win = ws.porder[0];
      const wi = ws.pinfo[win];
      if (wi.start && ws.pit[win].O < 15 * this.len / 9 && ws.porder.length > 1) {
        const rel = ws.porder.slice(1); win = rel.reduce((m, x) => (ws.pit[x].O - ws.pit[x].R * 1.2 > ws.pit[m].O - ws.pit[m].R * 1.2 ? x : m), rel[0]);
      }
      if (!lose || !ls.pit[lose]) lose = ls.porder[0];
      ws.pit[win].W = 1; ls.pit[lose].L = 1;
      let sv = null;
      const svSit = i => i.enter > 0 && (i.enter <= 3 || i.enter <= i.runners + 2);
      const fin = ws.porder[ws.porder.length - 1], fi = ws.pinfo[fin];
      if (fin !== win && ws.pit[fin].O >= 1 && ((svSit(fi) && (ws.pit[fin].O >= 3 || fi.enter <= fi.runners + 2)) || (fi.enter > 0 && ws.pit[fin].O >= 9))) { ws.pit[fin].SV = 1; sv = fin; }
      for (const s of all) s.porder.forEach((id, n) => {
        const i = s.pinfo[id], q = s.pit[id];
        if (i.start || !svSit(i)) return;
        const last = n === s.porder.length - 1, left = last ? s.r - s.opp.r : s.pinfo[s.porder[n + 1]].enter;
        if (left > 0 && !last && q.O >= 1 && !q.W) q.HD = 1;
        if (left <= 0 && this.iv >= 7) q.BS = q.r === 0 ? 0 : 1;
      });
      this.res = { win, lose, sv, ws: ws.id, ls: ls.id };
    }

    /* ---------- 선수 교체 ---------- */
    changeP(s, id) {
      const ev = { t: 'cp', side: s.id, out: s.P, in: id };
      s.pen = s.pen.filter(x => x !== id); s.bench = s.bench.filter(x => x !== id);
      this.enterP(s, id, false); this.setDef(s); return ev;
    }
    sub(s, slotIdx, id, how) { /* how: ph 대타, pr 대주자, df 수비 */
      const sl = s.order[slotIdx], old = sl.id, ev = { t: how, side: s.id, out: old, in: id, pos: sl.pos };
      sl.id = id; sl.st = 0; sl.ph = how === 'ph' || how === 'pr';
      s.bench = s.bench.filter(x => x !== id); this.enterB(s, id); s.slotOf[id] = slotIdx; s.posOf[id] = how === 'ph' ? 'PH' : how === 'pr' ? 'PR' : sl.pos;
      if (how === 'pr') for (let i = 0; i < 3; i++) if (this.bs[i] && this.bs[i].id === old) this.bs[i] = { id, p: this.bs[i].p, er: this.bs[i].er };
      s._f = null; this.setDef(s); return ev;
    }
    swapPos(s, i, j) { const t = s.order[i].pos; s.order[i].pos = s.order[j].pos; s.order[j].pos = t; s._f = null; this.setDef(s); }

    /* 공수교대 때 대타·대주자 자리를 수비 가능한 선수로 메운다 */
    fixDef(s) {
      const ev = [];
      s.order.forEach((sl, i) => {
        if (!sl.ph) return; sl.ph = false;
        const p = s.pl[sl.id];
        if (sl.pos === 'DH' || Rt.fam(p, sl.pos) >= .7) return;
        const c = s.bench.map(id => s.pl[id]).filter(x => x.k === 'B' && Rt.fam(x, sl.pos) >= .7).sort((a, b) => Rt.fldAt(b, sl.pos) - Rt.fldAt(a, sl.pos))[0];
        if (c) { ev.push(this.sub(s, i, c.id, 'df')); return; }
        const j = s.order.findIndex((o, n) => n !== i && o.pos !== 'DH' && o.pos !== 'C' && Rt.fam(s.pl[o.id], sl.pos) >= .7 && Rt.fam(p, o.pos) >= .6);
        if (j >= 0) this.swapPos(s, i, j);
      });
      return ev;
    }

    /* ---------- 벤치 AI ---------- */
    limit(s) { return s.pst.lim * [.86, .93, 1, 1.06, 1.12][(s.tac && s.tac.hook != null) ? s.tac.hook : 2]; }
    aiPitch(s) {
      const r = this.r, st = s.pst, lead = s.r - s.opp.r, q = s.pit[s.P], lim = this.limit(s), n = this.bs.filter(Boolean).length, i = this.iv, fresh = this.newHalf || (this.out === 0 && n === 0 && st.bfInn !== i);
      if (!s.pen.length) return null;
      let go = false;
      if (st.start) {
        /* 5회 전 리드 중이면 승리 요건을 채워 주려 한다 */
        const keep = lead > 0 && q.O < 15 && i <= 5 ? 13 : 0, good = q.R <= 1 && q.O >= 15 ? 5 : 0;
        if (st.np >= lim + 6 + keep + good) go = true;
        else if (this.newHalf && st.np >= lim - 10 + keep + good) go = true;
        else if (keep && q.R < 6) go = false;
        else if (this.newHalf && i >= 7 && st.np >= lim - 20 && lead >= -1 && lead <= 3) go = r.p(.55);
        else if (this.newHalf && i >= 9 && lead > 0 && lead <= 3) go = r.p(.8);
        else if (q.R >= 7) go = true;
        else if (q.R >= 5 && (i <= 5 || n) && r.p(.35)) go = true;
        else if (i >= 6 && n && st.np >= lim - 16 && Math.abs(lead) <= 4 && r.p(.4)) go = true;
        else if (i <= 4 && q.R >= 4 && n >= 2 && r.p(.3)) go = true;
      } else {
        const lr = s.role && s.role[s.P] === 'LR', cl = s.role && s.role[s.P] === 'CP', outs = q.O;
        if (st.np >= lim * (lr ? 1.5 : 1.18)) go = true;
        else if (this.newHalf && (outs >= 3 || (outs >= 2 && st.np > lim * .6)) && !lr && !(cl && lead > 0 && lead <= 3 && i >= 9 && st.np < lim * .8)) go = r.p(i >= 7 || Math.abs(lead) <= 4 ? .9 : .55);
        else if (this.newHalf && lr && st.np >= lim) go = true;
        else if (st.r >= 3 && r.p(.7)) go = true;
        else if (st.r >= 2 && n && Math.abs(lead) <= 3 && r.p(.45)) go = true;
        else if (!lr && !cl && n && i >= 6 && Math.abs(lead) <= 4 && st.bf >= 2 && r.p(.13)) go = true;
        else if (!lr && i >= 9 && lead > 0 && lead <= 3 && !cl && this.closerReady(s) && (this.newHalf || n >= 1)) go = true;
      }
      if (!go) return null;
      const c = this.pickPen(s); if (!c) return null;
      return this.changeP(s, c);
    }
    closerReady(s) { return s.pen.some(id => s.role && s.role[id] === 'CP' && (s.pl[id].fat || 0) < 62); }
    pickPen(s) {
      const lead = s.r - s.opp.r, i = this.iv, lv = this.lev();
      let nl = 0; for (let k = 0; k < 3; k++) { const b = s.opp.pl[s.opp.order[(s.opp.idx + k) % 9].id]; if (b.bt === 'L') nl++; else if (b.bt === 'R') nl--; }
      let best = null, bv = -1e9;
      for (const id of s.pen) {
        const p = s.pl[id], role = (s.role && s.role[id]) || 'MR', fat = p.fat || 0;
        if (fat >= 78) continue;
        let v = p.ov * .55 - fat * .35;
        const sit = i >= 9 && lead > 0 && lead <= 3 ? 'CP' : i >= 7 && lead >= -1 && lead <= 3 ? 'SU' : i <= 5 ? 'LR' : Math.abs(lead) >= 5 ? 'MOP' : 'MR';
        if (sit === 'CP') v += role === 'CP' ? 60 : role === 'SU' ? 22 : 0;
        else if (sit === 'SU') v += role === 'SU' ? 34 : role === 'MR' ? 10 : role === 'CP' ? (i >= 9 && lead === 0 ? 30 : -25) : 0;
        else if (sit === 'LR') v += role === 'LR' ? 45 : role === 'MR' ? 8 : role === 'CP' ? -80 : -18;
        else if (sit === 'MOP') v = -p.ov * .5 - fat * .35 + (role === 'LR' ? 22 : role === 'CP' ? -90 : role === 'SU' ? -40 : 0);
        else v += role === 'MR' ? 24 : role === 'SU' ? 6 : role === 'LR' ? 8 : -60;
        if (p.ps[0] === 'SP' && role !== 'LR') v -= 15;
        v += (p.th === 'L' ? nl : -nl) * 2.2 * (sit === 'MOP' ? .2 : 1) + this.r.f(0, 4);
        if (v > bv) { bv = v; best = id; }
      }
      return best;
    }
    batVal(s, p, th) { const a = this.ef(s, p.id), side = p.bt === 'S' ? 'S' : p.bt === th ? -1 : 1; return Rt.bat(a) + (side === 'S' ? 1 : side * 5); }
    canCover(s, pos, not) { return pos === 'DH' || s.bench.some(id => id !== not && s.pl[id].k === 'B' && Rt.fam(s.pl[id], pos) >= .7); }
    aiPinch(s) {
      const i = this.iv, d = s.r - s.opp.r, tac = (s.tac && s.tac.ph != null) ? s.tac.ph : 2;
      if (i < 7 || d > 0 || d < -5 || !s.bench.length) return null;
      const sl = s.order[s.idx], b = s.pl[sl.id], th = this.pitcher.th, cur = this.batVal(s, b, th);
      if (sl.pos === 'C' && !s.bench.some(id => s.pl[id].ps[0] === 'C')) return null;
      let best = null, bv = cur + [30, 20, 13, 8, 4][tac];
      for (const id of s.bench) {
        const p = s.pl[id]; if (p.k !== 'B') continue;
        if (p.ps[0] === 'C' && !s.bench.some(x => x !== id && s.pl[x].ps[0] === 'C')) continue;
        const v = this.batVal(s, p, th); if (v <= bv) continue;
        if (Rt.fam(p, sl.pos) < .7 && !this.canCover(s, sl.pos, id)) continue;
        bv = v; best = id;
      }
      return best && this.r.p(.75) ? this.sub(s, s.idx, best, 'ph') : null;
    }
    aiRun(s) {
      const i = this.iv, d = s.r - s.opp.r;
      if (i < 8 || d > 0 || d < -1) return null;
      for (let k = 1; k >= 0; k--) {
        const u = this.bs[k]; if (!u || this.bs[k + 1]) continue;
        const p = s.pl[u.id]; if (p.a.spd > 7) continue;
        const si = s.order.findIndex(x => x.id === u.id); if (si < 0) continue;
        const pos = s.order[si].pos, c = s.bench.map(id => s.pl[id]).filter(x => x.k === 'B' && x.a.spd >= 14 && x.ps[0] !== 'C' && (Rt.fam(x, pos) >= .7 || this.canCover(s, pos, x.id))).sort((a, b) => b.a.spd - a.a.spd)[0];
        if (c && this.r.p(.7)) return this.sub(s, si, c.id, 'pr');
      }
      return null;
    }
    aiDefSub(s) {
      const d = s.r - s.opp.r;
      if (this.iv < 8 || d < 1 || d > 3) return [];
      const ev = [];
      s.order.forEach((sl, i) => {
        if (sl.pos === 'DH' || sl.pos === 'C' || ev.length >= 2) return;
        const p = s.pl[sl.id], f0 = Rt.fldAt(p, sl.pos);
        if (p.ov >= 82 && f0 >= 8) return;
        const c = s.bench.map(id => s.pl[id]).filter(x => x.k === 'B' && Rt.fam(x, sl.pos) >= .9 && Rt.fldAt(x, sl.pos) >= f0 + 4).sort((a, b) => Rt.fldAt(b, sl.pos) - Rt.fldAt(a, sl.pos))[0];
        if (c && this.r.p(.6)) ev.push(this.sub(s, i, c.id, 'df'));
      });
      return ev;
    }
    /* 공격 작전 */
    aiOff(s) {
      const tac = s.tac || {}, bs = this.bs, d = s.r - s.opp.r, b = this.batter, a = b.a, r = this.r, i = this.iv, o = {};
      const bt = Rt.bat(a), bn = [.1, .5, 1, 1.7, 2.6][tac.bunt == null ? 2 : tac.bunt];
      if (this.out === 0 && (bs[0] || bs[1]) && !bs[2] && Math.abs(d) <= (i >= 7 ? 1 : 3) && d <= 2) {
        const w = (i >= 7 ? .95 : i >= 5 ? .55 : .34) * (bt > 12 ? .08 : bt > 0 ? .42 : bt > -12 ? 1 : 1.35) * (a.bnt >= 11 ? 1.25 : .9) * (bs[0] && bs[1] ? .8 : bs[0] ? 1 : .6);
        if (r.next() < w * bn) { o.off = 'bunt'; return o; }
      }
      if (this.out < 2 && bs[2] && !bs[0] && Math.abs(d) <= 1 && i >= 6 && a.bnt >= 12 && bt < -8 && r.next() < .06 * bn) { o.off = 'bunt'; return o; }
      if (!bs[0] && !bs[1] && !bs[2] && a.spd >= 16 && a.bnt >= 11 && r.next() < .025 * bn) { o.off = 'sbunt'; return o; }
      if (bs[0] && !bs[1] && !bs[2] && this.out < 2 && a.con >= 12 && r.next() < .025 * [.2, .6, 1, 2, 3][tac.hnr == null ? 2 : tac.hnr]) { o.off = 'hnr'; return o; }
      return o;
    }
    /* 수비 작전 */
    aiDefn(s) {
      const bs = this.bs, d = s.r - s.opp.r, i = this.iv, o = {}, b = this.batter, nx = s.opp.pl[s.opp.order[(s.opp.idx + 1) % 9].id];
      if (!bs[0] && (bs[1] || bs[2]) && i >= 7 && d <= 1 && d >= -1 && Rt.bat(b.a) > 24 && Rt.bat(nx.a) < Rt.bat(b.a) - 18 && this.r.p(.3)) o.def = 'ibb';
      if (bs[2] && this.out < 2 && ((i >= 7 && Math.abs(d) <= 1) || (!this.top && i >= 9 && d === 0))) o.inf = 'in';
      return o;
    }

    /* 사용자·AI 공통: 타석 하나 진행. 이벤트 배열 반환 */
    step(user) {
      const ev = [];
      if (this.over) return ev;
      const pre = this.pre(user); ev.push(...pre);
      if (this.out >= 3) { const h = this.checkHalf(); if (h) ev.push(h); return ev; }
      ev.push(this.apply(this.decide()));
      const h = this.checkHalf(); if (h) ev.push(h);
      return ev;
    }
    /* 타석 직전 준비(교체·작전·주자). user: {side, ord} 사용자가 지휘하는 쪽 */
    pre(user) {
      const ev = [], b = this.bat, f = this.fld;
      if (this.newHalf) { ev.push(...this.fixDef(f)); if (f.auto !== false) ev.push(...this.aiDefSub(f)); }
      if (f.auto !== false) { const e = this.aiPitch(f); if (e) ev.push(e); }
      else if (f.pen.length && f.pst.np >= f.pst.lim * 1.45) { const c = this.pickPen(f); if (c) { const e = this.changeP(f, c); e.forced = 1; ev.push(e); } }
      if (b.auto !== false) { const e = this.aiPinch(b); if (e) ev.push(e); const q = this.aiRun(b); if (q) ev.push(q); }
      const o = Object.assign({}, b.auto !== false ? this.aiOff(b) : {}, f.auto !== false ? this.aiDefn(f) : {}, (user && user.ord) || {});
      this.ord = o; this.newHalf = false;
      ev.push(...this.runners());
      if (this.out < 3 && this.bases === 0 && (o.off === 'bunt' || o.off === 'steal' || o.off === 'hnr')) o.off = null;
      return ev;
    }
    /* 끝까지 */
    run() { let g = 0; while (!this.over && g++ < 400) this.step(); return this; }

    /* 홈팀 승리 확률(근사) */
    winProb() {
      if (this.over) return this.h.r > this.a.r ? 1 : this.h.r < this.a.r ? 0 : .5;
      const RE = [[.53, .28, .11], [.93, .56, .24], [1.17, .72, .34], [1.55, .98, .46], [1.40, 1.0, .38], [1.85, 1.22, .52], [2.05, 1.43, .61], [2.4, 1.62, .79]];
      const re = RE[this.bases][Math.min(2, this.out)] - RE[0][0];
      const d = this.h.r - this.a.r + (this.top ? -re : re + RE[0][0]);
      const left = Math.max(0, this.len - this.inn) + (this.top ? 1 : .5) * (1 - this.out / 6);
      const sd = Math.sqrt(Math.max(.18, left) * 2 * 1.32 * 1.25);
      return clamp(sig(1.7 * (d + .12) / sd), .003, .997);
    }
  }
  FC.Game = Game;

  /* 팀 시트 만들기: 선발 라인업·투수·벤치 */
  FC.mkSide = (id, pl, sheet, tac) => ({ id, pl, order: sheet.order.map(x => ({ id: x.id, pos: x.pos })), sp: sheet.sp, bench: sheet.bench.slice(), pen: sheet.pen.slice(), role: sheet.role || {}, tac: tac || {}, auto: true });
})(typeof window !== 'undefined' ? window : globalThis);

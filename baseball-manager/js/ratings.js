/* 능력치(1~20) ↔ 확률 변환, 종합 능력(OVR), 잠재력, 몸값
   상수는 2026 KBO 리그 평균에서 나왔고 tools/build_players.py 와 짝을 이룬다. */
(function (root) {
  'use strict';
  const FC = root.FC, { clamp, logit, sig, curve } = FC;
  const Rt = FC.Rt = {};

  const LG = Rt.LG = { K: .1944, BB: .0935, HBP: .0147, HRC: .0350, BIP: .3159, XB: .1897, T3: .0170 };
  const L = Rt.L = { K: logit(LG.K), BB: logit(LG.BB), BIP: logit(LG.BIP), XB: logit(LG.XB) };
  const KS = Rt.KS = { con: .115, eye: .105, hit: .0208, gap: .075, kidx: .085, ctl: .100, mov: .050, pbip: .008 };
  /* 득점 가치(타석당, 아웃 대비) */
  const RV = { BB: .62, HBP: .64, H1: .77, H2: 1.08, H3: 1.36, HR: 1.70 };

  Rt.powMul = v => Math.exp(v >= 10 ? .118 * (v - 10) : .24 * (v - 10));
  Rt.velR = v => clamp(10 + (v - 144.5) / 1.1, 1, 20);
  Rt.kidx = a => .45 * a.stf + .35 * a.brk + .20 * Rt.velR(a.vel);

  /* 평균 상대에 대한 타석 결과 확률 */
  Rt.batLine = a => {
    const K = sig(L.K - KS.con * (a.con - 10)), BB = sig(L.BB + KS.eye * (a.eye - 10)), HB = LG.HBP * (a.hb || 1);
    const con = 1 - K - BB - HB, HR = con * LG.HRC * Rt.powMul(a.pow), bip = con - HR;
    const H = bip * sig(L.BIP + KS.hit * (a.hit - 10)), xb = sig(L.XB + KS.gap * (a.gap - 10)), t3 = Math.min(.08, LG.T3 * Math.exp(.12 * (a.spd - 11)));
    return { K, BB, HB, HR, H2: H * xb, H3: H * t3, H1: H * (1 - xb - t3) };
  };
  Rt.pitLine = a => {
    const K = sig(L.K + KS.kidx * (Rt.kidx(a) - 10)), BB = sig(L.BB - KS.ctl * (a.ctl - 10)), HB = LG.HBP * Math.exp(-.04 * (a.ctl - 10));
    const con = 1 - K - BB - HB, HR = con * LG.HRC * Math.exp(-KS.mov * (a.mov - 10)), bip = con - HR;
    const H = bip * sig(L.BIP - KS.pbip * (a.mov - 10));
    return { K, BB, HB, HR, H2: H * LG.XB, H3: H * LG.T3, H1: H * (1 - LG.XB - LG.T3) };
  };
  const rv = l => l.BB * RV.BB + l.HB * RV.HBP + l.H1 * RV.H1 + l.H2 * RV.H2 + l.H3 * RV.H3 + l.HR * RV.HR;
  const avgB = { con: 10, eye: 10, hit: 10, pow: 10, gap: 10, spd: 11, hb: 1 };
  const RV0 = rv(Rt.batLine(avgB)), RVP0 = rv(Rt.pitLine({ stf: 10, brk: 10, ctl: 10, mov: 10, vel: 144.5 }));

  /* 타석당 득점 기여(평균 대비) */
  Rt.batRuns = a => rv(Rt.batLine(a)) - RV0;
  /* 9이닝당 예상 실점 */
  Rt.ra9 = a => 5.05 + 39 * (rv(Rt.pitLine(a)) - RVP0) * 1.02;

  /* 포지션별 수비 비중: [수비 계수, 어깨 계수, 포지션 보정, 평균 수비, 평균 어깨] */
  const FW = Rt.FW = {
    C: [1.25, .45, 11, 10.8, 12], SS: [1.45, .30, 7.5, 12.4, 12.5], CF: [1.3, .15, 3.5, 12.8, 10.5], '2B': [1.2, .15, 2.5, 11.4, 10.5], '3B': [1.1, .35, 2, 10.6, 12.5],
    RF: [.8, .30, -5.5, 10.4, 11.5], LF: [.75, .15, -6.5, 9.4, 10], '1B': [.55, .05, -9, 9.6, 10], DH: [0, 0, -13, 0, 0]
  };
  /* 다른 포지션을 볼 때 수비력 비율 */
  const NEAR = {
    C: {}, '1B': { '3B': .72, LF: .62, DH: 1, '2B': .5 }, '2B': { SS: .74, '3B': .82, '1B': .8, CF: .55, LF: .6 }, '3B': { '1B': .88, '2B': .74, SS: .66, LF: .62 }, SS: { '2B': .94, '3B': .92, '1B': .8, CF: .55 },
    LF: { RF: .86, CF: .72, '1B': .66 }, CF: { LF: 1, RF: .95, '2B': .5 }, RF: { LF: .97, CF: .76, '1B': .66 }, DH: { '1B': .6, LF: .55 }
  };
  /* 포지션 적응도 0~1 */
  Rt.fam = (p, pos) => {
    if (pos === 'DH') return 1;
    if (p.k === 'P') return .25;
    const i = p.ps.indexOf(pos);
    if (i === 0) return 1;
    if (i > 0) return .95;
    let m = pos === 'C' ? .15 : .38;
    for (const q of p.ps) { const v = (NEAR[q] || {})[pos]; if (v) m = Math.max(m, v * .92); }
    return m;
  };
  Rt.fldAt = (p, pos) => pos === 'DH' ? 0 : Math.max(1, p.a.fld * (.25 + .75 * Rt.fam(p, pos)) - (Rt.fam(p, pos) < .6 ? 2 : 0));

  const OVB = [[-45, 25], [-20, 38], [0, 50], [12, 60], [22, 67], [34, 75], [46, 82], [60, 88], [76, 93], [95, 97], [120, 99]];
  const OVP = [[2.2, 98], [2.8, 93], [3.3, 88], [3.8, 82], [4.3, 75], [4.8, 68], [5.3, 61], [5.9, 53], [6.6, 45], [7.6, 36], [9, 26]];

  /* 600타석 기준 대체선수 대비 득점 */
  Rt.rar = (p, pos) => {
    pos = pos || p.ps[0];
    const a = p.a, w = FW[pos] || FW.DH, f = Rt.fldAt(p, pos);
    return Rt.batRuns(a) * 600 + (a.spd - 10) * .42 + Math.max(0, a.stl - 9) * .32 + (pos === 'DH' ? 0 : w[0] * (f - w[3]) + w[1] * (a.arm - w[4])) + w[2] + 20;
  };
  Rt.ovRaw = (p, pos) => {
    if (p.k === 'P') {
      const sp = (pos || p.ps[0]) === 'SP', ra = Rt.ra9(p.a) - (p.a.men - 10) * .025;
      let o = curve(OVP, ra);
      o += sp ? clamp((p.a.sta - 13.5) * 1.1, -10, 5) : 4; /* 구원은 구원끼리 비교하도록 눈금을 올린다 */
      if (o > 88) o = 88 + (o - 88) * .6; /* 메이저리그 최상위 투수들이 모두 99에 몰리지 않게 위쪽을 눌러 준다 */
      return clamp(o, 20, 99);
    }
    return clamp(curve(OVB, Rt.rar(p, pos)), 20, 99);
  };
  Rt.ov = (p, pos) => Math.round(Rt.ovRaw(p, pos));
  Rt.recalc = p => { p.ov = Rt.ov(p); if (p.pot < p.ov) p.pot = p.ov; return p; };

  /* 타격만 본 점수(대타·타순용) : 평균 대비 600타석 득점 */
  Rt.bat = a => Rt.batRuns(a) * 600;

  const BK = Rt.BK = ['con', 'hit', 'pow', 'gap', 'eye', 'spd', 'stl', 'fld', 'arm', 'bnt', 'men', 'sta'];
  const PK = Rt.PK = ['stf', 'brk', 'ctl', 'mov', 'sta', 'men', 'rec', 'hld', 'fld'];
  Rt.NAME = {
    con: '컨택', hit: '정타', pow: '파워', gap: '갭파워', eye: '선구안', spd: '주력', stl: '도루', fld: '수비', arm: '송구', bnt: '번트', men: '멘탈', sta: '체력',
    stf: '구위', brk: '변화구', ctl: '제구', mov: '무브먼트', vel: '구속', rec: '회복력', hld: '견제'
  };
  Rt.DESC = {
    con: '삼진을 줄이고 공을 맞히는 능력', hit: '인플레이 타구가 안타로 이어지는 타구 질', pow: '담장을 넘기는 힘', gap: '2루타를 만드는 능력', eye: '볼넷을 골라내는 눈', spd: '주루와 내야안타, 외야 수비 범위', stl: '도루 시도와 성공률',
    fld: '타구 처리와 실책', arm: '병살, 도루 저지, 홈 송구', bnt: '희생번트 성공률', men: '접전과 득점권에서의 평정심', sta: '긴 시즌과 긴 이닝을 버티는 힘',
    stf: '직구 계열로 헛스윙을 끌어내는 힘', brk: '변화구의 위력', ctl: '볼넷을 줄이는 능력', mov: '홈런과 정타를 억제하는 공의 움직임', vel: '평균 구속(km/h)', rec: '연투와 등판 간격을 견디는 힘', hld: '주자를 묶는 능력'
  };

  /* 목표 OVR 에 맞춰 능력치를 만든다(신인·새 외국인·가상 선수용) */
  Rt.fit = (p, target, R) => {
    const base = p.k === 'P' ? { stf: R.g(10, 1.3), brk: R.g(10, 1.3), ctl: R.g(10, 1.5), mov: R.g(10, 1) }
      : (() => { const t = R.next(); const big = ['1B', 'LF', 'RF', 'DH', '3B', 'C'].includes(p.ps[0]); const pw = big ? R.g(1.2, 1.4) : R.g(-1.3, 1.4); return { con: 10 - pw * .55 + R.g(0, 1), hit: R.g(10.2, 1), pow: 9.4 + pw * 1.5, gap: R.g(10, 1.2), eye: 9.8 + R.g(0, 1.4) }; })();
    const ks = Object.keys(base);
    let lo = -9, hi = 10;
    for (let i = 0; i < 22; i++) {
      const m = (lo + hi) / 2;
      for (const k of ks) p.a[k] = clamp(base[k] + m, 1, 20);
      if (Rt.ovRaw(p) < target) lo = m; else hi = m;
    }
    for (const k of ks) p.a[k] = FC.r1(p.a[k]);
    if (p.rep) for (const c in p.rep) p.rep[c][2] = Math.round(clamp((['FF', 'SI', 'FC'].includes(c) ? p.a.stf : p.a.brk) + R.g(0, 1), 3, 20));
    return p;
  };

  /* 나이 → 기본 잠재력 여유 */
  Rt.roomFor = (age, R) => Math.max(0, age <= 19 ? R.g(17, 6) : age <= 21 ? R.g(13, 5) : age <= 23 ? R.g(9, 4) : age <= 25 ? R.g(5, 3) : age <= 27 ? R.g(2, 1.5) : 0);

  /* FA 시장가(연평균, 억) */
  Rt.value = (p, y) => {
    const age = y - p.by, o = p.ov + (p.k === 'P' && p.ps[0] !== 'SP' ? -5 : 0);
    let v = 2.5 * Math.exp(.084 * (o - 60)) * Math.pow(1.04, y - 2027);
    v *= age <= 27 ? 1.15 : age <= 30 ? 1.05 : age <= 32 ? .92 : age <= 34 ? .74 : age <= 36 ? .52 : .36;
    return Math.max(.33, Math.min(v, 52));
  };
  /* FA 이전 연봉(억) */
  Rt.preSalary = (p, y) => {
    const s = clamp(p.svc || 0, 0, 8);
    return Math.max(.33, Math.round(.33 * Math.exp(.058 * (p.ov - 50)) * (.62 + .11 * s) * 100) / 100);
  };
  /* 트레이드 가치: 현재 능력 + 미래 가치 - 계약 부담 */
  Rt.tradeValue = (p, y) => {
    const age = y - p.by;
    const cur = Math.pow(Math.max(0, p.ov - 45) / 10, 2.35) * (p.k === 'P' && p.ps[0] !== 'SP' ? .72 : 1);
    const fut = Math.pow(Math.max(0, p.pot - 52) / 10, 2.35) * clamp((29 - age) / 11, 0, 1) * .75;
    const old = age >= 36 ? .30 : age >= 34 ? .5 : age >= 32 ? .74 : 1;
    let v = cur * old + fut;
    const sur = Rt.value(p, y) - (p.ct ? p.ct.s : .33);
    v += clamp(sur * .20, -8, 4) * (p.ct ? Math.min(3, p.ct.y) / 2 : .5);
    if (p.inj) v *= .8;
    return Math.max(.2, v);
  };

  /* 별점: 리그 기준 5점 만점 */
  Rt.stars = o => clamp(Math.round(curve([[35, .5], [45, 1], [54, 1.5], [60, 2], [66, 2.5], [72, 3], [78, 3.5], [84, 4], [90, 4.5], [95, 5]], o) * 2) / 2, .5, 5);
  Rt.grade = v => v >= 16.5 ? 'g5' : v >= 13.5 ? 'g4' : v >= 10.5 ? 'g3' : v >= 7.5 ? 'g2' : 'g1';

  /* ---------- 원본 → 게임 선수 객체 ---------- */
  const EXEMPT = new Set(('김도영,문현빈,김진욱,배찬승,이재현,박재현,성영탁,박준순,정준재,최준용,김영우,조병현,박영현,소형준,오원석,곽빈,최민석,조형우,김건희,문보경,노시환,김주원,김지찬,윤동희,원태인,문동주,강백호,최지훈,박성한,김형준,나균안,최지민,정우영,고우석,김성윤,안현민,김영웅,구창모,박세웅,이의리,손주영,송승기,김휘집,고승민,한동희,나승엽,김서현').split(','));
  /* 메이저리그 선수: 온 이름, 영문 이름, 생김새. 군 복무와 연봉은 다루지 않는다 */
  Rt.mlb = (p, r) => { const [cm, kg, head, beard, , g] = r.lk; p.mlb = 1; p.fn = r.fn || r.n; p.en = r.en; p.mil = 0; p.lkx = { cm, kg, head, beard, gls: g ? 1 : 0 }; };
  Rt.hydrate = r => {
    const R = new FC.Rng(FC.hash('hy' + r.id + r.n)), k = Array.isArray(r.a) && r.a.length === 12 ? 'P' : 'B';
    const p = { id: r.id, n: r.n, t: r.t, no: r.no, k, ps: r.ps.split('/'), by: r.by, bt: r.bt, th: r.th, a: {}, real: 1 };
    (k === 'P' ? PK : BK).forEach((x, i) => p.a[x] = r.a[i]);
    if (k === 'P') { p.a.vel = r.a[9]; p.a.vmx = r.a[10]; p.a.gb = r.a[11]; p.rep = r.rep || {}; p.ang = r.ang || 0; } else p.a.hb = r.a[12];
    const fl = r.fl || '';
    p.fr = fl.includes('F') ? 1 : fl.includes('Q') ? 2 : 0;
    if (r.o) Rt.fit(p, r.o, R);
    p.ov = Rt.ov(p);
    const age = 2027 - p.by;
    p.pot = Math.round(clamp(Math.max(p.ov, r.P || 0, r.P ? 0 : p.ov + Rt.roomFor(age, R)), p.ov, 99));
    p.h = r.h || [];
    /* FA 연차 추정: 1군 출장 비중으로 환산 */
    const ent = /^[567]\d{4}$/.test(r.id) ? ({ 5: 2020, 6: 2010, 7: 2000 })[r.id[0]] + +r.id[1] : 2027;
    let s = 0;
    for (const h of p.h) s += k === 'P' ? Math.min(1, h[2] / 38 + h[3] / 16) : Math.min(1, h[2] / 80);
    if (ent < 2023) s += (2023 - ent) * clamp(s / Math.max(1, Math.min(4, p.h.length)), .15, .85) * (age >= 27 ? .72 : .95);
    p.svc = Math.round(s * 10) / 10;
    p.mil = p.fr || EXEMPT.has(p.n) || age >= 27 || (p.h.length && p.h.length < 4 && ent <= 2023 && age >= 24) ? 0 : 1; /* 1 = 군 복무 전(추정) */
    if (r.ct) p.ct = { s: r.ct[0], y: r.ct[1], m: r.ct[1] > 1 ? 1 : 0 };
    else p.ct = { s: 0, y: 1 };
    p.cond = 0; p.fat = 0; p.mor = 62 + R.i(-8, 14); p.inj = null; p.frm = 0;
    if (fl.includes('M')) p.srv = FC.D.of(2028, 6, 10);
    if (r.D) p.inj = { n: '수술 후 재활', to: FC.D.of(2027, 3, 20) + r.D };
    if (r.own) p.own = r.own;
    if (fl.includes('R') && r.o && !p.fr) p.rk = 1;
    if (!p.ct.s) p.ct.s = Rt.preSalary(p, 2027);
    /* 입지: 최근 출장량이 많을수록 AI 감독이 우선 기용 */
    const nk = r.nk || 0; if (r.lk) Rt.mlb(p, r);
    p.tr = FC.r1(p.fr && !nk ? 5 : k === 'P' ? clamp((nk - 200) / 110, -2, 4) : clamp((nk - 130) / 70, -4, 5));
    return p;
  };
})(typeof window !== 'undefined' ? window : globalThis);

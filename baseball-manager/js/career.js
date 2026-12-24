/* 선수 모드: 내 선수 만들기, 주간 훈련과 성장, 감독 신뢰, 2군 경기, 사건과 선택, 계약·FA·군 복무·은퇴 */
(function (root) {
  'use strict';
  const FC = root.FC, { Rt, Sq, D, L, Nm, clamp, by, josa, r1, r2 } = FC, M = FC.Mk, C = FC.Cr = {}, TID = FC.TID, tn = L.tn;
  C.me = S => S.pl[S.hero];
  C.act = S => { const p = C.me(S); return !!(p && S.T[p.t] && S.T[p.t].act.includes(p.id)); };

  /* ---------- 시작 ---------- */
  C.TYPE = {
    B: { con: ['교타자', '잘 맞히고 잘 고르지만 장타는 적습니다.', { con: 1.7, hit: 1, eye: .8, pow: -1.9, gap: -.4 }], pow: ['거포', '힘이 좋은 대신 헛스윙이 많습니다.', { pow: 2.1, gap: .6, con: -1.5, spd: -1.6 }], run: ['빠른 발', '주루와 넓은 수비 범위가 무기입니다.', { spd: 3, stl: 3, fld: .8, pow: -1.6, con: .4 }], def: ['수비형', '수비와 송구로 먼저 자리를 잡습니다.', { fld: 2.6, arm: 2, hit: -.6, pow: -.6 }] },
    P: { stf: ['강속구', '빠른 공으로 헛스윙을 끌어냅니다. 제구는 거칩니다.', { stf: 2, ctl: -1.7, vel: 3.5 }], ctl: ['제구형', '원하는 곳에 던집니다. 구속은 평범합니다.', { ctl: 2.2, stf: -1.3, vel: -2.5 }], brk: ['변화구형', '떨어지고 휘는 공이 좋습니다.', { brk: 2.1, mov: .5, stf: -1, ctl: -.6 }] }
  };
  C.START = [['1라운드 지명', 55, 90, 44, 3, '첫해부터 1군 자리를 다툽니다. 처음이라면 추천합니다.'], ['중간 순위 지명', 50, 87, 30, 1, '2군에서 시작해 기회를 기다립니다.'], ['육성선수', 44, 88, 16, .1, '바닥에서 시작합니다. 오래 걸리지만 성장 폭이 큽니다.']];
  /* 주요 능력치를 같이 올리거나 내려 목표 종합 능력에 맞춘다 */
  const tune = (p, target) => { const ks = p.k === 'P' ? ['stf', 'brk', 'ctl', 'mov'] : ['con', 'hit', 'pow', 'gap', 'eye'], b = ks.map(k => p.a[k]); let lo = -10, hi = 10; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; ks.forEach((k, j) => { p.a[k] = clamp(b[j] + m, 4, 20); }); if (Rt.ovRaw(p, p.ps[0]) < target) lo = m; else hi = m; } p.ov = Rt.ov(p); };
  /* o: {n, pos, th, bt, no, type, lv, t} */
  C.rookie = (S, o) => {
    const R = FC.R, P = o.pos === 'SP' || o.pos === 'RP', lv = C.START[o.lv], ty = C.TYPE[P ? 'P' : 'B'][o.type] || Object.values(C.TYPE[P ? 'P' : 'B'])[0], rd = [1, R.i(3, 6), 0][o.lv];
    const p = Nm.make({ S, R, n: o.n, t: o.t, pos: o.pos, ps: o.pos === 'SP' ? ['SP', 'RP'] : [o.pos], by: S.y - 19, ov: lv[1], pot: lv[2], th: o.th, bt: o.bt });
    for (const k in ty[2]) p.a[k] = k === 'vel' ? p.a.vel + ty[2][k] : clamp(p.a[k] + ty[2][k], 1, 20); if (P) { p.ang = 0; p.a.vmx = r1(p.a.vel + 4.5); for (const c in p.rep) p.rep[c][1] = r1(p.rep[c][1] + (ty[2].vel || 0) * .9); }
    tune(p, lv[1]); p.pot = lv[2]; p.mil = 1; p.dy = S.y; p.no = +o.no || 0; if (L.roster(S, o.t).some(x => x.no === p.no)) p.no = null; if (!p.no) p.no = M.number(S, o.t, p);
    p.dr = rd ? [S.y - 1, rd, (rd - 1) * 10 + R.i(1, 10)] : null; p.ct = { s: .33, y: 1 }; p.s = P ? FC.zp() : FC.zb(); p.gl = []; p.o0 = p.ov; p.mine = 1;
    S.pl[p.id] = p; return p;
  };
  C.begin = (S, id, o = {}) => {
    const p = S.pl[id]; S.hero = id; S.me = null; S.mode = 'ply'; p.mor = Math.max(p.mor, 62); if (!o.own) p.mil = 0;
    const lv = o.own ? C.START[o.lv] : null;
    S.ply = { own: o.own ? 1 : 0, y0: S.y, tr: lv ? lv[3] : clamp(50 + (p.ov - 64) * 1.6, 28, 92), pop: lv ? [16, 8, 3][o.lv] : clamp((p.ov - 52) * 2.1, 5, 96), cash: lv ? lv[4] : r1(Math.max(.3, p.ct.s * .8)), plan: C.dflt(p), goals: [], log: [], ev: null, evd: S.day + 6, y: S.y, shop: {}, ms: {}, wk: null, fl: [], sw: [], war: 0, cfg: { hit: 0, lv: 0, md: 'n', pit: 0, only: 1 } };
    if (lv) C.logT(S, p.dr ? `${FC.TEAMS[p.t].full} 입단. ${p.dr[0]} 신인 드래프트 ${p.dr[1]}라운드` : `${FC.TEAMS[p.t].full} 육성선수로 입단`);
    else C.logT(S, `${FC.TEAMS[p.t].full}에서 ${S.y} 시즌 시작`);
    S.mail = []; C.miles0(S, p); C.mkGoals(S); for (const t of TID) L.aiRoster(S, t, true); S.ply.in = C.act(S); C.snap(S);
    L.mail(S, '구단 사무국', `${p.n} 선수, 반갑습니다`, `스프링캠프가 시작됐습니다. 훈련 화면에서 이번 주 훈련을 정하면 월요일마다 능력이 오릅니다. ${lv ? '감독의 신뢰가 쌓이면 1군에 오르고 더 많은 기회를 받습니다.' : '감독의 신뢰를 지켜야 주전 자리를 유지합니다.'}`, { rd: 0, go: 'plan' });
    return p;
  };
  C.logT = (S, x) => { S.ply.log.push([S.y, S.day, x]); };

  /* ---------- 감독의 신뢰: 엔트리와 타순에 더해지는 점수 ---------- */
  C.trustBonus = S => S.ply ? (S.ply.tr - 42) * .2 : 0;
  C.lineupBonus = S => { if (!S.ply) return {}; const p = C.me(S), g = p.gl && p.gl[p.gl.length - 1]; return { [S.hero]: (S.ply.tr - 42) * .28 + (S.ph === 'reg' ? clamp((S.day - (g ? g[0] : S.dt.open) - 1) * 1.5, 0, 15) : 0) }; };
  C.trustT = v => v >= 85 ? '절대 신뢰' : v >= 68 ? '확실한 주전' : v >= 52 ? '믿을 만함' : v >= 38 ? '기회를 주는 중' : v >= 22 ? '지켜보는 중' : '낮음';
  const tr = (S, x) => { const q = S.ply; q.tr = clamp(q.tr + x, 0, 100); };

  /* ---------- 훈련 ---------- */
  C.SLOT = 6;
  C.MENU = {
    B: { con: ['컨택', '컨택과 정타', { con: .62, hit: .5 }], pow: ['장타', '파워와 갭파워', { pow: .62, gap: .4 }], eye: ['선구안', '볼넷을 고르는 눈', { eye: 1 }], run: ['주루', '주력과 도루', { spd: .4, stl: .85 }], def: ['수비', '수비, 송구, 번트', { fld: .85, arm: .3, bnt: .3 }], men: ['체력·멘탈', '체력과 평정심', { men: .6, sta: .65 }] },
    P: { stf: ['구위', '빠른 공의 힘과 구속', { stf: .85 }], brk: ['변화구', '변화구의 위력', { brk: .9 }], ctl: ['제구', '원하는 곳에 던지기', { ctl: .95 }], mov: ['무브먼트', '장타를 줄이는 움직임', { mov: .8 }], sta: ['체력', '이닝과 회복력', { sta: .8, rec: .5 }], men: ['멘탈·견제', '평정심, 견제, 수비', { men: .6, hld: .5, fld: .3 }] }
  };
  C.dflt = p => p.k === 'P' ? { stf: 1, brk: 1, ctl: 2, mov: 0, sta: 1, men: 0 } : { con: 2, pow: 1, eye: 1, run: 0, def: 1, men: 0 };
  C.used = q => FC.sum(Object.values(q.plan));
  /* 나이보다 앞서 크면 성장이 느려진다 */
  C.soft = (S, p) => { const cap = 63 + (S.y - p.by - 19) * 5 + (S.day - D.of(S.y, 4, 1)) * .012; return p.ov > cap ? Math.max(.22, 1 - (p.ov - cap) * .15) : 1; };
  C.rate = (S, p) => { const a = S.y - p.by, T = S.T[p.t], room = clamp((p.pot - p.ov) / 22, .05, 1.1), af = a <= 21 ? 1.15 : a <= 23 ? 1.1 : a <= 25 ? 1 : a <= 27 ? .85 : a <= 29 ? .62 : a <= 32 ? .36 : .2; return Math.pow(room, .8) * af * (T ? .85 + (p.k === 'P' ? T.lv.pit : T.lv.bat) * .05 : .8) * (S.ply.shop.tr === S.y ? 1.12 : 1) * C.soft(S, p); };
  /* 능력치 올리기. x: {능력: 점수} */
  C.gain = (S, x, k = 1, raw) => {
    const p = C.me(S), a = p.a, f = raw ? 1 : C.rate(S, p), out = {};
    for (const n in x) { const d = x[n] * k * f * (x[n] > 0 && !raw && a[n] > 15 ? Math.max(.35, 1 - (a[n] - 15) * .13) : 1), o = a[n]; if (n === 'vel') { a.vel = clamp(a.vel + d, 125, 163); a.vmx = Math.max(a.vmx + d, a.vel + 2.5); } else a[n] = clamp(a[n] + d, 1, 20); out[n] = a[n] - o; if (p.rep) for (const c in p.rep) { if (n === (FC.AB.fb(c) ? 'stf' : 'brk')) p.rep[c][2] = clamp(p.rep[c][2] + d, 2, 20); if (n === 'vel') p.rep[c][1] = r1(p.rep[c][1] + d * .9); } }
    p.ov = Rt.ov(p); if (p.pot < p.ov) p.pot = p.ov; return out;
  };
  C.weekly = (S, out) => {
    const p = C.me(S), q = S.ply, R = FC.R, o0 = Object.assign({}, p.a), v0 = p.ov, age = S.y - p.by, reg = S.ph === 'reg', act = C.act(S);
    const w = p.srv ? (q.army === 1 ? .5 : .16) : p.inj ? .2 : S.ph === 'camp' ? 1.8 : S.ph === 'off' ? .8 : act ? 1 : 1.1, tired = p.fat > 60 ? .65 : 1;
    const x = {}, mn = C.MENU[p.k]; for (const k in q.plan) for (const a in mn[k][2]) x[a] = (x[a] || 0) + .0178 * q.plan[k] * mn[k][2][a] * w * tired * R.f(.7, 1.3);
    if (p.k === 'P' && q.plan.stf) x.vel = .016 * q.plan.stf * w * tired;
    C.gain(S, x);
    /* 나이에 따른 하락 */
    if (age >= 31) { const dn = Math.pow(age - 30, 1.16) * .4 / 220 * clamp(R.g(1, .5), 0, 2.5); for (const k of p.k === 'P' ? ['stf', 'brk', 'mov', 'sta'] : ['con', 'hit', 'pow', 'spd']) p.a[k] = clamp(p.a[k] - dn, 1, 20); if (p.k === 'P') p.a.vel -= dn * .7; }
    if (p.k === 'B' && age >= 28) { p.a.spd = clamp(p.a.spd - .0065, 1, 20); p.a.stl = clamp(p.a.stl - .0065, 1, 20); }
    p.ov = Rt.ov(p); if (p.pot < p.ov) p.pot = p.ov;
    const n = C.used(q), rest = C.SLOT - n; if (!p.srv) { p.fat = clamp((p.fat || 0) + Math.max(0, n - 2) * (p.k === 'P' ? 1.5 : 2.6) - rest * (q.shop.rc === S.y ? 9 : 6.5), 0, 100); p.mor = clamp(p.mor + rest * .7 - (n === 6 ? .8 : 0), 0, 100); }
    if (p.fat > 72 && !p.inj && !p.srv && S.ph !== 'off' && R.p(q.shop.rc === S.y ? .03 : .06)) L.hurt(S, p);
    /* 새 구종·새 수비 위치 */
    if (q.np && !p.srv) { q.np.w += q.plan.brk || 0; if (q.np.w >= C.NEWP) { const c = q.np.c, fb = FC.AB.fb(c), v = p.a.vel; p.rep[c] = [9, r1(v + ({ SI: -1.5, FC: -4.5, SL: -13, ST: -16, CU: -25, CH: -13, FS: -11.5, KN: -30 }[c] || -12)), clamp((fb ? p.a.stf : p.a.brk) - 1.8, 3, 20)]; const t = FC.sum(Object.values(p.rep), z => z[0]); for (const k in p.rep) p.rep[k][0] = Math.round(p.rep[k][0] / t * 100); q.np = null; C.logT(S, `새 구종 ${FC.PITCH[c].n} 습득`); L.mail(S, '투수코치', `${josa(FC.PITCH[c].n, '을/를')} 실전에서 쓸 수 있습니다`, '연습한 구종이 손에 익었습니다. 다음 등판부터 고를 수 있습니다.', {}); } }
    if (q.npos && !p.srv) { q.npos.w += q.plan.def || 0; if (q.npos.w >= C.NEWQ) { p.ps.push(q.npos.p); C.logT(S, `${FC.POS[q.npos.p]} 수비 연습 완료`); L.mail(S, '수비코치', `${FC.POS[q.npos.p]} 자리도 맡을 수 있습니다`, '기회가 한 자리 더 늘었습니다.', {}); q.npos = null; } }
    /* 2군에 있는데 직접 뛰지 않은 주는 요약 기록으로 처리 */
    if (reg && !act && !p.inj && !p.srv && !(q.fd > S.day - 6)) { const f0 = p.f ? Object.assign({}, p.f) : null; L.farm(S, p); const z = clamp(C.fz(p, f0), -1.6, 2); tr(S, z * 2.6 * (z > 0 ? 1 - q.tr / 120 : .7)); C.xp(S, z); }
    if (!p.srv) { const b = clamp(50 + (p.ov - 65) * 1.7, 12, 92); q.tr = clamp(q.tr + (b - q.tr) * .03 + (n >= 4 ? .35 : 0), 0, 100); }
    q.pop = clamp(q.pop + ((act ? clamp((p.ov - 55) * 1.8, 5, 95) : 5) - q.pop) * .008, 0, 100);
    const g = {}; for (const k in p.a) { const d = p.a[k] - o0[k]; if (Math.abs(d) >= .005 && k !== 'gb' && k !== 'hb' && k !== 'vmx') g[k] = r2(d); } q.wk = { d: S.day, g, ov: p.ov - v0, ov1: p.ov }; C.snap(S);
  };
  C.NEWP = 14; C.NEWQ = 16;
  /* 종합 능력의 변화를 매주 한 점씩 남긴다. 길어지면 오래된 쪽을 성기게 줄인다 */
  C.snap = S => { const p = C.me(S), q = S.ply, g = q.gw = q.gw || []; g.push([S.y, S.day, r1(Rt.ovRaw(p, p.ps[0]))]); if (g.length > 150) q.gw = g.filter((x, i) => i % 2 === 0 || i > g.length - 30); };
  /* 2군 요약 기록의 한 주 성적 점수 */
  C.fz = (p, a) => { const b = p.f, d = k => b[k] - (a ? a[k] : 0); if (p.k === 'P') { const o = d('O') || 1; return (4.6 - d('ER') * 27 / o) * .32 + (d('SO') - d('BB')) * .05; } const pa = d('PA') || 1; return ((d('H') + d('BB')) / pa - .35) * 6 + (d('H') + d('D') + 3 * d('HR')) / Math.max(1, d('AB')) * 1.6 - .7; };

  /* ---------- 경기 뒤 평가 ---------- */
  C.score = (p, g) => p.k === 'B' ? (g[3] * .55 + g[4] * 1.5 + g[5] * .35 + g[6] * .25 + g[7] * .33 + g[9] * .25 - (g[2] - g[3]) * .22 - .45) / 1.25 : (g[2] * .19 - g[5] * .85 + g[7] * .13 - g[6] * .16 - g[3] * .1 + (g[9] === 'W' ? .5 : g[9] === 'S' ? .9 : g[9] === 'H' ? .4 : 0) - .28) / (g[2] >= 9 || p.ps[0] === 'SP' ? 2.6 : 1.05);
  /* 경기 경험. 직접 친 날은 30% 더 얻는다 */
  C.xp = (S, z, g) => { const p = C.me(S), x = p.k === 'B' ? { con: .006, hit: .008, eye: .004 } : { stf: .006, brk: .006, ctl: .006 }; if (g && p.k === 'B') { x.pow = g[4] * .013; x.eye += g[7] * .006; x.stl = g[9] * .012; } if (g && p.k === 'P') { x.stf += g[7] * .0022; x.sta = g[2] * .0012; } C.gain(S, x, clamp(1 + z * .7, .3, 2.6) * (S.ply.dd === S.day ? 1.3 : 1)); };
  C.after = (S, g, farm) => {
    const p = C.me(S), q = S.ply, z = clamp(C.score(p, g), -1.7, 2.4), po = S.ph === 'post' ? 1.5 : 1, t0 = q.tr; tr(S, (z > 0 ? z * 1.5 * (1 - q.tr / 125) : z * 1.2 * (q.tr / 75)) * po * (farm ? 1.1 : 1));
    if (!farm) q.pop = clamp(q.pop + (Math.max(0, z) * .32 * (1 - q.pop / 112) + (p.k === 'B' ? g[4] * .25 : 0)) * po, 0, 100);
    p.mor = clamp(p.mor + z * (q.shop.mt === S.y && z < 0 ? .4 : .9), 0, 100); C.xp(S, z, g); q.sp = r1((q.sp || 0) + clamp(.12 + z * .12, .03, .5) * (farm ? .8 : po)); q.lz = z; q.ld = r1(q.tr - t0); return z;
  };
  C.tot = (S, p) => { const B = p.k === 'B', o = { G: 0, H: 0, HR: 0, RBI: 0, SB: 0, AB: 0, PA: 0, W: 0, SV: 0, HD: 0, SO: 0, O: 0, ER: 0, L: 0, D: 0, R: 0 }, s = p.s || {}; for (const x of p.h) if (B) { o.G += x[2]; o.PA += x[3]; o.AB += x[4]; o.R += x[5]; o.H += x[6]; o.D += x[7]; o.HR += x[9]; o.RBI += x[10]; o.SB += x[14] || 0; } else { o.G += x[2]; o.W += x[4]; o.L += x[5]; o.SV += x[6]; o.HD += x[7]; o.O += x[8]; o.SO += x[13]; o.ER += x[15]; } if (S.ph !== 'off') for (const k in o) if (s[k] && !(k === 'SO' && B)) o[k] += s[k]; return o; };
  const MS = { B: [['H', [1, 100, 500, 1000, 1500, 2000, 2500], '안타'], ['HR', [1, 50, 100, 200, 300, 400], '홈런'], ['SB', [1, 100, 200, 300], '도루'], ['RBI', [500, 1000, 1500], '타점']], P: [['SO', [1, 100, 500, 1000, 1500, 2000], '탈삼진'], ['W', [1, 50, 100, 150, 200], '승'], ['SV', [1, 50, 100, 200, 300], '세이브'], ['HD', [1, 50, 100, 200], '홀드']] };
  C.miles = (S, p) => {
    const q = S.ply; if (!q.own) return; const t = C.tot(S, p);
    if (!q.ms.dbt) { q.ms.dbt = S.day; C.logT(S, `1군 데뷔 (${tn(p.t)})`); L.news(S, 'ms', `${tn(p.t)} ${p.n}, 1군 데뷔`, { t: p.t, p: p.id }); q.pop += 2; }
    for (const [k, ls, n] of MS[p.k]) for (const v of ls) if (t[k] >= v && !q.ms[k + v]) { q.ms[k + v] = S.day; const x = v === 1 ? `프로 첫 ${n}` : `통산 ${v}${n}`; q.sp = r1((q.sp || 0) + (v === 1 ? 1 : 3)); C.logT(S, x); q.pop = clamp(q.pop + (v === 1 ? 1 : 3), 0, 100); L.news(S, 'ms', `${tn(p.t)} ${p.n}, ${x}`, { t: p.t, p: p.id }); q.nm = x; }
  };

  /* 이미 넘긴 기록은 다시 알리지 않는다 */
  C.miles0 = (S, p) => { const t = C.tot(S, p); for (const [k, ls] of MS[p.k]) for (const v of ls) if (t[k] >= v) S.ply.ms[k + v] = 1; };

  /* ---------- 2군 경기 ---------- */
  C.farmM = S => {
    const p = C.me(S), q = S.ply; if (S.ph !== 'reg' || D.wd(S.day) === 1 || p.inj || p.srv || C.act(S)) return null; if (q.fm && q.fm.d === S.day) return q.fm.s ? null : q.fm;
    if (p.k === 'P' && (p.fat || 0) > (p.ps[0] === 'SP' ? 18 : 34)) return null;
    const r = new FC.Rng(FC.hash(S.id + S.day)), o = r.pick(TID.filter(t => t !== p.t)), hm = r.p(.5); return (q.fm = { d: S.day, h: hm ? p.t : o, a: hm ? o : p.t, k: 3, s: 0, i: -1, tm: 20, wd: 0 });
  };
  C.mkFarm = (S, m) => {
    C.clean(S); const R = FC.R, h = C.me(S), used = new Set(Object.values(S.pl).map(p => p.n));
    const add = (id, pos) => { const p = Nm.make({ S, R, n: Nm.ko(R, used), t: id, pos, ps: [pos], by: S.y - R.i(19, 24), ov: R.i(38, 47), pot: 50 }); used.add(p.n); p.tmp = 1; p.no = R.i(100, 129); S.pl[p.id] = p; return p; };
    const side = id => {
      const T = S.T[id], A = L.roster(S, id).filter(p => !p.srv && !(p.dy > S.y) && Sq.ok(p, S.day) && !T.act.includes(p.id) && !p.tmp && (p.k === 'B' || (p.fat || 0) < 40)), B = A.filter(p => p.k === 'B'), P = A.filter(p => p.k === 'P').sort(by(p => p.a.sta, 1));
      for (const pos of ['C', 'SS', 'CF', '2B', '3B', '1B', 'LF', 'RF']) if (!B.some(p => p.ps[0] === pos || (p !== h && p.ps.includes(pos)))) B.push(add(id, pos)); if (B.filter(p => p.ps[0] === 'C').length < 2) B.push(add(id, 'C')); while (B.length < 12) B.push(add(id, R.pick(['LF', 'RF', '1B', '2B', 'SS']))); if (!P.some(p => p.a.sta > 11)) P.unshift(add(id, 'SP')); while (P.length < 7) P.push(add(id, 'RP'));
      const mine = id === h.t, sp = mine && h.k === 'P' ? h.id : P[mine ? 0 : R.i(0, Math.min(2, P.length - 1))].id, X = { act: B.concat(P).map(p => p.id), rot: [sp], ri: 0, role: {}, lu: {}, nsp: null };
      const s = FC.mkSide(id, S.pl, Sq.sheet(X, S.pl, S.day, { sp, bonus: mine && h.k === 'B' ? { [h.id]: 26 } : {} }), { hook: 2, steal: 2, bunt: 1 }); s.role = Sq.roles(s.pen.map(x => S.pl[x])); return s;
    };
    const g = new FC.Game({ home: side(m.h), away: side(m.a), park: FC.TEAMS[m.h].park, max: 10, live: true }); if (h.k === 'P' && h.ps[0] !== 'SP') g[m.h === h.t ? 'h' : 'a'].pst.lim = 27; return g;
  };
  C.clean = S => { for (const id in S.pl) if (S.pl[id].tmp) delete S.pl[id]; };
  /* keep: 화면에서 기록을 더 볼 수 있게 임시 선수를 남겨 둔다 */
  C.recFarm = (S, m, g, keep) => {
    const p = C.me(S), q = S.ply, s = m.h === p.t ? g.h : g.a, b = s.bat[p.id], z = s.pit[p.id]; m.s = 1; m.r = [g.a.r, g.h.r]; m.ln = [g.a, g.h].map(x => ({ t: x.id, r: x.r, h: x.hits, e: x.err, ln: x.line.slice() })); let row;
    if (p.k === 'B') { const f = p.f = p.f || { G: 0, PA: 0, AB: 0, H: 0, D: 0, HR: 0, BB: 0, SO: 0, SB: 0 }; if (b) for (const k in f) f[k] += b[k]; const x = b || FC.zb(); row = [m.d, m.h === p.t ? m.a : '@' + m.h, x.AB, x.H, x.HR, x.RBI, x.R, x.BB + x.HB, x.SO, x.SB]; p.fat = clamp((p.fat || 0) + 4, 0, 100); }
    else { const f = p.f = p.f || { G: 0, O: 0, H: 0, HR: 0, BB: 0, SO: 0, ER: 0 }; if (z) for (const k in f) f[k] += z[k]; const x = z || FC.zp(); row = [m.d, m.h === p.t ? m.a : '@' + m.h, x.O, x.H, x.R, x.ER, x.BB, x.SO, x.NP, x.W ? 'W' : x.L ? 'L' : '']; p.fat = clamp((p.fat || 0) + (p.ps[0] === 'SP' ? x.NP * 1.02 : 16 + x.NP * 1.15), 0, 120); }
    q.fl.push(row); if (q.fl.length > 12) q.fl.shift(); q.fd = m.d; m.row = row; C.after(S, row, 1); if (!keep) C.clean(S);
  };

  /* 오늘 내 역할 */
  C.today = S => {
    const p = C.me(S), q = S.ply; if (!p || q.ret) return { r: 'ret' }; if (p.srv) return { r: 'army' }; if (S.ph !== 'reg' && S.ph !== 'post') return { r: 'off' }; if (p.inj) return { r: 'inj' };
    const m = L.my(S) || (S.ass && L.games(S, S.day).find(x => x.k === 2)); if (!C.act(S)) { const f = C.farmM(S); return f ? { r: 'farm', m: f } : { r: 'wait2' }; } if (!m) return { r: 'none' };
    if (m.k === 2) { const A = S.ass || {}, s = ['DR', 'NA'].find(x => A[x] && (A[x].order.some(o => o.id === p.id) || A[x].sp === p.id || A[x].pen.includes(p.id) || A[x].bench.includes(p.id))); return s ? { r: 'as', m, s } : { r: 'none' }; }
    const T = S.T[p.t], sp = L.sp(S, p.t); if (p.k === 'P') return sp === p.id ? { r: 'sp', m } : T.rot.includes(p.id) ? { r: 'rest', m } : { r: 'pen', m };
    const sd = L.side(S, p.t, L.sp(S, m.h === p.t ? m.a : m.h)), i = sd.order.findIndex(x => x.id === p.id); return i >= 0 ? { r: 'start', m, i, pos: sd.order[i].pos } : { r: 'bench', m };
  };
  C.plays = S => ['sp', 'start', 'pen', 'bench', 'farm', 'as'].includes(C.today(S).r);

  /* ---------- 시즌 목표 ---------- */
  C.mkGoals = S => {
    const p = C.me(S), o = p.ov, g = []; const add = (k, n, t, lo) => g.push({ k, n, t, lo: lo || 0 });
    if (p.k === 'B') { const l = Rt.batLine(p.a), hr = Math.max(2, Math.round(l.HR * 560)), sb = Math.round(21 * Math.exp(.14 * (p.a.stl - 12.5))); if (o < 58) { add('G', 40, '1군 40경기 출전'); add('H', 30, '안타 30개'); } else if (o < 67) { add('G', 100, '1군 100경기 출전'); add('H', 90, '안타 90개'); } else if (o < 76) { add('PA', 446, '규정타석 채우기'); add('AVG', .28, '타율 .280 이상(200타석)'); } else { add('AVG', o < 84 ? .295 : .315, `타율 ${o < 84 ? '.295' : '.315'} 이상(200타석)`); add('WAR', o < 84 ? 4 : 6.5, `WAR ${o < 84 ? '4.0' : '6.5'}`); } if (sb > hr * 1.3) add('SB', Math.max(4, Math.round(sb * (o < 58 ? .25 : o < 67 ? .7 : 1))), ''); else add('HR', Math.max(2, Math.round(hr * (o < 58 ? .28 : o < 67 ? .75 : 1.05))), ''); g[2].t = `${g[2].k === 'SB' ? '도루' : '홈런'} ${g[2].n}개`; }
    else if (p.ps[0] === 'SP') { if (o < 58) { add('G', 8, '1군 8경기 등판'); add('O', 90, '30이닝 소화'); add('SO', 25, '탈삼진 25개'); } else if (o < 67) { add('GS', 15, '선발 15경기'); add('W', 5, '5승'); add('ERA', 4.9, '평균자책 4.90 이하(50이닝)', 1); } else if (o < 76) { add('O', 432, '규정이닝 144이닝'); add('W', 9, '9승'); add('ERA', 4.4, '평균자책 4.40 이하(50이닝)', 1); } else { add('W', o < 84 ? 12 : 15, `${o < 84 ? 12 : 15}승`); add('SO', o < 84 ? 130 : 165, `탈삼진 ${o < 84 ? 130 : 165}개`); add('ERA', o < 84 ? 3.9 : 3.3, `평균자책 ${o < 84 ? '3.90' : '3.30'} 이하(50이닝)`, 1); } }
    else { if (o < 64) { add('G', 25, '1군 25경기 등판'); add('HD', 3, '홀드 3개'); add('ERA', 5, '평균자책 5.00 이하(20이닝)', 1); } else if (o < 74) { add('G', 50, '50경기 등판'); add('HD', 12, '홀드 12개'); add('ERA', 4, '평균자책 4.00 이하(20이닝)', 1); } else { add('G', 55, '55경기 등판'); add('SVHD', 25, '세이브와 홀드 합계 25개'); add('ERA', 2.9, '평균자책 2.90 이하(20이닝)', 1); } }
    S.ply.goals = g;
  };
  C.gval = (S, g) => { const p = C.me(S), s = p.s || {}; return g.k === 'AVG' ? (s.PA >= 200 ? L.rate.AVG(s) : 0) : g.k === 'ERA' ? (s.O >= (p.ps[0] === 'SP' ? 150 : 60) ? L.rate.ERA(s) : 99) : g.k === 'WAR' ? L.war(S, p) : g.k === 'SVHD' ? s.SV + s.HD : s[g.k] || 0; };
  C.gok = (S, g) => g.lo ? C.gval(S, g) <= g.n : C.gval(S, g) >= g.n;
  C.gtxt = (S, g) => { const v = C.gval(S, g); return g.k === 'AVG' ? (v ? FC.f3(v) : '타석 부족') : g.k === 'ERA' ? (v < 99 ? v.toFixed(2) : '이닝 부족') : g.k === 'WAR' ? v.toFixed(1) : g.k === 'O' ? `${FC.ip(v)}이닝` : String(v); };

  /* ---------- 하루 마감 ---------- */
  C.daily = (S, out) => {
    const p = C.me(S), q = S.ply; if (!p || !q || q.ret) return; const d = S.day, R = FC.R, G = p.gl && p.gl[p.gl.length - 1]; q.nm = null;
    if (G && G[0] === d && q.gd !== d) { q.gd = d; if (!(p.k === 'B' && !G[2] && !G[7])) C.after(S, G); C.miles(S, p); }
    if (q.shop.rc === S.y && p.fat) p.fat = Math.max(0, p.fat - 1.2);
    if (S.ph === 'reg' || S.ph === 'camp') { const a = C.act(S); if (a !== q.in && S.ph === 'reg') { if (a) { L.mail(S, '운영팀', '1군에 등록됐습니다', '감독이 1군으로 불렀습니다. 기회를 살려 봅시다.', { imp: 1 }); if (q.own && !q.ms.call) { q.ms.call = d; C.logT(S, '처음으로 1군 등록'); } } else if (!p.inj) L.mail(S, '운영팀', '2군으로 내려갑니다', '감독이 2군에서 경기 감각을 더 쌓자고 합니다. 2군 경기에서 좋은 모습을 보이면 다시 올라갈 수 있습니다.', { imp: 1 }); if (!p.inj) out.push({ k: 'hero' }); } q.in = a; }
    if (D.wd(d) === 1) C.weekly(S, out);
    if (q.y !== S.y) { q.y = S.y; C.newYear(S); }
    if (q.oi && !p.inj && !p.srv) { L.mail(S, '의무팀', '부상에서 돌아왔습니다', '재활을 마쳤습니다. 다시 뛸 수 있습니다.', { imp: 1 }); out.push({ k: 'hero' }); } q.oi = p.inj ? 1 : 0;
    if (q.os && !p.srv) { C.logT(S, '전역'); L.mail(S, '운영팀', '전역을 축하합니다', '군 복무를 마치고 팀에 돌아왔습니다. 1군 자리를 다시 따내야 합니다.', { imp: 1 }); q.tr = clamp(40 + (p.ov - 60), 25, 75); out.push({ k: 'hero' }); } q.os = p.srv ? 1 : 0;
    const o = S.ph === 'off' ? M.offDates(S) : null;
    if (o) C.offday(S, d, o, out);
    if (S.y === 2030 && q.own && p.mil === 1 && !p.srv && d === D.of(2030, 9, 28) && p.ov >= 72) { if (R.p(.84)) { p.mil = 0; C.logT(S, '아시안게임 금메달, 병역 혜택'); L.mail(S, '국가대표팀', '아시안게임 금메달', '대표팀이 금메달을 땄습니다. 게임 설정에 따라 병역 혜택을 받습니다.', { imp: 1 }); q.pop = clamp(q.pop + 12, 0, 100); } else L.mail(S, '국가대표팀', '아시안게임을 마쳤습니다', '대표팀이 금메달에 닿지 못했습니다. 병역은 그대로 남습니다.', { imp: 1 }); out.push({ k: 'hero' }); }
    if (!q.ev && !p.srv && d >= q.evd && !C.quiet) { C.event(S); if (q.ev) out.push({ k: 'hero' }); }
  };

  /* ---------- 비시즌 ---------- */
  C.offday = (S, d, o, out) => {
    const p = C.me(S), q = S.ply, R = FC.R, age = S.y + 1 - p.by, ask = (t, x, os) => { q.ev = { d, t, x, o: os }; out.push({ k: 'hero' }); };
    if (d === S.off.d0 + 1 && q.rv !== S.y) {
      q.rv = S.y; const w = L.war(S, p); q.war = r1(q.war + w); q.cash = r1(q.cash + p.ct.s * .55); const ok = q.goals.filter(g => C.gok(S, g)), aw = (p.aw || []).filter(x => x[0] === S.y).map(x => x[1]); q.done = { y: S.y, n: ok.length, w, aw, rk: S.rk ? S.rk.indexOf(p.t) + 1 : 0 };
      if (ok.length) { q.sp = r1((q.sp || 0) + ok.length * 3); q.pop = clamp(q.pop + ok.length * 3, 0, 100); q.cash = r1(q.cash + ok.length * .2); if (S.y - p.by <= 27) p.pot = Math.min(99, p.pot + ok.length); }
      for (const x of aw) C.logT(S, x); if (S.rk && S.rk[0] === p.t && C.act(S)) { C.logT(S, '한국시리즈 우승'); q.ch = (q.ch || 0) + 1; }
      q.fa = p.ct.y <= 0 && !p.srv && !p.fr && p.svc >= 7.6 ? 1 : 0; q.ng = p.ct.y <= 0 && !p.fr && !p.srv ? 1 : 0;
      if (!p.srv) L.mail(S, '구단 사무국', `${S.y} 시즌 결산`, `${p.k === 'B' ? `${p.s.G}경기 타율 ${FC.avg3(p.s.H, p.s.AB)}, ${p.s.HR}홈런, ${p.s.RBI}타점` : `${p.s.G}경기 ${p.s.W}승 ${p.s.L}패 ${p.s.SV}세이브 ${p.s.HD}홀드, 평균자책 ${FC.era(p.s.ER, p.s.O)}`}, WAR ${w.toFixed(1)}. 시즌 목표는 3개 중 ${ok.length}개를 이뤘습니다.${aw.length ? ` 수상: ${aw.join(', ')}.` : ''}`, { imp: 1 });
      if (age >= 42 && !p.srv) return ask('유니폼을 벗을 때가 됐습니다', '긴 시간을 그라운드에서 보냈습니다. 구단이 은퇴 경기를 준비하겠다고 합니다.', [['은퇴한다', { fn: 'retire' }, '']]);
      if (age >= 34 && !p.srv) return ask('선수 생활을 이어 갈까요?', `내년이면 ${age}세입니다. 몸은 예전 같지 않지만 경험이 쌓였습니다.`, [['계속 뛴다', { mor: 4 }, '한 시즌 더 준비합니다.'], ['은퇴한다', { fn: 'retire' }, '']]);
    }
    if (p.srv) return;
    if (d === o.fa && (q.fa || (p.svc >= 7 && p.ov >= 83 && age <= 32 && p.ct.y <= 1 && !p.fr))) {
      const fa = q.fa, ab = p.ov >= 80 && age <= 34; const os = []; if (fa) os.push(['FA를 신청한다', { fn: 'fa' }, '']); if (ab) os.push([fa ? '해외 진출을 알아본다' : '포스팅으로 해외 진출에 도전한다', { fn: 'mlb' }, '']); os.push(['지금 구단에 남는다', { fn: 'stay' }, '']); q.fa = 0;
      return ask(fa ? 'FA 자격을 얻었습니다' : '해외 구단이 관심을 보입니다', fa ? '다른 구단의 제안을 받아 보거나 지금 팀에 남을 수 있습니다.' : '등록 일수를 채워 포스팅을 신청할 수 있습니다. 성사되면 KBO 커리어는 여기서 마무리합니다.', os);
    }
    if (q.fao && d >= q.fao.exp) { const b = q.fao.o.slice().sort(by(x => x.s * x.y, 1))[0]; if (b) C.faTake(S, b.t); }
    if (d === o.mil && q.own && p.mil === 1 && age >= 21) {
      const os = []; if (age <= 27) os.push(['상무에 지원한다', { fn: 'army1' }, '']); os.push(['현역으로 입대한다', { fn: 'army2' }, '']); if (age < 28) os.push(['나중에 정한다', {}, '올해는 야구에 집중합니다.']);
      return ask('군 복무를 어떻게 할까요?', `아직 병역을 마치지 않았습니다. 18개월 동안 자리를 비우며, 상무에서는 야구를 계속해 실력을 지킬 수 있습니다.${age >= 28 ? ' 더는 미룰 수 없습니다.' : ''}`, os);
    }
    if (d === o.nego && q.ng) { q.ng = 0; const s = p.ct.s, w = L.war(S, p); return ask('연봉 협상', `구단이 ${S.y + 1} 시즌 연봉으로 ${FC.wonS(s)}을 제시했습니다. 올해 WAR은 ${w.toFixed(1)}입니다.`, [['그대로 사인한다', { fn: 'nego', a: 0 }, ''], ['15% 더 달라고 한다', { fn: 'nego', a: 1 }, ''], ['구단에 맡기고 훈련에 집중한다', { fn: 'nego', a: 2 }, '']]); }
  };
  C.newYear = S => { const q = S.ply; q.shop = {}; q.fl = []; q.fm = null; q.in = C.act(S); C.mkGoals(S); q.evd = S.day + 5; };
  C.DO = {
    retire: S => { C.end(S, 'ret'); return ''; },
    stay: S => { const p = C.me(S); tr(S, 6); p.mor = clamp(p.mor + 4, 0, 100); return '지금 팀에 남기로 했습니다. 감독과 팬들이 반깁니다.'; },
    fa: S => { C.faOffers(S); return `${S.ply.fao.o.length}개 구단이 제안을 보냈습니다. 홈 화면에서 고를 수 있습니다.`; },
    mlb: S => { const p = C.me(S), R = FC.R; if (R.p(clamp(.45 + (p.ov - 82) * .07, .2, .95))) { C.logT(S, '해외 리그 진출'); C.end(S, 'mlb'); return ''; } tr(S, -2); p.mor = clamp(p.mor - 6, 0, 100); return '기대한 조건이 나오지 않아 국내에 남습니다. 내년에 다시 도전할 수 있습니다.'; },
    army1: S => { const p = C.me(S); if (FC.R.p(clamp(.5 + (p.ov - 50) * .03, .35, .97))) { S.ply.army = 1; M.toArmy(S, p, '상무 입대'); C.logT(S, '상무 입대'); return `합격했습니다. 전역일은 ${D.full(p.srv)}입니다.`; } return '올해는 뽑히지 않았습니다. 내년에 다시 지원할 수 있습니다.'; },
    army2: S => { const p = C.me(S); S.ply.army = 2; M.toArmy(S, p, '입대'); C.logT(S, '현역 입대'); return `전역일은 ${D.full(p.srv)}입니다. 돌아올 때는 감각을 다시 끌어올려야 합니다.`; },
    nego: (S, a) => { const p = C.me(S), s = p.ct.s, w = L.war(S, p), R = FC.R; if (a === 0) { p.mor = clamp(p.mor + 2, 0, 100); return `${FC.wonS(s)}에 사인했습니다.`; } if (a === 2) { tr(S, 5); return `${FC.wonS(s)}에 사인했습니다. 감독의 신뢰가 올랐습니다.`; } if (R.p(clamp(.3 + w * .09 + (S.ply.tr - 50) * .005, .08, .88))) { p.ct.s = r2(s * 1.15); return `구단이 받아들였습니다. 연봉 ${FC.wonS(p.ct.s)}입니다.`; } tr(S, -4); p.ct.s = r2(Math.max(.33, s * .98)); return `협상이 길어진 끝에 ${FC.wonS(p.ct.s)}에 사인했습니다. 감독의 신뢰가 조금 떨어졌습니다.`; }
  };
  C.faOffers = S => {
    const p = C.me(S), R = FC.R, f = M.faRow(S, p, p.t), o = [];
    for (const t of TID) { const g = M.gain(S, t, p), sp = M.space(S, t), own = t === p.t; if (!own && (M.count(S, t) >= M.LIMIT || sp < f.s * .45 || g < -3)) continue; const s = r1(Math.min(f.s * R.f(.86, 1.12) * clamp(1 + g * .012, .85, 1.25), Math.max(sp, f.s * .7), Rt.value(p, S.y + 1) * 1.5)); if (own || R.p(clamp(.5 + g * .05, .2, .95))) o.push({ t, s: Math.max(.5, s), y: clamp(f.y + (R.p(.25) ? 1 : 0) - (R.p(.25) ? 1 : 0), 1, 5), r: M.gain(S, t, p) > 2 ? '주전' : '경쟁' }); }
    S.ply.fao = { f, o: o.sort(by(x => x.s * x.y, 1)).slice(0, 6), exp: D.of(S.y + 1, 1, 5) };
  };
  C.faTake = (S, t) => { const q = S.ply, p = C.me(S), x = q.fao && q.fao.o.find(z => z.t === t); if (!x) return; const from = p.t; S.faN = S.faN || {}; M.faSign(S, q.fao.f, x); q.fao = null; q.ng = 0; if (t !== from) { q.tr = clamp(58 + (p.ov - 70) * .8, 45, 88); q.pop = clamp(q.pop + 3, 0, 100); C.logT(S, `FA로 ${FC.TEAMS[t].full} 이적. ${x.y}년 총액 ${FC.wonS(x.s * x.y)}`); } else { tr(S, 5); C.logT(S, `${josa(tn(t), '과/와')} FA 계약. ${x.y}년 총액 ${FC.wonS(x.s * x.y)}`); } q.cash = r1(q.cash + x.s * .5); };
  /* 트레이드 요청 */
  C.askTrade = S => {
    const p = C.me(S), q = S.ply; if (!M.window(S)) return ['지금은 트레이드 기간이 아닙니다.', 0]; if (q.tq > S.day - 50) return ['최근에 이미 요청했습니다. 시간이 지난 뒤 다시 할 수 있습니다.', 0]; const e = M.canTrade(S, p); if (e) return [e, 0]; q.tq = S.day; tr(S, -5);
    const c = TID.filter(t => t !== p.t && M.count(S, t) < M.LIMIT).map(t => [t, M.gain(S, t, p)]).sort((a, b) => b[1] - a[1])[0]; if (c && FC.R.p(clamp(.42 + c[1] * .025, .15, .85))) { const from = p.t; M.move(S, p, c[0]); L.news(S, 'tx', `${tn(from)} ${p.n}, ${tn(c[0])} 유니폼 입는다`, { t: c[0], p: p.id }); M.tx(S, c[0], '트레이드', `${p.n} 영입`, p.id); L.aiRoster(S, c[0]); L.fixRoster(S, from); q.tr = clamp(46 + (p.ov - 64), 34, 80); q.in = C.act(S); C.logT(S, `트레이드로 ${FC.TEAMS[c[0]].full} 이적`); return [`${FC.TEAMS[c[0]].full}로 옮깁니다. 새 감독의 신뢰를 얻어야 합니다.`, 1]; }
    return ['조건이 맞는 구단이 없었습니다. 감독의 신뢰가 조금 떨어졌습니다.', 0];
  };
  C.SHOP = { tr: ['개인 트레이너', '훈련 성장이 12% 빨라집니다.', .6], rc: ['전담 재활 트레이너', '피로가 빨리 풀리고 부상 위험이 줍니다.', .8], an: ['전력 분석관', '타석에서 예상 구종을, 마운드에서 타자의 약점을 보여 줍니다.', .5], mt: ['멘탈 코치', '부진해도 사기가 덜 떨어집니다.', .4] };
  C.buy = (S, k) => { const q = S.ply, c = C.SHOP[k][2]; if (q.shop[k] === S.y || q.cash < c) return false; q.cash = r1(q.cash - c); q.shop[k] = S.y; return true; };

  /* ---------- 은퇴와 평가 ---------- */
  C.end = (S, k) => { const p = C.me(S), q = S.ply; q.ev = null; q.ret = { k, y: S.y, d: S.day, t: p.t }; if (k === 'ret') C.logT(S, `${tn(p.t)}에서 은퇴`); L.news(S, 'tx', k === 'mlb' ? `${tn(p.t)} ${p.n}, 해외 리그 진출` : `${tn(p.t)} ${p.n}, 현역 은퇴`, { t: p.t, p: p.id }); };
  C.hof = S => {
    const p = C.me(S), q = S.ply, t = C.tot(S, p), A = p.aw || [], n = re => A.filter(x => re.test(x[1])).length, mvp = n(/^MVP/), gg = n(/골든글러브/), tt = A.length - mvp - gg;
    const s = q.war * 1 + mvp * 8 + gg * 3 + Math.max(0, tt) * 2 + (q.ch || 0) * 2 + (p.k === 'B' ? t.H / 110 + t.HR / 28 : t.W / 9 + t.SV / 24 + t.HD / 30 + t.SO / 160);
    return { s: Math.round(s), t, mvp, gg, tt, x: s >= 110 ? ['전설', '한국 야구를 대표하는 선수로 남습니다. 명예의 전당 첫해 헌액이 확실합니다.'] : s >= 75 ? ['명예의 전당', '명예의 전당에 이름을 올립니다. 구단은 등번호를 영구결번으로 남깁니다.'] : s >= 45 ? ['구단의 별', '팬들이 오래 기억할 이름입니다. 구단 역사에 뚜렷한 자취를 남겼습니다.'] : s >= 22 ? ['꾸준한 주전', '맡은 자리를 오래 지켰습니다. 동료들이 먼저 찾는 선수였습니다.'] : s >= 8 ? ['1군 선수', '치열한 1군 무대에서 자기 자리를 만들었습니다.'] : ['도전한 선수', '기록은 짧지만 그라운드에서 보낸 시간은 남습니다.'] };
  };

  /* ---------- 사건 ---------- */
  /* [조건, 가중치, 제목, 내용, [[고르기, 효과, 결과], …]]. 효과의 p 는 [확률, 성공 효과, 성공 결과, 실패 효과, 실패 결과] */
  const B = p => p.k === 'B', slump = (S, p) => p.gl.length >= 5 && FC.avg(p.gl.slice(-5).map(g => C.score(p, g))) < -.45, hot = (S, p) => p.gl.length >= 5 && FC.avg(p.gl.slice(-5).map(g => C.score(p, g))) > .75, reg = S => S.ph === 'reg';
  C.EV = [
    [() => 1, 3, '팬 사인회', '구단이 이번 주 사인회에 나와 달라고 부탁합니다.', [['끝까지 사인한다', { pop: 4, fat: 6 }, '줄 끝까지 모두 만났습니다. 이름을 부르는 팬이 늘었습니다.'], ['정해진 시간만 참석한다', { pop: 1.5, fat: 2 }, '짧지만 반갑게 인사했습니다.'], ['훈련에 집중한다', { x: 1, tr: 1 }, '코치가 늦은 시간까지 남은 모습을 지켜봤습니다.']]],
    [(S, p) => B(p), 3, '타격폼 수정 제안', '타격코치가 장타를 늘리려면 스윙 궤도를 바꿔 보자고 합니다.', [['과감하게 바꾼다', { p: [.6, { a: { pow: .4, gap: .3 } }, '새 스윙이 몸에 맞습니다. 타구에 힘이 실립니다.', { a: { con: -.3, pow: .15 }, mor: -4 }, '타이밍이 흔들립니다. 적응에 시간이 걸릴 것 같습니다.'] }, ''], ['조금만 손본다', { a: { con: .12, pow: .15 } }, '큰 변화 없이 다듬었습니다.'], ['지금 폼을 지킨다', { mor: 3 }, '익숙한 스윙을 믿기로 했습니다.']]],
    [(S, p) => !B(p), 3, '구속을 올리는 훈련', '투수코치가 하체를 더 쓰는 투구폼을 권합니다. 구속은 오르지만 몸에 부담이 갑니다.', [['받아들인다', { p: [.68, { a: { vel: .9, stf: .35 } }, '공에 힘이 붙었습니다.', { a: { vel: .3 }, fat: 20, inj: .3 }, '팔이 무겁습니다. 무리한 것 같습니다.'] }, ''], ['제구를 먼저 다듬는다', { a: { ctl: .28 } }, '원하는 곳에 들어가는 공이 늘었습니다.'], ['지금 폼을 지킨다', { mor: 3 }, '하던 대로 준비합니다.']]],
    [(S, p) => slump(S, p), 9, '부진이 길어집니다', '최근 다섯 경기 내용이 좋지 않습니다. 어떻게 풀어 갈까요?', [['훈련량을 늘린다', { x: 2, fat: 12 }, '몸은 힘들지만 감각이 조금 돌아왔습니다.'], ['하루 푹 쉰다', { fat: -18, mor: 6 }, '머리를 비우고 나니 가벼워졌습니다.'], ['영상을 보며 원인을 찾는다', { eye: 1, cond: .8 }, '작은 버릇을 찾아 고쳤습니다.']]],
    [(S, p) => hot(S, p), 8, '수훈 선수 인터뷰', '좋은 흐름이 이어지자 방송 인터뷰 요청이 왔습니다.', [['동료들에게 공을 돌린다', { tr: 2.5, pop: 2 }, '감독과 동료들이 흐뭇해합니다.'], ['더 잘할 수 있다고 말한다', { pop: 5, tr: -1 }, '자신감 있는 말이 화제가 됐습니다.'], ['짧게 답하고 다음 경기를 준비한다', { cond: .6, mor: 2 }, '흐름을 지키는 데 집중합니다.']]],
    [() => 1, 3, '선배의 저녁 초대', '팀 선배가 밥을 사겠다고 합니다.', [['따라나선다', { a: { men: .25 }, tr: 1, fat: 3 }, '긴 시즌을 버티는 요령을 들었습니다.'], ['오늘은 쉰다', { fat: -8 }, '일찍 잠자리에 들었습니다.']]],
    [(S, p) => S.y - p.by >= 24, 3, '후배가 조언을 구합니다', '올해 입단한 후배가 훈련 방법을 묻습니다.', [['훈련을 함께한다', { tr: 2, fat: 4, a: { men: .15 } }, '가르치면서 나도 배웠습니다.'], ['요령만 짧게 알려 준다', { mor: 2 }, '후배가 고개를 끄덕입니다.']]],
    [(S, p, q) => q.pop >= 32, 4, '광고 촬영 제의', '스포츠 용품 회사가 광고 모델을 제안했습니다.', [['촬영한다', { cash: 1, fat: 8, pop: 3 }, '촬영을 마쳤습니다. 광고료가 들어왔습니다.'], ['쉬는 날로 미룬다', { cash: .5, fat: 2 }, '조건을 조금 낮추고 일정을 옮겼습니다.'], ['야구에 집중한다', { tr: 2.5 }, '감독이 태도를 높이 샀습니다.']]],
    [() => 1, 2, '어린이 야구 교실', '연고지 학교에서 하루 코치를 부탁합니다.', [['기꺼이 간다', { pop: 3, mor: 5, fat: 4 }, '아이들 덕분에 처음 야구를 시작한 날이 떠올랐습니다.'], ['사인볼을 보낸다', { pop: 1 }, '정성껏 사인한 공을 보냈습니다.']]],
    [(S, p, q) => reg(S) && !C.act(S), 7, '2군 감독 면담', '2군 감독이 요즘 생각을 묻습니다.', [['1군에서 뛰고 싶다고 말한다', { p: [.5, { tr: 6 }, '의지를 좋게 봤습니다. 1군에 추천하겠다고 합니다.', { tr: -2 }, '아직은 더 보여 줘야 한다는 답을 들었습니다.'] }, ''], ['부족한 점을 묻는다', { x: 2, tr: 1.5 }, '구체적인 과제를 받았습니다.'], ['지금처럼 준비하겠다고 한다', { mor: 3, tr: 1 }, '차분한 태도에 고개를 끄덕입니다.']]],
    [(S, p, q) => reg(S) && C.act(S) && q.tr < 40, 6, '줄어든 출전 기회', '최근 선발에서 빠지는 날이 늘었습니다.', [['감독을 찾아간다', { p: [.5, { tr: 7 }, '솔직한 대화 끝에 다음 경기 기회를 약속받았습니다.', { tr: -4 }, '실력으로 보여 달라는 말을 들었습니다.'] }, ''], ['묵묵히 훈련한다', { x: 2, tr: 2 }, '아무도 없는 경기장에서 땀을 흘렸습니다.']]],
    [(S, p) => reg(S) && p.fat > 45, 6, '몸이 무겁습니다', '훈련 뒤에도 근육이 풀리지 않습니다.', [['트레이너에게 알린다', { fat: -24, tr: -.5 }, '훈련 강도를 낮추고 회복에 신경 썼습니다.'], ['참고 뛴다', { p: [.78, { tr: 2.5 }, '큰 탈 없이 넘겼습니다. 투지를 인정받았습니다.', { inj: 1 }, '결국 탈이 났습니다.'] }, '']]],
    [(S, p) => B(p), 2, '새 방망이', '용품 담당자가 무게가 다른 방망이를 가져왔습니다.', [['가벼운 방망이', { a: { con: .2, pow: -.08 } }, '배트가 빠르게 돌아갑니다.'], ['무거운 방망이', { a: { pow: .2, con: -.08 } }, '맞으면 멀리 갑니다.'], ['쓰던 것을 쓴다', { mor: 2 }, '손에 익은 방망이가 최고입니다.']]],
    [(S, p) => !B(p), 2, '공인구 적응', '올해 공이 조금 미끄럽다는 말이 나옵니다.', [['변화구 그립을 바꿔 본다', { a: { brk: .22, ctl: -.08 } }, '공이 더 날카롭게 꺾입니다.'], ['낮게 던지는 연습을 한다', { a: { ctl: .15 } }, '낮은 코스가 안정됐습니다.'], ['그대로 던진다', { mor: 2 }, '걱정하지 않기로 했습니다.']]],
    [(S, p) => S.ph === 'camp', 5, '캠프 야간 훈련', '몇몇 선수가 저녁마다 남아서 훈련합니다.', [['함께한다', { x: 2.5, fat: 9, tr: 1.5 }, '손바닥이 갈라졌지만 뿌듯합니다.'], ['가볍게 몸만 푼다', { x: .7, fat: 2 }, '무리하지 않고 마쳤습니다.'], ['쉰다', { fat: -10, mor: 2 }, '긴 캠프입니다. 오늘은 쉽니다.']]],
    [(S, p, q) => S.ph === 'off' && q.cash >= .5, 6, '비시즌 해외 훈련', '따뜻한 곳에서 개인 훈련을 할 수 있습니다. 비용은 5,000만 원입니다.', [['다녀온다', { cash: -.5, x: 6, mor: 3 }, '한 달 동안 몸을 만들었습니다.'], ['국내에서 훈련한다', { x: 2.5 }, '익숙한 곳에서 꾸준히 준비했습니다.'], ['푹 쉰다', { fat: -40, mor: 8 }, '가족과 시간을 보냈습니다.']]],
    [(S, p, q) => S.ph === 'off' && q.pop >= 25, 4, '방송 출연', '야구 예능 프로그램에서 섭외가 왔습니다.', [['출연한다', { pop: 5, cash: .3 }, '입담이 좋다는 평을 들었습니다.'], ['사양한다', { x: 1.2 }, '그 시간에 몸을 한 번 더 움직였습니다.']]],
    [(S, p) => S.ph === 'off' && B(p), 3, '몸무게를 늘릴까요?', '트레이너가 근육을 3kg 늘려 보자고 합니다.', [['늘린다', { a: { pow: .35, spd: -.25 } }, '타구 속도가 빨라졌습니다. 발은 조금 무거워졌습니다.'], ['그대로 둔다', { a: { spd: .1 } }, '움직임이 가볍습니다.']]],
    [(S, p) => reg(S) && C.act(S), 3, '전력 분석 회의', '분석팀이 다음 상대의 버릇을 정리해 왔습니다.', [['자료를 꼼꼼히 본다', { cond: .8, fat: 2 }, '머릿속에 그림이 그려집니다.'], ['감각을 믿는다', { mor: 2 }, '생각을 줄이고 공에 집중합니다.']]],
    [(S, p) => reg(S), 2, '동기의 맹활약', '같은 해 입단한 다른 팀 선수가 연일 화제입니다.', [['자극으로 삼는다', { x: 1.5, fat: 4 }, '하루 훈련량을 늘렸습니다.'], ['내 길을 간다', { mor: 4 }, '비교하지 않기로 했습니다.']]],
    [() => 1, 2, '응원 편지', '몸이 아픈 어린이 팬이 편지를 보냈습니다.', [['직접 찾아간다', { pop: 3, mor: 8, fat: 3 }, '다음 경기에서 꼭 잘하겠다고 약속했습니다.'], ['답장과 유니폼을 보낸다', { pop: 1.5, mor: 4 }, '며칠 뒤 환하게 웃는 사진이 도착했습니다.']]],
    [(S, p) => reg(S) && C.act(S), 2, '팀 회식', '연승을 기념해 저녁 자리가 열렸습니다.', [['끝까지 함께한다', { mor: 6, tr: 1, fat: 7 }, '동료들과 한층 가까워졌습니다.'], ['인사하고 일찍 들어간다', { mor: 2, fat: -3 }, '다음 경기를 위해 일찍 쉬었습니다.']]]
  ];
  C.event = S => { const p = C.me(S), q = S.ply, R = FC.R, c = C.EV.map((e, i) => [i, e]).filter(([i, e]) => i !== q.le && i !== q.le2 && e[0](S, p, q)); q.evd = S.day + (S.ph === 'reg' ? R.i(9, 16) : S.ph === 'camp' ? R.i(11, 17) : R.i(15, 24)); if (!c.length || S.ph === 'post') return; const i = R.w(c.map(([i, e]) => [i, e[1]])), e = C.EV[i]; q.le2 = q.le; q.le = i; q.ev = { d: S.day, t: e[2], x: e[3], o: e[4] }; };
  const eff = (S, e) => {
    const p = C.me(S), q = S.ply; if (e.tr) tr(S, e.tr); if (e.mor) p.mor = clamp(p.mor + e.mor, 0, 100); if (e.fat) p.fat = clamp((p.fat || 0) + e.fat, 0, 100); if (e.pop) q.pop = clamp(q.pop + e.pop, 0, 100); if (e.cash) q.cash = r1(q.cash + e.cash); if (e.cond) p.cond = clamp(p.cond + e.cond, -2.5, 2.5); if (e.a) C.gain(S, e.a, 1, 1); if (e.eye) C.gain(S, p.k === 'B' ? { eye: .16 } : { ctl: .14 }, 1, 1);
    if (e.x) { const x = {}; for (const k in q.plan) for (const a in C.MENU[p.k][k][2]) x[a] = (x[a] || 0) + .03 * Math.max(.4, q.plan[k]) * C.MENU[p.k][k][2][a]; C.gain(S, x, e.x); } if (e.inj && FC.R.p(e.inj)) L.hurt(S, p);
  };
  const EN = { tr: '감독 신뢰', mor: '사기', fat: '피로', pop: '인기', cash: '자산' };
  C.effT = e => { const o = []; for (const k in EN) if (e[k]) o.push(`${EN[k]} ${k === 'cash' ? (e[k] > 0 ? '+' : '-') + FC.wonS(Math.abs(e[k])) : (e[k] > 0 ? '+' : '') + Math.round(e[k])}`); if (e.a) for (const k in e.a) o.push(`${Rt.NAME[k]} ${e.a[k] > 0 ? '상승' : '하락'}`); if (e.x || e.eye) o.push('훈련 효과'); if (e.cond) o.push('컨디션 상승'); return o.join(', '); };
  /* 고르기 → 결과 문장 */
  C.choose = (S, i) => {
    const q = S.ply, v = q.ev; if (!v || !v.o[i]) return null; const [, e, t] = v.o[i]; q.ev = null; if (e.fn) return { x: C.DO[e.fn](S, e.a), e: '' };
    if (e.p) { const ok = FC.R.p(e.p[0]), r = ok ? e.p[1] : e.p[3]; eff(S, r); return { x: ok ? e.p[2] : e.p[4], e: C.effT(r), ok }; } eff(S, e); return { x: t, e: C.effT(e) };
  };
})(typeof window !== 'undefined' ? window : globalThis);

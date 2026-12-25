/* 리그 진행: 새 게임, 일정, 하루 단위 진행, 기록·순위, 성장·부상, 포스트시즌, 시상 */
(function (root) {
  'use strict';
  const FC = root.FC, { Rt, Tr, Sq, D, clamp, by, josa } = FC;
  const L = FC.L = {};
  const TID = FC.TID, DP = (S, k) => FC.Dp ? FC.Dp.pk(S, k) : 0;
  Object.assign(FC.TEAMS, {
    DR: { id: 'DR', n: '드림', full: '드림 올스타', nick: '', city: '', cap: 'D', c: '#2B4C9B', c2: '#F3F5F8', ink: '#FFFFFF', al: '#2B4C9B', ad: '#8FB2FF', park: 'JAM' },
    NA: { id: 'NA', n: '나눔', full: '나눔 올스타', nick: '', city: '', cap: 'N', c: '#B3202C', c2: '#F3F5F8', ink: '#FFFFFF', al: '#B3202C', ad: '#FF8B8F', park: 'JAM' },
    MY: { id: 'MY', n: '드림팀', full: '드림팀', nick: '', city: '', cap: 'D', c: '#0B5A45', c2: '#F4EFDF', ink: '#FFFFFF', al: '#0B5A45', ad: '#5CC7A4', park: 'JAM', sup: 150, fan: 90, exp: 1 }
  });
  L.tn = id => (FC.TEAMS[id] || FC.TEAMS.FA).n;

  /* 2026 시즌 최종 순위(포스트시즌 반영)와 정규시즌 성적 */
  const LAST = { y: 2026, tb: [['KT', 90, 49, 5], ['SS', 83, 58, 3], ['HT', 79, 63, 2], ['LG', 78, 65, 1], ['OB', 73, 66, 5], ['SK', 65, 74, 5], ['LT', 64, 77, 3], ['NC', 64, 78, 2], ['HH', 57, 83, 4], ['WO', 50, 90, 4]], champ: 'SS', ru: 'KT', mvp: ['52605', '김도영', 'HT'], roy: [null, '허인서', 'HH'], real: 1 };

  /* ---------- 새 게임 ---------- */
  L.create = o => {
    const seed = o.seed || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    FC.R = new FC.Rng(seed);
    const S = { v: 1, id: 'g' + seed.toString(36), mode: o.mode || 'mgr', me: o.me || null, nm: o.name || '감독', hero: null, y: 2027, day: D.of(2027, 1, 25), ph: 'camp', pl: {}, T: {}, sch: [], st: {}, mail: [], news: [], tx: [], hist: [FC.clone(LAST)], box: {}, nid: 0, mid: 0, fm: [], op: 0, cfg: { spd: 1, auto: 1 } };
    root.FC_PLAYERS.map(Rt.hydrate).forEach(p => { S.pl[p.id] = p; });
    for (const id of TID) S.T[id] = L.newClub(S, id);
    if (o.mlb) S.mid = o.mlb.slice(); /* 친선 경기에 나오는 메이저리그 구단. 정규 시즌에는 쓰지 않는다 */
    if (FC.Mk) for (const p of Object.values(S.pl)) if (p.no == null && S.T[p.t] && !(p.dy > S.y)) p.no = FC.Mk.number(S, p.t, p);
    L.newSeason(S, true);
    for (const id of TID) L.aiRoster(S, id, true);
    L.drift(S); if (S.mid) L.addMlb(S, S.mid);
    return S;
  };
  /* 메이저리그 구단을 미리보기·친선 리그에 더한다 */
  L.addMlb = (S, ids) => {
    const on = new Set(ids); for (const r of root.FC_MLB || []) if (on.has(r.t)) { const p = S.pl[r.id] = Rt.hydrate(r); fresh(p); }
    for (const id of ids) { S.T[id] = L.newClub(S, id); S.st[id] = zst(); L.aiRoster(S, id, true); }
  };
  /* 여러 구단에서 뽑은 선수로 만든 구단(도장깨기). tm: {자리: 선수}, up: 능력치를 고치는 함수 */
  L.addDream = (S, id, tm, up) => {
    const lost = new Set(), a = []; for (const x of Object.values(tm)) { if (!S.pl[x]) { const r = (root.FC_MLB || []).find(q => q.id === x); if (!r) continue; fresh(S.pl[x] = Rt.hydrate(r)); } const p = S.pl[x]; lost.add(p.t); p.t = id; p.inj = null; p.srv = 0; a.push(x); if (up) up(p); }
    for (const t of lost) if (S.T[t]) L.aiRoster(S, t, true); const T = S.T[id] = L.newClub(S, id); S.st[id] = zst(); T.act = a; T.rot = [tm.SP]; T.nsp = tm.SP; T.role = { [tm.CP]: 'CP' }; return T;
  };
  L.isM = id => !!(FC.TEAMS[id] && FC.TEAMS[id].lg === 'M');
  L.newClub = (S, id) => {
    const t = FC.TEAMS[id], R = FC.R;
    return {
      id, act: [], rot: [], ri: 0, role: {}, lu: { R: null, L: null }, nsp: null,
      tac: { steal: clamp(Math.round(R.g(2, .8)), 1, 4), bunt: clamp(Math.round(R.g(2, .8)), 0, 4), hook: 2, ph: 2, hnr: 2 }, auto: { act: 1, lu: 1, rot: 1, pen: 1 },
      trn: { f: 'bal', i: 2 }, ind: {}, lv: { bat: 3, pit: 3, def: 3, med: 3, dev: 3, sct: 3 },
      cash: Math.round((t.sup - 110) * .55 + t.fan * .25), fan: t.fan, conf: 62, goal: t.exp, frr: 2, fin: { in: {}, out: {} }, block: []
    };
  };
  L.roster = (S, id) => Object.values(S.pl).filter(p => p.t === id);
  L.age = (S, p) => S.y - p.by;
  L.payroll = (S, id) => FC.sum(L.roster(S, id).filter(p => !p.fr && !p.srv), p => p.ct.s);
  L.payF = (S, id) => FC.sum(L.roster(S, id).filter(p => p.fr), p => p.ct.s);
  L.CAP = y => FC.r1(143.97 * Math.pow(1.05, y - 2026)); /* 경쟁균형세 상한(추정 포함) */
  L.FLOOR = 60.65;

  /* ---------- 일정 ---------- */
  L.dates = y => {
    let o = D.of(y, 3, 20); while (D.wd(o) !== 6) o++;
    return { open: o, camp: D.of(y, 1, 25), as: o + 105, dl: D.of(y, 7, 31), draft: o + 177, mk: o + 175, frd: D.of(y, 8, 15) };
  };
  L.makeSchedule = S => {
    const R = FC.R, dt = L.dates(S.y), rounds = [];
    for (let r = 0; r < 9; r++) { const a = [[r, 9]]; for (let k = 1; k < 5; k++) a.push([(r + k) % 9, (r - k + 9) % 9]); rounds.push(a); }
    /* 자리 배정: 첫 라운드가 개막전 대진 */
    let ord;
    if (S.y === 2027) ord = { 0: 'HT', 9: 'WO', 1: 'SS', 8: 'NC', 2: 'KT', 7: 'OB', 3: 'LG', 6: 'HH', 4: 'SK', 5: 'LT' };
    else { const t = R.shuffle(TID.slice()); ord = {}; t.forEach((x, i) => ord[i] = x); }
    const RD = rounds.map(a => a.map(([x, y]) => [ord[x], ord[y]]));
    const orient = fixed => { /* 홈/원정 배치: 잠실 두 팀은 엇갈리게, 연속 홈·원정은 짧게 */
      const o = RD.map(a => a.map(() => R.p(.5) ? 1 : 0)); if (fixed) o[0] = [1, 1, 1, 1, 1];
      const pr = fixed ? [0, ...R.shuffle([1, 2, 3, 4, 5, 6, 7, 8])] : R.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      const cost = () => {
        const seq = {}; TID.forEach(t => seq[t] = []);
        for (let c = 0; c < 2; c++) for (const r of pr) RD[r].forEach(([x, y], i) => { const h = o[r][i] ^ c; seq[x].push(h); seq[y].push(1 - h); });
        let v = 0;
        for (let i = 0; i < 18; i++) if (seq.LG[i] === seq.OB[i]) v += 60;
        for (const t of TID) { let run = 1; for (let i = 1; i < 18; i++) { if (seq[t][i] === seq[t][i - 1]) { run++; if (run >= 3) v += (run - 2) * (run - 2) * 3; } else run = 1; } const h = FC.sum(seq[t].slice(0, 9)); if (h < 4 || h > 5) v += Math.abs(h - 4.5) * 4; }
        return v;
      };
      let c = cost();
      for (let i = 0; i < 2600 && c > 0; i++) { const r = R.i(fixed ? 1 : 0, 8), j = R.i(0, 4); o[r][j] ^= 1; const n = cost(); if (n <= c) c = n; else o[r][j] ^= 1; }
      return { o, pr };
    };
    const A = orient(false), B = orient(false), C = orient(true);
    const three = [], two = [], O = dt.open;
    for (let w = 0; w < 14; w++) three.push(O + 3 + 7 * w, O + 6 + 7 * w);
    three.push(O + 101, O + 115, O + 118, O + 122, O + 125, O + 129, O + 132, O + 136);
    two.push(O, O + 110, O + 112, O + 140); for (let w = 0; w < 5; w++) for (const x of [143, 145, 147]) if (O + x + 7 * w <= O + 173) two.push(O + x + 7 * w);
    const sch = [];
    const put = (d, n, r, X, c) => RD[r].forEach(([x, y], i) => { const h = X.o[r][i] ^ c; for (let k = 0; k < n; k++) sch.push({ d: d + k, h: h ? x : y, a: h ? y : x, k: 0, s: 0 }); });
    let i3 = 0, i2 = 0;
    for (const X of [A, B]) for (let c = 0; c < 2; c++) for (const r of X.pr) put(three[i3++], 3, r, X, c);
    for (let c = 0; c < 2; c++) for (const r of C.pr) put(two[i2++], 2, r, C, c);
    sch.sort((a, b) => a.d - b.d);
    sch.forEach((m, i) => m.i = i);
    return sch;
  };

  /* ---------- 새 시즌 ---------- */
  const fresh = p => { p.s = p.k === 'P' ? FC.zp() : FC.zb(); p.f = null; p.po = null; p.gl = []; p.frm = 0; p.mo = 0; p.fat = 0; p.cond = clamp(FC.R.g(0, .8), -2, 2); p.o0 = p.ov; p.down = 0; p.tm = null; };
  const zst = () => ({ w: 0, l: 0, t: 0, rs: 0, ra: 0, hw: 0, hl: 0, aw: 0, al: 0, sk: 0, f: [], v: {} });
  L.newSeason = (S, first) => {
    S.dt = L.dates(S.y); S.sch = L.makeSchedule(S); S.mk = []; S.box = {}; S.po = null; S.off = null; S.ph = 'camp'; S.day = S.dt.camp; S.asg = 0; S.mon = {};
    S.st = {}; for (const id of TID) S.st[id] = zst();
    for (const p of Object.values(S.pl)) fresh(p);
    for (const id of TID) { const T = S.T[id]; T.frr = 2; T.ri = 0; T.nsp = null; T.fin = { in: {}, out: {} }; T.wk = []; T.goal = first ? FC.TEAMS[id].exp : L.expRank(S, id); T.bud = L.budget(S, id); }
    S.fm = []; for (let i = 0; i < 16; i++) S.fm.push(FC.Nm.foreign(S, i % 4 === 3 ? 2 : 1));
  };
  L.strength = (S, id) => {
    const a = Sq.active(L.roster(S, id).filter(p => !p.srv), S.day, { free: 1 }), g = x => a[x].map(i => S.pl[i].ov);
    const b = a.act.map(i => S.pl[i]).filter(p => p.k === 'B').map(p => p.ov).sort((x, y) => y - x);
    const r = { bat: FC.avg(b.slice(0, 9)), sp: FC.avg(g('rot')), rp: FC.avg(g('pen').sort((x, y) => y - x).slice(0, 7)) };
    r.all = r.bat * .5 + r.sp * .32 + r.rp * .18; return r;
  };
  L.expRank = (S, id) => { const v = TID.map(t => [t, L.strength(S, t).all]).sort((a, b) => b[1] - a[1]); return v.findIndex(x => x[0] === id) + 1; };
  L.budget = (S, id) => Math.round(Math.max(L.payroll(S, id) * 1.04 + 4, clamp(L.CAP(S.y) * (.42 + FC.TEAMS[id].sup / 400), 78, L.CAP(S.y))));

  /* ---------- 엔트리 ---------- */
  L.aiRoster = (S, id, free) => {
    const T = S.T[id], old = T.act.slice(), bonus = {};
    if (S.hero && S.pl[S.hero].t === id) bonus[S.hero] = FC.Cr ? FC.Cr.trustBonus(S) : 0;
    const a = Sq.active(L.roster(S, id).filter(p => !p.srv && !(p.dy && p.dy > S.y)), S.day, { free, trust: bonus });
    T.act = a.act; if (T.auto.rot || id !== S.me) { const keep = T.rot.filter(x => a.rot.includes(x)); T.rot = keep.concat(a.rot.filter(x => !keep.includes(x))); if (free) T.rot = a.rot; } else T.rot = T.rot.filter(x => a.act.includes(x));
    if (T.rot.length < 5) for (const x of a.rot) if (T.rot.length < 5 && !T.rot.includes(x)) T.rot.push(x);
    for (const x of T.rot) if (!T.act.includes(x)) T.act.push(x);
    T.role = Object.assign(Sq.roles(a.act.filter(x => S.pl[x].k === 'P' && !T.rot.includes(x)).map(x => S.pl[x])), T.auto.pen || id !== S.me ? {} : T.role);
    if (!free) for (const x of old) if (!T.act.includes(x) && S.pl[x] && !S.pl[x].inj) S.pl[x].down = S.day + 10;
    return { up: T.act.filter(x => !old.includes(x)), dn: old.filter(x => !T.act.includes(x)) };
  };
  /* 부상·입대 등으로 빠진 자리를 확인. 자동 구단은 채운다 */
  L.fixRoster = (S, id) => {
    const T = S.T[id], bad = T.act.filter(x => { const p = S.pl[x]; return !p || p.t !== id || !Sq.ok(p, S.day); });
    if (id !== S.me || T.auto.act) { if (bad.length || T.act.length < Sq.ACT) return L.aiRoster(S, id); return null; }
    T.act = T.act.filter(x => !bad.includes(x)); T.rot = T.rot.filter(x => T.act.includes(x));
    return bad.length ? { bad } : null;
  };
  /* 경기를 치를 수 있는 엔트리인지 점검 */
  L.check = (S, id) => {
    const T = S.T[id], A = T.act.map(x => S.pl[x]).filter(p => p && Sq.ok(p, S.day)), b = A.filter(p => p.k === 'B'), e = [];
    if (T.act.length > Sq.ACT) e.push(`1군 등록은 ${Sq.ACT}명까지입니다. 지금 ${T.act.length}명입니다.`);
    if (!b.some(p => p.ps.includes('C'))) e.push('포수가 없습니다.');
    if (b.length < 11) e.push('야수가 11명보다 적습니다.');
    if (A.length - b.length < 9) e.push('투수가 9명보다 적습니다.');
    if (T.rot.length < 4) e.push('선발 로테이션이 4명보다 적습니다.');
    return e;
  };
  L.sp = (S, id) => { const T = S.T[id]; if (T.nsp && S.pl[T.nsp] && Sq.ok(S.pl[T.nsp], S.day) && T.act.includes(T.nsp)) return T.nsp; return Sq.nextSP(T, S.pl, S.day); };
  L.side = (S, id, oppSp, m) => {
    const T = S.T[id], th = oppSp && S.pl[oppSp] ? S.pl[oppSp].th : 'R', o = { th, sp: L.sp(S, id) };
    if (id === S.me && !T.auto.lu) o.order = Sq.patch(T.lu[th] || T.lu.R || T.lu.L, T.act.map(x => S.pl[x]).filter(p => p && p.k === 'B' && Sq.ok(p, S.day)), S.day, th);
    if (S.hero && S.pl[S.hero].t === id && FC.Cr) o.bonus = FC.Cr.lineupBonus(S);
    const sh = Sq.sheet(T, S.pl, S.day, o); if (id === S.me && !T.auto.pen) sh.role = Object.assign(sh.role, T.role); else sh.role = Object.assign(Sq.roles(sh.pen.map(x => S.pl[x])), S.hero && T.role[S.hero] ? { [S.hero]: T.role[S.hero] } : {});
    const sd = FC.mkSide(id, S.pl, sh, T.tac); if (FC.Dp) FC.Dp.side(S, sd, m); return sd;
  };
  /* 지명 라인업에서 빠진 선수를 가장 알맞은 벤치 선수로 메운다 */
  Sq.patch = (ord, bats, day, th) => {
    if (!ord) return null;
    const ok = new Set(bats.map(p => p.id)), out = ord.map(x => ({ id: x.id, pos: x.pos })), used = new Set(out.filter(x => ok.has(x.id)).map(x => x.id));
    for (const x of out) if (!ok.has(x.id)) { const c = bats.filter(p => !used.has(p.id)).sort(by(p => Sq.val(p, x.pos, th, true), 1))[0]; if (!c) return null; x.id = c.id; used.add(c.id); }
    return out;
  };

  /* ---------- 하루 ---------- */
  L.games = (S, d) => S.sch.filter(m => m.d === d && !m.s);
  L.team = S => S.me || (S.hero && S.pl[S.hero] ? S.pl[S.hero].t : null);
  L.my = S => { const t = L.team(S); return t ? S.sch.find(m => m.d === S.day && !m.s && (m.h === t || m.a === t)) : null; };
  L.nextGame = (S, t) => S.sch.find(m => m.d >= S.day && !m.s && (m.h === t || m.a === t));
  L.openDay = S => {
    if (S.rd === S.day) return; S.rd = S.day;
    const R = FC.R, mo = D.m(S.day);
    for (const m of L.games(S, S.day)) {
      const pk = FC.PARKS[FC.TEAMS[m.h].park];
      if (m.k === 0 && !pk.dome && R.p(FC.RAIN[mo] || .03)) {
        m.s = 2; const n = { d: 9999, h: m.h, a: m.a, k: 0, s: 0, mk: 1, i: S.sch.length }; S.sch.push(n);
        if (S.day >= S.dt.mk) L.placeMakeups(S); continue;
      }
      m.tm = pk.dome ? 23 : Math.round([0, 0, 4, 10, 15, 20, 25, 28, 29, 24, 16, 8, 2][mo] + R.g(0, 2.5)); m.wd = pk.dome ? 0 : FC.r2(clamp(R.g(0, .05), -.12, .12));
      if (m.k !== 2) m.p = [L.sp(S, m.a), L.sp(S, m.h)];
    }
    for (const id of TID) { const r = L.fixRoster(S, id); if (r && r.bad && r.bad.length && id === S.me) L.mail(S, '운영팀', '1군 엔트리에 빈자리가 생겼습니다', `${r.bad.map(x => S.pl[x] ? S.pl[x].n : '').filter(Boolean).join(', ')} 선수가 빠졌습니다. 선수단 화면에서 2군 선수를 올려 주세요.`, { go: 'squad' }); }
  };
  L.placeMakeups = S => {
    let d = Math.max(S.dt.mk, S.day + 1); const q = S.sch.filter(m => m.d === 9999 && !m.s);
    for (const m of q) {
      for (let x = d; x < d + 60; x++) {
        if (D.wd(x) === 1) continue;
        const t = S.sch.filter(g => g.d === x && g.s !== 2);
        if (t.some(g => g.h === m.h || g.a === m.a || g.h === m.a || g.a === m.h || FC.TEAMS[g.h].park === FC.TEAMS[m.h].park)) continue;
        m.d = x; break;
      }
    }
    S.sch.sort((a, b) => a.d - b.d || a.i - b.i);
  };
  L.mkGame = (S, m, live) => {
    if (m.k === 2) return L.asGame(S, m, live);
    const hs = L.sp(S, m.h), as = L.sp(S, m.a), H = L.side(S, m.h, as, m), A = L.side(S, m.a, hs, m);
    return new FC.Game({ home: H, away: A, park: FC.TEAMS[m.h].park, len: m.len, max: m.k === 1 ? 15 : m.len && m.len < 9 ? m.len + 2 : 11, post: m.k === 1, wind: m.wd || 0, live });
  };
  L.sim = (S, m) => { const g = L.mkGame(S, m).run(); L.record(S, m, g); return g; };
  /* 오늘 남은 경기(내 경기 제외)를 진행 */
  L.playRest = (S, all) => { const my = all ? null : L.my(S); for (const m of L.games(S, S.day)) if (m !== my) L.sim(S, m); };

  /* 경기 기여 점수 */
  L.gsB = q => q.H * .55 + q.D * .45 + q.T * .9 + q.HR * 1.15 + q.RBI * .35 + q.R * .25 + (q.BB + q.HB) * .33 + q.SB * .25 - (q.AB - q.H) * .22 - q.CS * .3 - q.GD * .25 - q.E * .4;
  L.gsP = q => q.O * .19 - q.ER * .85 - (q.R - q.ER) * .3 + q.SO * .13 - q.BB * .16 - q.H * .10 + q.W * .5 + q.SV * .9 + q.HD * .4;
  const add = (t, s, ks) => { for (const k of ks) t[k] += s[k]; };

  L.record = (S, m, g) => {
    const R = FC.R, reg = m.k === 0, po = m.k === 1, res = g.res;
    m.s = 1; m.r = [g.a.r, g.h.r]; m.w = res.win || null; m.l = res.lose || null; m.v = res.sv || null; m.n = g.inn;
    const mine = L.team(S), my = m.h === mine || m.a === mine;
    if (reg) for (const [s, o, hm] of [[g.h, g.a, 1], [g.a, g.h, 0]]) {
      const t = S.st[s.id], d = s.r - o.r; t.rs += s.r; t.ra += o.r;
      const x = d > 0 ? 'w' : d < 0 ? 'l' : 't'; t[x]++; if (d) t[(hm ? 'h' : 'a') + x]++;
      t.sk = d > 0 ? Math.max(1, t.sk + 1) : d < 0 ? Math.min(-1, t.sk - 1) : t.sk;
      t.f.push(d > 0 ? 1 : d < 0 ? -1 : 0); if (t.f.length > 10) t.f.shift();
      const v = t.v[o.id] = t.v[o.id] || [0, 0, 0]; v[d > 0 ? 0 : d < 0 ? 1 : 2]++;
    }
    let star = null, sv = -1e9;
    for (const s of [g.h, g.a]) {
      const win = s.r > s.opp.r, T = S.T[s.id];
      if (T) { const i = T.rot.indexOf(s.sp); if (i >= 0) T.ri = (i + 1) % T.rot.length; T.nsp = null; }
      const med = (T ? 1.24 - T.lv.med * .08 : 1) * (T && s.id === S.me ? 1 - .15 * DP(S, 'rhb') : 1), rel = s.id === S.me ? 1 - .12 * DP(S, 'pen') : 1;
      for (const id in s.bat) {
        const p = S.pl[id], q = s.bat[id]; if (!p) continue;
        if (reg) add(p.s, q, FC.BS); else if (po) { p.po = p.po || FC.zb(); add(p.po, q, FC.BS); }
        const gs = L.gsB(q); if (m.k !== 2) { p.fat = clamp((p.fat || 0) + (s.def.C === id ? 7.4 : 4.4) * (q.PA >= 3 ? 1 : .5) * (1.36 - .03 * p.a.sta), 0, 100); p.frm = clamp(p.frm * .9 + gs * .085, -2, 2); p.mo = (p.mo || 0) + gs; }
        if (reg || po) { p.gl.push([m.d, s === g.h ? s.opp.id : '@' + s.opp.id, q.AB, q.H, q.HR, q.RBI, q.R, q.BB + q.HB, q.SO, q.SB]); if (p.gl.length > 12 && id !== S.hero) p.gl.shift(); }
        const v = gs + (win ? 60 : 0); if (v > sv) { sv = v; star = id; } /* 수훈 선수는 이긴 팀에서 고른다 */
        if (m.k !== 2 && R.p(.0040 * med * (1 + Math.max(0, p.fat - 50) / 40) * (1 + Math.max(0, S.y - p.by - 30) * .04))) L.hurt(S, p);
      }
      for (const id in s.pit) {
        const p = S.pl[id], q = s.pit[id], st = s.pinfo[id]; if (!p) continue;
        if (reg) add(p.s, q, FC.PS); else if (po) { p.po = p.po || FC.zp(); add(p.po, q, FC.PS); }
        const gs = L.gsP(q);
        if (m.k !== 2) { p.fat = clamp((p.fat || 0) + (st.start ? q.NP * 1.02 : (16 + q.NP * 1.15) * rel * (Tr.lv(p, 'rec') ? .86 : 1)), 0, 120); p.frm = clamp(p.frm * .82 + gs * (st.start ? .16 : .24), -2, 2); p.mo = (p.mo || 0) + gs; }
        if (reg || po) { p.gl.push([m.d, s === g.h ? s.opp.id : '@' + s.opp.id, q.O, q.H, q.R, q.ER, q.BB, q.SO, q.NP, q.W ? 'W' : q.L ? 'L' : q.SV ? 'S' : q.HD ? 'H' : '']); if (p.gl.length > 12 && id !== S.hero) p.gl.shift(); }
        const v = gs * .95 + (win ? 60 : 0); if (v > sv) { sv = v; star = id; }
        if (m.k !== 2 && R.p((st.start ? .0125 : .0042) * med * (1 + Math.max(0, p.fat - 85) / 40))) L.hurt(S, p);
      }
    }
    m.mvp = star;
    S.box[m.i] = L.boxOf(g, m); if (!my) S.boxq = (S.boxq || []).concat(m.i); while (S.boxq && S.boxq.length > 45) delete S.box[S.boxq.shift()];
    if (my) { S.boxm = (S.boxm || []).concat(m.i); while (S.boxm.length > 60) delete S.box[S.boxm.shift()]; }
    if (m.k !== 2) L.gameNews(S, m, g);
    if (FC.Dp) FC.Dp.game(S, m, g);
    L.afterMoney(S, m, g);
    if (po) L.poResult(S, m, g);
    if (my && S.me && m.k !== 2) { const T = S.T[S.me], me = m.h === S.me ? g.h : g.a, d = me.r - me.opp.r, e = S.st[me.opp.id]; T.conf = clamp(T.conf + (po ? (d > 0 ? 1.6 : -1) : (d > 0 ? .42 : d < 0 ? -.42 : 0) + (T.goal - 5.5) * .012 * (d > 0 ? 1 : d < 0 ? .4 : 0)), 0, 100); }
  };
  L.boxOf = (g, m) => {
    const f = s => ({ t: s.id, r: s.r, h: s.hits, e: s.err, ln: s.line.slice(), lob: s.lob, sp: s.sp, b: s.order.flatMap((x, i) => s.ent.filter(id => s.slotOf[id] === i).map(id => L.bl(s, id, i))), p: s.porder.map(id => { const q = s.pit[id]; return [id, q.O, q.H, q.R, q.ER, q.BB + q.HB, q.SO, q.HR, q.NP, q.W ? '승' : q.L ? '패' : q.SV ? '세' : q.HD ? '홀' : '']; }) });
    return { a: f(g.a), h: f(g.h), log: g.log.map(x => [x.inn, x.top ? 1 : 0, x.b, x.p, x.k, x.n, x.sc[0], x.sc[1], x.f || '']), mvp: m.mvp, n: g.inn, l: g.len < 9 ? g.len : undefined };
  };
  L.bl = (s, id, i) => { const q = s.bat[id], ps = s.posOf[id] || ''; return [id, i, ps, q.AB, q.R, q.H, q.HR, q.RBI, q.BB + q.HB, q.SO, q.SB]; };

  /* ---------- 부상 ---------- */
  const INJ = {
    B: [['햄스트링 통증', 10, 28, 20], ['손목 염좌', 10, 30, 12], ['발목 염좌', 10, 35, 14], ['옆구리 근육 손상', 20, 45, 12], ['허리 통증', 6, 18, 16], ['타박상', 3, 9, 16], ['손가락 골절', 35, 60, 5], ['무릎 인대 부상', 60, 160, 3], ['어깨 통증', 10, 30, 6]],
    P: [['어깨 염증', 14, 40, 18], ['팔꿈치 통증', 12, 40, 20], ['손가락 물집', 7, 14, 14], ['허리 통증', 6, 20, 14], ['옆구리 근육 손상', 20, 45, 12], ['팔 근육 피로', 7, 16, 16], ['어깨 관절 부상', 80, 190, 3], ['팔꿈치 인대 수술', 320, 430, 2]]
  };
  L.hurt = (S, p, force) => {
    if (p.inj) return; const R = FC.R, x = R.w(INJ[p.k].map(q => [q, q[3]])), T = S.T[p.t], d = Math.min(p.id === S.hero ? 70 : 999, Math.round(R.i(x[1], x[2]) * (T ? 1.15 - T.lv.med * .05 : 1)));
    p.inj = { n: x[0], to: S.day + Math.max(2, d) };
    if (d > 150) { for (const k of p.k === 'P' ? ['stf', 'ctl'] : ['spd', 'fld']) p.a[k] = clamp(p.a[k] - R.f(.2, .8), 1, 20); Rt.recalc(p); }
    if (p.t === L.team(S)) L.mail(S, '의무팀', `${p.n} 부상: ${x[0]}`, `${josa(p.n, '이/가')} ${josa(x[0], '으로/로')} 약 ${L.dur(d)} 동안 뛸 수 없습니다. 복귀 예상일은 ${D.md(p.inj.to)}입니다.`, { p: p.id, imp: p.ov >= 70 });
    if (p.ov >= 74) L.news(S, 'inj', `${L.tn(p.t)} ${p.n}, ${josa(x[0], '으로/로')} 이탈. 약 ${L.dur(d)} 결장 전망`, { t: p.t, p: p.id });
  };
  L.dur = d => d < 14 ? `${d}일` : d < 60 ? `${Math.round(d / 7)}주` : `${Math.round(d / 30)}개월`;

  /* ---------- 소식·우편 ---------- */
  L.news = (S, k, x, o = {}) => { S.news.unshift(Object.assign({ d: S.day, k, x }, o)); if (S.news.length > 260) S.news.length = 260; };
  L.mail = (S, f, s, b, o = {}) => { const m = Object.assign({ id: ++S.mid, d: S.day, f, s, b }, o); S.mail.unshift(m); if (S.mail.length > 140) S.mail = S.mail.filter((x, i) => i < 140 || (x.a && !x.dn)); return m; };
  L.gameNews = (S, m, g) => {
    const R = FC.R, reg = m.k === 0;
    for (const s of [g.h, g.a]) {
      for (const id in s.bat) {
        const q = s.bat[id], p = S.pl[id]; if (!p) continue;
        if (q.HR >= 3) L.news(S, 'big', `${L.tn(s.id)} ${p.n}, 한 경기 ${q.HR}홈런 폭발`, { t: s.id, p: id });
        else if (q.H >= 5) L.news(S, 'big', `${L.tn(s.id)} ${p.n}, ${q.H}안타 경기`, { t: s.id, p: id });
        else if (q.H && q.D && q.T && q.HR && q.H - q.D - q.T - q.HR > 0) L.news(S, 'big', `${L.tn(s.id)} ${p.n}, 사이클링 히트 달성`, { t: s.id, p: id });
        else if (q.RBI >= 6) L.news(S, 'big', `${L.tn(s.id)} ${p.n}, 한 경기 ${q.RBI}타점`, { t: s.id, p: id });
        if (reg && q.HR) for (const n of [20, 30, 40, 50, 60]) if (p.s.HR >= n && p.s.HR - q.HR < n) L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 시즌 ${n}호 홈런`, { t: s.id, p: id });
        if (reg) { if (p.s.H >= 200 && p.s.H - q.H < 200) L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 시즌 200안타 달성`, { t: s.id, p: id }); if ((q.HR || q.SB) && [20, 30, 40].some(n => p.s.HR >= n && p.s.SB >= n && (p.s.HR - q.HR < n || p.s.SB - q.SB < n))) { const n = [40, 30, 20].find(z => p.s.HR >= z && p.s.SB >= z); L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 시즌 ${n}홈런-${n}도루 달성`, { t: s.id, p: id }); } if (p.s.RBI >= 100 && p.s.RBI - q.RBI < 100) L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 시즌 100타점`, { t: s.id, p: id }); }
      }
      const h0 = FC.sum(s.porder, id => s.pit[id].H);
      if (!h0 && s.opp.line.length >= 9 && FC.sum(s.porder, id => s.pit[id].O) >= 27) { const one = s.porder.length === 1; L.news(S, 'big', one ? `${L.tn(s.id)} ${S.pl[s.porder[0]].n}, 노히트노런!` : `${L.tn(s.id)} 투수진, 팀 노히트 합작`, { t: s.id, p: s.porder[0] }); }
      for (const id of s.porder) {
        const q = s.pit[id], p = S.pl[id]; if (!p) continue;
        if (q.SHO && q.H) L.news(S, 'big', `${L.tn(s.id)} ${p.n}, ${q.H}피안타 완봉승`, { t: s.id, p: id });
        else if (q.SO >= 13) L.news(S, 'big', `${L.tn(s.id)} ${p.n}, 탈삼진 ${q.SO}개`, { t: s.id, p: id });
        if (reg) { if (q.W && p.s.W === 10) L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 시즌 10승 고지`, { t: s.id, p: id }); if (q.W && p.s.W === 20) L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 20승 달성`, { t: s.id, p: id }); if (q.SV && p.s.SV % 10 === 0 && p.s.SV >= 20) L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 시즌 ${p.s.SV}세이브`, { t: s.id, p: id }); if (p.s.SO >= 200 && p.s.SO - q.SO < 200) L.news(S, 'ms', `${L.tn(s.id)} ${p.n}, 시즌 200탈삼진`, { t: s.id, p: id }); }
      }
      if (reg) { const k = S.st[s.id].sk; if (k >= 7) L.news(S, 'tm', `${L.tn(s.id)}, ${k}연승 질주`, { t: s.id }); else if (k <= -7) L.news(S, 'tm', `${L.tn(s.id)}, ${-k}연패 늪`, { t: s.id }); }
    }
  };

  /* ---------- 수입·지출 ---------- */
  L.att = (S, m) => {
    const T = S.T[m.h], A = S.T[m.a]; if (!T) return 0; const pk = FC.PARKS[FC.TEAMS[m.h].park], w = D.wd(m.d), rk = L.rank(S, m.h);
    if (m.k) return pk.cap;
    return Math.round(pk.cap * clamp(.36 + T.fan * .0052 + (A ? A.fan : 60) * .0012 + (5.5 - rk) * .014 + (w === 6 || w === 0 ? .16 : w === 5 ? .06 : 0) + (m.d === S.dt.open ? .3 : 0) + FC.R.g(0, .05), .12, 1));
  };
  L.afterMoney = (S, m, g) => {
    m.att = m.k === 2 ? FC.PARKS.JAM.cap : L.att(S, m); const T = S.T[m.h]; if (!T) return;
    const fk = m.h === S.me ? 1 + .1 * DP(S, 'fan') : 1, gate = m.att * (m.k ? 3.2 : 1.7) / 10000 * fk, md = m.att * .75 / 10000 * fk; const f = T.fin;
    f.in.gate = (f.in.gate || 0) + gate; f.in.md = (f.in.md || 0) + md; T.cash += (gate + md) * .09;
  };

  /* ---------- 순위 ---------- */
  L.table = S => {
    const a = TID.map(id => { const t = S.st[id], g = t.w + t.l; return { id, w: t.w, l: t.l, t: t.t, g: g + t.t, p: g ? t.w / g : 0, rs: t.rs, ra: t.ra, sk: t.sk, f: t.f, hw: t.hw, hl: t.hl, aw: t.aw, al: t.al }; });
    const none = a.every(x => !x.g);
    a.sort((x, y) => none ? S.T[x.id].goal - S.T[y.id].goal : (y.p - x.p) || ((y.rs - y.ra) - (x.rs - x.ra)));
    a.forEach((x, i) => { x.rk = i + 1; x.gb = ((a[0].w - x.w) + (x.l - a[0].l)) / 2; }); return a;
  };
  L.rank = (S, id) => L.table(S).findIndex(x => x.id === id) + 1;

  /* ---------- 성장 ---------- */
  L.FOC = {
    B: { bal: ['균형', {}], con: ['컨택·정타', { con: 3, hit: 2.4 }], pow: ['장타', { pow: 3, gap: 2 }], eye: ['선구안', { eye: 4 }], run: ['주루', { spd: 2, stl: 4 }], def: ['수비', { fld: 4, arm: 1.5 }] },
    P: { bal: ['균형', {}], stf: ['구위', { stf: 3.4 }], brk: ['변화구', { brk: 3.4 }], ctl: ['제구', { ctl: 3.4 }], sta: ['체력', { sta: 4, rec: 2 }] }
  };
  L.TRN = { bal: ['균형 훈련', '모든 부문을 고르게'], bat: ['타격 집중', '야수의 타격 성장 +30%, 투수 -15%'], pit: ['투수 집중', '투수 성장 +30%, 야수 -15%'], def: ['수비·주루 집중', '수비, 송구, 주루 성장 +60%'], rest: ['회복 우선', '피로 회복이 빨라지고 부상 위험이 줄어듭니다. 성장 -45%'] };
  const CB = { con: 1, hit: 1, pow: 1, gap: .8, eye: 1, fld: .35, arm: .1, spd: .1, stl: .2, bnt: .15, men: .15, sta: .15 }, CP = { stf: 1, brk: 1, ctl: 1, mov: .8, sta: .3, men: .2, rec: .15, hld: .15 };
  L.grow = (S, p, w, o = {}) => {
    const R = FC.R, age = S.y - p.by, T = S.T[p.t], room = Math.max(0, p.pot - p.ov), P = p.k === 'P', a = p.a;
    let g = age <= 19 ? .19 : age <= 21 ? .24 : age <= 23 ? .26 : age <= 25 ? .24 : age <= 27 ? .18 : age <= 29 ? .09 : .03;
    let k = 1; const foc = (T && T.ind[p.id]) || 'bal', tf = T ? T.trn.f : 'bal', it = T ? T.trn.i : 2;
    if (T) { k *= .78 + (P ? T.lv.pit : T.lv.bat) * .055 + (T.act.includes(p.id) ? 0 : T.lv.dev * .045 - .06); k *= [.55, .8, 1, 1.14, 1.25][it]; if (tf === 'bat') k *= P ? .85 : 1.3; if (tf === 'pit') k *= P ? 1.3 : .85; if (tf === 'rest') k *= .55; }
    k *= (o.play == null ? .85 : o.play) * (p.inj ? .15 : 1) * (.86 + p.mor * .0023) * (o.k || 1); if (p.t === S.me && age <= 24) k *= 1 + .12 * DP(S, 'yng');
    const up = room * g / 5.5 / 40 * w * k * clamp(R.g(1, .55), -.4, 2.6);
    const dn = age >= 31 ? (Math.pow(age - 30, 1.16) * .40 / 5.5 / 40) * w * clamp(R.g(1, .5), 0, 2.5) * (p.t === S.me && age >= 32 ? 1 - .2 * DP(S, 'vet') : 1) : 0;
    const base = P ? CP : CB, F = (L.FOC[p.k][foc] || L.FOC[p.k].bal)[1]; let tot = 0; const wt = {};
    for (const x in base) { wt[x] = base[x] * (F[x] || (foc === 'bal' ? 1 : .72)); if (tf === 'def' && ['fld', 'arm', 'spd', 'stl'].includes(x)) wt[x] *= 1.6; tot += wt[x]; }
    const nm = (P ? 4 : 5) / tot * (P ? 1.1 : 1.05);
    for (const x in wt) { const c = 1 + clamp((13 - a[x]) * .03, -.25, .25); a[x] = clamp(a[x] + up * wt[x] * nm * c, 1, 20); if (foc !== 'bal' && F[x] && age < 33) a[x] = clamp(a[x] + .0016 * F[x] * w * k * (a[x] < 15 ? 1 : .3), 1, 20); }
    if (dn) { for (const x of P ? ['stf', 'brk', 'mov', 'sta', 'rec'] : ['con', 'hit', 'pow', 'gap', 'sta', 'fld']) a[x] = clamp(a[x] - dn * (x === 'brk' || x === 'gap' ? .7 : 1.1), 1, 20); }
    if (!P && age >= 28) { a.spd = clamp(a.spd - .0065 * w, 1, 20); a.stl = clamp(a.stl - .0065 * w, 1, 20); }
    if (P) { a.vel = clamp(a.vel + (up * .8 - dn * .7) * (foc === 'stf' ? 1.3 : 1), 125, 162); a.vmx = Math.max(a.vel + 2.5, a.vmx + (up - dn) * .7); }
    p.ov = Rt.ov(p); if (p.pot < p.ov) p.pot = p.ov;
  };
  /* 비시즌: 한 해의 큰 변화 */
  /* 리그 전체가 해마다 강해지거나 약해지지 않도록 하는 보정값 */
  L.drift = S => { const a = k => FC.avg(TID.flatMap(t => S.T[t].act.map(x => S.pl[x])).filter(p => p && p.k === k), p => p.ov); const b = { B: a('B'), P: a('P') }; S.base = S.base || b; const f = k => clamp((S.base[k] - b[k]) * .14, -.42, .2); return { B: f('B'), P: f('P') }; };
  L.winter = (S, p, dr = 0) => {
    const R = FC.R, age = S.y + 1 - p.by, sd = age <= 23 ? .42 : age <= 27 ? .32 : .26, sh = R.g(0, sd) + dr;
    for (const x of p.k === 'P' ? ['stf', 'brk', 'ctl', 'mov'] : ['con', 'hit', 'pow', 'gap', 'eye']) p.a[x] = clamp(p.a[x] + sh * .8 + R.g(0, sd * .6), 1, 20);
    p.pot = Math.round(clamp(p.pot + R.g(age <= 24 ? -.6 : -.4, age <= 24 ? 3.2 : 1.4), 20, 99)); if (age >= 30) p.pot = Math.min(p.pot, p.ov + 2); else if (age >= 27) p.pot = Math.min(p.pot, p.ov + 7);
    Rt.recalc(p); if (p.rep) for (const c in p.rep) { const fb = c === 'FF' || c === 'SI' || c === 'FC'; p.rep[c][2] = Math.round(clamp(p.rep[c][2] + ((fb ? p.a.stf : p.a.brk) - p.rep[c][2]) * .5, 3, 20)); }
  };

  /* ---------- 하루 마감 ---------- */
  L.endDay = S => {
    const R = FC.R, d = S.day, wd = D.wd(d), out = [];
    L.openDay(S); L.playRest(S, true);
    for (const p of Object.values(S.pl)) {
      const T = S.T[p.t], rest = T && T.trn.f === 'rest' ? 1.18 : 1, it = T ? [1.12, 1.06, 1, .93, .84][T.trn.i] : 1;
      if (p.fat) p.fat = Math.max(0, p.fat - (p.k === 'P' ? (p.ps[0] === 'SP' ? 20 : 23) * (.8 + .02 * p.a.rec) : 4 * (.85 + .012 * p.a.sta)) * rest * it);
      p.cond = clamp(p.cond * .95 + R.g(0, .34), -2.5, 2.5);
      if (p.mor !== 60) p.mor += (60 - p.mor) * .006;
      if (p.inj && p.inj.to <= d + 1) { p.inj = null; p.fat = 0; if (p.t === S.me && S.me) L.mail(S, '의무팀', `${p.n} 복귀 가능`, `${josa(p.n, '이/가')} 재활을 마쳤습니다. 1군에 올릴 수 있습니다.`, { p: p.id }); }
      if (p.srv && p.srv <= d + 1) { p.srv = 0; p.mil = 0; p.down = 0; if (p.t) L.news(S, 'tx', `${L.tn(p.t)} ${p.n}, 군 복무를 마치고 복귀`, { t: p.t, p: p.id }); if (p.t === S.me && S.me) L.mail(S, '운영팀', `${p.n} 전역`, `${josa(p.n, '이/가')} 선수단에 합류했습니다.`, { p: p.id }); }
    }
    if (wd === 1) L.weekly(S, out);
    if (D.d(d + 1) === 1 && S.ph === 'reg') L.monthly(S);
    if (FC.Mk) FC.Mk.daily(S, out);
    if (FC.Cr && S.hero) FC.Cr.daily(S, out);
    if (FC.Dp && S.me) FC.Dp.daily(S);
    S.day = d + 1;
    L.phase(S, out);
    if (S.ph !== 'over') L.openDay(S);
    return out;
  };
  L.weekly = (S, out) => {
    const R = FC.R, reg = S.ph === 'reg' || S.ph === 'post', w = S.ph === 'camp' ? 1.5 : S.ph === 'off' ? .25 : 1;
    for (const p of Object.values(S.pl)) {
      if (p.srv) { if (R.p(.5)) L.grow(S, p, w, { play: .55 }); continue; }
      const T = S.T[p.t], act = T && T.act.includes(p.id), n = p.gl ? p.gl.filter(x => x[0] > S.day - 8).length : 0;
      const pl = !T ? .3 : act ? (p.k === 'P' ? (n ? 1 : .6) : n >= 4 ? 1 : n >= 2 ? .85 : .6) : (S.y - p.by <= 23 ? .95 : .72);
      if (p.id !== S.hero) L.grow(S, p, w, { play: S.ph === 'camp' ? 1 : pl });
      if (reg && T && !act && !p.inj && p.id !== S.hero) L.farm(S, p);
      p.tr = FC.r2(clamp((p.tr || 0) * .985 + (p.frm || 0) * .09, -5, 6));
      if (reg && T && act && p.t === S.me && p.k === 'B' && n === 0 && p.ov >= 66) p.mor = clamp(p.mor - 2.2 * (1 - .25 * DP(S, 'cha')), 0, 100);
      if (reg && T && !act && p.t === S.me && p.ov >= 68 && !p.inj) p.mor = clamp(p.mor - 2.5 * (1 - .25 * DP(S, 'cha')), 0, 100);
    }
    if (reg || S.ph === 'camp') for (const id of TID) if (id !== S.me || S.T[id].auto.act) { const r = L.aiRoster(S, id, S.ph === 'camp'); if (id === L.team(S) && S.ph === 'reg' && (r.up.length || r.dn.length) && r.up.length < 12) L.mail(S, '운영팀', '1군 엔트리 변동', `등록: ${r.up.map(x => S.pl[x].n).join(', ') || '없음'} / 말소: ${r.dn.map(x => S.pl[x] ? S.pl[x].n : '').filter(Boolean).join(', ') || '없음'}`, { lo: 1 }); }
    for (const id of TID) { const T = S.T[id], pay = (L.payroll(S, id) + L.payF(S, id)) / 43, f = T.fin; if (reg) { f.out.pay = (f.out.pay || 0) + pay; f.in.tv = (f.in.tv || 0) + 2.9; f.in.sup = (f.in.sup || 0) + FC.TEAMS[id].sup / 30; f.out.op = (f.out.op || 0) + 7.6; } const rk = L.rank(S, id); if (reg) T.fan = clamp(T.fan + (5.5 - rk) * .035 + (S.st[id].sk > 4 ? .2 : 0) + (FC.TEAMS[id].fan - T.fan) * .015, 20, 100); }
    if (S.me && S.ph === 'reg') { const T = S.T[S.me], g = S.st[S.me].w + S.st[S.me].l; if (g >= 20) { const df = T.goal - L.rank(S, S.me); T.conf = clamp(T.conf + clamp(df * .32, -1.5, 1.3), 0, 100); } if (T.conf < 22 && !(T.warn > S.day - 45)) { T.warn = S.day; L.mail(S, '구단주', '성적에 대한 우려', '이사회가 최근 성적을 무겁게 보고 있습니다. 지금 흐름이 이어지면 감독 교체를 논의할 수 있습니다.', { imp: 1 }); } if (T.conf <= 4 && g >= 60 && !S.fired) { S.fired = 1; out.push({ k: 'fired' }); } }
  };
  /* 2군 경기(요약 기록) */
  L.farm = (S, p) => {
    const R = FC.R, f = p.f = p.f || (p.k === 'P' ? { G: 0, O: 0, H: 0, HR: 0, BB: 0, SO: 0, ER: 0 } : { G: 0, PA: 0, AB: 0, H: 0, D: 0, HR: 0, BB: 0, SO: 0, SB: 0 });
    if (p.k === 'P') {
      const sp = p.ps[0] === 'SP', a = Object.assign({}, p.a); for (const x of ['stf', 'brk', 'ctl', 'mov']) a[x] += 2.1; const l = Rt.pitLine(a), n = sp ? R.i(18, 26) : R.i(6, 14); let on = 0;
      f.G += sp ? 1 : R.i(1, 3); for (let i = 0; i < n; i++) { const x = R.next(); if (x < l.K) { f.SO++; f.O++; } else if (x < l.K + l.BB + l.HB) { f.BB++; on += .29; } else if (x < l.K + l.BB + l.HB + l.HR) { f.HR++; f.H++; on += 1.4; } else if (x < l.K + l.BB + l.HB + l.HR + l.H1 + l.H2 + l.H3) { f.H++; on += .45; } else f.O++; }
      const e = Math.max(0, on * 1.02 - .3 + R.g(0, .7)); f.ER += Math.round(e);
    } else {
      const a = Object.assign({}, p.a); for (const x of ['con', 'hit', 'pow', 'eye']) a[x] += 1.9; const l = Rt.batLine(a), n = R.i(11, 21); f.G += Math.round(n / 4);
      for (let i = 0; i < n; i++) { const x = R.next(); f.PA++; let c = l.BB + l.HB; if (x < c) { f.BB++; if (R.p(.03 * Math.exp(.15 * (a.stl - 9)))) f.SB++; continue; } f.AB++; if (x < (c += l.K)) f.SO++; else if (x < (c += l.HR)) { f.H++; f.HR++; } else if (x < (c += l.H2 + l.H3)) { f.H++; f.D++; } else if (x < (c += l.H1)) f.H++; }
    }
  };
  L.monthly = S => {
    const m = D.m(S.day), all = Object.values(S.pl).filter(p => p.t && p.mo), b = all.filter(p => p.k === 'B').sort(by(p => p.mo, 1))[0], q = all.filter(p => p.k === 'P').sort(by(p => p.mo, 1))[0];
    if (m >= 4 && b && q) { const w = b.mo * .82 >= q.mo ? b : q; S.mon[m] = w.id; L.news(S, 'aw', `${m}월 월간 MVP에 ${L.tn(w.t)} ${w.n}`, { t: w.t, p: w.id }); if (w.t === L.team(S)) { w.mor = clamp(w.mor + 8, 0, 100); L.mail(S, 'KBO', `${m}월 월간 MVP: ${w.n}`, `${josa(w.n, '이/가')} ${m}월 월간 MVP로 뽑혔습니다.`, { p: w.id }); } }
    if (S.me) { const t = L.table(S).find(x => x.id === S.me); L.mail(S, '구단 사무국', `${m}월 결산`, `팀 성적 ${t.w}승 ${t.l}패 ${t.t}무, ${t.rk}위입니다. 구단 목표는 ${L.goalText(S.T[S.me].goal)}이고 이사회 신임도는 ${Math.round(S.T[S.me].conf)}입니다.`, { lo: 1 }); }
    all.forEach(p => p.mo = 0);
  };
  L.goalText = g => g <= 2 ? '한국시리즈 우승 도전' : g <= 4 ? '포스트시즌 진출' : g <= 6 ? '5강 경쟁' : g <= 8 ? '하위권 탈출' : '젊은 선수 육성';

  /* ---------- 단계 전환 ---------- */
  L.phase = (S, out) => {
    const d = S.day;
    if (S.ph === 'camp' && d === S.dt.open) { S.ph = 'reg'; for (const id of TID) if (id !== S.me || S.T[id].auto.act || S.T[id].act.length < 20) L.aiRoster(S, id, true); L.news(S, 'tm', `${S.y} KBO 리그 개막`, {}); out.push({ k: 'open' }); }
    if (S.ph === 'reg') {
      if (d === S.dt.as) { S.sch.push({ d, h: 'DR', a: 'NA', k: 2, s: 0, i: S.sch.length }); S.sch.sort((a, b) => a.d - b.d || a.i - b.i); L.pickStars(S); out.push({ k: 'allstar' }); }
      if (d === S.dt.mk) L.placeMakeups(S);
      if (d > S.dt.open + 173 && !S.sch.some(m => m.k === 0 && !m.s)) { L.endRegular(S, out); }
    } else if (S.ph === 'post') L.poPhase(S, out);
  };

  /* ---------- 올스타전 ---------- */
  L.pickStars = S => {
    const pick = ids => {
      const all = Object.values(S.pl).filter(p => ids.includes(p.t) && Sq.ok(p, S.day) && !p.srv), sc = p => L.war(S, p) * 6 + p.ov * .45 + S.T[p.t].fan * .05 + (p.id === S.hero && S.ply ? S.ply.pop * .06 : 0);
      const b = all.filter(p => p.k === 'B' && p.s.PA > 120).sort(by(sc, 1)), q = all.filter(p => p.k === 'P' && p.s.O > 60).sort(by(sc, 1)), o = [], u = new Set();
      for (const pos of FC.FPOS) { const c = b.find(p => !u.has(p.id) && (pos === 'DH' || p.ps[0] === pos)) || b.find(p => !u.has(p.id) && Rt.fam(p, pos) >= .7); if (c) { u.add(c.id); o.push({ id: c.id, pos }); } }
      const bench = b.filter(p => !u.has(p.id)).slice(0, 7); if (!bench.some(p => p.ps[0] === 'C')) { const c = b.find(p => p.ps[0] === 'C' && !u.has(p.id)); if (c) bench.push(c); }
      return { order: Sq.order(o, S.pl), sp: q[0].id, pen: q.slice(1, 11).map(p => p.id), bench: bench.map(p => p.id), role: {} };
    };
    S.ass = { DR: pick(FC.ALLSTAR.DR), NA: pick(FC.ALLSTAR.NA) };
    const t = L.team(S); if (t) { const n = [...S.ass.DR.order.map(x => x.id), S.ass.DR.sp, ...S.ass.DR.pen, ...S.ass.DR.bench, ...S.ass.NA.order.map(x => x.id), S.ass.NA.sp, ...S.ass.NA.pen, ...S.ass.NA.bench].filter(x => S.pl[x].t === t); n.forEach(x => S.pl[x].mor = clamp(S.pl[x].mor + 5, 0, 100)); L.mail(S, 'KBO', '올스타전 출전 명단 발표', n.length ? `우리 팀에서 ${n.map(x => S.pl[x].n).join(', ')} 선수가 뽑혔습니다.` : '이번에는 우리 팀에서 뽑힌 선수가 없습니다.', { lo: 1 }); }
  };
  L.asGame = (S, m, live) => {
    if (!S.ass) L.pickStars(S);
    const mk = id => { const x = FC.mkSide(id, S.pl, S.ass[id], { hook: 0 }); x.auto = true; return x; };
    const g = new FC.Game({ home: mk('DR'), away: mk('NA'), park: 'JAM', max: 11, neutral: true, live });
    for (const s of [g.h, g.a]) s.pst.lim = 28; return g;
  };

  /* ---------- 기록 계산 ---------- */
  L.lg = S => { /* 리그 평균(현재 시즌) */
    if (S._lg && S._lg.d === S.day) return S._lg; const b = FC.zb(), q = FC.zp(); for (const p of Object.values(S.pl)) if (p.s) { if (p.k === 'B') { for (const k of FC.BS) b[k] += p.s[k]; } else for (const k of FC.PS) q[k] += p.s[k]; }
    const x = { d: S.day, rv: b.PA > 3000 ? L.rvOf(b) / b.PA : .345, ra: q.O > 3000 ? q.R * 27 / q.O : 5.1, era: q.O > 3000 ? q.ER * 27 / q.O : 4.8, ops: b.PA > 3000 ? (b.H + b.BB + b.HB) / b.PA + (b.H + b.D + 2 * b.T + 3 * b.HR) / b.AB : .755 };
    Object.defineProperty(S, '_lg', { value: x, configurable: true, enumerable: false, writable: true }); return x;
  };
  L.rvOf = b => b.BB * .62 + b.HB * .64 + (b.H - b.D - b.T - b.HR) * .77 + b.D * 1.08 + b.T * 1.36 + b.HR * 1.70;
  L.war = (S, p, s) => {
    s = s || p.s; if (!s) return 0; const g = L.lg(S), pk = p.t && FC.TEAMS[p.t].park ? FC.PARKS[FC.TEAMS[p.t].park] : null, pf = pk ? 1 + ((pk.hr - 1) * .13 + (pk.h - 1) * .9) / 2 * .5 : 1;
    if (p.k === 'B') { if (!s.PA) return 0; const w = Rt.FW[p.ps[0]] || Rt.FW.DH, r = L.rvOf(s) - g.rv * pf * s.PA + s.SB * .2 - s.CS * .42 + (w[2] + w[0] * (p.a.fld - w[3]) + w[1] * (p.a.arm - w[4]) + 20) * s.PA / 600; return FC.r2(r / 10.3); }
    if (!s.O) return 0; const ip = s.O / 3, fip = (13 * s.HR + 3 * (s.BB + s.HB) - 2 * s.SO) / ip, ra = (s.R * 9 / ip) * .5 + (fip + g.era - 1.02 + .35) * .5, sp = s.GS > s.G * .5;
    return FC.r2((g.ra * pf * (sp ? 1.2 : 1.1) - ra) * ip / 9 / 10.3 * (sp ? 1 : 1.25));
  };
  L.rate = {
    AVG: s => s.AB ? s.H / s.AB : 0, OBP: s => s.PA ? (s.H + s.BB + s.HB) / Math.max(1, s.PA - s.SH) : 0, SLG: s => s.AB ? (s.H + s.D + 2 * s.T + 3 * s.HR) / s.AB : 0, OPS: s => L.rate.OBP(s) + L.rate.SLG(s),
    ERA: s => s.O ? s.ER * 27 / s.O : 99, WHIP: s => s.O ? (s.H + s.BB) * 3 / s.O : 99, WPCT: s => s.W + s.L ? s.W / (s.W + s.L) : 0, K9: s => s.O ? s.SO * 27 / s.O : 0, FIP: s => s.O ? (13 * s.HR + 3 * (s.BB + s.HB) - 2 * s.SO) * 3 / s.O + 3.75 : 99
  };
  L.qual = (S, p, k) => { const t = S.st[p.t]; const g = t ? t.w + t.l + t.t : 144; return p.k === 'B' ? p.s.PA >= Math.max(1, g * 3.1) : p.s.O >= Math.max(1, k === 'WPCT' ? 0 : g * 3) && (k !== 'WPCT' || p.s.W >= Math.max(3, g * .069)); };
  L.LEAD = {
    B: [['AVG', '타율', 1], ['HR', '홈런'], ['RBI', '타점'], ['H', '안타'], ['R', '득점'], ['SB', '도루'], ['OBP', '출루율', 1], ['SLG', '장타율', 1], ['OPS', 'OPS', 1], ['WAR', 'WAR'], ['D', '2루타'], ['BB', '볼넷']],
    P: [['ERA', '평균자책', 1, 1], ['W', '승리'], ['SO', '탈삼진'], ['SV', '세이브'], ['HD', '홀드'], ['WPCT', '승률', 1], ['WHIP', 'WHIP', 1, 1], ['O', '이닝'], ['QS', '퀄리티스타트'], ['WAR', 'WAR'], ['K9', '9이닝당 탈삼진', 1], ['G', '등판']]
  };
  L.lead = (S, kind, k, n = 5, team) => {
    const df = L.LEAD[kind].find(x => x[0] === k), f = k === 'WAR' ? p => L.war(S, p) : L.rate[k] ? p => L.rate[k](p.s) : p => p.s[k];
    return Object.values(S.pl).filter(p => p.k === kind && p.t && S.st[p.t] && (!team || p.t === team) && (df && df[2] ? L.qual(S, p, k) : f(p) > 0)).map(p => ({ p, v: f(p) })).sort((a, b) => df && df[3] ? a.v - b.v : b.v - a.v).slice(0, n);
  };
  /* 세부 지표. 리그 평균(현재 시즌)을 기준으로 삼는다 */
  L.adv = (S, p, s) => {
    s = s || p.s; const g = L.lg(S), pk = p.t && FC.TEAMS[p.t] && FC.TEAMS[p.t].park ? FC.PARKS[FC.TEAMS[p.t].park] : null;
    if (p.k === 'B') {
      if (!s || !s.PA) return null; const n = s.PA - s.SH, H1 = s.H - s.D - s.T - s.HR, w = (s.BB * .69 + s.HB * .72 + H1 * .89 + s.D * 1.27 + s.T * 1.62 + s.HR * 2.05) / Math.max(1, n), rv = L.rvOf(s) / s.PA, pf = pk ? 1 + ((pk.hr - 1) * .13 + (pk.h - 1) * .9) / 2 : 1, bip = s.AB - s.SO - s.HR + s.SF;
      return { wOBA: w, WRC: Math.round((rv / (g.rv * pf) - 1) * 270 + 100), BABIP: bip > 0 ? (s.H - s.HR) / bip : 0, ISO: s.AB ? (s.D + 2 * s.T + 3 * s.HR) / s.AB : 0, KP: s.SO / s.PA, BP: s.BB / s.PA, BK: s.SO ? s.BB / s.SO : s.BB, SBP: s.SB + s.CS ? s.SB / (s.SB + s.CS) : null };
    }
    if (!s || !s.O) return null; const ip = s.O / 3, bip = s.BF - s.SO - s.BB - s.HB - s.HR, era = s.ER * 27 / s.O;
    return { FIP: L.rate.FIP(s), ERAP: era > 0 ? Math.min(999, Math.round(g.era / era * 100)) : 999, K9: s.SO / ip * 9, B9: s.BB / ip * 9, H9: s.HR / ip * 9, KP: s.SO / Math.max(1, s.BF), BP: s.BB / Math.max(1, s.BF), BABIP: bip > 0 ? (s.H - s.HR) / bip : 0, WHIP: L.rate.WHIP(s), PIP: s.NP / ip };
  };
  L.ADVN = { wOBA: ['wOBA', '출루와 장타를 한 숫자로 묶은 타격 지표'], WRC: ['wRC+', '리그 평균을 100으로 본 타격 생산력'], BABIP: ['BABIP', '인플레이 타구가 안타가 된 비율'], ISO: ['순장타율', '장타율에서 타율을 뺀 값'], KP: ['삼진율', '타석에서 삼진이 차지한 비율'], BP: ['볼넷율', '타석에서 볼넷이 차지한 비율'], FIP: ['FIP', '홈런, 볼넷, 삼진만으로 계산한 평균자책'], ERAP: ['ERA+', '리그 평균을 100으로 본 평균자책'], K9: ['K/9', '9이닝당 탈삼진'], B9: ['BB/9', '9이닝당 볼넷'], H9: ['HR/9', '9이닝당 피홈런'], WHIP: ['WHIP', '이닝당 내보낸 주자'] };
  L.fmt = (k, v) => k === 'ERA' || k === 'WHIP' || k === 'K9' ? v.toFixed(2) : ['AVG', 'OBP', 'SLG', 'OPS', 'WPCT'].includes(k) ? FC.f3(v) : k === 'WAR' ? v.toFixed(1) : k === 'O' ? FC.ip(v) : String(v);

  /* ---------- 정규시즌 종료·포스트시즌 ---------- */
  L.endRegular = (S, out) => {
    const t = L.table(S); S.ph = 'post'; S.fin = t.map(x => x.id);
    S.titles = {}; for (const [k, n, lo] of [['B', 'AVG'], ['B', 'HR'], ['B', 'RBI'], ['B', 'H'], ['B', 'R'], ['B', 'SB'], ['B', 'OBP'], ['B', 'SLG'], ['P', 'ERA'], ['P', 'W'], ['P', 'SO'], ['P', 'SV'], ['P', 'HD'], ['P', 'WPCT']]) { const x = L.lead(S, k, n, 1)[0]; if (x) S.titles[n] = [x.p.id, x.v]; }
    L.news(S, 'tm', `정규시즌 종료. ${L.tn(t[0].id)} 1위로 한국시리즈 직행`, { t: t[0].id });
    const me = L.team(S); if (me) { const r = t.findIndex(x => x.id === me) + 1; L.mail(S, '구단 사무국', `정규시즌 ${r}위로 마감`, r <= 5 ? `${r === 1 ? '한국시리즈에 직행했습니다.' : '포스트시즌에 진출했습니다.'} 가을야구를 준비합시다.` : '포스트시즌 진출에는 실패했습니다.', { imp: 1 }); }
    const s = t.slice(0, 5).map(x => x.id); S.po = { s, r: [], cur: -1 }; let d = S.day + 2; while (D.wd(d) === 0) d++;
    for (const p of Object.values(S.pl)) p.fat = Math.min(p.fat, 40);
    L.poNext(S, d); out.push({ k: 'post' });
  };
  const RN = [['와일드카드 결정전', 'WC'], ['준플레이오프', 'SPO'], ['플레이오프', 'PO'], ['한국시리즈', 'KS']]; L.RN = RN;
  L.poNext = (S, d) => {
    const P = S.po, i = ++P.cur, hi = P.s[[3, 2, 1, 0][i]], lo = i === 0 ? P.s[4] : P.r[i - 1].win;
    const r = { n: RN[i][0], k: RN[i][1], hi, lo, w: [i === 0 ? 1 : 0, 0], need: i === 0 ? 2 : i === 3 ? 4 : 3, g: 0, win: null }; P.r.push(r);
    r.nd = d; L.poGame(S);
  };
  L.poGame = S => {
    const r = S.po.r[S.po.cur], n = r.g; let home;
    if (r.k === 'WC') home = r.hi; else if (r.need === 3) home = [1, 1, 0, 0, 1, 1, 1][n] ? r.hi : r.lo; else home = [1, 1, 0, 0, 0, 1, 1, 1, 1][n] ? r.hi : r.lo;
    const m = { d: r.nd, h: home, a: home === r.hi ? r.lo : r.hi, k: 1, s: 0, i: S.sch.length, rn: r.k, gn: n + 1 }; S.sch.push(m); S.sch.sort((a, b) => a.d - b.d || a.i - b.i);
  };
  L.poResult = (S, m, g) => {
    const r = S.po.r[S.po.cur], d = g.h.r - g.a.r; r.g++; const ws = d > 0 ? m.h : d < 0 ? m.a : null;
    if (ws) r.w[ws === r.hi ? 0 : 1]++; else if (r.k === 'WC') r.w[0]++;
    (r.gs = r.gs || []).push([m.a, g.a.r, m.h, g.h.r, m.d]);
    if (r.w[0] >= r.need || r.w[1] >= r.need) { r.win = r.w[0] >= r.need ? r.hi : r.lo; const l = r.win === r.hi ? r.lo : r.hi; L.news(S, 'po', r.k === 'KS' ? `${L.tn(r.win)}, 한국시리즈 우승!` : `${L.tn(r.win)}, ${L.tn(l)}${/[가-힣]$/.test(L.tn(l)) ? (FC.batchim(L.tn(l)) ? '을' : '를') : (FC.batchim(L.tn(l)) ? '을' : '를')} 꺾고 ${RN[S.po.cur + 1][0]} 진출`, { t: r.win }); }
    else { const n = r.g, tr = r.k === 'KS' ? [2, 5] : r.k === 'WC' ? [] : [2, 4]; r.nd = m.d + (tr.includes(n) ? 2 : 1); }
  };
  L.poPhase = (S, out) => {
    const r = S.po.r[S.po.cur]; if (S.sch.some(m => m.k === 1 && !m.s)) return;
    if (!r.win) { L.poGame(S); return; }
    if (S.po.cur === 3) { L.endSeason(S, out); return; }
    L.poNext(S, S.day + 1);
  };
  L.endSeason = (S, out) => {
    const k = S.po.r[3], ch = k.win, ru = ch === k.hi ? k.lo : k.hi; S.ph = 'off';
    /* 최종 순위: 우승, 준우승, PO·준PO·WC 탈락, 6~10위 */
    const po = [ch, ru]; for (let i = 2; i >= 0; i--) { const r = S.po.r[i], l = r.win === r.hi ? r.lo : r.hi; po.push(l); }
    S.rk = po.concat(S.fin.filter(x => !po.includes(x)));
    const ks = Object.values(S.pl).filter(p => p.t === ch && p.po), sc = p => p.k === 'P' ? L.gsP(p.po) * 1.05 : L.gsB(p.po); S.ksmvp = ks.sort(by(sc, 1))[0].id;
    L.awards(S); const A = S.aw, h = { y: S.y, tb: L.table(S).map(x => [x.id, x.w, x.l, x.t]), champ: ch, ru, mvp: L.ref(S, A.mvp), roy: L.ref(S, A.roy), ksm: L.ref(S, S.ksmvp), gg: Object.entries(A.gg).map(([k, v]) => [k, ...L.ref(S, v)]), tt: Object.entries(S.titles).map(([k, v]) => [k, ...L.ref(S, v[0]), v[1]]) };
    const me = L.team(S); if (me) { h.me = me; h.mr = S.rk.indexOf(me) + 1; }
    S.hist.unshift(h);
    for (const p of Object.values(S.pl)) if (p.s && (p.s.G || p.s.PA)) { const s = p.s, t = p.t || 'FA'; if (p.k === 'B') p.h.push([S.y, t, s.G, s.PA, s.AB, s.R, s.H, s.D, s.T, s.HR, s.RBI, s.BB, s.HB, s.SO, s.SB]); else p.h.push([S.y, t, s.G, s.GS, s.W, s.L, s.SV, s.HD, s.O, s.H, s.HR, s.BB, s.HB, s.SO, s.R, s.ER]); p.svc = FC.r1(p.svc + (p.k === 'P' ? clamp(s.G / 38 + s.GS / 16, 0, 1) : clamp(s.G / 80, 0, 1))); }
    L.news(S, 'aw', `한국시리즈 MVP ${L.tn(ch)} ${S.pl[S.ksmvp].n}`, { t: ch, p: S.ksmvp });
    if (S.me) { const T = S.T[S.me], r = S.rk.indexOf(S.me) + 1; T.conf = clamp(T.conf + (T.goal - r) * 3.2 + (r === 1 ? 26 : r === 2 ? 10 : 0), 0, 100); }
    if (S.me && FC.Dp) { const r = S.rk.indexOf(S.me) + 1; FC.Dp.xp(S, r === 1 ? 420 : r === 2 ? 220 : r <= 5 ? 120 : r <= S.T[S.me].goal ? 90 : 30); }
    S.off = { d0: S.day, st: 0 }; out.push({ k: 'champ' });
  };
  L.ref = (S, id) => { const p = S.pl[id]; return p ? [id, p.n, p.t] : [null, '-', null]; };

  /* ---------- 시상 ---------- */
  L.awards = S => {
    const all = Object.values(S.pl).filter(p => p.t && p.s), rk = id => S.fin.indexOf(id) + 1, tt = {}; for (const k in S.titles) tt[S.titles[k][0]] = (tt[S.titles[k][0]] || 0) + 1;
    const sc = p => { const s = p.s, w = L.war(S, p); return p.k === 'B' ? w * 1.0 + (tt[p.id] || 0) * .6 + Math.max(0, s.HR - 28) * .08 + (5 - rk(p.t)) * .13 : w * 1.02 + (tt[p.id] || 0) * .6 + Math.max(0, s.W - 13) * .22 + (5 - rk(p.t)) * .13 - (s.GS < 10 ? 1.2 : 0); };
    const v = all.map(p => [p, sc(p)]).sort((a, b) => b[1] - a[1]); const mvp = v[0][0];
    /* 신인상: 1군 경험이 적은 5년 차 이내 국내 선수 */
    const rk0 = p => !p.fr && !p.roy && (p.k === 'B' ? FC.sum(p.h, x => x[3]) <= 60 : FC.sum(p.h, x => x[8]) <= 90) && S.y - p.by <= 26;
    const roy = v.filter(([p]) => rk0(p) && (p.k === 'B' ? p.s.PA > 120 : p.s.O > 90))[0] || v.filter(([p]) => rk0(p))[0], gg = {};
    const pw = p => sc(p) + (p.s.PA || p.s.O ? 0 : -9);
    gg.P = v.filter(([p]) => p.k === 'P')[0][0].id; const used = new Set(), B = all.filter(p => p.k === 'B' && p.s.PA > 250).sort(by(pw, 1));
    for (const pos of ['C', '1B', '2B', '3B', 'SS']) { const x = B.find(p => p.ps[0] === pos && !used.has(p.id)); if (x) { gg[pos] = x.id; used.add(x.id); } }
    const of = B.filter(p => ['LF', 'CF', 'RF'].includes(p.ps[0]) && !used.has(p.id)).slice(0, 3); of.forEach((p, i) => { gg['OF' + (i + 1)] = p.id; used.add(p.id); });
    const dh = B.filter(p => p.ps[0] === 'DH' || p.ps.includes('DH')).find(p => !used.has(p.id)) || B.find(p => !used.has(p.id)); if (dh) gg.DH = dh.id;
    S.aw = { mvp: mvp.id, roy: roy ? roy[0].id : null, gg, top: v.slice(0, 5).map(([p, x]) => [p.id, FC.r1(x)]) };
    if (roy) roy[0].roy = 1;
    const T = (p, x) => { (p.aw = p.aw || []).push([S.y, x]); p.mor = clamp(p.mor + 8, 0, 100); };
    T(mvp, 'MVP'); if (roy) T(roy[0], '신인상'); for (const k in gg) T(S.pl[gg[k]], '골든글러브'); const TN = { AVG: '타율왕', HR: '홈런왕', RBI: '타점왕', H: '최다안타', R: '득점왕', SB: '도루왕', OBP: '출루율 1위', SLG: '장타율 1위', ERA: '평균자책 1위', W: '다승왕', SO: '탈삼진왕', SV: '세이브왕', HD: '홀드왕', WPCT: '승률왕' };
    for (const k in S.titles) T(S.pl[S.titles[k][0]], TN[k]); L.TN = TN;
    L.news(S, 'aw', `${S.y} KBO MVP ${L.tn(mvp.t)} ${mvp.n}`, { t: mvp.t, p: mvp.id }); if (roy) L.news(S, 'aw', `${S.y} KBO 신인상 ${L.tn(roy[0].t)} ${roy[0].n}`, { t: roy[0].t, p: roy[0].id });
  };
})(typeof window !== 'undefined' ? window : globalThis);

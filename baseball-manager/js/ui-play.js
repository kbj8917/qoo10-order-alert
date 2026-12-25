/* 바로 즐기는 놀이: 바로 타석에 서기와 명장면 도전. 기록은 이 기기에 남긴다.
   장면은 실제 경기 엔진을 그 이닝까지 빠르게 돌린 뒤 점수와 주자를 맞춰서 만든다(지어낸 상황이며 실제 경기 기록이 아니다) */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { Rt, D, L, Art, Tx, Snd, Face, esc, clamp, by, josa } = FC, V = U.views, A = U.act, tn = L.tn, $ = U.$;
  const T_ = id => FC.TEAMS[id] || FC.TEAMS.FA, KEY = 'fc27rec';

  /* ---------- 기록 ---------- */
  U.rec = Object.assign({ ch: {}, derby: {}, run: {}, ach: {}, n: {} }, (() => { try { return JSON.parse(root.localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } })());
  U.saveRec = () => { try { root.localStorage.setItem(KEY, JSON.stringify(U.rec)); } catch (e) { /* 저장이 막힌 환경 */ } };
  /* 별 */
  const STAR = 'M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z';
  U.stars3 = (n, s = 24) => `<span class="st3" role="img" aria-label="별 ${n}개">${[1, 2, 3].map(i => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}" aria-hidden="true"><path d="${STAR}"/></svg>`).join('')}</span>`;

  /* ---------- 도전 목록 ----------
     d 는 내 팀 기준 점수 차. star(s, x) → 별 개수, end(s, x) → 끝났는가.
     s: {n 타석, h 안타, xb 장타, hr, k 삼진, bb, np 투구, last}, x: {dif 지금 점수 차, got 낸 점수, lost 내준 점수, over 이닝 끝, out} */
  const HIT = k => Tx.isHit(k), CH = U.CH = [
    { id: 'b1', b: 1, n: '끝내기 만루', x: '한 점 뒤진 9회말, 마지막 타석입니다.', w: ['이기기', '안타로 끝내기', '만루홈런'], inn: 9, d: -1, out: 2, bs: [1, 1, 1], who: 'best', end: (s, x) => x.dif > 0 || x.over, star: (s, x) => x.dif <= 0 ? 0 : s.last === 'HR' ? 3 : HIT(s.last) ? 2 : 1 },
    { id: 'b2', b: 1, n: '승부처의 중심 타선', x: '두 점 뒤진 7회말, 주자를 모두 불러들이세요.', w: ['동점', '역전', '두 점 이상 앞서기'], inn: 7, d: -2, out: 1, bs: [1, 0, 1], i: 2, end: (s, x) => x.over || x.dif >= 2, star: (s, x) => clamp(x.dif + 1, 0, 3) },
    { id: 'b3', b: 1, n: '노히트 깨기', x: '상대 선발이 9회까지 안타를 하나도 맞지 않았습니다.', w: ['안타', '장타', '홈런'], inn: 9, top: 1, d: -3, out: 1, bs: [0, 0, 0], nohit: 1, i: 1, end: (s, x) => s.h > 0 || x.over, star: s => s.hr ? 3 : s.xb ? 2 : s.h ? 1 : 0 },
    { id: 'b4', b: 1, n: '홈런 쇼', x: '중심 타자 세 명이 차례로 나섭니다. 담장을 몇 번 넘길까요?', w: ['홈런 1개', '홈런 2개', '홈런 3개'], inn: 5, d: 0, out: 0, bs: [0, 0, 0], i: 2, end: (s, x) => s.n >= 3 || x.over, star: s => Math.min(3, s.hr) },
    { id: 'b5', b: 1, n: '9회말 석 점 차', x: '주자 없는 9회말, 세 점을 따라가야 합니다.', w: ['동점', '끝내기 승리', '1사 안에 끝내기'], inn: 9, d: -3, out: 0, bs: [0, 0, 0], i: 0, end: (s, x) => x.dif > 0 || x.over, star: (s, x) => x.dif > 0 ? (x.out < 2 ? 3 : 2) : x.dif === 0 ? 1 : 0 },
    { id: 'b6', b: 1, n: '투 아웃부터', x: '2사에 주자도 없습니다. 여기서 점수를 만드세요.', w: ['1점', '2점', '3점'], inn: 4, d: -1, out: 2, bs: [0, 0, 0], i: 1, end: (s, x) => x.over || x.got >= 3, star: (s, x) => Math.min(3, x.got) },
    { id: 'b7', b: 1, n: '한 점이면 된다', x: '동점인 8회말 1사 3루, 희생플라이도 좋습니다.', w: ['득점', '안타로 득점', '장타로 득점'], inn: 8, d: 0, out: 1, bs: [0, 0, 1], i: 4, end: (s, x) => x.got > 0 || x.over, star: (s, x) => !x.got ? 0 : /2B|3B|HR/.test(s.last) ? 3 : HIT(s.last) ? 2 : 1 },
    { id: 'b8', b: 1, n: '에이스 공략', x: '리그에서 손꼽히는 선발 투수를 1회에 무너뜨리세요.', w: ['1점', '2점', '3점'], inn: 1, top: 1, d: 0, out: 0, bs: [0, 0, 0], i: 0, ace: 1, end: (s, x) => x.over || x.got >= 3, star: (s, x) => Math.min(3, x.got) },
    { id: 'p1', n: '무사 만루', x: '두 점 앞선 9회초, 주자가 가득 찼습니다.', w: ['승리 지키기', '무실점', '삼진 2개와 무실점'], inn: 9, top: 1, d: 2, out: 0, bs: [1, 1, 1], i: 5, pw: 'CP', end: (s, x) => x.over || x.dif <= 0, star: (s, x) => x.dif <= 0 ? 0 : x.lost ? 1 : s.k >= 2 ? 3 : 2 },
    { id: 'p2', n: '세 타자 삼진', x: '세 명을 상대로 삼진을 몇 개나 잡을까요?', w: ['삼진 1개', '삼진 2개', '삼진 3개'], inn: 7, top: 1, d: 1, out: 0, bs: [0, 0, 0], i: 5, pw: 'SP', end: (s, x) => s.n >= 3 || x.over, star: s => Math.min(3, s.k) },
    { id: 'p3', n: '한 점 차 세이브', x: '9회초, 상대는 2번 타자부터입니다.', w: ['승리', '출루 없이', '13구 안에 출루 없이'], inn: 9, top: 1, d: 1, out: 0, bs: [0, 0, 0], i: 1, pw: 'CP', end: (s, x) => x.over || x.dif <= 0, star: (s, x) => x.dif <= 0 ? 0 : s.h + s.bb ? 1 : s.np <= 13 ? 3 : 2 },
    { id: 'p4', n: '대기록까지 세 타자', x: '안타를 하나도 맞지 않은 채 9회에 올라왔습니다.', w: ['한 타자', '두 타자', '노히트 완성'], inn: 9, top: 1, d: 3, out: 0, bs: [0, 0, 0], i: 7, pw: 'SP', nohit: 2, end: (s, x) => s.h > 0 || x.over, star: (s, x) => s.h ? Math.min(2, x.out) : 3 },
    { id: 'p5', n: '거포와 맞대결', x: '두 점 앞선 8회초 2사 만루, 상대 최고의 장타자입니다.', w: ['리드 지키기', '아웃', '삼진'], inn: 8, top: 1, d: 2, out: 2, bs: [1, 1, 1], who: 'pow', pw: 'CP', end: s => s.n >= 1, star: (s, x) => s.last === 'K' ? 3 : x.over ? 2 : x.dif > 0 ? 1 : 0 },
    { id: 'p6', n: '빠른 이닝', x: '공을 아끼면서 세 타자를 잡아야 합니다.', w: ['15구 안에', '12구 안에', '9구 안에'], inn: 6, top: 1, d: 1, out: 0, bs: [0, 0, 0], i: 6, pw: 'SP', end: (s, x) => x.over || s.np > 15, star: (s, x) => !x.over || s.np > 15 ? 0 : s.np <= 9 ? 3 : s.np <= 12 ? 2 : 1 },
    { id: 'p7', n: '병살이 필요한 순간', x: '동점인 8회초 1사 1·3루, 땅볼을 끌어내세요.', w: ['무실점', '두 타자 안에', '병살타'], inn: 8, top: 1, d: 0, out: 1, bs: [1, 0, 1], i: 4, pw: 'SU', end: (s, x) => x.over || x.lost > 0, star: (s, x) => x.lost ? 0 : /DP/.test(s.last) ? 3 : s.n <= 2 ? 2 : 1 }
  ];
  const chOf = id => CH.find(c => c.id === id), sideOf = c => c.top ? (c.b ? 'a' : 'h') : (c.b ? 'h' : 'a');
  const INN = c => `${c.inn}회${c.top ? '초' : '말'}`, OUT = n => n ? `${n}사` : '무사', ON = b => { const a = ['1', '2', '3'].filter((_, i) => b[i]); return a.length === 3 ? '만루' : a.length ? a.join('·') + '루' : ''; };
  const DIF = d => d > 0 ? `${d}점 앞섬` : d < 0 ? `${-d}점 뒤짐` : '동점';
  const SIT = c => `${INN(c)} ${OUT(c.out)}${ON(c.bs) ? ' ' + ON(c.bs) : ''}, ${DIF(c.d)}`;

  /* 그 이닝까지 경기를 돌려 점수 차가 맞는 경기를 고르고, 모자라면 점수를 맞춘다 */
  const reach = (S, m, c, me) => {
    let G0 = null, bd = 1e9; const sd = sideOf(c); for (let i = 0; i < 26 && bd > 0; i++) { const g = L.mkGame(S, m, true); let n = 0; while (!g.over && !(g.inn === c.inn && g.top === !!c.top) && n++ < 260) g.step(); if (g.over) continue; const my = g[sd], q = Math.abs(my.r - my.opp.r - c.d) + Math.max(0, my.r + my.opp.r - 13); if (q < bd) { bd = q; G0 = g; } }
    const g = G0, my = g[sd]; void me; if (c.nohit) { const v = c.nohit === 1 ? my : my.opp; v.line = v.line.map(() => 0); v.r = v.hits = 0; for (const id in v.bat) for (const k of ['H', 'D', 'T', 'HR', 'RBI', 'R']) v.bat[id][k] = 0; for (const id in v.opp.pit) for (const k of ['H', 'R', 'ER', 'HR']) v.opp.pit[id][k] = 0; if (v.opp.porder.length > 1) { const sp = v.opp.sp, p = v.opp.pit[sp]; for (const id of v.opp.porder.slice(1)) for (const k of ['O', 'BB', 'SO', 'BF']) p[k] += v.opp.pit[id][k]; v.opp.porder = [sp]; v.opp.P = sp; v.opp.def.P = sp; v.opp.pst = v.opp.pinfo[sp]; v.opp.pst.np = 98; p.NP = 98; } v.opp.pst.lim = Math.max(v.opp.pst.lim, 132); }
    for (let d = my.r - my.opp.r - c.d; d;) { const s = d > 0 ? my.opp : my, o = s.opp, k = Math.floor(FC.R.next() * Math.max(1, s.line.length - 1)), p = o.pit[o.porder[0]]; s.line[k] = (s.line[k] || 0) + 1; s.r++; s.hits++; p.R++; p.ER++; p.H++; d += d > 0 ? -1 : 1; }
    return g;
  };
  /* 장면대로 타자, 주자, 투수를 세운다 */
  const stage = (g, c, o) => {
    const s = g.bat, f = g.fld, val = p => Rt.bat(p.a), O = s.order, find = fn => O.map((x, i) => [fn(s.pl[x.id]), i]).sort((a, b) => b[0] - a[0])[0][1]; let i = c.i || 0;
    if (o.star) { const k = O.findIndex(x => s.pl[x.id].n === o.star); if (k >= 0) i = k; else { const p = Object.values(s.pl).find(q => q.n === o.star && s.bench.includes(q.id)); if (p) { i = 3; g.sub(s, 3, p.id, 'ph'); } else i = find(val); } } else if (c.who === 'best') i = find(val); else if (c.who === 'pow') i = find(p => p.a.pow);
    s.idx = i; g.out = c.out; g.bs = [null, null, null]; let k = 1; for (let b = 0; b < 3; b++) if (c.bs[b]) { const id = O[(i + 9 - k++) % 9].id, q = s.bat[id]; g.bs[b] = { id, p: f.P, er: true }; if (c.nohit === 1) q.BB++; else { q.AB++; q.H++; s.hits++; } q.PA++; }
    if (c.pw && c.nohit !== 2 || !c.pw && !c.nohit && !c.ace && c.inn >= 7) { const w = c.pw || (c.inn >= 9 && c.d < 0 && c.d >= -3 ? 'CP' : 'SU'), n = w === 'SP' ? null : f.pen.find(id => f.role[id] === w) || f.pen.slice().sort(by(id => f.pl[id].ov, 1))[0]; if (n) g.changeP(f, n); else if (w === 'SP') { if (f.porder.length > 1 || f.P !== f.sp) { f.P = f.sp; f.def.P = f.sp; f.porder = [f.sp]; f.pst = f.pinfo[f.sp]; } f.pst.np = Math.min(f.pst.np, 74); } for (const u of g.bs) if (u) u.p = f.P; }
    g.newHalf = false; g.a.auto = g.h.auto = false; return g;
  };
  /* 상대 팀: 도전마다 정해 두되 내 팀과 겹치지 않게 */
  const foe = (c, me) => { const a = (L.isM(me) ? FC.MID : FC.TID).filter(t => t !== me); return a[FC.hash(c.id + me) % a.length]; };
  const setup = (id, o = {}) => {
    const c = chOf(id), me = o.t || U.rec.t || 'HT', op = o.op || foe(c, me), sd = sideOf(c), S = L.create({ mode: 'fr', mlb: [me, op].filter(L.isM) }); S.cfg = { spd: 2, stop: 0, snd: 1 }; S.day = D.of(2027, 7, 16);
    if (c.ace) { const T = S.T[op], a = T.rot.map(x => S.pl[x]).filter(Boolean).sort(by(p => p.ov, 1))[0]; if (a) T.nsp = a.id; }
    const m = { d: S.day, h: sd === 'h' ? me : op, a: sd === 'h' ? op : me, k: 9, s: 0, i: 0, tm: 25, wd: 0, nm: o.quick ? '바로 타석에 서기' : '명장면 도전' }, g = c.inn === 1 ? L.mkGame(S, m, true) : reach(S, m, c, me); stage(g, c, o);
    const s = { my: g[sd].r, op: g[sd].opp.r, n: 0, h: 0, xb: 0, hr: 0, k: 0, bb: 0, np: 0, last: '', q: null };
    const check = (G, ev, h) => { const y = G.g[sd]; if (ev) { const k = ev.k; s.n++; s.np += ev.z.np || 0; s.last = k; s.ev = ev; if (HIT(k)) s.h++; if (/2B|3B|HR/.test(k)) s.xb++; if (k === 'HR') s.hr++; if (k === 'K') s.k++; if (/BB|HBP/.test(k)) s.bb++; } const x = { dif: y.r - y.opp.r, got: y.r - s.my, lost: y.opp.r - s.op, over: !!h || G.g.over, out: h ? 3 : G.g.out }; return c.end(s, x) ? { n: c.star(s, x), x } : null; };
    return { c, S, m, g, sd, me, op, check, s, o };
  };
  const run = async (id, o) => {
    U.close(); Snd.wake(); let q; await U.busy('장면을 준비하는 중', async () => { q = setup(id, o); }); U.S = q.S; U.fr = null;
    U.play(q.S, q.m, q.g, q.sd, { dir: 1, ch: { id, c: q.c, check: q.check, s: q.s, o, me: q.me, sit: SIT(q.c) }, quit: () => U.go(o && o.quick ? 'title' : 'chal') });
  };
  /* 바로 타석에 서기: [타자, 내 팀, 상대] */
  const STARS = U.STARS = [['김도영', 'HT', 'OB'], ['안현민', 'KT', 'LG'], ['구자욱', 'SK', 'LT'], ['노시환', 'HH', 'SS'], ['이정후', 'SFG', 'LAD'], ['오타니', 'LAD', 'SDP'], ['저지', 'NYY', 'BOS'], ['소토', 'NYM', 'PHI']];
  A.now = v => { const q = STARS.find(x => x[0] === v) || STARS.find(x => x[0] === U.rec.st) || STARS[0]; if (v) { U.rec.st = q[0]; U.saveRec(); } run('b1', { quick: 1, star: q[0], t: q[1], op: q[2] }); };
  A.chgo = id => run(id, {}); A.chre = () => { const c = U.G && U.G.ch; if (c) { const { id, o } = c; U.G = null; run(id, o); } };
  A.chnx = () => { const c = U.G && U.G.ch, i = c ? CH.findIndex(x => x.id === c.id) : -1; U.G = null; run(CH[(i + 1) % CH.length].id, {}); };
  A.chls = () => { U.G = null; U.S = null; U.go('chal'); }; A.chfr = () => { const c = U.G && U.G.ch, h = c ? c.me : 'HT'; U.G = null; U.S = null; U.go('nwf', { h, a: c ? (c.me === U.fr0 ? 'OB' : foe({ id: 'x' }, h)) : 'OB', rl: 'd' }); };

  /* ---------- 시작 판: 불러오는 동안 상황과 조작을 알려 준다 ---------- */
  const HOW = { b: '노란 원이 줄어 흰 원과 겹치는 순간 누르면 스윙합니다.', p: '구종과 코스를 고르고 던지기를 누른 뒤, 원이 겹칠 때 한 번 더 누르세요.' };
  U.chCard = G => {
    const { c, me, o } = G.ch, g = G.g, t = T_(me), p = c.b ? g.batter : g.pitcher, op = c.b ? g.pitcher : g.batter, my = g[G.side];
    return `<div class="chs" style="--c:${t.c};--i:${t.ink}"><div class="chs-p">${Face.html(p, 'f', { w: 480, h: 720, t: me, away: my === g.a, pose: 'bat' })}</div><div class="chs-t"><p class="chs-k">${o.quick ? '바로 타석에 서기' : c.n}</p><h2>${INN(c)}<br>${OUT(c.out)}${ON(c.bs) ? ' ' + ON(c.bs) : ''}</h2><p class="chs-r">${tn(g.a.id)} <b>${g.a.r} : ${g.h.r}</b> ${tn(g.h.id)}</p><p class="chs-w">${c.b ? `타석에 ${esc(p.n)}, 마운드에 ${esc(op.n)}.` : `마운드에 ${esc(p.n)}, 타석에 ${esc(op.n)}.`}</p><ul>${c.w.map((w, i) => `<li>${U.stars3(i + 1, 17)}<span>${w}</span></li>`).join('')}</ul>${o.quick ? `<div class="chs-st" role="group" aria-label="타자 고르기">${STARS.map(x => `<button data-a="now" data-v="${x[0]}" aria-pressed="${x[0] === o.star}">${x[0]}</button>`).join('')}</div>` : ''}<div class="chs-h"><svg width="66" height="66" viewBox="0 0 66 66" aria-hidden="true"><circle cx="33" cy="33" r="11" fill="none" stroke="#fff" stroke-width="3"/><circle cx="33" cy="33" r="11" fill="none" stroke="#F6C945" stroke-width="3" class="rg"/></svg><p>${HOW[c.b ? 'b' : 'p']}</p></div><button class="bt big" id="chst" data-a="chst" data-t="${c.b ? '타석에 서기' : '마운드에 오르기'}" disabled>준비하는 중</button><div class="ldp" id="ldp"><i id="ldb"></i></div></div></div>`;
  };
  A.chst = () => { const G = U.G; if (G && G.go) { const f = G.go; G.go = null; f(); } };

  /* ---------- 결과 ---------- */
  U.chEnd = async (G, r) => {
    const { c, id, me, o, s } = G.ch, t = T_(me), ok = r.n > 0, R = U.rec, old = (R.ch[id] || {}).s || 0, lv = U.dq(G).cfg.lv, ev = s.ev, b = ev && G.S.pl[ev.b], p = ev && G.S.pl[ev.p], won = !c.b && ok && G.g.over && c.inn >= 9; G.end = 1; G.g.over = true;
    if (!o.quick || ok) { if (r.n > old || (r.n === old && r.n && lv > ((R.ch[id] || {}).lv || 0))) { R.ch[id] = { s: r.n, lv }; } } R.n.ch = (R.n.ch || 0) + 1; U.saveRec(); if (U.achv) U.achv('ch', G, r);
    if (ok) { Snd.cheer(1.5); if (G.f && G.f.is3) { G.f.busy = !!G.f.mb; G.f.party(t); if (won) { U.mCel(G); G.f.win(!!c.top); } else G.f.mobOut(); } } else Snd.sigh(.8); const f = G.f; U.mSnap(G); U.paint(G); U.flash(G, ok ? '성공' : '실패', ok ? me : '#141815', { big: 1, low: ok && f && f.mb, s: 1.5, sub: c.n }); await U.mT(G, won && f && f.is3 ? 3.8 : 1.6); if (!U.isLive(G)) return;
    if (f && f.is3 && f.B && !f.mb) { f.busy = false; f.sync(); const v = c.b ? f.vBat(1) : f.vPit(); f.ready(0); f.st.cut(Object.assign({}, v, { h: v.h * 1.5, w: (v.w || 1) * 1.5 })); f.st.go(Object.assign({}, v, { h: v.h * 1.3, w: (v.w || 1) * 1.3 }), 8, u => u); }
    const E = ev && ev.z.dist && FC.evOf ? FC.evOf(ev.z, ev.b) : null, what = !ev ? '' : `${esc((c.b ? b : p).n)}, ${c.b ? '' : `${esc(b.n)} 상대로 `}${Tx.KN[ev.k] || ''}${c.b && E && E.d > 60 ? ` ${E.d}m` : ''}${c.b && ev.runs.length > 1 ? `, ${ev.runs.length}타점` : ''}`;
    U.mFull(G, `<div class="en chx" style="--c:${t.c};--i:${t.ink}"><div class="chx-h"><h2>${c.n}</h2><p>${SIT(c)}</p></div><div class="chx-b">${U.stars3(r.n, 58)}<h3>${r.n ? c.w[r.n - 1] : '다시 한번 해 볼까요?'}</h3><p>${what}</p><ol>${c.w.map((w, i) => `<li class="${i < r.n ? 'on' : ''}">${U.stars3(i + 1, 15)}<span>${w}</span></li>`).join('')}</ol>${r.n > old && old ? '<p class="b">별을 더 모았습니다.</p>' : ''}</div><div class="chx-f"><button class="bt p" data-a="chre">다시 하기</button>${o.quick ? '<button class="bt" data-a="chfr">한 경기 직접 뛰기</button>' : '<button class="bt" data-a="chnx">다음 도전</button>'}<button class="bt" data-a="chls">도전 목록</button></div></div>`, 'enx'); const e = $('.chx .bt.p'); if (e) e.focus({ preventScroll: true });
  };

  /* ---------- 도전 목록 화면 ---------- */
  const LV = [['0', '쉬움'], ['1', '보통'], ['2', '어려움']];
  V.chal = () => {
    const R = U.rec, me = R.t || 'HT', q = U.dq(null), tot = CH.reduce((a, c) => a + ((R.ch[c.id] || {}).s || 0), 0), op0 = !!U.p.tp; U.theme(me);
    const card = c => { const r = R.ch[c.id] || {}, op = foe(c, me), h = !c.b === !!c.top ? me : op, sd = sideOf(c); void h; return `<li><button class="chc" data-a="chgo" data-v="${c.id}"><span class="chc-s"><b>${INN(c)}</b>${U.dia3(c.bs, 54)}<i>${OUT(c.out)}</i></span><span class="chc-b"><b>${c.n}</b><span>${c.x}</span><small>${sd === 'h' ? '홈' : '원정'} · 상대 ${tn(op)} · ${DIF(c.d)}</small></span>${U.stars3(r.s || 0, 20)}</button></li>`; };
    return `${U.top('명장면 도전', `별 ${tot}개 / ${CH.length * 3}개`)}<main class="nwx"><div class="chl"><button class="chm" data-a="chpk" aria-expanded="${op0}">${Art.cap(me, 44)}<span><small>내 팀</small><b>${tn(me)}</b></span><i>${op0 ? '닫기' : '바꾸기'}</i></button><div class="chl-l"><b>난이도</b>${U.seg('chlv', String(q.cfg.lv), LV)}</div></div>${op0 ? `<div class="chp">${U.lgSeg('ch', me, 'chlg')}${U.capAll(me, 'cht', '내 팀')}</div>` : ''}<section><h2 class="chh">치기</h2><ul class="chg">${CH.filter(c => c.b).map(card).join('')}</ul></section><section><h2 class="chh">던지기</h2><ul class="chg">${CH.filter(c => !c.b).map(card).join('')}</ul></section></main>`;
  };
  A.chpk = () => { U.p.tp = !U.p.tp; U.render(); };
  A.chlg = v => { const me = U.rec.t || 'HT'; if (L.isM(me) !== (v === 'M')) { U.rec.t = U.lgOf(v, ''); U.saveRec(); U.render(); } };
  A.cht = v => { U.rec.t = v; U.saveRec(); U.p.tp = 0; U.render(); }; A.chlv = v => { const q = U.dq(null); q.cfg.lv = +v; U.setOpt('dq', q); U.render(); };
  void Face; void josa;
})(typeof window !== 'undefined' ? window : globalThis);

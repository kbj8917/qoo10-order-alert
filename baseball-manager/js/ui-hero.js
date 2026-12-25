/* 선수 모드: 내 선수(능력, 특수능력, 기록, 커리어, 계약), 훈련, 은퇴 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { Rt, D, L, Art, Tr, Dp, Ch, Face, esc, clamp, josa } = FC, C = FC.Cr, M = FC.Mk, V = U.views, A = U.act, tn = L.tn;
  const T_ = id => FC.TEAMS[id] || FC.TEAMS.FA;

  /* ---------- 내 선수: 위쪽 소개 ---------- */
  const stats = (S, p) => {
    const s = p.s || {}, B = p.k === 'B', on = B ? s.PA : s.O, f = p.f, w = on ? L.war(S, p) : 0;
    if (on) return [`${S.y} 시즌`, B ? [['타율', FC.avg3(s.H, s.AB)], ['홈런', s.HR], ['타점', s.RBI], ['WAR', w.toFixed(1)]] : [['평균자책', FC.era(s.ER, s.O)], p.ps[0] === 'SP' ? ['승리', s.W] : ['세이브·홀드', s.SV + s.HD], ['탈삼진', s.SO], ['WAR', w.toFixed(1)]]];
    if (f && (B ? f.PA : f.O)) return [`${S.y} 시즌 2군`, B ? [['타율', FC.avg3(f.H, f.AB)], ['홈런', f.HR], ['볼넷', f.BB], ['도루', f.SB]] : [['평균자책', FC.era(f.ER, f.O)], ['이닝', FC.ip(f.O)], ['탈삼진', f.SO], ['볼넷', f.BB]]];
    const q = S.ply; return ['지금까지', [['감독 신뢰', Math.round(q.tr)], ['인기', Math.round(q.pop)], ['스킬 포인트', Math.floor(q.sp || 0)], ['커리어 점수', C.hof(S).s]]];
  };
  const head = S => { const p = C.me(S), st = stats(S, p), d = p.o0 != null ? p.ov - p.o0 : 0; return `<section class="hmh" style="--c:${T_(p.t).c}"><span class="no" aria-hidden="true">${p.no == null ? '' : p.no}</span>${Face.html(p, 'b', { w: 196, h: 245 })}<div class="hmh-t"><p>${T_(p.t).full}</p><h1>${esc(p.n)}</h1><p>${p.ps.map(x => FC.POS[x]).join(', ')} · ${S.y - p.by}세 · ${U.hand(p)}</p><div class="row wrap g8">${U.ov(p.ov, 1)}<span class="sm">잠재력<br>${Art.stars(Rt.stars(p.pot))}</span>${d ? `<span class="tag">올해 ${FC.sign(d)}</span>` : ''}</div></div>${st ? `<div class="hmh-s"><small>${st[0]}</small><dl>${st[1].map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl></div>` : ''}</section>`; };

  /* ---------- 특수능력 배우기 ---------- */
  const skills = S => {
    const p = C.me(S), have = Tr.list(p), n = Math.floor(S.ply.sp || 0), all = Tr.can(p).map(id => ({ id, l: Tr.lv(p, id), c: Dp.pcost(p, id) })), g = [['약점 고치기', all.filter(x => x.l < 0)], ['특급으로 올리기', all.filter(x => x.l > 0)], ['새로 배우기', all.filter(x => !x.l)]];
    const row = x => `<li><span class="gr"><b>${esc(x.l < 0 ? `'${Tr.name(x.id, -1)}' 고치기` : Tr.name(x.id, 1))}${x.l > 0 ? ' 특급' : ''}</b><small>${esc(Tr.desc(x.id, x.l < 0 ? -1 : 1))}</small></span><button class="bt s${n >= x.c ? ' p' : ''}" data-a="skb" data-v="${x.id}" ${n >= x.c ? '' : 'disabled'}>${x.c}점</button></li>`;
    return `<div class="cols"><div class="c4 stk" style="gap:var(--gap)"><section class="pn skp"><h2>스킬 포인트</h2><b class="skp-n">${n}</b><p class="sm mut">경기에서 활약하거나 시즌 목표와 통산 기록을 달성하면 쌓입니다.</p></section><section class="pn"><h2>가진 특수능력</h2>${have.length ? `<ul class="li skl">${have.map(x => `<li>${U.qc(x)}<small class="gr">${esc(x.d)}</small></li>`).join('')}</ul>` : '<p class="mut">아직 없습니다. 포인트를 모아 첫 능력을 배워 보세요.</p>'}</section></div><section class="pn c8">${g.map(([t, a]) => a.length ? `<h2>${t}</h2><ul class="li skl two">${a.sort((x, y) => x.c - y.c).map(row).join('')}</ul>` : '').join('')}</section></div>`;
  };
  A.skb = async id => {
    const S = U.S, p = C.me(S), l0 = Tr.lv(p, id), c = Dp.pcost(p, id), nm = l0 < 0 ? `'${Tr.name(id, -1)}' 약점` : `'${Tr.name(id, 1)}'${l0 ? ' 특급' : ''}`; if (!await U.ask(l0 < 0 ? `${nm}을 고칠까요?` : `${nm} 능력을 ${l0 ? '올릴까요' : '배울까요'}?`, `스킬 포인트 ${c}점을 씁니다.`, [['취소', 0], [l0 < 0 ? '고치기' : l0 ? '올리기' : '배우기', 1, 'p']])) return;
    if (!Dp.buy(S, id)) return U.toast('스킬 포인트가 모자랍니다.'); U.auto(S); U.render(); const l = Tr.lv(p, id);
    U.modal(`<div class="wlc" style="--c:${T_(p.t).c}">${Face.html(p, 'f', { w: 240, h: 360, pose: 'joy' })}<div><p>${l0 < 0 ? '약점 극복' : l === 2 ? '특급 달성' : '새 특수능력'}</p><h2>${esc(l0 < 0 ? Tr.name(id, -1) : Tr.name(id, l))}</h2><p>${esc(l0 < 0 ? '더는 약점이 아닙니다.' : Tr.desc(id, l))}</p><button class="bt y big" data-a="close">확인</button></div></div>`, { cls: 'sm1 wl' });
  };

  /* ---------- 커리어 ---------- */
  /* 실제 선수는 2022년 이전 기록이 자료에 없으므로 낮은 점수에 이름표를 붙이지 않는다 */
  const rated = (S, h) => S.ply.own || h.s >= 45, NOTE = '2022년 이전 기록과 2026년까지 받은 상은 점수에 들어 있지 않습니다.';
  const big = a => `<dl class="bgs">${a.map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  U.heroCareer = S => {
    const p = C.me(S), q = S.ply, h = C.hof(S), t = h.t, B = p.k === 'B', ok = rated(S, h), yr = {}; for (const x of q.log) (yr[x[0]] = yr[x[0]] || []).push(x);
    return `<div class="cols"><section class="pn"><div class="row sp wrap"><h2>${q.ret && ok ? esc(h.x[0]) : '명예의 전당까지'}</h2><b class="tn">커리어 점수 ${h.s}</b></div>${U.hofRoad(S)}<p>${!ok ? NOTE : q.ret ? esc(h.x[1]) : `지금 은퇴하면 '${esc(h.x[0])}'${josa(h.x[0], '으로/로').slice(h.x[0].length)} 남습니다.${q.own ? '' : ' ' + NOTE}`}</p></section>
<section class="pn c5"><h2>통산 기록</h2>${big(B ? [['경기', t.G], ['타율', t.AB ? FC.avg3(t.H, t.AB) : '-'], ['안타', t.H], ['홈런', t.HR], ['타점', t.RBI], [p.h.some(x => x[14] == null) ? '도루 (2027년부터)' : '도루', t.SB]] : [['등판', t.G], ['승패', `${t.W}-${t.L}`], ['평균자책', t.O ? FC.era(t.ER, t.O) : '-'], ['탈삼진', t.SO], ['이닝', FC.ip(t.O)], ['세이브·홀드', t.SV + t.HD]])}<h2 style="margin-top:20px">수상과 우승</h2>${big([['MVP', h.mvp], ['골든글러브', h.gg], ['우승', q.ch || 0]])}${(p.aw || []).length ? `<div class="row wrap g8" style="margin-top:12px">${p.aw.slice().reverse().map(x => `<span class="tag y1">${x[0]} ${esc(x[1])}</span>`).join('')}</div>` : ''}</section>
<section class="pn c7"><h2>걸어온 길</h2><ol class="tmc">${Object.keys(yr).sort((a, b) => b - a).map(y => `<li><b>${y}</b><ul>${yr[y].slice().reverse().map(x => `<li><span class="mut tn">${D.s(x[1])}</span><span>${esc(x[2])}</span></li>`).join('')}</ul></li>`).join('')}</ol></section></div>`;
  };

  /* ---------- 계약과 지원 ---------- */
  const contract = S => {
    const p = C.me(S), q = S.ply, w = M.window(S) && S.ph !== 'post', T = p.srv ? '복무 중' : p.mil === 1 ? '미필' : '마침';
    return `<div class="cols"><section class="pn c5 stk"><h2>계약</h2>${big([['연봉', FC.wonS(p.ct.s)], ['계약 기간', p.ct.y > 1 ? `${S.y + p.ct.y - (S.ph === 'off' ? 0 : 1)}년까지` : '올해까지'], ['모은 돈', FC.wonS(q.cash)]])}<dl class="kv">${p.fr ? '' : `<dt>FA 자격까지</dt><dd>${p.svc >= 7.6 ? '충족' : `1군에서 약 ${Math.max(1, Math.ceil(7.6 - p.svc))}시즌`}</dd>`}${q.own ? `<dt>병역</dt><dd>${T}</dd>` : ''}</dl><div class="row wrap g8"><button class="bt" data-a="htr" ${w && !p.srv ? '' : 'disabled'}>트레이드 요청</button>${S.ph === 'off' && !p.srv ? '<button class="bt d" data-a="hrt2">은퇴하기</button>' : ''}</div><p class="sm mut">${w ? '트레이드를 요청하면 감독의 신뢰가 떨어집니다.' : '지금은 트레이드 기간이 아닙니다.'}</p></section><section class="pn c7"><h2>개인 지원</h2><p class="sm mut">모은 돈으로 한 시즌 동안 전문가를 둡니다.</p><ul class="li skl">${Object.entries(C.SHOP).map(([k, x]) => `<li><span class="gr"><b>${x[0]}</b><small>${x[1]}</small></span>${q.shop[k] === S.y ? '<span class="tag b1">함께하는 중</span>' : `<button class="bt s" data-a="hbuy" data-v="${k}" ${q.cash >= x[2] ? '' : 'disabled'}>${FC.wonS(x[2])}</button>`}</li>`).join('')}</ul></section></div>`;
  };
  const grow = S => { const g = S.ply.gw || []; if (g.length < 3) return ''; const xs = []; let y = null; g.forEach((x, i) => { if (x[0] !== y) { y = x[0]; if (!xs.length || i - xs[xs.length - 1][0] > g.length / 10) xs.push([i, y]); } }); return `<section class="pn"><h2>종합 능력의 변화</h2>${Ch.line(g.map(x => x[2]), { W: 900, H: 180, f: v => v.toFixed(1), t: '종합 능력의 변화', xs, lab: (i, v) => `${D.full(g[i][1])} ${v.toFixed(1)}` })}</section>`; };
  /* 능력: 목록 둘과 레이더, 그 아래 코스·구종·자리 */
  const GR = { B: [['타격', ['con', 'hit', 'pow', 'gap', 'eye', 'men']], ['수비와 주루', ['fld', 'arm', 'spd', 'stl', 'bnt', 'sta']]], P: [['투구', ['stf', 'brk', 'ctl', 'mov']], ['운영', ['sta', 'rec', 'men', 'hld', 'fld']]] };
  const row = (p, k) => `<li data-tip="${esc(Rt.DESC[k] || '')}" tabindex="0"><span>${Rt.NAME[k]}</span>${U.meter(p.a[k] * 5)}${U.gl(p.a[k])}<b>${p.a[k].toFixed(1)}</b></li>`;
  const abil = (S, p) => {
    const have = Tr.list(p), g = GR[p.k].map(([n, ks]) => `<section class="pn c4"><h2>${n}</h2><ul class="hal">${ks.filter(k => p.a[k] != null).map(k => row(p, k)).join('')}</ul></section>`).join('');
    const mid = p.k === 'P' ? `<section class="pn c8"><h2>구종</h2>${U.repBar(p, 8)}<p class="mut sm" style="margin-top:10px">직구 평균 ${Math.round(p.a.vel)}km/h, 최고 ${Math.round(p.a.vmx)}km/h</p></section>` : `<section class="pn c4"><h2>강한 코스와 약한 코스</h2><div class="hz">${[['R', '오른손 투수'], ['L', '왼손 투수']].map(([s, n]) => `<figure>${U.hotSvg(FC.AB.hot(p, s), 126)}<figcaption>${n}</figcaption></figure>`).join('')}</div><p class="mut sm" style="margin-top:8px">투수 쪽을 바라본 그림입니다. 붉을수록 잘 치고 푸를수록 약합니다.</p></section><section class="pn c4"><h2>볼 수 있는 자리</h2><ul class="li">${FC.FPOS.filter(x => Rt.fam(p, x) >= .7).sort((a, b) => Rt.ov(p, b) - Rt.ov(p, a)).slice(0, 5).map(x => `<li><span class="gr">${FC.POS[x]}</span>${U.ov(Rt.ov(p, x))}</li>`).join('')}</ul></section>`;
    return `<div class="cols">${g}<section class="pn c4 hrd">${Art.radar(U.radarOf(p), 280)}</section>${mid}<section class="pn c4"><div class="row sp"><h2>특수능력</h2><button class="lk sm" data-a="tab" data-k="tab" data-v="sk">배우기</button></div>${have.length ? `<ul class="li skl">${have.map(x => `<li>${U.qc(x)}<small class="gr">${esc(x.d)}</small></li>`).join('')}</ul>` : '<p class="mut">아직 없습니다. 스킬 포인트로 배울 수 있습니다.</p>'}</section></div>`;
  };
  V.hero = S => {
    const p = C.me(S), tab = U.p.tab || 'at'; if (S.ply.ret) return U.shell(S, `<h1 class="sr">내 선수</h1>${U.heroCareer(S)}<section class="pn stk" style="margin-top:var(--gap)">${U.hist(S, p)}</section>`);
    return U.shell(S, `${head(S)}${U.tabs('tab', tab, [['at', '능력'], ['sk', '특수능력'], ['st', '기록'], ['cr', '커리어'], ['ct', '계약과 지원']])}<div class="stk" style="margin-top:14px;gap:var(--gap)">${tab === 'at' ? `${abil(S, p)}${grow(S)}` : tab === 'sk' ? skills(S) : tab === 'st' ? `<section class="pn stk">${U.hist(S, p)}</section>` : tab === 'cr' ? U.heroCareer(S) : contract(S)}</div>`);
  };
  A.hbuy = k => { if (C.buy(U.S, k)) { U.toast(`${josa(C.SHOP[k][0], '과/와')} 함께합니다.`); U.auto(U.S); } U.render(); };
  A.htr = async () => { const S = U.S; if (!await U.ask('트레이드를 요청할까요?', '감독의 신뢰가 떨어지고, 조건이 맞는 구단이 있으면 바로 옮깁니다.', [['취소', 0], ['요청', 1, 'p']])) return; const [x, ok] = C.askTrade(S); if (ok) U.theme(L.team(S)); U.auto(S); U.render(); if (ok && U.welcome) return U.welcome(C.me(S), x); U.modal(`<div class="stk"><h2>요청 결과</h2><p>${esc(x)}</p><button class="bt p" data-a="close">확인</button></div>`, { cls: 'sm1' }); };
  A.hrt2 = async () => { const S = U.S; if (!await U.ask('정말 은퇴할까요?', '커리어를 마치고 되돌릴 수 없습니다.', [['취소', 0], ['은퇴', 1, 'd']])) return; C.end(S, 'ret'); FC.Sv.save(S, true); U.go('home'); };

  /* ---------- 훈련 ---------- */
  const ICO = { con: 'bat', pow: 'bolt', eye: 'eye', run: 'ff', def: 'swap', men: 'heal', stf: 'bolt', brk: 'ball', ctl: 'eye', mov: 'swap', sta: 'heal' };
  const SET = { B: [['균형', { con: 1, pow: 1, eye: 1, run: 1, def: 1 }], ['타격 집중', { con: 2, pow: 2, eye: 1 }], ['수비와 주루', { def: 2, run: 2, con: 1 }], ['회복', { con: 1, eye: 1 }]], P: [['균형', { stf: 1, brk: 1, ctl: 1, mov: 1, sta: 1 }], ['구위 집중', { stf: 2, brk: 2, mov: 1 }], ['제구 집중', { ctl: 3, brk: 1, men: 1 }], ['회복', { ctl: 1, men: 1 }]] };
  const same = (a, b) => Object.keys(Object.assign({}, a, b)).every(k => (a[k] || 0) === (b[k] || 0));
  V.plan = S => {
    const p = C.me(S), q = S.ply, mn = C.MENU[p.k], n = C.used(q), r = C.SLOT - n, P = p.k === 'P', df = Math.max(0, n - 2) * (P ? 1.5 : 2.6) - r * (q.shop.rc === S.y ? 9 : 6.5), sp = C.rate(S, p), w = S.ph === 'camp' ? 1.8 : S.ph === 'off' ? .8 : C.act(S) ? 1 : 1.1, tired = p.fat > 60 ? .65 : 1;
    const slots = []; for (const k in mn) for (let i = 0; i < (q.plan[k] || 0); i++) slots.push(k);
    const board = `<ol class="slt" aria-label="이번 주 훈련 칸">${Array.from({ length: C.SLOT }, (_, i) => { const k = slots[i]; return k ? `<li class="on">${Art.i(ICO[k], 26)}<span>${mn[k][0]}</span></li>` : `<li>${Art.i('heal', 26)}<span>휴식</span></li>`; }).join('')}</ol>`;
    const rows = Object.entries(mn).map(([k, x]) => { const v = q.plan[k] || 0, ab = Object.entries(x[2]).slice(0, 2); return `<li><span class="tdi">${Art.i(ICO[k])}</span><span class="gr"><b>${x[0]}</b><small>${x[1]}</small></span><span class="pla">${ab.map(([a, c]) => { const up = .0178 * v * c * w * tired * sp * 4.3; return `<span>${Rt.NAME[a]} <b>${p.a[a].toFixed(1)}</b>${up >= .01 ? `<em class="good">+${up.toFixed(2)}</em>` : ''}</span>`; }).join('')}</span><span class="stp1"><button class="ib" data-a="hpl" data-v="${k}:-1" aria-label="${x[0]} 줄이기" ${v ? '' : 'disabled'}>−</button><b class="tn">${v}</b><button class="ib" data-a="hpl" data-v="${k}:1" aria-label="${x[0]} 늘리기" ${r ? '' : 'disabled'}>+</button></span></li>`; }).join('');
    const np = Object.keys(FC.PITCH).filter(c => p.rep && !p.rep[c] && c !== 'KN'), nq = P ? [] : ['1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'].filter(x => !p.ps.includes(x) && !(p.th === 'L' && ['2B', '3B', 'SS'].includes(x)) && p.ps[0] !== 'C' || (p.ps[0] === 'C' && x === '1B' && !p.ps.includes(x)));
    const on = (t, v, m, s) => `<p><b>${t}</b> ${s}</p>${U.meter(v / m * 100)}<div><button class="bt s" data-a="hnpx">그만두기</button></div>`;
    const ln = P ? (q.np ? on(FC.PITCH[q.np.c].n, q.np.w, C.NEWP, '연습 중입니다. 변화구 칸이 많을수록 빨리 익힙니다.') : Object.keys(p.rep).length >= 6 ? '<p class="mut">던질 수 있는 구종이 이미 여섯 가지입니다.</p>' : `<div class="pks">${np.map(c => `<button class="bt s" data-a="hnp" data-v="${c}"><i style="background:${FC.PITCH[c].c}"></i>${FC.PITCH[c].n}</button>`).join('')}</div>`) : q.npos ? on(FC.POS[q.npos.p], q.npos.w, C.NEWQ, '수비를 연습 중입니다. 수비 칸이 많을수록 빨리 익힙니다.') : p.ps.length >= 4 || !nq.length ? '<p class="mut">지금 맡을 수 있는 자리로 충분합니다.</p>' : `<div class="pks">${nq.map(x => `<button class="bt s" data-a="hnq" data-v="${x}">${FC.POS[x]}</button>`).join('')}</div>`;
    return U.shell(S, `${U.pg('훈련', '일주일에 여섯 칸을 나눠 씁니다. 남은 칸은 쉽니다.')}<div class="cols"><div class="c8 stk" style="gap:var(--gap)"><section class="pn stk">${board}<div class="seg" role="group" aria-label="훈련 묶음">${SET[p.k].map(([t, x], i) => `<button data-a="hps" data-v="${i}" aria-pressed="${same(q.plan, x)}">${t}</button>`).join('')}</div><ul class="li pll">${rows}</ul><p class="sm mut">초록색은 이대로 한 달 훈련했을 때 오를 양입니다. 경기에서 잘하면 더 오르고, 직접 뛴 날은 경험을 30% 더 얻습니다.</p></section>${grow(S)}</div><div class="c4 stk" style="gap:var(--gap)"><section class="pn"><h2>몸 상태</h2><div class="hst"><span>피로</span>${U.meter(p.fat || 0, p.fat > 62 ? 'var(--bad)' : p.fat > 34 ? 'var(--star)' : 'var(--good)')}<b>${Math.round(p.fat || 0)}</b></div><dl class="kv" style="margin-top:10px"><dt>한 주 뒤 피로</dt><dd class="${df > 4 ? 'bad' : df < 0 ? 'good' : ''}">${Math.round(clamp((p.fat || 0) + df, 0, 100))}</dd><dt>성장 속도</dt><dd>${sp > .85 ? '매우 빠름' : sp > .6 ? '빠름' : sp > .35 ? '보통' : sp > .15 ? '느림' : '매우 느림'}</dd></dl><p class="sm mut">피로가 60을 넘으면 훈련 효과가 줄고 다치기 쉽습니다.</p></section><section class="pn stk g8"><h2>${P ? '새 구종' : '새 수비 위치'}</h2>${ln}</section><section class="pn"><h2>지난주 훈련</h2>${U.wkT(S)}</section></div></div>`);
  };
  A.hps = i => { const S = U.S, x = SET[C.me(S).k][+i][1], m = C.MENU[C.me(S).k]; S.ply.plan = Object.fromEntries(Object.keys(m).map(k => [k, x[k] || 0])); U.render(); };
  A.hpl = v => { const q = U.S.ply, [k, d] = v.split(':'), n = (q.plan[k] || 0) + +d; if (n < 0 || (+d > 0 && C.used(q) >= C.SLOT)) return; q.plan[k] = n; U.render(); };
  A.hnp = c => { U.S.ply.np = { c, w: 0 }; U.toast(`${josa(FC.PITCH[c].n, '을/를')} 연습합니다.`); U.render(); }; A.hnq = x => { U.S.ply.npos = { p: x, w: 0 }; U.toast(`${FC.POS[x]} 수비를 연습합니다.`); U.render(); }; A.hnpx = () => { const q = U.S.ply; q.np = q.npos = null; U.render(); };

  /* ---------- 커리어 마감 ---------- */
  U.ending = S => {
    const p = C.me(S), q = S.ply, h = C.hof(S), k = q.ret.k, t = q.ret.t, ok = rated(S, h), g = Object.assign({}, p, { t });
    return `<section class="vsx one endc" style="--a:${T_(t).c};--h:${T_(t).c}"><canvas class="vsx-bg" id="hbg" aria-hidden="true"></canvas>${Face.html(g, 'f', { w: 288, h: 432, t, pose: 'joy', cls: 'vsx-f r' })}<canvas class="vsx-c" id="cfc" aria-hidden="true"></canvas><div class="vsx-t"><p class="vsx-k"><b>${q.ret.y}년 ${k === 'mlb' ? '해외 리그 진출' : '현역 은퇴'}</b></p><h1>${esc(p.n)}</h1><p class="b">${ok ? `${esc(h.x[0])} · ` : ''}커리어 점수 ${h.s}</p><p style="max-width:460px">${k === 'mlb' ? '더 넓은 무대로 떠납니다. KBO에서 남긴 기록은 여기까지입니다.' : ok ? esc(h.x[1]) : '그라운드에서 보낸 시간이 여기서 끝납니다.'}</p><div class="vsx-b"><button class="bt y big" data-a="title">처음 화면으로</button></div></div></section><div class="stk" style="margin-top:var(--gap);gap:var(--gap)">${U.heroCareer(S)}<section class="pn stk">${U.hist(S, p)}</section></div>`;
  };
})(typeof window !== 'undefined' ? window : globalThis);

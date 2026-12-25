/* 틀, 날짜 진행, 감독 홈, 경기 뒤 화면, 우승 화면 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { D, L, Art, Dp, Ch, Face, esc, clamp, by, josa } = FC, M = FC.Mk, V = U.views, A = U.act, tn = L.tn, $ = U.$;
  const T_ = id => FC.TEAMS[id] || FC.TEAMS.FA;

  /* ---------- 틀 ---------- */
  U.MENU = {
    mgr: [['home', '홈', 'home'], ['squad', '선수단', 'squad'], ['line', '라인업', 'line'], ['train', '훈련', 'train'], ['cal', '일정', 'cal'], ['table', '순위·기록', 'table'], ['market', '영입', 'market'], ['scout', '스카우트', 'eye'], ['club', '구단', 'club'], ['mail', '우편함', 'mail'], ['hist', '역사', 'hist'], ['set', '설정', 'set']],
    ply: [['home', '홈', 'home'], ['hero', '내 선수', 'user'], ['plan', '훈련', 'train'], ['cal', '일정', 'cal'], ['table', '순위·기록', 'table'], ['squad', '우리 팀', 'squad'], ['mail', '우편함', 'mail'], ['hist', '역사', 'hist'], ['set', '설정', 'set']]
  };
  U.unread = S => S.mail.filter(m => !m.rd && !m.lo).length;
  U.PH = { camp: '스프링캠프', reg: '정규시즌', post: '포스트시즌', off: '비시즌' };
  U.nextL = S => { if (S.mode === 'ply') return U.heroNextL(S); if (S.fired) return ['새 팀 찾기', '']; const m = L.my(S); if (m && U.v === 'pre') return ['경기 시작', `${tn(m.h === L.team(S) ? m.a : m.h)}전`]; if (m) return ['경기 준비', m.k === 2 ? '올스타전' : `${tn(m.h === L.team(S) ? m.a : m.h)}전`]; if (S.draft && !S.draft.done && S.me) return ['드래프트', '지명 진행']; return ['계속', S.ph === 'camp' ? '한 주 진행' : S.ph === 'off' ? '다음 일정까지' : '다음 날']; };
  /* 오늘 내가 볼 1군 경기. 선수 모드에서는 올스타전도 포함한다 */
  U.myG = S => { if (S.mode !== 'ply') return L.my(S); const t = FC.Cr.today(S); return t.r === 'farm' ? null : t.m || null; };
  U.shell = (S, body) => {
    const t = L.team(S), mn = U.MENU[S.mode], n = U.unread(S), me = S.mode === 'ply' ? S.pl[S.hero] : null, [a, b] = U.nextL(S), cur = { team: 'table', draft: 'market', champ: 'home', post: 'home', pre: 'home', fpost: 'home' }[U.v] || U.v, x = L.table(S).find(z => z.id === t), cn = k => k === 'mail' && n ? `<span class="cnt">${n}</span>` : k === 'club' && S.me && Dp.of(S).pt ? `<span class="cnt">${Dp.of(S).pt}</span>` : '';
    const it = ([k, z, i]) => `<button data-a="go" data-v="${k}" ${cur === k ? 'aria-current="page"' : ''}>${Art.i(i)}<span>${z}</span>${cn(k)}</button>`, dk = (S.mode === 'ply' ? ['home', 'hero', 'table'] : ['home', 'squad', 'table']).map(k => mn.find(z => z[0] === k));
    const rec = x && x.g ? `${x.rk}위 · ${x.w}승 ${x.l}패${x.t ? ` ${x.t}무` : ''}` : U.PH[S.ph];
    return `<div class="sh"><aside class="rail"><button class="rl-c" data-a="${me ? 'go' : 'tm'}" data-v="${me ? 'hero' : t}">${me ? U.face(me, 62) : Art.cap(t, 58)}<b>${me ? esc(me.n) : T_(t).n}</b><small>${me ? `${T_(t).full}<br>${U.posn(me)} · ${me.no}번` : `${rec}<br>${esc(U.mgr(S))}`}</small></button><nav aria-label="메뉴">${mn.slice(0, -1).map(it).join('')}</nav><nav class="btm" aria-label="설정">${it(mn[mn.length - 1])}</nav></aside>
<header class="tb"><button class="ib hm" data-a="back" aria-label="이전 화면" ${U.hs.length ? '' : 'disabled style="opacity:.35"'}>${Art.i('back')}</button><div class="tb-q">${Art.i('find')}<input type="search" id="fq" data-i="find" placeholder="선수·구단 찾기" aria-label="선수와 구단 찾기" autocomplete="off"><div class="fnd"></div></div><button class="ib dkh" data-a="${me ? 'go' : 'tm'}" data-v="${me ? 'hero' : t}" aria-label="${me ? '내 선수' : '우리 구단'}">${Art.cap(t, 34)}</button><div class="tb-d"><b>${D.md(S.day)}</b><small>${S.y} ${U.PH[S.ph]}</small></div><button class="ib dkh" data-a="find" aria-label="선수와 구단 찾기">${Art.i('find')}</button><button class="ib dkh" data-a="skip" aria-label="여러 날 건너뛰기">${Art.i('ff')}</button><div class="nx"><button class="bt p" data-a="next">${a}${b ? `<small>${b}</small>` : ''}</button><button class="bt p" data-a="skip" aria-label="여러 날 건너뛰기">${Art.i('ff')}</button></div></header>
<main class="mn" id="main">${body}</main><nav class="dock" aria-label="메뉴">${it(dk[0])}${it(dk[1])}<button class="kk" data-a="next"><span>${a}</span>${b ? `<small class="el">${b}</small>` : ''}</button>${it([dk[2][0], '기록', dk[2][2]])}<button data-a="menu">${Art.i('menu')}<span>메뉴</span>${n ? `<span class="cnt">${n}</span>` : ''}</button></nav></div>`;
  };
  A.menu = () => { const S = U.S, n = U.unread(S); U.modal(`<h2>메뉴</h2><div class="mnu">${U.MENU[S.mode].map(([k, x, i]) => `<button data-a="go" data-v="${k}" ${U.v === k ? 'aria-current="page"' : ''}>${Art.i(i, 24)}<b>${x}</b>${k === 'mail' && n ? `<span class="cnt">${n}</span>` : ''}</button>`).join('')}<button data-a="title">${Art.i('back', 24)}<b>처음으로</b></button></div>`, { cls: 'sm1' }); };
  A.title = async () => { U.close(); if (U.S) { U.toast('저장하고 있습니다.'); const V = FC.Sv, c = await V.peek(U.S.id).catch(() => null), at = V.seen[U.S.id]; if (!(c && at && c.at > at + 1500)) await V.save(U.S, true); /* 다른 기기에서 더 진행했으면 그쪽을 남긴다 */ } U.S = null; U.pend = null; U.go('title'); };
  const pg = (h, sub, x) => `<div class="hd"><h1>${h}</h1>${sub ? `<p>${sub}</p>` : ''}${x ? `<div class="rt">${x}</div>` : ''}</div>`; U.pg = pg;

  /* ---------- 진행 ---------- */
  U.auto = S => { if (S && S.mode !== 'fr') FC.Sv.save(S).then(() => { const e = $('#svst'); if (e) e.textContent = '저장됨'; }); };
  A.next = async () => {
    const S = U.S; if (!S) return; /* 경기 뒤에 이어질 우승·드래프트 화면을 위쪽 단추로도 놓치지 않게 */ if (U.pend && U.pend.some(x => /champ|fired|draft/.test(x.k))) return A.postgo(); if (U.v === 'pre' && U.myG(S)) return A.kick(); if (S.mode === 'ply') return U.heroNext(); if (S.fired) return U.jobs(); if (L.my(S)) return U.go('pre'); if (S.draft && !S.draft.done && S.me) return U.go('draft');
    await U.adv(S.ph === 'camp' ? 'week' : S.ph === 'off' ? 'event' : 'day');
  };
  /* mode: day, week, game(다음 경기일), mine(내가 나갈 경기), month, event(다음 일정), open, end, year, srv(전역일) */
  const THRU = { year: ['champ', 'fa', 'foreign'], srv: ['champ', 'newyear'] };
  U.adv = async mode => {
    const S = U.S, d0 = S.day, ph0 = S.ph, mail0 = S.mid; let stop = null, n = 0; const lim = { day: 1, week: 7, game: 14, month: 31, event: 40, open: 80, end: 260, year: 420, mine: 45, pog: 30, srv: 700 }[mode] || 1;
    const run = async tick => {
      while (n < lim) {
        if (n && (((mode === 'game' || mode === 'pog') && L.my(S)) || (mode === 'mine' && FC.Cr.plays(S)) || (mode === 'srv' && !S.pl[S.hero].srv))) break; const o = L.endDay(S); n++;
        if (tick && n % 3 === 0) await tick(mode === 'end' ? clamp((S.day - d0) / Math.max(1, S.dt.open + 200 - d0), 0, 1) : n / lim, D.md(S.day));
        const h = o.find(z => (S.me ? ['fired', 'draft', 'fa', 'foreign', 'champ', 'newyear'] : ['champ', 'newyear', 'hero']).includes(z.k)); if (h) { stop = h; if (!(THRU[mode] || []).includes(h.k)) break; stop = null; }
        if (o.some(z => (S.me ? ['open', 'post', 'review', 'allstar'] : ['open', 'post', 'allstar']).includes(z.k)) && !['end', 'year', 'srv'].includes(mode)) { stop = o[0]; break; }
        if (mode === 'open' && S.ph !== 'camp') break; if (mode === 'end' && S.ph !== ph0) break;
        if (mode === 'event' && S.mid !== mail0 && S.mail.some(z => z.id > mail0 && !z.lo)) break;
        if (['day', 'week', 'game', 'mine'].includes(mode) && S.mail.some(z => z.id > mail0 && z.imp)) break;
      }
    };
    if (lim > 7) await U.busy(D.md(S.day), run); else await run();
    if (U.after.adv) U.after.adv(S, d0); U.auto(S);
    if (stop) { if (stop.k === 'fired') { U.v = 'home'; U.render(); return U.jobs(); } if (stop.k === 'draft') return U.go('draft'); if (stop.k === 'champ') return U.go('champ'); if (stop.k === 'newyear') { U.go('home'); return U.toast(`${S.y} 시즌 준비가 시작됐습니다.`); } if (stop.k === 'fa') { U.go('market', { tab: 'fa' }); return U.toast('FA 시장이 열렸습니다.'); } if (stop.k === 'foreign') { U.go('market', { tab: 'for' }); return U.toast('외국인 재계약을 정할 시기입니다.'); } if (stop.k === 'open') U.toast('개막일입니다.'); if (stop.k === 'post') U.toast('정규시즌이 끝났습니다.'); if (stop.k === 'allstar') U.toast('오늘은 올스타전입니다.'); if (stop.k === 'review') return U.go('hist', { tab: 'me' }); if (stop.k === 'hero') return U.go('home'); }
    if (['pre', 'post', 'match'].includes(U.v)) U.v = 'home'; U.render(); root.scrollTo(0, 0);
  };
  A.skip = () => {
    const S = U.S, o = [], ply = S.mode === 'ply'; if (S.fired) return U.jobs(); if (ply && S.ply.ret) return U.go('home'); if (ply && S.pl[S.hero].srv) o.push(['month', '한 달'], ['srv', '전역일까지']); else { if (ply && S.ph === 'reg') o.push(['mine', '내가 뛸 다음 경기까지']); if (S.ph === 'camp') o.push(['open', '개막일까지']); if (S.ph === 'reg') o.push(...(ply ? [] : [['game', '다음 경기 날까지', '오늘 경기는 자동으로 치릅니다']]), ['week', '일주일'], ['month', '한 달'], ['end', '정규시즌 끝까지']); if (S.ph === 'post') o.push(['week', '일주일'], ['end', '한국시리즈 끝까지']); if (S.ph === 'off') o.push(['event', '다음 일정까지'], ['year', '새 시즌까지']); }
    U.modal(`<div class="stk"><h2>어디까지 진행할까요?</h2><p class="mut">${ply ? '건너뛰는 동안 내 타석과 등판은 자동으로 진행합니다. 선택할 일이 생기면 멈춥니다.' : '건너뛰는 동안 우리 경기는 지금 라인업과 작전으로 자동 진행합니다. 드래프트처럼 결정이 필요한 날에는 멈춥니다.'}</p><div class="opts">${o.map(([k, n, s]) => `<button data-a="adv" data-v="${k}"><span class="gr">${n}${s ? `<small>${s}</small>` : ''}</span>${Art.i('next')}</button>`).join('')}</div></div>`, { cls: 'sm1' });
  };
  A.adv = async v => { U.close(); if (U.S.draft && !U.S.draft.done && U.S.me) M.autoDraft(U.S); await U.adv(v); };

  /* ---------- 다음 경기 그림 ---------- */
  U.wx = m => { if (!m || m.tm == null) return ''; const pk = FC.PARKS[T_(m.h).park]; return pk.dome ? '돔구장' : `${m.tm}°C${Math.abs(m.wd || 0) > .06 ? (m.wd > 0 ? ' · 외야로 부는 바람' : ' · 홈으로 부는 바람') : ''}`; };
  U.spLine = (S, id) => { const p = S.pl[id]; if (!p) return ''; if (p.s && p.s.O) return `${p.s.W}승 ${p.s.L}패 ${FC.era(p.s.ER, p.s.O)}`; const h = p.h && p.h[p.h.length - 1]; return h && h[0] === S.y - 1 ? `지난해 ${h[4]}승 ${h[5]}패 ${FC.era(h[15], h[8])}` : '선발'; };
  const lastRk = (S, id) => { const h = S.hist && S.hist[0] && S.hist[0].tb, i = h ? h.findIndex(x => (x.id || x[0]) === id) : -1; return i >= 0 ? i + 1 : T_(id).last; };
  const PW = {}; U.preWin = (S, m) => { const k = S.id + m.i + '|' + S.day; if (PW.k !== k) { PW.k = k; try { PW.v = L.mkGame(S, m, true).winProb(); } catch (e) { PW.v = .5; } } return PW.v; };
  const ace = (S, ts) => Object.values(S.pl).filter(p => ts.includes(p.t) && p.k === 'B' && !p.srv && !p.inj && !p.fr).sort(by(p => p.ov, 1))[0];
  /* 경기 안내 그림: 양 팀의 주인공이 구장에 서 있는 모습. o: {l, r 선수, btn, k 위쪽 글} */
  U.vsCard = (S, m, o = {}) => {
    const tb = L.table(S), rc = id => { const x = tb.find(z => z.id === id); return x && x.g ? `${x.rk}위 ${x.w}승 ${x.l}패` : `지난해 ${lastRk(S, id)}위`; }, now = m.d === S.day, as = m.k === 2, pr = S.po && m.k === 1 ? S.po.r[S.po.cur] : null, pl = o.l || (as ? ace(S, FC.ALLSTAR.NA) : S.pl[L.sp(S, m.a)]), pr1 = o.r || (as ? ace(S, FC.ALLSTAR.DR) : S.pl[L.sp(S, m.h)]), w = as ? .5 : U.preWin(S, m), nm = id => as ? (id === m.a ? '나눔' : '드림') : tn(id);
    const sd = (p, id, c) => `<div class="${c}"><b>${nm(id)}</b><small>${as ? '올스타' : pr ? `${pr.w[pr.hi === id ? 0 : 1]}승` : rc(id)}</small>${p ? `<button class="vsx-p" data-a="p" data-v="${p.id}">${esc(p.n)} <span>${p.k === 'P' ? U.spLine(S, p.id) : U.line(p)}</span></button>` : ''}</div>`;
    return `<section class="vsx" style="--a:${T_(m.a).c};--h:${T_(m.h).c}"><canvas class="vsx-bg" id="hbg" aria-hidden="true"></canvas>${pl ? Face.html(pl, 'f', { w: 288, h: 432, away: !as, cls: 'vsx-f l' }) : ''}${pr1 ? Face.html(pr1, 'f', { w: 288, h: 432, cls: 'vsx-f r' }) : ''}<div class="vsx-t"><p class="vsx-k"><b>${o.k || (m.k === 1 ? `${pr ? pr.n : ''} ${m.gn}차전` : as ? '올스타전' : now ? '오늘 경기' : D.md(m.d))}</b><span>${FC.PARKS[T_(m.h).park].n}${m.k ? '' : now && U.wx(m) ? ' · ' + U.wx(m) : ''}</span></p><div class="vsx-n">${sd(pl, m.a, 'l')}<i>VS</i>${sd(pr1, m.h, 'r')}</div>${as ? '' : `<div class="vsx-w" role="img" aria-label="예상 승리 확률 ${tn(m.a)} ${Math.round((1 - w) * 100)}%, ${tn(m.h)} ${Math.round(w * 100)}%"><span>${Math.round((1 - w) * 100)}%</span><u><i style="width:${(1 - w) * 100}%"></i></u><span>${Math.round(w * 100)}%</span></div>`}${o.btn ? `<div class="vsx-b">${o.btn}</div>` : ''}</div></section>`;
  };

  /* ---------- 감독 홈 ---------- */
  /* 할 일: [아이콘, 제목, 설명, 단추 글, 액션, 값, 급함] */
  U.todo = S => {
    const T = S.T[S.me], d = Dp.of(S), o = [], err = S.ph === 'off' ? [] : L.check(S, S.me), a = T.act.map(x => S.pl[x]).filter(Boolean), tired = a.filter(p => p.fat > 62), inj = a.filter(p => p.inj);
    if (S.fired) o.push(['x', '감독직에서 물러났습니다', '새 팀을 찾아야 계속할 수 있습니다.', '새 팀 찾기', 'jobs', '', 1]);
    if (S.draft && !S.draft.done) o.push(['star', '신인 드래프트가 진행 중입니다', '우리 차례가 오면 지명할 수 있습니다.', '지명하러 가기', 'go', 'draft', 1]);
    if (err.length) o.push(['squad', '1군 엔트리를 확인해야 합니다', err[0], '자동으로 채우기', 'fixact', '', 1]);
    if (d.q) o.push(['mail', '기자가 질문을 기다립니다', d.q.t, '답하기', 'press', '', 0]);
    for (const m of S.mail.filter(x => x.a && !x.dn).slice(0, 2)) o.push(['mail', m.s, `${m.f}에서 답을 기다립니다.`, '열기', 'mail', m.id, 1]);
    if (S.fa && S.ph === 'off') o.push(['market', 'FA 시장이 열려 있습니다', '제안을 넣으면 선수가 며칠 안에 답합니다.', '시장 보기', 'mkt', 'fa', 0]);
    if (d.pt) o.push(['star', `지도력 점수가 ${d.pt}점 있습니다`, '감독의 새 능력을 고를 수 있습니다.', '고르기', 'clb', 'mgr', 0]);
    if (inj.length) o.push(['heal', `1군에 부상 선수가 ${inj.length}명 있습니다`, inj.map(p => p.n).slice(0, 3).join(', '), '선수단 열기', 'go', 'squad', 0]);
    const fr = Dp.slots(S) - Dp.drills(S).length; if (fr > 0 && S.ph !== 'off') o.push(['train', `특훈 자리가 ${fr}곳 비었습니다`, '약점을 고치거나 새 능력을 가르칠 수 있습니다.', '특훈 정하기', 'trn', 'sp', 0]);
    const sc = Dp.scouts(S) - d.sc.length; if (sc > 0) o.push(['eye', `스카우트 ${sc}명이 쉬고 있습니다`, S.ph === 'reg' ? '다음 상대를 분석하면 맞대결에서 유리해집니다.' : '신인이나 외국인 선수를 찾게 할 수 있습니다.', '보내기', 'go', 'scout', 0]);
    if (tired.length > 1) o.push(['bolt', `지친 선수가 ${tired.length}명 있습니다`, tired.slice(0, 4).map(p => p.n).join(', '), '라인업 열기', 'go', 'line', 0]);
    if (S.ph === 'reg' && S.st[S.me].sk <= -3 && !Dp.meetWait(S)) o.push(['squad', `${-S.st[S.me].sk}연패 중입니다`, '선수단 미팅으로 분위기를 바꿀 수 있습니다.', '미팅 열기', 'clb', 'meet', 0]);
    return o.sort((x, y) => y[6] - x[6]).slice(0, 6);
  };
  A.mkt = v => U.go('market', { tab: v }); A.clb = v => U.go('club', { tab: v }); A.trn = v => U.go('train', { tab: v }); A.jobs = () => U.jobs();
  A.press = () => { const S = U.S, q = Dp.of(S).q; if (!q) return U.toast('지금은 질문이 없습니다.'); const p = S.pl[q.h]; U.modal(`<div class="stk"><p class="mut">기자회견</p><h2>${esc(q.t)}</h2><div class="row" style="align-items:start;gap:14px">${p ? U.face(p, 72) : ''}<p class="gr" style="font-size:18px">${esc(q.x)}</p></div><div class="opts">${Dp.PRESS[q.i][4].map((x, i) => `<button data-a="press1" data-v="${i}">${esc(x[0])}</button>`).join('')}</div></div>`, { cls: 'sm1' }); };
  A.press1 = i => { const S = U.S, r = Dp.answer(S, +i); if (!r) return U.close(); U.modal(`<div class="stk"><h2>${esc(r.x)}</h2><p class="mut">${esc(r.e)}</p><button class="bt p" data-a="close">확인</button></div>`, { cls: 'sm1', end: () => { U.render(); U.auto(S); } }); };
  A.fixact = () => { const S = U.S; L.aiRoster(S, S.me, true); U.toast('1군 엔트리를 자동으로 채웠습니다.'); U.render(); };
  A.quick = () => { const S = U.S, m = U.myG(S); if (!m) return; L.sim(S, m); U.done(m.i); };
  const recent = p => { const g = (p.gl || []).slice(p.k === 'B' ? -5 : -3), s = i => FC.sum(g, x => x[i]); return !g.length ? '' : p.k === 'B' ? `최근 ${g.length}경기 ${FC.avg3(s(3), s(2))}${s(4) ? ` ${s(4)}홈런` : ''} ${s(5)}타점` : `최근 ${g.length}경기 ${FC.ip(s(2))}이닝 ${s(5)}자책`; };
  U.recent = recent;
  /* 지난 네 경기와 앞으로의 다섯 경기 */
  U.strip = (S, t) => {
    const a = S.sch.filter(m => (m.h === t || m.a === t) && m.d < 9999 && m.k < 2 && m.s !== 2).sort(by(m => m.d)), i = a.findIndex(m => !m.s), k = i < 0 ? a.length : i, L1 = a.slice(Math.max(0, k - 4), k), L2 = a.slice(k, k + Math.max(5, 9 - L1.length)); if (!a.length) return '';
    return `<div class="stp">${L1.concat(L2).map(m => { const o = m.h === t ? m.a : m.h, me = m.h === t ? 1 : 0, w = m.s ? Math.sign(m.r[me] - m.r[1 - me]) : 0, in1 = `<small>${D.s(m.d)} ${m.h === t ? '홈' : '원정'}</small>${Art.cap(o, 34)}<b>${m.s ? `${w > 0 ? '승' : w < 0 ? '패' : '무'} ${m.r[me]}:${m.r[1 - me]}` : tn(o)}</b>`; return m.s ? `<button class="${w > 0 ? 'w' : w < 0 ? 'l' : ''}" data-a="box" data-v="${m.i}">${in1}</button>` : `<div class="${m.d === S.day ? 'td' : ''}">${in1}</div>`; }).join('')}</div>`;
  };
  U.mini = (S, tb, t) => `<table><thead><tr><th class="l">팀</th><th>승</th><th>패</th><th>무</th><th>차</th></tr></thead><tbody>${tb.map(x => `<tr class="hv ${x.id === t ? 'me' : ''} ${x.rk === 5 ? 'cut' : ''}" data-a="tm" data-v="${x.id}" style="cursor:pointer"><td class="l"><span class="row g4"><span class="tn mut" style="width:22px">${x.rk}</span>${U.team(x.id)}</span></td><td>${x.w}</td><td>${x.l}</td><td>${x.t}</td><td>${x.g ? FC.gb(x.gb) : '-'}</td></tr>`).join('')}</tbody></table>`;
  U.newsL = (S, n, f) => `<ul class="li nws">${S.news.filter(f || (() => 1)).slice(0, n).map(x => `<li><i style="background:${x.t ? T_(x.t).c : 'var(--sf3)'}"></i>${x.p && S.pl[x.p] ? `<button class="gr" data-a="p" data-v="${x.p}">${esc(x.x)}</button>` : `<span class="gr">${esc(x.x)}</span>`}<span class="mut xs">${D.s(x.d)}</span></li>`).join('') || '<li class="mut">아직 소식이 없습니다.</li>'}</ul>`;
  U.leadC = (S, t) => [['B', 'AVG'], ['B', 'HR'], ['B', 'RBI'], ['P', 'ERA'], ['P', 'SO'], ['P', 'SV']].map(([k, n]) => [L.LEAD[k].find(x => x[0] === n)[1], n, L.lead(S, k, n, 1, t)[0]]);
  const who = p => `<button class="wh" data-a="p" data-v="${p.id}">${U.face(p, 52)}<span class="gr"><b>${esc(p.n)}</b><small>${recent(p) || U.posn(p)}</small></span>${U.cond(p)}</button>`;

  V.home = S => {
    if (S.mode === 'ply') return U.shell(S, V.heroHome(S)); const t = S.me, tb = L.table(S), m = L.nextGame(S, t), day = m && m.d === S.day, td = U.todo(S), a = S.T[t].act.map(x => S.pl[x]).filter(p => p && p.gl && p.gl.length > 2 && !p.inj), hot = a.slice().sort(by(p => p.frm || 0, 1)).slice(0, 3), cold = a.filter(p => p.ov > 60 && !hot.includes(p)).sort(by(p => p.frm || 0)).slice(0, 3), ld = U.leadC(S, t), any = ld.some(x => x[2]);
    let top; if (m && S.ph !== 'off') top = U.vsCard(S, m, { btn: day ? `<button class="bt y big" data-go data-a="go" data-v="pre">${Art.i('ball')}경기 준비</button><button class="bt g big" data-a="quick">결과만 보기</button>` : `<button class="bt y big" data-go data-a="next">${Art.i('next')}${S.ph === 'camp' ? '한 주 진행' : '다음 날로'}</button>${S.ph === 'camp' ? '<button class="bt g big" data-a="adv" data-v="open">개막일까지</button>' : ''}` });
    else top = S.ph === 'post' ? U.poCard(S) : U.offCard(S);
    return U.shell(S, `<h1 class="sr">홈</h1>${top}${S.ph === 'reg' || S.ph === 'camp' ? U.strip(S, t) : ''}<div class="cols" style="margin-top:var(--gap)"><div class="c8 stk" style="gap:var(--gap)">
<section class="pn"><h2>할 일</h2>${td.length ? `<ul class="li tdl">${td.map(x => `<li><span class="tdi${x[6] ? ' r' : ''}">${Art.i(x[0])}</span><span class="gr"><b>${esc(x[1])}</b><small>${esc(x[2])}</small></span><button class="bt s${x[6] ? ' p' : ''}" data-a="${x[4]}" data-v="${x[5]}">${x[3]}</button></li>`).join('')}</ul>` : '<p class="mut">급한 일이 없습니다. 계속 진행해도 좋습니다.</p>'}</section>
${any ? `<section class="pn"><div class="row sp"><h2>팀을 이끄는 선수</h2><button class="lk sm" data-a="go" data-v="table">리그 기록</button></div><div class="ldr">${ld.map(([n, k, x]) => x ? `<button data-a="p" data-v="${x.p.id}">${Face.html(x.p, 'b', { w: 92, h: 115 })}<span><small>${n}</small><b>${L.fmt(k, x.v)}</b><em>${esc(x.p.n)}</em></span></button>` : '').join('')}</div></section>` : ''}
${hot.length ? `<section class="pn"><h2>코치 보고</h2><div class="cols"><div class="c6"><h3 class="good">잘 맞고 있는 선수</h3>${hot.map(who).join('')}</div><div class="c6"><h3 class="bad">흔들리는 선수</h3>${cold.map(who).join('') || '<p class="mut sm" style="padding:12px 0">걱정할 선수가 없습니다.</p>'}</div></div></section>` : ''}
<section class="pn"><h2>리그 소식</h2>${U.newsL(S, 9)}</section></div>
<div class="c4 stk" style="gap:var(--gap)"><section class="pn"><div class="row sp"><h2>순위</h2><button class="lk sm" data-a="go" data-v="table">자세히</button></div>${U.mini(S, tb, t)}</section>${board(S, tb.find(x => x.id === t))}
<section class="pn"><div class="row sp"><h2>우편함</h2><button class="lk sm" data-a="go" data-v="mail">모두 보기</button></div><ul class="li sm">${S.mail.slice(0, 6).map(x => `<li><button class="row gr" style="min-height:40px" data-a="mail" data-v="${x.id}"><span class="gr el ${x.rd ? 'mut' : 'b'}">${esc(x.s)}</span><span class="mut xs">${D.s(x.d)}</span></button></li>`).join('') || '<li class="mut">받은 우편이 없습니다.</li>'}</ul></section></div></div>`);
  };
  const board = (S, me) => { const T = S.T[S.me], d = Dp.of(S), sp = M.space(S, S.me); return `<section class="pn"><h2>감독실</h2><dl class="kv"><dt>이사회 목표</dt><dd>${L.goalText(T.goal)}</dd><dt>이사회 신임</dt><dd class="row g8"><span class="gr">${U.meter(T.conf, T.conf < 25 ? 'var(--bad)' : '')}</span><span class="tn">${Math.round(T.conf)}</span></dd><dt>최근 10경기</dt><dd>${me.f.length ? U.f10(me.f) : '-'}</dd><dt>연봉 예산 여유</dt><dd class="${sp < 0 ? 'bad' : ''}">${FC.wonS(sp)}</dd><dt>감독 레벨</dt><dd class="row g8"><span class="gr">${U.meter(d.xp / Dp.need(d.lv) * 100)}</span><span class="tn">${d.lv}</span></dd></dl></section>`; };
  U.after.home = S => { if (S.mode === 'ply') return U.after.heroHome(S); const m = L.nextGame(S, S.me); if (m && S.ph !== 'off') U.bg('#hbg', U.sceneOf(m), 'gate'); else U.bg('#hbg', { park: T_(S.me).park, home: S.me, away: S.me, time: S.ph === 'post' ? 'night' : 'dusk', crowd: S.ph === 'post' ? 1 : 0 }, 'high'); };
  const starOf = (S, t) => L.roster(S, t).filter(p => !p.srv && !p.inj && !(p.dy > S.y)).sort(by(p => p.ov, 1))[0];
  /* 경기가 없는 기간의 위쪽 그림. pose 는 한 명만 세운다 */
  U.offCard = S => {
    const o = M.offDates(S), ev = [[o.win, '선수 성장·은퇴 정리'], [o.fa, 'FA 시장 개장'], [o.fr, '외국인 재계약 결정'], [o.hold, '보류선수 명단 제출'], [o.mil, '군 입대'], [o.nego, '연봉 협상'], [o.next, `${S.y + 1} 스프링캠프`]].filter(x => x[0] >= S.day), p = starOf(S, S.me);
    return `<section class="vsx one" style="--a:${T_(S.me).c};--h:${T_(S.me).c}"><canvas class="vsx-bg" id="hbg" aria-hidden="true"></canvas>${p ? Face.html(p, 'f', { w: 288, h: 432, cls: 'vsx-f r' }) : ''}<div class="vsx-t"><p class="vsx-k"><b>비시즌</b><span>${S.y + 1} 시즌까지 ${o.next - S.day}일</span></p><h2>${ev[0] ? `${D.s(ev[0][0])} ${ev[0][1]}` : '새 시즌을 준비합니다'}</h2><ol class="tml">${ev.slice(1, 6).map(x => `<li><b>${D.s(x[0])}</b><span>${x[1]}</span></li>`).join('')}</ol><div class="vsx-b"><button class="bt y big" data-go data-a="next">${Art.i('next')}다음 일정까지</button><button class="bt g big" data-a="adv" data-v="year">새 시즌까지</button></div></div></section>`;
  };
  /* 포스트시즌에 오늘 이후 잡힌 우리 경기가 없을 때 */
  U.poCard = S => { const t = L.team(S), P = S.po, live = P && P.s.includes(t) && !P.r.some(r => r.win && r.win !== t && (r.hi === t || r.lo === t)), p = starOf(S, t); return `<section class="vsx one" style="--a:${T_(t).c};--h:${T_(t).c}"><canvas class="vsx-bg" id="hbg" aria-hidden="true"></canvas>${p ? Face.html(p, 'f', { w: 288, h: 432, cls: 'vsx-f r' }) : ''}<div class="vsx-t"><p class="vsx-k"><b>포스트시즌</b></p><h2>${live ? '다음 상대를 기다립니다' : '우리 팀의 가을이 끝났습니다'}</h2><p style="max-width:460px">${live ? '아래 단계가 끝나면 상대가 정해집니다. 그동안 투수들의 피로가 풀립니다.' : `${josa(tn(t), '은/는')} 이번 가을 야구를 마쳤습니다. 한국시리즈가 끝나면 비시즌이 시작됩니다.`}</p><div class="vsx-b"><button class="bt y big" data-go data-a="next">${Art.i('next')}다음 날로</button><button class="bt g big" data-a="adv" data-v="${live ? 'pog' : 'end'}">${live ? '우리 경기까지' : '한국시리즈 끝까지'}</button></div></div></section>${P ? `<div style="margin-top:var(--gap)">${U.bracket(S)}</div>` : ''}`; };

  /* ---------- 경기 뒤 ---------- */
  /* 경기가 끝난 뒤: 다른 구장 경기를 마저 치르고 다음 날로 */
  U.done = i => { const S = U.S, d = S.day; const o = L.endDay(S); U.auto(S); U.pend = o; U.go('post', { i, d }); };
  U.gline = (b, id) => { if (!b) return ''; for (const s of [b.a, b.h]) { const p = s.p.find(x => x[0] === id); if (p) return `${FC.ip(p[1])}이닝 ${p[4]}자책 ${p[6]}탈삼진${p[9] ? ` · ${p[9]}` : ''}`; const q = s.b.find(x => x[0] === id); if (q) return `${q[3]}타수 ${q[5]}안타${q[6] ? ` ${q[6]}홈런` : ''} ${q[7]}타점`; } return ''; };
  /* 끝난 경기의 큰 점수판. side: 우리 팀 위치(0 원정, 1 홈) */
  U.endCard = (S, m, b, o = {}) => {
    const my = o.my, w = my == null ? 0 : m.r[my] - m.r[1 - my], mv = S.pl[m.mvp], as = m.k === 2, nm = id => as ? (id === m.a ? '나눔' : '드림') : tn(id), hi = m.r[0] > m.r[1] ? 0 : m.r[1] > m.r[0] ? 1 : -1;
    return `<section class="vsx end" style="--a:${T_(m.a).c};--h:${T_(m.h).c}"><canvas class="vsx-bg" id="hbg" aria-hidden="true"></canvas>${mv ? Face.html(mv, 'f', { w: 288, h: 432, away: mv.t === m.a, pose: 'joy', t: as ? null : mv.t, cls: 'vsx-f r' }) : ''}<div class="vsx-t"><p class="vsx-k"><b>${as ? '올스타전 종료' : my == null ? '경기 종료' : w > 0 ? '승리' : w < 0 ? '패배' : '무승부'}</b><span>${D.full(m.d)} · ${FC.PARKS[T_(m.h).park].s}${m.att ? ` · 관중 ${m.att.toLocaleString()}명` : ''}</span></p><div class="scr"><div class="${hi === 1 ? 'lo' : ''}"><small>${nm(m.a)}</small><b>${m.r[0]}</b></div><i>:</i><div class="${hi === 0 ? 'lo' : ''}"><small>${nm(m.h)}</small><b>${m.r[1]}</b></div></div>${mv ? `<p class="vsx-m"><small>수훈 선수</small><button data-a="p" data-v="${mv.id}">${esc(mv.n)}</button><span>${U.gline(b, mv.id)}</span></p>` : ''}${o.btn ? `<div class="vsx-b">${o.btn}</div>` : ''}</div></section>`;
  };
  /* 직접 본 경기라면 승부 흐름과 결정적 장면을 함께 보여 준다 */
  U.flow = (m, h, a) => { const x = U.last; return x && x.i === m.i && x.wp.length > 6 ? `<section class="pn"><h2>승부 흐름</h2>${Ch.wp(x.wp, x.wpt, a, h, 620, 220)}<h3 style="margin-top:14px">승부를 가른 장면</h3>${Ch.swings(x.wpt)}</section>` : ''; };
  V.post = S => {
    const m = S.sch.find(x => x.i === +U.p.i), b = S.box[m.i], t = L.team(S), my = m.h === t ? 1 : m.a === t ? 0 : null, o = S.sch.filter(x => x.d === U.p.d && x.i !== m.i && x.s);
    return U.shell(S, `${U.endCard(S, m, b, { my, btn: `<button class="bt y big" data-go data-a="postgo">${Art.i('next')}계속</button>` })}<div class="cols" style="margin-top:var(--gap)"><div class="c8 stk" style="gap:var(--gap)">${b ? U.lineTbl({ a: b.a, h: b.h }, { done: 1 }) : ''}${U.flow(m, m.h, m.a)}${b ? `<section class="pn"><div class="row sp"><h2>득점 장면</h2><button class="lk sm" data-a="box" data-v="${m.i}">전체 기록지</button></div><ul class="li">${b.log.map(x => `<li><span class="mut sm" style="width:48px">${x[0]}회${x[1] ? '초' : '말'}</span><span class="gr">${S.pl[x[2]] ? U.pl(S.pl[x[2]]) : ''} ${FC.Tx.KN[x[4]] || ''}${x[5] > 1 ? ` · ${x[5]}점` : ''}</span><b class="tn">${x[6]} : ${x[7]}</b></li>`).join('') || '<li class="mut">득점이 없었습니다.</li>'}</ul></section>` : ''}</div><div class="c4 stk" style="gap:var(--gap)">${S.mode === 'ply' ? U.heroPost(S, m) : ''}<section class="pn"><h2>다른 구장</h2><ul class="li">${o.map(x => `<li>${x.s === 2 ? `<span class="gr">${tn(x.a)} : ${tn(x.h)}</span><span class="mut sm">우천취소</span>` : `<button class="row gr" style="min-height:38px" data-a="box" data-v="${x.i}"><span class="gr">${U.team(x.a)}</span><b class="tn">${x.r[0]} : ${x.r[1]}</b><span class="gr r">${tn(x.h)}</span></button>`}</li>`).join('') || '<li class="mut">다른 경기가 없었습니다.</li>'}</ul></section><section class="pn"><h2>순위</h2>${U.mini(S, L.table(S), t)}</section></div></div>`);
  };
  U.after.post = S => { const m = S.sch.find(x => x.i === +U.p.i); if (m) U.bg('#hbg', U.sceneOf(m), 'high'); };
  A.postgo = () => { const o = U.pend || []; U.pend = null; const k = o.map(x => x.k); if (k.includes('fired')) { U.go('home'); return U.jobs(); } if (k.includes('champ')) return U.go('champ'); if (k.includes('draft')) return U.go('draft'); if (k.includes('post')) U.toast('정규시즌이 끝났습니다.'); U.go('home'); };

  /* ---------- 우승 ---------- */
  /* 색종이: 구단 두 색과 노란색 */
  U.confetti = (cv, cs, sec = 12) => { if (!cv || matchMedia('(prefers-reduced-motion:reduce)').matches) return; const g = cv.getContext('2d'), P = [], R = Math.random; let on = true, t0 = performance.now(), W, H; const fit = () => { W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight; }; fit(); for (let i = 0; i < 150; i++) P.push([R() * W, -R() * H * 1.4, 4 + R() * 6, 7 + R() * 7, R() * 6, 60 + R() * 90, (R() - .5) * 40, cs[i % cs.length], 2 + R() * 5]); let l = t0; const go = t => { if (!on || !cv.isConnected) return; const dt = Math.min(.05, (t - l) / 1000); l = t; g.clearRect(0, 0, W, H); for (const p of P) { p[1] += p[5] * dt; p[0] += (p[6] + Math.sin(t / 600 + p[4]) * 24) * dt; if (p[1] > H + 12 && t - t0 < sec * 1000) { p[1] = -12; p[0] = R() * W; } g.save(); g.translate(p[0], p[1]); g.rotate(p[4] + t / 1000 * p[8] * .3); g.fillStyle = p[7]; g.fillRect(-p[2] / 2, -p[3] / 2, p[2], p[3] * Math.abs(Math.cos(t / 1000 * p[8] + p[4]))); g.restore(); } if (t - t0 < (sec + 5) * 1000) requestAnimationFrame(go); else g.clearRect(0, 0, W, H); }; requestAnimationFrame(go); U.clean.push(() => { on = false; }); };
  V.champ = S => {
    const h = S.hist[0], c = h.champ, N = r => r && r[0] && S.pl[r[0]] ? U.pl(S.pl[r[0]]) : esc(r ? r[1] : '-'), mv = S.pl[h.ksm[0]], st = L.roster(S, c).filter(p => !p.srv && p !== mv).sort(by(p => p.ov, 1)).slice(0, 2);
    return U.shell(S, `<section class="vsx chp" id="chp" style="--a:${T_(c).c};--h:${T_(c).c}"><canvas class="vsx-bg" id="hbg" aria-hidden="true"></canvas><div class="chp-v" id="chv" aria-hidden="true"></div><div class="chp-p">${[st[0], mv, st[1]].filter(Boolean).map((p, i) => Face.html(p, 'f', { w: 288, h: 432, pose: 'joy', t: c, cls: i === 1 ? 'mid' : '' })).join('')}</div><canvas class="vsx-c" id="cfc" aria-hidden="true"></canvas><div class="vsx-t"><p class="vsx-k"><b>${h.y} 한국시리즈</b></p><h1>${T_(c).n} 우승</h1><p class="b">한국시리즈 MVP ${esc(h.ksm[1])}</p><div class="vsx-b"><button class="bt y big" data-go data-a="next">${Art.i('next')}비시즌으로</button></div></div></section><div class="cols" style="margin-top:var(--gap)"><section class="pn c6"><h2>시상</h2><ul class="li"><li><span class="gr mut">MVP</span>${N(h.mvp)}</li><li><span class="gr mut">신인상</span>${N(h.roy)}</li>${h.gg.map(x => `<li><span class="gr mut">골든글러브 ${x[0].startsWith('OF') ? '외야수' : FC.POS[x[0]]}</span>${N(x.slice(1))}</li>`).join('')}</ul></section><section class="pn c6"><h2>개인 타이틀</h2><ul class="li">${h.tt.map(x => `<li><span class="mut" style="width:110px">${(U.TN || {})[x[0]] || x[0]}</span><span class="gr">${N(x.slice(1))}</span><b class="tn">${L.fmt(x[0], x[4])}</b></li>`).join('')}</ul></section></div>`);
  };
  U.after.champ = S => {
    const h = S.hist[0], c = h.champ, t = T_(c), el = $('#chv'), box = $('#chp'), still = () => { if (box) box.classList.remove('lv'); U.bg('#hbg', { park: t.park, home: c, away: h.ru, time: 'night', crowd: 1 }, 'gate'); U.confetti($('#cfc'), [t.c, t.c2, '#F4D23E', '#FFFFFF']); }; let off = false, f = null; U.clean.push(() => { off = true; if (f) f.stop(); });
    if (!el || !U.use3() || matchMedia('(prefers-reduced-motion:reduce)').matches) return still(); box.classList.add('lv');
    /* 컵을 드는 선수: 선수 모드에서는 내 선수, 아니면 한국시리즈 MVP */
    (async () => { try { const G3 = FC.G3; await Promise.all([U.load3(), G3.loadPark ? G3.loadPark() : 0]); if (off) return; const R = L.roster(S, c).filter(p => !p.srv && !p.inj), me = S.mode === 'ply' && S.pl[S.hero] && S.pl[S.hero].t === c ? S.pl[S.hero] : null, first = me || (S.pl[h.ksm[0]] && S.pl[h.ksm[0]].t === c ? S.pl[h.ksm[0]] : null), P = [first, ...R.filter(p => p !== first).sort(by(p => p.ov, 1))].filter(Boolean).slice(0, 10).map(p => ({ id: p.id, n: p.n, no: p.no, th: p.th, bt: p.bt === 'S' ? 'R' : p.bt, p }));
      f = new G3.Show(el, { home: c, away: h.ru, park: FC.PARKS[t.park], time: 'night', crowd: 1, on: (k, d) => { if (L.team(S) === c) { if (k === 'cup') FC.Snd.cheer(1.7); if (k === 'boom' && d.n < 3) FC.Snd.boom(); } } }); f.st.setQ(U.opt.gfx); f.st.onlost = () => { f.stop(); still(); }; f.cy = el.clientWidth < el.clientHeight * .9 ? -.05 : 0; f.cup(P, true).catch(() => { }); await (f.warm ? f.warm() : Promise.race([f.man(P[0], 'dug', true).a.up, new Promise(r => setTimeout(r, 9000))])); await new Promise(r => setTimeout(r, 160)); if (!off && !f.dead) el.classList.add('on'); } catch (e) { if (f) try { f.stop(); } catch (x) { /* 이미 멈춤 */ } if (!off) still(); } })();
  };
})(typeof window !== 'undefined' ? window : globalThis);

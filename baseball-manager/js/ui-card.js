/* 선수 카드: 옆에서 나오는 창. 능력, 기록, 분석, 관리, 비교 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { Rt, Tr, AB, Dp, D, L, Art, Ch, Face, esc, clamp, josa } = FC, M = FC.Mk, A = U.act, tn = L.tn, $ = U.$;
  const T = id => FC.TEAMS[id] || FC.TEAMS.FA, blurOf = (S, p) => !S.pl[p.id] || (p.sch && p.dy > S.y && !p.t);

  A.p = id => { const S = U.S || U._pv, p = S && (S.pl[id] || (S.fm || []).find(x => x.id === id) || (S.draft && S.draft.cls.find(x => x.id === id))); if (p) U.player(p); };
  U.player = (p, tab) => { U.mFin(); U.pt = { p, tab: tab || U.pt0 || 'at' }; U.modal(U.phtml(), { cls: 'sheet', end: () => { U.pt = null; U.redo = null; } }); U.redo = U.preload; };
  U.preload = () => { if (!U.pt) return; const d = $('#dlg'), y = d.scrollTop; d.innerHTML = `<button class="cl" data-a="close" aria-label="닫기">${Art.i('x')}</button>` + U.phtml(); d.scrollTop = y; };
  A.ptab = v => { U.pt.tab = U.pt0 = v; U.preload(); };

  const GRP = { P: [['투구', ['stf', 'brk', 'ctl', 'mov']], ['경기 운영', ['sta', 'men', 'rec', 'hld', 'fld']]], B: [['타격', ['con', 'hit', 'pow', 'gap', 'eye', 'men']], ['수비와 주루', ['fld', 'arm', 'spd', 'stl', 'bnt', 'sta']]] };
  /* 구종 막대 */
  U.repBar = (p, n = 5) => `<ul class="rpb">${Object.entries(p.rep || {}).sort((a, b) => b[1][0] - a[1][0]).slice(0, n).map(([c, x]) => `<li><i style="background:${FC.PITCH[c].c}"></i><span>${FC.PITCH[c].n}</span><u><i style="width:${x[0]}%"></i></u><b>${Math.round(x[0])}%</b><small>${Math.round(x[1])}km/h</small></li>`).join('')}</ul>`;
  U.radarOf = p => p.k === 'P' ? [['구위', p.a.stf], ['변화구', p.a.brk], ['제구', p.a.ctl], ['무브', p.a.mov], ['체력', p.a.sta], ['멘탈', p.a.men]] : [['컨택', p.a.con], ['파워', p.a.pow], ['선구', p.a.eye], ['주력', p.a.spd], ['수비', p.a.fld], ['송구', p.a.arm]];
  U.abRow = (k, v) => `<div class="ab"><span data-tip="${esc(Rt.DESC[k] || '')}">${Rt.NAME[k]}</span>${U.gl(v)}<b>${Math.round(v)}</b></div>`;

  U.phtml = () => {
    const S = U.S || U._pv, { p } = U.pt, t = T(p.t), inS = !!S.pl[p.id], mine = S.me && p.t === S.me, blur = blurOf(S, p), age = S.y - p.by, pot = blur && p.sc ? p.sc.p : M.seenPot(S, p), ov = blur && p.sc ? p.sc.o : p.ov, d = p.o0 != null && inS ? p.ov - p.o0 : 0, sees = !blur && Dp.seesTr(S, p);
    const tabs = [['at', '능력'], ['st', '기록']]; if (inS && !p.srv) tabs.push(['an', '분석']); if (inS && S.mode !== 'fr') tabs.push(['ct', mine ? '관리' : '계약']); if (!blur) tabs.push(['cp', '비교']); const tab = tabs.some(x => x[0] === U.pt.tab) ? U.pt.tab : 'at';
    const tr = sees ? Tr.list(p) : null;
    return `<div class="ph" style="--c:${t.c}"><span class="no">${p.no == null ? '' : p.no}</span>${Face.html(p, 'b', { w: 158, h: 198 })}<div><p>${p.t && p.t !== 'FA' ? t.full : p.sch ? esc(p.sch) : p.nat ? esc(p.nat) : '무소속'}</p><h2>${esc(p.fn || p.n)}</h2>${p.en ? `<p class="phe">${esc(p.en)}</p>` : ''}<p>${p.ps.map(x => FC.POS[x]).join(', ')} · ${age}세 · ${U.hand(p)}</p><div class="row wrap g8" style="margin-top:12px">${U.ov(ov, 1)}<div><span class="sm">잠재력</span><br>${Art.stars(Rt.stars(pot))}</div>${d ? `<span class="tag" style="background:rgba(255,255,255,.92);color:#141A17">올해 ${FC.sign(d)}</span>` : ''}</div>${FC.Pic ? FC.Pic.btn(p) : ''}</div></div>
<div class="stk" style="padding-top:14px"><div class="ptop">${U.badge(S, p)}${tr ? tr.map(U.qc).join('') : ''}${(p.aw || []).slice(-5).map(x => `<span class="tag y1">${x[0]} ${esc(x[1])}</span>`).join('')}</div><div class="tabs" role="tablist">${tabs.map(([v, n]) => `<button role="tab" data-a="ptab" data-v="${v}" aria-selected="${tab === v}">${n}</button>`).join('')}</div>${tab === 'at' ? abil(S, p, blur, sees, tr) : tab === 'st' ? U.hist(S, p) : tab === 'an' ? anal(S, p) : tab === 'cp' ? comp(S, p) : U.contract(S, p, mine)}</div>`;
  };

  /* ---------- 능력 ---------- */
  const abil = (S, p, blur, sees, tr) => {
    const va = k => blur ? U.seenA(S, p, k) : p.a[k], q = blur ? Object.assign({}, p, { a: Object.fromEntries((p.k === 'P' ? Rt.PK : Rt.BK).map(k => [k, va(k)])) }) : p; let h = '';
    if (blur) h += '<p class="mut sm">스카우트 평가라 실제 능력과 다를 수 있습니다.</p>';
    h += `<div class="abl">${GRP[p.k].map(([n, ks]) => `<section><h3>${n}</h3>${ks.map(k => U.abRow(k, va(k))).join('')}</section>`).join('')}</div>`;
    h += `<div class="cols"><div class="c5 c" style="justify-self:center">${Art.radar(U.radarOf(q), 224)}</div><section class="c7"><h3>특수능력</h3>${tr ? (tr.length ? `<ul class="li sm" style="margin-top:4px">${tr.map(x => `<li>${U.qc(x)}<span class="gr mut">${esc(x.d)}</span></li>`).join('')}</ul>` : '<p class="mut sm" style="margin-top:6px">아직 특수능력이 없습니다.</p>') : `<p class="mut sm" style="margin-top:6px">${blur ? '입단한 뒤에 확인할 수 있습니다.' : '이 선수를 잘 모릅니다. 스카우트를 보내 관찰하면 특수능력과 정확한 잠재력을 볼 수 있습니다.'}</p>`}</section></div>`;
    if (p.k === 'P' && p.rep) h += `<section><h3>구종</h3><div class="sc" style="margin-top:4px"><table><thead><tr><th class="l">구종</th><th class="c">위력</th><th>구속</th><th class="l" style="width:46%">비중</th></tr></thead><tbody>${Object.entries(p.rep).sort((a, b) => b[1][0] - a[1][0]).map(([c, x]) => `<tr><td class="l b"><i style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${FC.PITCH[c].c};margin-right:8px"></i>${FC.PITCH[c].n}</td><td class="c">${U.gl(x[2])}</td><td>${Math.round(x[1])}<span class="mut xs"> km/h</span></td><td class="l"><span class="row g8"><span class="gr">${U.meter(x[0])}</span><span style="width:38px" class="r">${Math.round(x[0])}%</span></span></td></tr>`).join('')}</tbody></table></div>${p.a.vmx && !blur ? `<p class="mut sm" style="margin-top:8px">직구 평균 ${Math.round(p.a.vel)}km/h, 최고 ${Math.round(p.a.vmx)}km/h</p>` : ''}</section>`;
    if (p.k === 'B') h += `<div class="cols">${sees ? `<section class="c6"><h3>강한 코스와 약한 코스</h3><div class="hz" style="margin-top:8px">${[['R', '오른손 투수'], ['L', '왼손 투수']].map(([s, n]) => `<figure>${U.hotSvg(AB.hot(p, s), 104)}<figcaption>${n}</figcaption></figure>`).join('')}</div><p class="mut xs" style="margin-top:6px">투수 쪽을 바라본 그림입니다. 붉을수록 잘 치고 푸를수록 약합니다.</p></section>` : ''}<section class="${sees ? 'c6' : ''}"><h3>볼 수 있는 자리</h3><ul class="li sm" style="margin-top:2px">${FC.FPOS.filter(x => Rt.fam(p, x) >= .7).sort((a, b) => Rt.ov(p, b) - Rt.ov(p, a)).slice(0, 6).map(x => `<li><span class="gr">${FC.POS[x]}</span>${U.ov(Rt.ov(p, x))}</li>`).join('')}</ul></section></div>`;
    return h;
  };

  U.abil = (S, p) => abil(S, p, false, true, Tr.list(p));

  /* ---------- 기록 ---------- */
  U.hist = (S, p) => {
    const B = p.k === 'B', cur = p.s && (B ? p.s.PA : p.s.O || p.s.BF), rows = p.h.slice(); let h = '';
    if (cur && S.ph !== 'off') { const s = p.s; rows.push(B ? [S.y, p.t, s.G, s.PA, s.AB, s.R, s.H, s.D, s.T, s.HR, s.RBI, s.BB, s.HB, s.SO, s.SB] : [S.y, p.t, s.G, s.GS, s.W, s.L, s.SV, s.HD, s.O, s.H, s.HR, s.BB, s.HB, s.SO, s.R, s.ER]); }
    const th = B ? ['연도', '팀', '경기', '타석', '타율', '안타', '2루타', '홈런', '타점', '득점', '도루', '볼넷', '삼진', 'OPS'] : ['연도', '팀', '등판', '선발', '승', '패', '세', '홀', '이닝', '평균자책', '탈삼진', '볼넷', '피홈런', 'WHIP'];
    const f = x => B ? [x[2], x[3], FC.avg3(x[6], x[4]), x[6], x[7], x[9], x[10], x[5], x[14] == null ? '–' : x[14], x[11], x[13], FC.f3((x[6] + x[11] + x[12]) / (x[3] || 1) + (x[6] + x[7] + 2 * x[8] + 3 * x[9]) / (x[4] || 1))] : [x[2], x[3], x[4], x[5], x[6], x[7] == null ? '–' : x[7], FC.ip(x[8]), FC.era(x[15], x[8]), x[13], x[11], x[10], x[8] ? ((x[9] + x[11]) * 3 / x[8]).toFixed(2) : '-'];
    h += rows.length ? `<section><h3>시즌 기록</h3><div class="sc"><table><thead><tr>${th.map((x, i) => `<th class="${i < 2 ? 'l' : ''}">${x}</th>`).join('')}</tr></thead><tbody>${rows.reverse().map(x => `<tr class="${x[0] === S.y ? 'me' : ''}"><td class="l">${x[0]}</td><td class="l">${tn(x[1])}</td>${f(x).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="xs mut" style="margin-top:8px">${p.mlb ? '2026년 기록은 Dugout Nightly, 2024~2025년 기록은 Lahman 야구 자료에서 가져왔습니다. 홀드는 2026년만 있습니다.' : '2023~2026년 기록은 공개 플레이바이플레이 자료를 다시 집계한 값이라 KBO 공식 기록과 조금 다를 수 있습니다.'}</p></section>` : '<p class="mut">1군 기록이 없습니다.</p>';
    const r = S.pl[p.id] ? Tr.raw(p.id) : null; if (r && r.s && r.s.some(Boolean)) h += `<section><h3>상황별 성적 (${Tr.yrs(p)[0]})</h3><div class="sc"><table><thead><tr><th class="l">상황</th><th>${B ? '타석' : '상대 타석'}</th><th>${B ? '타율' : '피안타율'}</th><th>${B ? 'OPS' : '피OPS'}</th><th>${B ? '홈런' : '피홈런'}</th></tr></thead><tbody>${r.s.map((x, i) => x ? `<tr><td class="l">${Tr.spl(p)[i]}</td><td>${x[0]}</td><td>${FC.f3(x[1] / 1000)}</td><td class="b">${FC.f3(x[2] / 1000)}</td><td>${x[3]}</td></tr>` : '').join('')}</tbody></table></div></section>`;
    if (p.f) h += B ? `<p><b>올해 2군</b> 타율 ${FC.avg3(p.f.H, p.f.AB)}, ${p.f.HR}홈런, 볼넷 ${p.f.BB}, 삼진 ${p.f.SO} (${p.f.PA}타석)</p>` : `<p><b>올해 2군</b> 평균자책 ${FC.era(p.f.ER, p.f.O)}, ${FC.ip(p.f.O)}이닝, 탈삼진 ${p.f.SO}, 볼넷 ${p.f.BB}</p>`;
    if (p.gl && p.gl.length) h += `<section><h3>최근 경기</h3><div class="sc"><table><thead><tr><th class="l">날짜</th><th class="l">상대</th>${(B ? ['타수', '안타', '홈런', '타점', '득점', '4사구', '삼진'] : ['이닝', '피안타', '실점', '자책', '볼넷', '탈삼진', '투구', '결과']).map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${p.gl.slice(-10).reverse().map(g => { const at = g[1][0] === '@', o = at ? g[1].slice(1) : g[1]; return `<tr><td class="l">${D.s(g[0])}</td><td class="l">${at ? '원정 ' : ''}${tn(o)}</td>${(B ? [g[2], g[3], g[4], g[5], g[6], g[7], g[8]] : [FC.ip(g[2]), g[3], g[4], g[5], g[6], g[7], g[8], { W: '승', L: '패', S: '세이브', H: '홀드' }[g[9]] || '']).map(x => `<td>${x}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></section>`;
    return h;
  };

  /* ---------- 분석: 리그 안에서 어느 정도인가 ---------- */
  let PM = {}; const pool = (S, k) => { const key = S.id + S.day + k; if (PM.key !== key) PM = { key }; return PM.v || (PM.v = Object.values(S.pl).filter(p => p.k === k && p.t && S.st[p.t] && (k === 'B' ? p.s.PA >= 60 : p.s.O >= 45)).map(p => L.adv(S, p))); };
  const bar = (n, v, k, tip) => { const w = clamp(k * 100, 2, 98); return `<div class="pbar"><span${tip ? ` data-tip="${esc(tip)}" tabindex="0"` : ''}>${n}</span><b>${v}</b><u><i class="${k >= .67 ? 'hi' : k <= .33 ? 'lo' : ''}" style="left:${w}%"></i></u><em>${k >= .5 ? `상위 ${Math.max(1, Math.round((1 - k) * 100))}%` : `하위 ${Math.max(1, Math.round(k * 100))}%`}</em></div>`; };
  const anal = (S, p) => {
    const s = p.s, on = s && (p.k === 'B' ? s.PA >= 20 : s.O >= 15), r = Tr.raw(p.id), a = on ? L.adv(S, p) : null; let h = '';
    if (p.gl && p.gl.length > 1 && FC.Cr) { const g = p.gl.slice(-12), v = g.map(x => FC.Cr.score(p, x)), H = 74; h += `<section><h3>최근 ${g.length}경기 활약</h3><div class="fmb" style="margin-top:10px">${v.map((x, i) => { const y = clamp(x, -1.6, 2.4), q = g[i], at = q[1][0] === '@', o = tn(at ? q[1].slice(1) : q[1]); return `<span data-tip="${D.s(q[0])} ${o}전 · ${p.k === 'B' ? `${q[2]}타수 ${q[3]}안타${q[4] ? ` ${q[4]}홈런` : ''} ${q[5]}타점` : `${FC.ip(q[2])}이닝 ${q[5]}자책 ${q[7]}탈삼진`}" tabindex="0"><i class="${y >= 0 ? 'u' : 'n'}" style="height:${Math.max(3, Math.abs(y) / 2.4 * H * .6)}px"></i></span>`; }).join('')}</div><p class="xs mut">가운데 선이 평균입니다. 위로 길수록 잘한 경기입니다.</p></section>`; }
    if (a) { const P = pool(S, p.k).filter(x => !x.p || !x.p.mlb === !p.mlb), pc = k => { const v = P.map(x => x[k]).filter(x => x != null).sort((x, y) => x - y); if (v.length < 8) return .5; let n = 0; while (n < v.length && v[n] < a[k]) n++; const q = n / v.length; return U.lowAdv(p.k, k) ? 1 - q : q; }; h += `<section><h3>올해 세부 지표</h3><p class="mut sm" style="margin:2px 0 6px">표시가 오른쪽에 있을수록 리그에서 좋은 편입니다.</p>${U.AD[p.k].map(([k, f]) => bar(L.ADVN[k][0], f(a[k]), pc(k), L.ADVN[k][1])).join('')}</section>`; }
    else h += `<p class="mut">올해 ${p.k === 'B' ? '20타석' : '5이닝'}을 넘기면 세부 지표를 보여 줍니다.</p>`;
    if (r && r.d.some(x => x != null)) h += `<section><h3>${p.k === 'B' ? '타석에서의 습관' : '투구 습관'} (${Tr.yrs(p)[1]})</h3><p class="mut sm" style="margin:2px 0 6px">리그 ${p.k === 'B' ? '타자' : '투수'}들과 비교한 비율의 순위입니다. 높다고 꼭 좋은 것은 아닙니다.</p>${r.d.map((v, i) => v == null ? '' : (() => { const k = Tr.pct(p.k, i, v, p.mlb); return `<div class="pbar"><span>${Tr.HAB[p.k][i]}</span><b>${(v * 100).toFixed(1)}%</b><u><i style="left:${clamp(k * 100, 2, 98)}%"></i></u><em>${k >= .5 ? `많은 쪽 ${Math.max(1, Math.round((1 - k) * 100))}%` : `적은 쪽 ${Math.max(1, Math.round(k * 100))}%`}</em></div>`; })()).join('')}</section>`;
    return h;
  };

  /* ---------- 비교 ---------- */
  const comp = (S, p) => {
    const g = GRP[p.k].flatMap(x => x[1]), t = S.me || L.team(S), pool = Object.values(S.pl).filter(x => x.k === p.k && x.id !== p.id && x.t && x.t !== 'FA' && !x.srv && (p.k === 'P' ? (x.ps[0] === 'SP') === (p.ps[0] === 'SP') : x.ps[0] === p.ps[0])).sort((a, b) => b.ov - a.ov), lg = x => !x.mlb === !p.mlb;
    let q = U.pt.cmp && S.pl[U.pt.cmp]; if (!q || q.k !== p.k) q = (p.t === t ? pool.find(x => x.t !== t && lg(x)) : pool.find(x => x.t === t)) || pool.find(lg) || pool[0]; if (!q) return '<p class="mut">비교할 선수가 없습니다.</p>'; const e = Dp.seesTr(S, q);
    const mineL = pool.filter(x => x.t === t).slice(0, 8), top = pool.filter(x => x.t !== t && lg(x)).slice(0, 14), oth = pool.filter(x => !lg(x)).slice(0, 12), op = x => `<option value="${x.id}">${esc(x.n)} (${tn(x.t)}) ${x.ov}</option>`;
    return `<label class="f">비교할 선수<select data-c="pcmp"><option value="${q.id}">${esc(q.n)} (${tn(q.t)})</option>${mineL.length ? `<optgroup label="${tn(t)}">${mineL.map(x => `<option value="${x.id}">${esc(x.n)} ${x.ov}</option>`).join('')}</optgroup>` : ''}<optgroup label="리그 상위">${top.map(op).join('')}</optgroup>${oth.length ? `<optgroup label="${p.mlb ? 'KBO' : '메이저리그'} 상위">${oth.map(op).join('')}</optgroup>` : ''}</select></label>
<div class="row sp" style="gap:14px"><div class="row">${U.face(p, 56)}<div><b>${esc(p.n)}</b><br>${U.ov(p.ov)}</div></div><b class="mut">대</b><div class="row"><div class="r"><b>${esc(q.n)}</b><br>${U.ov(q.ov)}</div>${U.face(q, 56)}</div></div>${Ch.dumb(g.map(k => [Rt.NAME[k], p.a[k], q.a[k]]), p.n, q.n)}
<div class="sc"><table><thead><tr><th class="l">항목</th><th>${esc(p.n)}</th><th>${esc(q.n)}</th></tr></thead><tbody>${[['나이', x => S.y - x.by + '세'], ...(p.mlb || q.mlb ? [] : [['연봉', x => FC.wonS(x.ct ? x.ct.s : 0)]]), ['올해 성적', x => U.line(x) || '-'], ['WAR', x => x.s ? L.war(S, x).toFixed(1) : '-']].map(([n, f]) => `<tr><td class="l">${n}</td><td>${f(p)}</td><td>${f(q)}</td></tr>`).join('')}</tbody></table></div>${e ? '' : '<p class="mut xs">상대 선수의 능력치는 스카우트가 아는 만큼만 정확합니다.</p>'}`;
  };
  U.chg.pcmp = v => { U.pt.cmp = v; U.preload(); };

  /* ---------- 계약·관리 ---------- */
  U.contract = (S, p, mine) => {
    const age = S.y - p.by, FO = L.FOC[p.k], T0 = mine ? S.T[S.me] : null, act = mine && T0.act.includes(p.id), can = mine && !p.srv && !(p.dy > S.y);
    let h = `<dl class="kv"><dt>연봉</dt><dd>${FC.won(p.ct.s)}</dd><dt>계약</dt><dd>${p.ct.y > 1 ? `${S.y + p.ct.y - (S.ph === 'off' ? 0 : 1)}년까지` : p.t && p.t !== 'FA' ? '올해까지' : '없음'}</dd>${p.fr ? '' : `<dt>FA 연차(추정)</dt><dd>${Math.min(8, Math.floor(p.svc))}년</dd>`}<dt>시장 가치</dt><dd>연 ${FC.wonS(Rt.value(p, S.y))}</dd><dt>사기</dt><dd>${U.morT(p)}</dd>${p.srv ? `<dt>복귀 예정</dt><dd>${D.full(p.srv)}</dd>` : ''}</dl>`;
    if (!mine) {
      const sg = S.me && (p.t === 'FA' || !p.t) && S.ph !== 'off', kn = S.me && p.t !== S.me ? Dp.know(S, p) : 1, on = S.me && Dp.of(S).sc.some(x => x.k === 'p' && x.x === p.id), full = S.me && Dp.of(S).sc.length >= Dp.scouts(S);
      if (S.me) h += `<div class="row wrap g8">${p.t && p.t !== 'FA' && !M.canTrade(S, p) && M.window(S) ? `<button class="bt p" data-a="trWant" data-v="${p.id}">${Art.i('swap')}트레이드 문의</button>` : ''}${sg ? `<button class="bt p" data-a="sign" data-v="${p.id}">1년 계약 제안 (${FC.wonS(M.askFree(S, p))})</button>` : ''}${kn < 1 ? `<button class="bt" data-a="pwatch" data-v="${p.id}" ${on || full ? 'disabled' : ''}>${Art.i('user')}${on ? '관찰하는 중' : `집중 관찰 (${Dp.SC.p[1]}일)`}</button>` : ''}</div>${kn < 1 && full && !on ? '<p class="mut sm">스카우트가 모두 나가 있습니다.</p>' : ''}`;
      return h;
    }
    if (!can) return h;
    /* 면담 */
    const w = Dp.talkWait(S, p), pr = Dp.of(S).pr[p.id], tk = U.pt.tk;
    h += `<section class="sub1"><h3>면담</h3><p class="mut sm">${Dp.TYPE[Dp.type(p)]}입니다. 컨디션은 ${U.condT(p)}, 사기는 ${U.morT(p)}입니다.</p>${tk ? `<p class="b ${tk.v >= 0 ? 'good' : 'bad'}">${esc(tk.x)} <span class="tn">사기 ${FC.sign(tk.v)}</span></p>` : w ? `<p class="mut">${w}일 뒤에 다시 이야기할 수 있습니다.</p>` : `<div class="row wrap g8">${Object.entries(Dp.TALK).map(([k, n]) => `<button class="bt s" data-a="ptalk" data-v="${k}" ${k === 'play' && pr ? 'disabled' : ''}>${n}</button>`).join('')}</div>`}${pr ? `<p class="sm warn">출전 기회를 약속했습니다. ${D.md(pr.to)}까지 지켜야 합니다.</p>` : ''}</section>`;
    /* 특훈 */
    const ds = Dp.drills(S), q = ds.find(x => x.p === p.id), ids = Tr.can(p);
    h += `<section class="sub1"><h3>특훈</h3>${q ? `<div class="row"><div class="gr"><p class="b">${Tr.lv(p, q.id) < 0 ? `약점 고치기: ${Tr.name(q.id, -1)}` : Tr.name(q.id, 1)}</p><p class="mut sm">${Math.min(q.n, Math.round(q.v * 10) / 10)}/${q.n}주</p>${U.meter(q.v / q.n * 100)}</div><button class="bt s" data-a="pundr" data-v="${p.id}">그만두기</button></div>` : ds.length >= Dp.slots(S) ? `<p class="mut sm">특훈 자리 ${ds.length}곳이 모두 찼습니다. <button class="lk" data-a="go" data-v="train">훈련 화면 열기</button></p>` : `<div class="row g8"><select id="pdrs" aria-label="배울 특수능력">${ids.map(id => `<option value="${id}">${Tr.lv(p, id) < 0 ? `약점 고치기: ${Tr.name(id, -1)}` : `${Tr.name(id, 1)}${Tr.lv(p, id) ? ' (특급으로)' : ''}`} · ${Dp.weeks(S, p, id)}주</option>`).join('')}</select><button class="bt p" style="flex:none" data-a="pdrill" data-v="${p.id}">시작</button></div>`}</section>`;
    h += `<div class="cols"><label class="f c6">개인 훈련<select data-c="foc" id="pfoc">${Object.entries(FO).map(([k, v]) => `<option value="${k}" ${(T0.ind[p.id] || 'bal') === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>${p.fr ? '' : `<label class="f c6">트레이드<select data-c="blk" id="pblk"><option value="0">유지</option><option value="1" ${T0.block.includes(p.id) ? 'selected' : ''}>트레이드 대상에 올리기</option></select></label>`}</div><div class="row wrap g8"><button class="bt" data-a="updn" data-v="${p.id}">${act ? '2군으로 내리기' : '1군 등록'}</button>${p.fr || p.ct.y > 1 ? '' : `<button class="bt" data-a="ext" data-v="${p.id}">다년 계약 제안</button>`}${S.ph === 'off' && p.mil === 1 && age < 27 && !p.srv ? `<button class="bt" data-a="army" data-v="${p.id}">${p.wa ? '상무 지원 취소' : '상무 지원'}</button>` : ''}<button class="bt d" data-a="rel" data-v="${p.id}">방출</button></div>${p.mil === 1 && !p.fr ? '<p class="xs mut">이 선수는 게임 설정에서 군 복무가 남아 있는 것으로 봅니다. 실제와 다를 수 있습니다.</p>' : ''}`;
    return h;
  };
  U.chg.foc = v => { U.S.T[U.S.me].ind[U.pt.p.id] = v; U.toast('개인 훈련을 바꿨습니다.'); };
  U.chg.blk = v => { const T0 = U.S.T[U.S.me], id = U.pt.p.id; T0.block = T0.block.filter(x => x !== id); if (+v) T0.block.push(id); };
  /* 창을 새로 그리고, 뒤에 있는 화면도 바뀐 값으로 맞춘다 */
  const both = () => { U.preload(); if (U.v !== 'match') U.render(); U.auto(U.S); };
  A.ptalk = k => { const r = Dp.talk(U.S, U.pt.p.id, k); if (r) U.pt.tk = r; both(); };
  A.pdrill = id => { const v = $('#pdrs').value; if (Dp.drill(U.S, id, v)) U.toast('특훈을 시작했습니다.'); both(); };
  A.pundr = id => { Dp.undrill(U.S, id); both(); };
  A.pwatch = id => { if (Dp.send(U.S, 'p', id)) U.toast(`스카우트를 보냈습니다. ${Dp.SC.p[1]}일 뒤에 보고합니다.`); both(); };
})(typeof window !== 'undefined' ? window : globalThis);

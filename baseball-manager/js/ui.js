/* 화면 공통: 그리기, 이벤트, 대화상자, 표, 선수 상세, 기록지 */
(function (root) {
  'use strict';
  const FC = root.FC, { Rt, D, L, Art, esc, clamp, josa } = FC, M = FC.Mk;
  const U = FC.UI = { S: null, v: 'title', p: {}, views: {}, after: {}, act: {}, chg: {}, inp: {}, sort: {}, clean: [] };
  const $ = U.$ = s => document.querySelector(s), app = () => $('#app');
  const tn = L.tn, T = id => FC.TEAMS[id] || FC.TEAMS.FA;
  /* 기기마다 다른 설정(저장 파일과 별개): 그래픽, 소리, 자막 */
  U.opt = Object.assign({ gfx: 'auto', snd: 1, cap: 1, rep: 1 }, (() => { try { return JSON.parse(root.localStorage.getItem('fc27opt') || '{}'); } catch (e) { return {}; } })());
  U.setOpt = (k, v) => { U.opt[k] = v; try { root.localStorage.setItem('fc27opt', JSON.stringify(U.opt)); } catch (e) { /* 저장이 막힌 환경 */ } };

  /* ---------- 그리기 ---------- */
  U.theme = id => { const t = T(id), s = document.documentElement.style; s.setProperty('--club', t.c); s.setProperty('--clubink', t.ink); s.setProperty('--club2', t.c2); s.setProperty('--al', t.al); s.setProperty('--ad', t.ad); };
  U.go = (v, p) => { U.v = v; U.p = p || {}; U.render(); root.scrollTo(0, 0); };
  U.render = () => {
    const a = document.activeElement, f = a && a.dataset && a.dataset.a ? [a.dataset.a, a.dataset.v || ''] : a && a.id ? '#' + a.id : null, y = root.scrollY, k = U.v;
    U.clean.splice(0).forEach(x => { try { x(); } catch (e) { /* 무시 */ } });
    const V = U.views[k]; if (!V) return; app().innerHTML = V(U.S);
    if (U.after[k]) U.after[k](U.S); root.scrollTo(0, y);
    if (f) { const e = typeof f === 'string' ? $(f) : [...document.querySelectorAll(`[data-a="${f[0]}"]`)].find(x => (x.dataset.v || '') === f[1]); if (e) e.focus({ preventScroll: true }); }
  };
  U.toast = x => { const b = $('#toast'), d = document.createElement('div'); d.textContent = x; b.append(d); setTimeout(() => d.remove(), 3200); };
  U.close = () => { const d = $('#dlg'); if (d && d.open) d.close(); };
  /* 대화상자는 하나를 돌려쓴다. 닫힘 알림은 늦게 오므로 끝맺음 함수(end)를 따로 기억해 한 번만 부른다 */
  let mEnd = null; const mFin = () => { const e = mEnd; mEnd = null; if (e) e(); };
  U.modal = (html, o = {}) => {
    const d = $('#dlg'); mFin(); if (d.open) d.close(); d.className = o.cls || ''; d.innerHTML = `${o.no ? '' : `<button class="cl" data-a="close" aria-label="닫기">${Art.i('x')}</button>`}${html}`;
    d.oncancel = e => { if (o.no) e.preventDefault(); }; d.onclose = () => { if (d.open) return; d.innerHTML = ''; mFin(); }; mEnd = o.end || null; d.showModal(); d.scrollTop = 0; return d;
  };
  U.ask = (t, b, btns) => new Promise(res => { let v = null; U.modal(`<div class="stk"><h2>${esc(t)}</h2>${b ? `<p>${b}</p>` : ''}<div class="row wrap" style="justify-content:flex-end">${btns.map((x, i) => `<button class="bt ${x[2] || ''}" data-a="_ans" data-v="${i}">${esc(x[0])}</button>`).join('')}</div></div>`, { cls: 'sm1', end: () => res(v) }); U.act._ans = i => { v = btns[i][1]; U.close(); }; });
  U.busy = async (x, fn) => { const b = document.createElement('div'); b.className = 'busy'; b.innerHTML = `<div role="status"><b></b><div class="mt"><i style="width:0"></i></div></div>`; b.querySelector('b').textContent = x; document.body.append(b); const i = b.querySelector('i'), t = b.querySelector('b'); await new Promise(r => setTimeout(r, 30)); try { return await fn((p, s) => { i.style.width = Math.round(p * 100) + '%'; if (s) t.textContent = s; return new Promise(r => setTimeout(r, 0)); }); } finally { b.remove(); } };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const f = U.act[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.v, b, e); } });
  document.addEventListener('change', e => { const b = e.target.closest('[data-c]'); if (b && U.chg[b.dataset.c]) U.chg[b.dataset.c](b.type === 'checkbox' ? b.checked : b.value, b); });
  document.addEventListener('input', e => { const b = e.target.closest('[data-i]'); if (b && U.inp[b.dataset.i]) U.inp[b.dataset.i](b.value, b); });
  U.act.close = () => U.close();
  U.act.go = v => { U.close(); U.go(v); };
  U.act.tab = (v, b) => { U.p[b.dataset.k || 'tab'] = v; U.render(); };
  U.act.sort = v => { const [k, i] = v.split(':'), s = U.sort[k]; U.sort[k] = [+i, s && s[0] === +i ? -s[1] : -1]; U.redo ? U.redo() : U.render(); };

  /* ---------- 조각 ---------- */
  U.seg = (k, cur, list, act = 'tab') => `<div class="seg" role="group">${list.map(([v, n]) => `<button data-a="${act}" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${n}</button>`).join('')}</div>`;
  U.tabs = (k, cur, list) => `<div class="tabs" role="tablist">${list.map(([v, n]) => `<button role="tab" data-a="tab" data-k="${k}" data-v="${v}" aria-selected="${cur === v}">${n}</button>`).join('')}</div>`;
  U.ov = (o, big) => { const c = o >= 90 ? '#7440AD' : o >= 80 ? '#1764AC' : o >= 70 ? '#1C7F41' : o >= 60 ? '#4C7560' : o >= 50 ? '#707A74' : '#86695F'; return `<span class="ov" style="background:${c}${big ? ';width:64px;height:52px;font-size:30px;border-radius:10px' : ''}" title="종합 능력">${Math.round(o)}</span>`; };
  U.posn = p => p.k === 'P' ? { SP: '선발', RP: '구원', CP: '마무리' }[p.ps[0]] || '투수' : FC.POS[p.ps[0]];
  U.pos2 = { C: '포', '1B': '1루', '2B': '2루', '3B': '3루', SS: '유격', LF: '좌익', CF: '중견', RF: '우익', DH: '지명', SP: '선발', RP: '구원', CP: '마무리' };
  U.badge = (S, p) => { const o = []; if (p.srv) o.push('<span class="tag">군 복무</span>'); else if (p.dy > S.y) o.push('<span class="tag">입단 예정</span>'); if (p.inj) o.push(`<span class="tag r1" title="${esc(p.inj.n)}">부상 ${D.s(p.inj.to)}</span>`); if (p.fr === 1) o.push('<span class="tag">외국인</span>'); if (p.fr === 2) o.push('<span class="tag">아시아</span>'); return o.join(' '); };
  U.pl = (p, o = {}) => p ? `<button class="pl" data-a="p" data-v="${p.id}">${o.no === 0 ? '' : Art.num(p)}<span class="nmx">${esc(p.n)}</span></button>` : '<span class="mut">-</span>';
  U.team = (id, full) => { const t = T(id); return `<span class="row g8" style="display:inline-flex"><i style="width:10px;height:18px;border-radius:2px;background:${t.c};box-shadow:inset 0 3px 0 var(--yl)"></i>${full ? t.full : t.n}</span>`; };
  U.cond = p => { const c = p.cond || 0; return c > 1.1 ? '<span class="cd good" title="컨디션 최상">▲</span>' : c > .4 ? '<span class="cd good" title="컨디션 좋음">△</span>' : c < -1.1 ? '<span class="cd bad" title="컨디션 나쁨">▼</span>' : c < -.4 ? '<span class="cd warn" title="컨디션 처짐">▽</span>' : '<span class="cd mut" title="컨디션 보통">–</span>'; };
  U.fat = p => { const f = clamp(Math.round(p.fat || 0), 0, 100), c = f > 62 ? 'var(--bad)' : f > 34 ? 'var(--star)' : 'var(--good)'; return `<span class="mt" role="img" aria-label="피로 ${f}" title="피로 ${f}" style="display:inline-block;width:54px;vertical-align:middle"><i style="width:${Math.max(4, f)}%;background:${c}"></i></span>`; };
  U.meter = (v, c) => `<div class="mt"><i style="width:${clamp(v, 0, 100)}%${c ? `;background:${c}` : ''}"></i></div>`;
  U.at = v => `<b class="${Rt.grade(v)}">${Math.round(v)}</b>`;
  U.line = p => { const s = p.s; if (!s) return ''; if (p.k === 'B') return s.PA ? `${FC.avg3(s.H, s.AB)} · ${s.HR}홈런 · ${s.RBI}타점` : '출장 없음'; return s.O || s.BF ? `${s.W}승 ${s.L}패${s.SV ? ` ${s.SV}세` : ''}${s.HD ? ` ${s.HD}홀` : ''} · ${FC.era(s.ER, s.O)}` : '등판 없음'; };
  U.f10 = f => `<span class="row g4" style="display:inline-flex" role="img" aria-label="최근 ${f.filter(x => x > 0).length}승 ${f.filter(x => x < 0).length}패">${f.map(x => `<i style="width:9px;height:18px;border-radius:2px;background:${x > 0 ? 'var(--good)' : x < 0 ? 'var(--bad)' : 'var(--mut)'};opacity:${x ? 1 : .5}"></i>`).join('')}</span>`;
  U.sk = n => n > 0 ? `${n}연승` : n < 0 ? `${-n}연패` : '-';
  /* 정렬되는 표. cols: [이름, 셀, 정렬값, 클래스] */
  U.tbl = (key, cols, rows, o = {}) => {
    const s = U.sort[key] || o.def; let r = rows.slice(); if (s && cols[s[0]] && cols[s[0]][2]) { const f = cols[s[0]][2]; r.sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * s[1]; }); }
    const n = r.length; if (o.max && n > o.max) r = r.slice(0, o.max);
    return `<div class="sc"><table><thead><tr>${cols.map((c, i) => `<th class="${c[3] || ''}" ${s && s[0] === i ? `aria-sort="${s[1] < 0 ? 'descending' : 'ascending'}"` : ''}>${c[2] ? `<button data-a="sort" data-v="${key}:${i}">${c[0]}${s && s[0] === i ? (s[1] < 0 ? ' ↓' : ' ↑') : ''}</button>` : c[0]}</th>`).join('')}</tr></thead><tbody>${r.map((x, i) => `<tr class="hv ${o.cls ? o.cls(x) : ''}">${cols.map(c => `<td class="${c[3] || ''}">${c[1](x, i)}</td>`).join('')}</tr>`).join('') || `<tr><td class="l mut" colspan="${cols.length}">${o.empty || '해당하는 선수가 없습니다.'}</td></tr>`}</tbody></table></div>${o.max && n > o.max ? `<p class="xs mut" style="padding-top:8px">상위 ${o.max}명까지 보여 줍니다(전체 ${n}명).</p>` : ''}`;
  };
  U.bcols = S => [['경기', p => p.s.G, p => p.s.G], ['타석', p => p.s.PA, p => p.s.PA], ['타율', p => FC.avg3(p.s.H, p.s.AB), p => L.rate.AVG(p.s)], ['안타', p => p.s.H, p => p.s.H], ['2루타', p => p.s.D, p => p.s.D], ['홈런', p => p.s.HR, p => p.s.HR], ['타점', p => p.s.RBI, p => p.s.RBI], ['득점', p => p.s.R, p => p.s.R], ['도루', p => p.s.SB, p => p.s.SB], ['볼넷', p => p.s.BB, p => p.s.BB], ['삼진', p => p.s.SO, p => p.s.SO], ['출루율', p => FC.f3(L.rate.OBP(p.s)), p => L.rate.OBP(p.s)], ['장타율', p => FC.f3(L.rate.SLG(p.s)), p => L.rate.SLG(p.s)], ['OPS', p => FC.f3(L.rate.OPS(p.s)), p => L.rate.OPS(p.s)], ['WAR', p => L.war(S, p).toFixed(1), p => L.war(S, p)]];
  U.pcols = S => [['등판', p => p.s.G, p => p.s.G], ['선발', p => p.s.GS, p => p.s.GS], ['승', p => p.s.W, p => p.s.W], ['패', p => p.s.L, p => p.s.L], ['세', p => p.s.SV, p => p.s.SV], ['홀', p => p.s.HD, p => p.s.HD], ['이닝', p => FC.ip(p.s.O), p => p.s.O], ['평균자책', p => FC.era(p.s.ER, p.s.O), p => p.s.O ? -L.rate.ERA(p.s) : -999], ['탈삼진', p => p.s.SO, p => p.s.SO], ['볼넷', p => p.s.BB, p => p.s.BB], ['피홈런', p => p.s.HR, p => p.s.HR], ['WHIP', p => p.s.O ? L.rate.WHIP(p.s).toFixed(2) : '-', p => p.s.O ? -L.rate.WHIP(p.s) : -99], ['QS', p => p.s.QS, p => p.s.QS], ['WAR', p => L.war(S, p).toFixed(1), p => L.war(S, p)]];

  /* ---------- 선수 상세 ---------- */
  const HAND = p => `${p.th === 'L' ? '좌투' : ['우투', '우투(사이드암)', '우투(언더핸드)'][p.ang || 0]}${p.bt === 'S' ? '양타' : p.bt === 'L' ? '좌타' : '우타'}`;
  U.hand = HAND;
  U.act.p = id => { const S = U.S, p = S && (S.pl[id] || (S.fm || []).find(x => x.id === id) || (S.draft && S.draft.cls.find(x => x.id === id))); if (p) U.player(p); };
  U.player = (p, tab) => { mFin(); U.pt = { p, tab: tab || 'at' }; U.modal(U.phtml(), { end: () => { U.pt = null; U.redo = null; } }); U.redo = U.preload; };
  U.preload = () => { if (!U.pt) return; const d = $('#dlg'), y = d.scrollTop; d.innerHTML = `<button class="cl" data-a="close" aria-label="닫기">${Art.i('x')}</button>` + U.phtml(); d.scrollTop = y; };
  U.act.ptab = v => { U.pt.tab = v; U.preload(); };
  U.radarOf = p => p.k === 'P' ? [['구위', p.a.stf], ['변화구', p.a.brk], ['제구', p.a.ctl], ['무브', p.a.mov], ['체력', p.a.sta], ['멘탈', p.a.men]] : [['컨택', p.a.con], ['파워', p.a.pow], ['선구', p.a.eye], ['주력', p.a.spd], ['수비', p.a.fld], ['송구', p.a.arm]];
  U.phtml = () => {
    const S = U.S, { p, tab } = U.pt, t = T(p.t), mine = S.me && p.t === S.me, prosp = p.sch && p.dy > S.y && !p.t, age = S.y - p.by, pot = prosp ? p.sc.p : M.seenPot(S, p), ov = prosp ? p.sc.o : p.sc && !S.pl[p.id] ? p.sc.o : p.ov;
    const d = p.o0 != null && S.pl[p.id] ? p.ov - p.o0 : 0;
    let h = `<div class="ph" style="background:${t.c}">${Art.back(p, 124)}<div style="padding:10px 0"><h2>${esc(p.n)}</h2><p class="sm">${p.t && p.t !== 'FA' ? t.full : p.sch ? esc(p.sch) : p.nat ? esc(p.nat) : '무소속'} · ${p.ps.map(x => FC.POS[x]).join(', ')}</p><p class="sm">${p.by}년생(${age}세) · ${HAND(p)}</p><p class="row g8 wrap" style="margin-top:7px">${U.ov(ov)}${Art.stars(Rt.stars(pot))}<span class="sm">잠재력</span>${d ? `<span class="tag">올해 ${FC.sign(d)}</span>` : ''}</p></div></div><div class="stk" style="padding-top:14px"><div class="row wrap g8">${U.badge(S, p)}${(p.aw || []).slice(-6).map(x => `<span class="tag y1">${x[0]} ${esc(x[1])}</span>`).join('')}</div>`;
    const tabs = [['at', '능력치'], ['st', '기록']]; if (S.pl[p.id]) tabs.push(['ct', mine ? '계약·관리' : '계약']); h += `<div class="tabs" role="tablist">${tabs.map(([v, n]) => `<button role="tab" data-a="ptab" data-v="${v}" aria-selected="${tab === v}">${n}</button>`).join('')}</div>`;
    if (tab === 'at') {
      const ks = p.k === 'P' ? Rt.PK : Rt.BK, blur = prosp || (p.sc && !S.pl[p.id]), va = k => blur ? U.seenA(S, p, k) : p.a[k];
      h += `<div class="cols"><div class="c5 c">${Art.radar(U.radarOf(blur ? Object.assign({}, p, { a: Object.fromEntries(ks.map(k => [k, va(k)])) }) : p), 230)}</div><div class="c7">${blur ? '<p class="mut sm" style="margin-bottom:8px">스카우트 평가라 실제 능력과 다를 수 있습니다.</p>' : ''}<div class="at">${ks.map(k => `<div title="${Rt.DESC[k] || ''}"><span>${Rt.NAME[k]}</span>${U.at(va(k))}</div>`).join('')}${p.k === 'P' ? `<div><span>평균 구속</span><b>${p.a.vel.toFixed(0)}</b></div><div><span>최고 구속</span><b>${p.a.vmx.toFixed(0)}</b></div>` : ''}</div></div></div>`;
      if (p.k === 'P' && p.rep) h += `<div><h3>구종</h3><div class="stk g8" style="margin-top:8px">${Object.entries(p.rep).sort((a, b) => b[1][0] - a[1][0]).map(([c, x]) => `<div class="row"><span style="width:74px" class="b">${FC.PITCH[c].n}</span><span class="gr">${U.meter(x[2] * 5, FC.PITCH[c].c)}</span><span class="tn sm r" style="width:148px">${Math.round(x[1])}km · 비중 ${Math.round(x[0])}%</span></div>`).join('')}</div></div>`;
      else if (p.k === 'B') h += `<div><h3>수비 위치</h3><p class="row wrap g8" style="margin-top:8px">${FC.FPOS.filter(x => Rt.fam(p, x) >= .7).map(x => `<span class="tag">${FC.POS[x]} ${Rt.ov(p, x)}</span>`).join('')}</p></div>`;
    } else if (tab === 'st') h += U.hist(S, p); else h += U.contract(S, p, mine);
    return h + '</div>';
  };
  U.hist = (S, p) => {
    const B = p.k === 'B', cur = p.s && (B ? p.s.PA : p.s.O || p.s.BF), rows = p.h.map(x => x); let h = '';
    if (cur && S.ph !== 'off') { const s = p.s; rows.push(B ? [S.y, p.t, s.G, s.PA, s.AB, s.R, s.H, s.D, s.T, s.HR, s.RBI, s.BB, s.HB, s.SO, s.SB] : [S.y, p.t, s.G, s.GS, s.W, s.L, s.SV, s.HD, s.O, s.H, s.HR, s.BB, s.HB, s.SO, s.R, s.ER]); }
    const th = B ? ['연도', '팀', '경기', '타석', '타율', '안타', '2루타', '홈런', '타점', '득점', '도루', '볼넷', '삼진', 'OPS'] : ['연도', '팀', '등판', '선발', '승', '패', '세', '홀', '이닝', '평균자책', '탈삼진', '볼넷', '피홈런', 'WHIP'];
    const f = x => B ? [x[2], x[3], FC.avg3(x[6], x[4]), x[6], x[7], x[9], x[10], x[5], x[14] == null ? '–' : x[14], x[11], x[13], FC.f3((x[6] + x[11] + x[12]) / (x[3] || 1) + (x[6] + x[7] + 2 * x[8] + 3 * x[9]) / (x[4] || 1))] : [x[2], x[3], x[4], x[5], x[6], x[7], FC.ip(x[8]), FC.era(x[15], x[8]), x[13], x[11], x[10], x[8] ? ((x[9] + x[11]) * 3 / x[8]).toFixed(2) : '-'];
    h += rows.length ? `<div class="sc"><table><thead><tr>${th.map((x, i) => `<th class="${i < 2 ? 'l' : ''}">${x}</th>`).join('')}</tr></thead><tbody>${rows.slice().reverse().map(x => `<tr><td class="l">${x[0]}</td><td class="l">${tn(x[1])}</td>${f(x).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="xs mut">2023~2026년 기록은 공개 플레이바이플레이 자료를 다시 집계한 값이라 KBO 공식 기록과 조금 다를 수 있습니다.</p>` : '<p class="mut">1군 기록이 없습니다.</p>';
    if (p.f) h += B ? `<p><b>올해 2군</b> 타율 ${FC.avg3(p.f.H, p.f.AB)}, ${p.f.HR}홈런, 볼넷 ${p.f.BB}, 삼진 ${p.f.SO} (${p.f.PA}타석)</p>` : `<p><b>올해 2군</b> 평균자책 ${FC.era(p.f.ER, p.f.O)}, ${FC.ip(p.f.O)}이닝, 탈삼진 ${p.f.SO}, 볼넷 ${p.f.BB}</p>`;
    if (p.gl && p.gl.length) h += `<h3>최근 경기</h3><div class="sc"><table><thead><tr><th class="l">날짜</th><th class="l">상대</th>${(B ? ['타수', '안타', '홈런', '타점', '득점', '4사구', '삼진'] : ['이닝', '피안타', '실점', '자책', '볼넷', '탈삼진', '투구', '결과']).map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${p.gl.slice(-10).reverse().map(g => { const at = g[1][0] === '@', o = at ? g[1].slice(1) : g[1]; return `<tr><td class="l">${D.s(g[0])}</td><td class="l">${at ? '원정 ' : ''}${tn(o)}</td>${(B ? [g[2], g[3], g[4], g[5], g[6], g[7], g[8]] : [FC.ip(g[2]), g[3], g[4], g[5], g[6], g[7], g[8], { W: '승', L: '패', S: '세이브', H: '홀드' }[g[9]] || '']).map(x => `<td>${x}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
    return h;
  };
  U.contract = (S, p, mine) => {
    const age = S.y - p.by, FO = L.FOC[p.k], T0 = mine ? S.T[S.me] : null, act = mine && T0.act.includes(p.id), can = mine && !p.srv && !(p.dy > S.y);
    let h = `<dl class="kv"><dt>연봉</dt><dd>${FC.won(p.ct.s)}</dd><dt>계약</dt><dd>${p.ct.y > 1 ? `${S.y + p.ct.y - (S.ph === 'off' ? 0 : 1)}년까지` : p.t && p.t !== 'FA' ? '올해까지' : '없음'}</dd>${p.fr ? '' : `<dt>FA 연차(추정)</dt><dd>${Math.min(8, Math.floor(p.svc))}년</dd>`}<dt>시장 가치</dt><dd>연 ${FC.wonS(Rt.value(p, S.y))}</dd><dt>사기</dt><dd>${p.mor > 75 ? '매우 좋음' : p.mor > 58 ? '좋음' : p.mor > 42 ? '보통' : p.mor > 28 ? '불만' : '매우 나쁨'}</dd>${p.srv ? `<dt>복귀 예정</dt><dd>${D.full(p.srv)}</dd>` : ''}</dl>`;
    if (!mine) { if (p.t && p.t !== 'FA' && S.me && !M.canTrade(S, p) && M.window(S)) h += `<button class="bt p" data-a="trWant" data-v="${p.id}">${Art.i('swap')}트레이드 문의</button>`; else if (S.me && (p.t === 'FA' || !p.t) && S.pl[p.id] && S.ph !== 'off') h += `<button class="bt p" data-a="sign" data-v="${p.id}">1년 계약 제안 (${FC.wonS(M.askFree(S, p))})</button>`; return h; }
    if (can) {
      h += `<div class="cols"><label class="f c6">개인 훈련<select data-c="foc" id="pfoc">${Object.entries(FO).map(([k, v]) => `<option value="${k}" ${(T0.ind[p.id] || 'bal') === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></label>${p.fr ? '' : `<label class="f c6">트레이드<select data-c="blk" id="pblk"><option value="0">유지</option><option value="1" ${T0.block.includes(p.id) ? 'selected' : ''}>트레이드 대상에 올리기</option></select></label>`}</div><div class="row wrap g8"><button class="bt" data-a="updn" data-v="${p.id}">${act ? '2군으로 내리기' : '1군 등록'}</button>${p.fr || p.ct.y > 1 ? '' : `<button class="bt" data-a="ext" data-v="${p.id}">다년 계약 제안</button>`}${S.ph === 'off' && p.mil === 1 && age < 27 && !p.srv ? `<button class="bt" data-a="army" data-v="${p.id}">${p.wa ? '상무 지원 취소' : '상무 지원'}</button>` : ''}<button class="bt d" data-a="rel" data-v="${p.id}">방출</button></div>${p.mil === 1 && !p.fr ? '<p class="xs mut">이 선수는 게임 설정에서 군 복무가 남아 있는 것으로 봅니다. 실제와 다를 수 있습니다.</p>' : ''}`;
    }
    return h;
  };
  U.chg.foc = v => { U.S.T[U.S.me].ind[U.pt.p.id] = v; U.toast('개인 훈련을 바꿨습니다.'); };
  U.chg.blk = v => { const T0 = U.S.T[U.S.me], id = U.pt.p.id; T0.block = T0.block.filter(x => x !== id); if (+v) T0.block.push(id); };

  /* ---------- 기록지 ---------- */
  U.act.box = i => { const S = U.S, m = S.sch.find(x => x.i === +i); if (m) U.box(S, m); };
  U.lineTbl = (b, o = {}) => { const n = Math.max(9, b.a.ln.length); const r = s => `<tr><td class="l">${tn(s.t)}</td>${Array.from({ length: n }, (_, i) => `<td class="${o.now === i && ((o.top && s === b.a) || (!o.top && s === b.h)) ? 'now' : ''}">${s.ln[i] == null ? (i < b.h.ln.length || (s === b.h && o.done && i < b.a.ln.length) ? 'X' : '') : s.ln[i]}</td>`).join('')}<td class="b">${s.r}</td><td>${s.h}</td><td>${s.e}</td></tr>`; return `<div class="sb"><div class="sc"><table><thead><tr><th></th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>R</th><th>H</th><th>E</th></tr></thead><tbody>${r(b.a)}${r(b.h)}</tbody></table></div></div>`; };
  U.box = (S, m) => {
    const b = S.box[m.i], N = id => S.pl[id] ? U.pl(S.pl[id], { no: 0 }) : '-', hd = `<div class="stk"><h2>${tn(m.a)} ${m.r[0]} : ${m.r[1]} ${tn(m.h)}</h2><p class="mut">${D.full(m.d)} · ${FC.PARKS[T(m.h).park].n}${m.att ? ` · 관중 ${m.att.toLocaleString()}명` : ''}</p>`;
    if (!b) return U.modal(hd + '<p>오래된 경기라 점수만 남아 있습니다.</p></div>');
    const res = `<p class="sm">${m.w ? `승 ${N(m.w)} · 패 ${N(m.l)}${m.v ? ` · 세 ${N(m.v)}` : ''}` : '무승부'}${m.mvp ? ` · 수훈 ${N(m.mvp)}` : ''}</p>`;
    const side = s => `<h3>${U.team(s.t)}</h3><div class="sc"><table><thead><tr><th class="l">타자</th><th>타수</th><th>득점</th><th>안타</th><th>홈런</th><th>타점</th><th>4사구</th><th>삼진</th><th>도루</th></tr></thead><tbody>${s.b.map(x => `<tr><td class="l">${x[1] + 1} ${N(x[0])} <span class="mut xs">${U.pos2[x[2]] || '교체'}</span></td>${x.slice(3).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="sc"><table><thead><tr><th class="l">투수</th><th>이닝</th><th>안타</th><th>실점</th><th>자책</th><th>4사구</th><th>삼진</th><th>홈런</th><th>투구</th></tr></thead><tbody>${s.p.map(x => `<tr><td class="l">${N(x[0])} ${x[9] ? `<span class="tag">${x[9]}</span>` : ''}</td><td>${FC.ip(x[1])}</td>${x.slice(2, 9).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    const lg = b.log.map(x => `<li><span class="mut" style="width:52px">${x[0]}회${x[1] ? '초' : '말'}</span><span class="gr">${S.pl[x[2]] ? esc(S.pl[x[2]].n) : ''} ${FC.Tx.KN[x[4]] || ''}${x[5] > 1 ? ` (${x[5]}점)` : ''}</span><b class="tn">${x[6]}:${x[7]}</b></li>`).join('');
    U.modal(hd + U.lineTbl({ a: b.a, h: b.h }, { done: 1 }) + res + (lg ? `<div><h3>득점 장면</h3><ul class="li sm">${lg}</ul></div>` : '') + side(b.a) + side(b.h) + '</div>');
  };
})(typeof window !== 'undefined' ? window : globalThis);

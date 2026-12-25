/* 화면 공통: 그리기, 이동 기록, 대화상자, 단축키, 찾기, 등급표, 표, 3D 정지 그림 */
(function (root) {
  'use strict';
  const FC = root.FC, { Rt, D, L, Art, Tr, Face, esc, clamp } = FC;
  const U = FC.UI = { S: null, v: 'title', p: {}, views: {}, after: {}, act: {}, chg: {}, inp: {}, sort: {}, clean: [], mem: {}, hs: [] };
  const $ = U.$ = s => document.querySelector(s), app = () => $('#app');
  const tn = L.tn, T = id => FC.TEAMS[id] || FC.TEAMS.FA;
  /* 기기마다 다른 설정(저장 파일과 별개): 그래픽, 소리, 자막 */
  U.opt = Object.assign({ gfx: 'auto', snd: 1, vo: 1, cr: 2, cap: 1, rep: 1 }, (() => { try { return JSON.parse(root.localStorage.getItem('fc27opt') || '{}'); } catch (e) { return {}; } })());
  U.setOpt = (k, v) => { U.opt[k] = v; try { root.localStorage.setItem('fc27opt', JSON.stringify(U.opt)); } catch (e) { /* 저장이 막힌 환경 */ } };
  /* 소리 설정을 소리 엔진에 넘긴다. cr: 관중 소리 0 끄기 – 3 크게 */
  U.sndOpt = () => { const s = FC.Snd, o = U.opt; s.on = o.snd !== 0; s.vo = o.vo !== 0; s.cr = [0, .5, 1, 1.5][o.cr == null ? 2 : o.cr]; s.sync(); };

  /* ---------- 그리기와 이동 ---------- */
  U.theme = id => { const t = T(id), s = document.documentElement.style; s.setProperty('--club', t.c); s.setProperty('--clubink', t.ink); s.setProperty('--club2', t.c2); s.setProperty('--al', t.al); s.setProperty('--ad', t.ad); };
  /* 고른 탭과 정렬은 화면마다 기억해 두고, 되돌아왔을 때 그대로 보여 준다 */
  const ONCE = new Set(['title', 'match', 'pre', 'post', 'champ', 'nwm', 'nwf', 'nwp', 'frpost', 'about', 'chal', 'derby', 'dbs', 'run', 'rec']);
  U.go = (v, p, back) => {
    if (U.S && !back && !ONCE.has(U.v) && U.views[U.v] && !(U.v === v && !p)) { U.hs.push({ v: U.v, p: U.p, y: root.scrollY }); if (U.hs.length > 30) U.hs.shift(); }
    if (!ONCE.has(U.v)) U.mem[U.v] = U.p; if (v === 'title') { U.hs = []; U.mem = {}; }
    U.v = v; U.p = p || (!ONCE.has(v) && U.mem[v]) || {}; U.render(); root.scrollTo(0, back ? back.y || 0 : 0);
  };
  U.back = () => { const h = U.hs.pop(); if (h) U.go(h.v, h.p, h); else if (U.S && U.v !== 'home') U.go('home', null, { y: 0 }); };
  U.render = () => {
    const a = document.activeElement, f = a && a.dataset && a.dataset.a ? [a.dataset.a, a.dataset.v || ''] : a && a.id ? '#' + a.id : null, y = root.scrollY, k = U.v, same = U._rv === k;
    const sx = same ? [...document.querySelectorAll('#app .sc,#app .seg,#app .tabs')].map(e => e.scrollLeft) : [], rl = same && $('.rail') ? $('.rail').scrollTop : 0;
    U.clean.splice(0).forEach(x => { try { x(); } catch (e) { /* 무시 */ } });
    const V = U.views[k]; if (!V) return; app().innerHTML = V(U.S); U._rv = k;
    if (same) { document.querySelectorAll('#app .sc,#app .seg,#app .tabs').forEach((e, i) => { if (sx[i]) e.scrollLeft = sx[i]; }); if (rl) $('.rail').scrollTop = rl; }
    document.querySelectorAll('#app .tabs,#app .seg').forEach(e => { if (e.scrollWidth <= e.clientWidth + 2) return; const t = e.querySelector('[aria-selected=true],[aria-pressed=true]'); if (!t) return; const l = t.offsetLeft - e.offsetLeft; if (l < e.scrollLeft + 8 || l + t.offsetWidth > e.scrollLeft + e.clientWidth - 8) e.scrollLeft = l - (e.clientWidth - t.offsetWidth) / 2; });
    if (U.after[k]) U.after[k](U.S); root.scrollTo(0, y); if (U.S && U.achS) U.achS(U.S);
    if (f) { const e = typeof f === 'string' ? $(f) : [...document.querySelectorAll(`[data-a="${f[0]}"]`)].find(x => (x.dataset.v || '') === f[1]); if (e) e.focus({ preventScroll: true }); }
  };
  /* 알림은 열려 있는 창보다 위에 뜬다 */
  const lift = () => { const b = $('#toast'); if (b && b.showPopover && b.children.length) try { b.popover = 'manual'; if (b.matches(':popover-open')) b.hidePopover(); b.showPopover(); } catch (e) { /* 옛 브라우저 */ } };
  U.toast = x => { const b = $('#toast'), d = document.createElement('div'); d.textContent = x; b.append(d); while (b.children.length > 3) b.firstChild.remove(); lift(); setTimeout(() => d.remove(), 3200); };
  U.close = () => { const d = $('#dlg'); if (d && d.open) d.close(); };
  /* 대화상자는 하나를 돌려쓴다. 닫힘 알림은 늦게 오므로 끝맺음 함수(end)를 따로 기억해 한 번만 부른다 */
  let mEnd = null; const mFin = U.mFin = () => { const e = mEnd; mEnd = null; if (e) e(); };
  U.modal = (html, o = {}) => {
    const d = $('#dlg'); mFin(); if (d.open) d.close(); d.className = o.cls || ''; d.innerHTML = `${o.no ? '' : `<button class="cl" data-a="close" aria-label="닫기">${Art.i('x')}</button>`}${html}`;
    d.oncancel = e => { if (o.no) e.preventDefault(); }; d.onclick = e => { if (e.target === d && !o.no) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } }; d.onclose = () => { if (d.open) return; d.innerHTML = ''; mFin(); }; mEnd = o.end || null; d.showModal(); d.scrollTop = 0; lift(); return d;
  };
  U.ask = (t, b, btns) => new Promise(res => { let v = null; U.modal(`<div class="stk"><h2>${esc(t)}</h2>${b ? `<p>${b}</p>` : ''}<div class="row wrap" style="justify-content:flex-end">${btns.map((x, i) => `<button class="bt ${x[2] || ''}" data-a="_ans" data-v="${i}">${esc(x[0])}</button>`).join('')}</div></div>`, { cls: 'sm1', end: () => res(v) }); U.act._ans = i => { v = btns[i][1]; U.close(); }; });
  U.busy = async (x, fn) => { const b = document.createElement('div'); b.className = 'busy'; b.innerHTML = `<div role="status"><b></b><div class="mt"><i style="width:0"></i></div></div>`; b.querySelector('b').textContent = x; { const d = $('#dlg'); (d && d.open ? d : document.body).append(b); } const i = b.querySelector('i'), t = b.querySelector('b'); await new Promise(r => setTimeout(r, 30)); try { return await fn((p, s) => { i.style.width = Math.round(p * 100) + '%'; if (s) t.textContent = s; return new Promise(r => setTimeout(r, 0)); }); } finally { b.remove(); } };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!e.target.closest('.tb-q')) { const q = $('.fnd'); if (q) q.innerHTML = ''; } if (!b || b.disabled) return; const f = U.act[b.dataset.a]; if (f) { e.preventDefault(); f(b.dataset.v, b, e); } });
  document.addEventListener('change', e => { const b = e.target.closest('[data-c]'); if (b && U.chg[b.dataset.c]) U.chg[b.dataset.c](b.type === 'checkbox' ? b.checked : b.value, b); });
  document.addEventListener('input', e => { const b = e.target.closest('[data-i]'); if (b && U.inp[b.dataset.i]) U.inp[b.dataset.i](b.value, b); });
  /* 단축키: 스페이스 계속, / 찾기, Esc 뒤로 */
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !U.S || U.v === 'match' || $('#dlg').open || $('.busy')) return; const t = e.target, typ = /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
    if (e.key === 'Escape') { const q = $('.fnd'); if (q && q.innerHTML) { q.innerHTML = ''; return; } if (!typ && $('.sh')) U.back(); return; }
    if (typ) { if (t.dataset.i === 'find' && e.key === 'Enter') { const b = $('.fnd button'); if (b) b.click(); } return; }
    if (e.key === '/' && $('#fq')) { e.preventDefault(); $('#fq').focus(); return; }
    if (e.code === 'Space' && !t.closest('button,a,summary,[tabindex]')) { const b = $('[data-go]') || $('.nx .bt'); if (b) { e.preventDefault(); b.click(); } }
  });
  U.act.close = () => U.close();
  U.act.go = v => { U.close(); U.go(v); };
  U.act.back = () => U.back();
  U.act.tab = (v, b) => { U.p[b.dataset.k || 'tab'] = v; U.render(); };
  U.act.sort = v => { const [k, i] = v.split(':'), s = U.sort[k]; U.sort[k] = [+i, s && s[0] === +i ? -s[1] : -1]; U.redo ? U.redo() : U.render(); };

  /* ---------- 찾기 ---------- */
  U.found = q => {
    const S = U.S; q = q.trim().toLowerCase(); if (!S || !q) return []; const cl = FC.TID.filter(t => T(t).full.toLowerCase().includes(q) || T(t).city.includes(q)).slice(0, 3).map(t => ({ t })), on = p => p.t && p.t !== 'FA' && S.T[p.t] && S.T[p.t].act.includes(p.id) ? 0 : 20, w = p => (p.n.toLowerCase().startsWith(q) ? 0 : 50) + on(p) - p.ov / 10;
    return cl.concat(Object.values(S.pl).filter(p => !p.tmp && p.n.toLowerCase().includes(q)).sort((a, b) => w(a) - w(b)).slice(0, 7).map(p => ({ p }))).slice(0, 8);
  };
  const foundH = q => { const a = U.found(q); return a.map(x => x.t ? `<button data-a="tm" data-v="${x.t}">${Art.cap(x.t, 32)}<b class="gr">${T(x.t).full}</b><span class="mut sm">구단</span></button>` : `<button data-a="p" data-v="${x.p.id}">${Art.num(x.p)}<b class="gr el">${esc(x.p.n)}</b><span class="mut sm">${tn(x.p.t)} ${U.posn(x.p)}</span></button>`).join('') || (q.trim() ? '<p class="mut sm" style="padding:10px 12px">찾는 이름이 없습니다.</p>' : ''); };
  U.inp.find = (v, b) => { const e = b.parentNode.querySelector('.fnd') || $('#fnr'); if (e) e.innerHTML = foundH(v); };
  U.act.find = () => { U.modal('<div class="stk"><h2>선수·구단 찾기</h2><input type="search" id="fq2" data-i="find" placeholder="이름을 적어 주세요" autocomplete="off"><div id="fnr" class="fnd" style="position:static;width:100%;box-shadow:none;padding:0"></div></div>', { cls: 'sm1' }); $('#fq2').focus(); };

  /* ---------- 등급과 조각 ---------- */
  U.gO = o => o >= 90 ? 'S' : o >= 80 ? 'A' : o >= 70 ? 'B' : o >= 60 ? 'C' : o >= 50 ? 'D' : o >= 40 ? 'E' : 'F';
  U.gA = v => (v = Math.round(v)) >= 17 ? 'S' : v >= 15 ? 'A' : v >= 13 ? 'B' : v >= 11 ? 'C' : v >= 9 ? 'D' : v >= 7 ? 'E' : 'F';
  U.ov = (o, big) => { o = Math.round(o); const g = U.gO(o); return `<span class="ov g${g}${big ? ' lg1' : ''}" title="종합 능력"><i>${g}</i>${o}</span>`; };
  U.gl = v => { const g = U.gA(v); return `<i class="gl1 g${g}">${g}</i>`; };
  U.at = v => `<b class="${Rt.grade(v)}">${Math.round(v)}</b>`;
  U.seg = (k, cur, list, act = 'tab') => `<div class="seg" role="group">${list.map(([v, n]) => `<button data-a="${act}" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${n}</button>`).join('')}</div>`;
  U.tabs = (k, cur, list) => `<div class="tabs" role="tablist">${list.map(([v, n]) => `<button role="tab" data-a="tab" data-k="${k}" data-v="${v}" aria-selected="${cur === v}">${n}</button>`).join('')}</div>`;
  U.face = (p, s = 38, o) => Face.html(p, 'h', Object.assign({ w: s, h: s }, o));
  U.posn = p => p.k === 'P' ? { SP: '선발', RP: '구원', CP: '마무리' }[p.ps[0]] || '투수' : FC.POS[p.ps[0]];
  U.pos2 = { C: '포', '1B': '1루', '2B': '2루', '3B': '3루', SS: '유격', LF: '좌익', CF: '중견', RF: '우익', DH: '지명', SP: '선발', RP: '구원', CP: '마무리' };
  U.fn = p => p.fn || p.n; /* 메이저리그 선수는 온 이름 */
  U.badge = (S, p) => { const o = []; if (p.srv) o.push('<span class="tag">군 복무</span>'); else if (p.dy > S.y) o.push('<span class="tag">입단 예정</span>'); if (p.inj) o.push(`<span class="tag r1" title="${esc(p.inj.n)}">부상 ${D.s(p.inj.to)}</span>`); if (p.fr === 1) o.push('<span class="tag">외국인</span>'); if (p.fr === 2) o.push('<span class="tag">아시아</span>'); return o.join(' '); };
  U.pl = (p, o = {}) => p ? `<button class="pl" data-a="p" data-v="${p.id}">${o.f ? U.face(p, o.f) : o.no === 0 ? '' : Art.num(p)}${o.s ? `<span><span class="nmx">${esc(p.n)}</span><small class="onm">${o.s}</small></span>` : `<span class="nmx">${esc(p.n)}</span>`}</button>` : '<span class="mut">-</span>';
  U.team = (id, full) => { const t = T(id); return `<span class="row g8" style="display:inline-flex"><i style="width:10px;height:18px;border-radius:2px;background:${t.c};box-shadow:inset 0 3px 0 var(--yl)"></i>${full ? t.full : t.n}</span>`; };
  U.cond = p => { const c = p.cond || 0; return c > 1.1 ? '<span class="cd good" title="컨디션 최상">▲</span>' : c > .4 ? '<span class="cd good" title="컨디션 좋음">△</span>' : c < -1.1 ? '<span class="cd bad" title="컨디션 나쁨">▼</span>' : c < -.4 ? '<span class="cd warn" title="컨디션 처짐">▽</span>' : '<span class="cd mut" title="컨디션 보통">–</span>'; };
  U.condT = p => { const c = p.cond || 0; return c > 1.1 ? '최상' : c > .4 ? '좋음' : c < -1.1 ? '나쁨' : c < -.4 ? '처짐' : '보통'; };
  U.morT = p => p.mor > 75 ? '매우 좋음' : p.mor > 58 ? '좋음' : p.mor > 42 ? '보통' : p.mor > 28 ? '불만' : '매우 나쁨';
  U.fat = p => { const f = clamp(Math.round(p.fat || 0), 0, 100), c = f > 62 ? 'var(--bad)' : f > 34 ? 'var(--star)' : 'var(--good)'; return `<span class="mt" role="img" aria-label="피로 ${f}" title="피로 ${f}" style="display:inline-block;width:46px;vertical-align:middle"><i style="width:${Math.max(4, f)}%;background:${c}"></i></span>`; };
  U.meter = (v, c) => `<div class="mt"><i style="width:${clamp(v, 0, 100)}%${c ? `;background:${c}` : ''}"></i></div>`;
  U.line = p => { const s = p.s; if (!s) return ''; if (p.k === 'B') return s.PA ? `${FC.avg3(s.H, s.AB)} · ${s.HR}홈런 · ${s.RBI}타점` : '출장 없음'; return s.O || s.BF ? `${s.W}승 ${s.L}패${s.SV ? ` ${s.SV}세` : ''}${s.HD ? ` ${s.HD}홀` : ''} · ${FC.era(s.ER, s.O)}` : '등판 없음'; };
  U.f10 = f => `<span class="row g4" style="display:inline-flex" role="img" aria-label="최근 ${f.filter(x => x > 0).length}승 ${f.filter(x => x < 0).length}패">${f.map(x => `<i style="width:9px;height:18px;border-radius:2px;background:${x > 0 ? 'var(--good)' : x < 0 ? 'var(--bad)' : 'var(--mut)'};opacity:${x ? 1 : .5}"></i>`).join('')}</span>`;
  U.sk = n => n > 0 ? `${n}연승` : n < 0 ? `${-n}연패` : '-';
  U.hand = p => `${p.th === 'L' ? '좌투' : ['우투', '우투(사이드암)', '우투(언더핸드)'][p.ang || 0]}${p.bt === 'S' ? '양타' : p.bt === 'L' ? '좌타' : '우타'}`;
  /* 특수능력 표시. 다른 구단 선수는 충분히 알 때만 보인다 */
  U.qc = x => `<span class="qc${x.l === 2 ? ' g' : x.l < 0 ? ' d' : ''}" data-tip="${esc(x.d)}" tabindex="0">${x.l === 2 ? '★ ' : ''}${esc(x.n)}</span>`;
  U.trs = (S, p, n) => { if (FC.Dp && S && !FC.Dp.seesTr(S, p)) return ''; const a = Tr.list(p), s = a.slice(0, n || 99); return s.map(U.qc).join('') + (a.length > s.length ? `<span class="qc x">+${a.length - s.length}</span>` : ''); };
  /* 정렬되는 표. cols: [이름, 셀, 정렬값, 클래스, 설명]. o.row: 줄을 눌렀을 때 넘길 값 */
  U.mgr = S => /감독$/.test(S.nm) ? S.nm : `${S.nm} 감독`;
  U.tbl = (key, cols, rows, o = {}) => {
    const s = U.sort[key] || o.def; let r = rows.slice(); if (s && cols[s[0]] && cols[s[0]][2]) { const f = cols[s[0]][2]; r.sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * s[1]; }); }
    const n = r.length; if (o.max && n > o.max) r = r.slice(0, o.max);
    return `<div class="sc"><table><thead><tr>${cols.map((c, i) => `<th class="${c[3] || ''}" ${s && s[0] === i ? `aria-sort="${s[1] < 0 ? 'descending' : 'ascending'}"` : ''}${c[4] ? ` data-tip="${esc(c[4])}"` : ''}>${c[2] ? `<button data-a="sort" data-v="${key}:${i}">${c[0]}${s && s[0] === i ? (s[1] < 0 ? ' ↓' : ' ↑') : ''}</button>` : c[0]}</th>`).join('')}</tr></thead><tbody>${r.map((x, i) => `<tr class="hv ${o.cls ? o.cls(x) : ''}" ${o.row ? `data-a="${o.act || 'row'}" data-v="${o.row(x)}" style="cursor:pointer"` : ''}>${cols.map(c => `<td class="${c[3] || ''}">${c[1](x, i)}</td>`).join('')}</tr>`).join('') || `<tr><td class="l mut" colspan="${cols.length}">${o.empty || '해당하는 선수가 없습니다.'}</td></tr>`}</tbody></table></div>${o.max && n > o.max ? `<p class="xs mut" style="padding-top:8px">상위 ${o.max}명까지 보여 줍니다(전체 ${n}명).</p>` : ''}`;
  };
  U.bcols = S => [['경기', p => p.s.G, p => p.s.G, 'hm'], ['타석', p => p.s.PA, p => p.s.PA, 'hm'], ['타율', p => FC.avg3(p.s.H, p.s.AB), p => L.rate.AVG(p.s)], ['안타', p => p.s.H, p => p.s.H, 'hm'], ['2루타', p => p.s.D, p => p.s.D, 'hm'], ['홈런', p => p.s.HR, p => p.s.HR], ['타점', p => p.s.RBI, p => p.s.RBI], ['득점', p => p.s.R, p => p.s.R, 'hm'], ['도루', p => p.s.SB, p => p.s.SB, 'hm'], ['볼넷', p => p.s.BB, p => p.s.BB, 'hm'], ['삼진', p => p.s.SO, p => p.s.SO, 'hm'], ['출루율', p => FC.f3(L.rate.OBP(p.s)), p => L.rate.OBP(p.s), 'hm'], ['장타율', p => FC.f3(L.rate.SLG(p.s)), p => L.rate.SLG(p.s), 'hm'], ['OPS', p => FC.f3(L.rate.OPS(p.s)), p => L.rate.OPS(p.s)], ['WAR', p => L.war(S, p).toFixed(1), p => L.war(S, p)]];
  U.pcols = S => [['등판', p => p.s.G, p => p.s.G, 'hm'], ['선발', p => p.s.GS, p => p.s.GS, 'hm'], ['승', p => p.s.W, p => p.s.W], ['패', p => p.s.L, p => p.s.L, 'hm'], ['세', p => p.s.SV, p => p.s.SV], ['홀', p => p.s.HD, p => p.s.HD, 'hm'], ['이닝', p => FC.ip(p.s.O), p => p.s.O], ['평균<wbr>자책', p => FC.era(p.s.ER, p.s.O), p => p.s.O ? -L.rate.ERA(p.s) : -999], ['탈삼진', p => p.s.SO, p => p.s.SO], ['볼넷', p => p.s.BB, p => p.s.BB, 'hm'], ['피홈런', p => p.s.HR, p => p.s.HR, 'hm'], ['WHIP', p => p.s.O ? L.rate.WHIP(p.s).toFixed(2) : '-', p => p.s.O ? -L.rate.WHIP(p.s) : -99, 'hm'], ['QS', p => p.s.QS, p => p.s.QS, 'hm'], ['WAR', p => L.war(S, p).toFixed(1), p => L.war(S, p)]];
  /* 세부 지표 표 */
  const P1 = v => (v * 100).toFixed(1) + '%', F2 = v => v.toFixed(2), AD = U.AD = { B: [['WRC', v => v], ['wOBA', FC.f3], ['ISO', FC.f3], ['BABIP', FC.f3], ['BP', P1], ['KP', P1]], P: [['ERAP', v => v], ['FIP', F2], ['K9', F2], ['B9', F2], ['H9', F2], ['BABIP', FC.f3], ['KP', P1], ['BP', P1]] };
  U.lowAdv = (k, x) => ['FIP', 'B9', 'H9', 'WHIP'].includes(x) || (k === 'B' && x === 'KP') || (k === 'P' && (x === 'BP' || x === 'BABIP'));
  U.acols = (S, k) => { const mem = new Map(), g = p => { if (!mem.has(p.id)) mem.set(p.id, L.adv(S, p)); return mem.get(p.id); }; return [k === 'B' ? ['타석', p => p.s.PA, p => p.s.PA] : ['이닝', p => FC.ip(p.s.O), p => p.s.O]].concat(AD[k].map(([x, f]) => [L.ADVN[x][0], p => { const a = g(p); return a ? f(a[x]) : '-'; }, p => { const a = g(p); return a ? (U.lowAdv(k, x) ? -a[x] : a[x]) : -999; }, '', L.ADVN[x][1]]), [['WAR', p => L.war(S, p).toFixed(1), p => L.war(S, p)]]); };

  /* ---------- 3D 정지 그림 ---------- */
  /* 경기 날짜로 낮·저녁·밤을 정한다. 경기 화면(ui-match)과 같은 규칙이라 구장을 한 번만 만든다 */
  U.tod = m => { const h = D.wd(m.d), mo = D.m(m.d); return m.k === 3 || h === 0 || (h === 6 && mo < 6) ? 'day' : mo >= 5 && mo <= 8 ? 'dusk' : 'night'; };
  U.crowd = m => m.k === 1 || m.k === 2 ? 1 : m.k === 3 ? .12 : m.k === 9 ? .9 : .78;
  const VW = U.VW = { gate: { p: [0, -11, 4.6], t: [0, 70, 11.5], h: 20, w: 40, s: 60 }, high: { p: [-30, -34, 24], t: [6, 40, 4], h: 24, w: 44, s: 60 }, top: { p: [0, -40, 98], t: [0, 45, 0], h: 56, w: 74, s: 62 } };
  U.blank = { ln: [[], []], inn: 0, r: ['', ''], hh: ['', ''], e: ['', ''], bb: ['', ''] }; /* 빈 전광판 */
  const SM = new Map(), sq = []; let sb = false;
  const run = () => { if (sb || !sq.length) return; sb = true; setTimeout(() => { const q = sq.shift(); try { if (!SM.has(q.k)) { const st = FC.G3.stage(); if (!st.el) { const r = st.still(Object.assign({ board: U.blank }, q.o), q.v, q.w, q.h); if (r) { SM.set(q.k, r); if (SM.size > 7) SM.delete(SM.keys().next().value); } } } } catch (e) { U.no3 = 1; } sb = false; q.f(SM.get(q.k) || null); if (!FC.G3.parkOk) SM.delete(q.k); /* 관중이 오기 전의 그림은 간직하지 않는다 */ run(); }, 40); };
  /* o: {park, home, away, time, crowd}, v: 보기 이름. 결과 {c, at} 또는 null */
  U.still = (o, v, w = 1200, h = 620) => new Promise(f => { const k = [o.park, o.home, o.away, o.time, o.crowd, v, w, h].join('|'); if (SM.has(k)) return f(SM.get(k)); if (!U.use3 || !U.use3() || U.no3) return f(null); sq.push({ k, o: Object.assign({}, o, { park: FC.PARKS[o.park] }), v: VW[v], w, h, f }); run(); });
  U.sceneOf = m => ({ park: T(m.h).park, home: m.h, away: m.a, time: U.tod(m), crowd: U.crowd(m) });
  /* 그림칸에 정지 그림을 채운다. 3D 를 못 쓰면 평면 구장을 그린다 */
  U.bg = async (sel, o, v, w, h) => { const c = $(sel); if (!c) return null; const r = await U.still(o, v, w, h); if (!c.isConnected) return null; if (r) { c.width = r.c.width; c.height = r.c.height; c.getContext('2d').drawImage(r.c, 0, 0); c.classList.add('ok'); return r; } const b = document.createElement('div'); b.style.cssText = 'position:absolute;inset:0'; b.className = 'flat'; const k = document.createElement('canvas'); k.style.cssText = 'width:100%;height:100%'; b.append(k); c.after(b); const f = new FC.Field(k, { home: o.home, away: o.away, park: FC.PARKS[o.park], night: o.time === 'night', names: false, crowd: o.crowd, cy: .56, board: ' ' }); f.set({ def: null, on: [], top: true }); /* 얼굴 앞에 만화 같은 작은 선수를 세우지 않는다 */ U.clean.push(() => f.stop()); return null; };

  /* ---------- 기록지 ---------- */
  U.act.box = i => { const S = U.S, m = S.sch.find(x => x.i === +i); if (m) U.box(S, m); };
  U.lineTbl = (b, o = {}) => { const n = Math.max(o.len || 9, b.a.ln.length); const r = s => `<tr><td class="l">${tn(s.t)}</td>${Array.from({ length: n }, (_, i) => `<td class="${o.now === i && ((o.top && s === b.a) || (!o.top && s === b.h)) ? 'now' : ''}">${s.ln[i] == null ? (i < b.h.ln.length || (s === b.h && o.done && i < b.a.ln.length) ? 'X' : '') : s.ln[i]}</td>`).join('')}<td class="b">${s.r}</td><td>${s.h}</td><td>${s.e}</td></tr>`; return `<div class="sb"><div class="sc"><table><thead><tr><th></th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>R</th><th>H</th><th>E</th></tr></thead><tbody>${r(b.a)}${r(b.h)}</tbody></table></div></div>`; };
  U.boxT = (S, s) => { const N = id => S.pl[id] ? U.pl(S.pl[id], { no: 0 }) : '-'; return `<div class="sc"><table><thead><tr><th class="l">타자</th><th>타수</th><th>득점</th><th>안타</th><th>홈런</th><th>타점</th><th>4사구</th><th>삼진</th><th>도루</th></tr></thead><tbody>${s.b.map(x => `<tr><td class="l">${x[1] + 1} ${N(x[0])} <span class="mut xs">${U.pos2[x[2]] || '교체'}</span></td>${x.slice(3).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="sc"><table><thead><tr><th class="l">투수</th><th>이닝</th><th>안타</th><th>실점</th><th>자책</th><th>4사구</th><th>삼진</th><th>홈런</th><th>투구</th></tr></thead><tbody>${s.p.map(x => `<tr><td class="l">${N(x[0])} ${x[9] ? `<span class="tag">${x[9]}</span>` : ''}</td><td>${FC.ip(x[1])}</td>${x.slice(2, 9).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; };
  U.logT = (S, b) => b.log.map(x => `<li><span class="mut" style="width:52px">${x[0]}회${x[1] ? '초' : '말'}</span><span class="gr">${S.pl[x[2]] ? esc(S.pl[x[2]].n) : ''} ${FC.Tx.KN[x[4]] || ''}${x[5] > 1 ? ` (${x[5]}점)` : ''}</span><b class="tn">${x[6]}:${x[7]}</b></li>`).join('');
  U.box = (S, m) => {
    const b = S.box[m.i], N = id => S.pl[id] ? U.pl(S.pl[id], { no: 0 }) : '-', hd = `<div class="stk"><h2 style="font-size:30px">${tn(m.a)} ${m.r[0]} : ${m.r[1]} ${tn(m.h)}</h2><p class="mut">${D.full(m.d)} · ${FC.PARKS[T(m.h).park].n}${m.att ? ` · 관중 ${m.att.toLocaleString()}명` : ''}</p>`;
    if (!b) return U.modal(hd + '<p>오래된 경기라 점수만 남아 있습니다.</p></div>');
    const res = `<p class="sm">${m.w ? `승 ${N(m.w)} · 패 ${N(m.l)}${m.v ? ` · 세 ${N(m.v)}` : ''}` : '무승부'}${m.mvp ? ` · 수훈 ${N(m.mvp)}` : ''}</p>`, lg = U.logT(S, b);
    U.modal(hd + U.lineTbl({ a: b.a, h: b.h }, { done: 1, len: b.l }) + res + (lg ? `<div><h3>득점 장면</h3><ul class="li sm">${lg}</ul></div>` : '') + [b.a, b.h].map(s => `<h3>${U.team(s.t)}</h3>${U.boxT(S, s)}`).join('') + '</div>');
  };
})(typeof window !== 'undefined' ? window : globalThis);

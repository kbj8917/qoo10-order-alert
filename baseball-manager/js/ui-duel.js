/* 직접 치고 던지는 화면. 선수 모드의 내 타석, 직접 경기, 명장면 도전, 감독의 직접 개입이 함께 쓴다.
   그리는 일은 G3.Duel(3D)이나 FC.Duel2(2D)가 하고, 여기서는 입력과 진행을 맡는다 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { AB, D, L, Tx, Snd, Art, Face, esc, clamp, lerp } = FC, A = U.act, $ = U.$, tn = L.tn;
  const LAG = 12, now = () => performance.now(), T_ = id => FC.TEAMS[id] || FC.TEAMS.FA;

  /* 조작 설정. 선수 모드는 저장 데이터에, 나머지는 이 기기에 남긴다 */
  const blank = () => ({ cfg: { hit: 0, pit: 0, lv: 0, md: 'n', only: 0 }, ms: {}, tr: 0, sw: [], zr: [], shop: null });
  const Q = U.dq = G => { if (G && G.hero) return G.S.ply; const q = U.opt.dq; return q && q.cfg && q.sw && q.zr ? q : (U.opt.dq = blank()); };
  const keepQ = G => { if (!G || !G.hero) U.setOpt('dq', Q(G)); };
  const mine = G => G.side ? G.g[G.side] : null, dir = G => !!(G.dir || G.dn);
  const iB = G => !!G.g.batter && (G.hero ? G.g.batter.id === G.hero : dir(G) && mine(G) === G.g.bat), iP = G => !!G.g.pitcher && (G.hero ? G.g.pitcher.id === G.hero : dir(G) && mine(G) === G.g.fld);

  /* ---------- 언제 내가 나서는가 ---------- */
  const key = g => g.lev() >= 1.5 || !!g.bs[1] || !!g.bs[2];
  U.heroUp = G => {
    const g = G.g, q = Q(G); if (!q || g.over || g.out >= 3) return false; if (G.stl) return true;
    if (iB(G)) return !!(G.dn || G.ch) || q.cfg.hit !== 2; if (iP(G)) return !!(G.dn || G.ch) || q.cfg.pit === 0 || (q.cfg.pit === 1 && key(g));
    return !!chance(G);
  };
  /* 도루를 시도할 만한 자리에 있는가 */
  const chance = G => { const g = G.g, h = G.hero, p = h && G.S.pl[h], i = h ? g.bs.findIndex(u => u && u.id === h) : -1; if (i < 0 || i > 1 || g.bs[i + 1] || p.a.stl < (i ? 13 : 9) || G.S.ply.cfg.hit === 2 || Math.abs(g.h.r - g.a.r) > 6) return null; const k = `${g.inn}${g.top}${i}`; return G.stA === k ? null : k; };
  U.heroHold = async G => {
    const k = chance(G); if (!k) return; G.stA = k; const i = G.g.bs.findIndex(u => u && u.id === G.hero); G.stP = FC.Adv.steal(G.g, i);
    if (G.f && G.f.is3) { G.f.busy = false; G.f.sync(); G.f.ready(0); const v = G.f.vLead(i + 1); G.f.st.cut(Object.assign({}, v, { h: v.h * 1.12, w: v.w * 1.12 })); G.f.st.go(v, 5); } const v = await new Promise(res => { G.wait = { why: '', steal: 1, res }; U.paint(G); }); if (v === 'go') G.stl = 1; else if (Q(G).cfg.only && !G.skip) rearm(G);
  };
  const rearm = G => { G.skip = { k: 'hero', inn: G.g.inn, top: G.g.top, n: 1 }; };
  A.dst = v => { const G = U.G, w = G.wait; if (!w || !w.steal) return; G.wait = null; w.res(v); U.ctl(G); };
  U.heroPlay = G => { G.stA = ''; if (Q(G).cfg.only) rearm(G); };
  U.heroAfter = G => { const q = Q(G); if (G.du1) { if (G.hero) q.dd = G.S.day; else keepQ(G); G.du1 = 0; G.sc = [G.g.a.r, G.g.h.r]; } if (q.cfg.only && !G.skip && !G.g.over) rearm(G); };
  U.heroAbort = G => { const H = G.du; if (!H) return; H.abort = 1; if (H.V) H.V.ab = true; if (H.res) H.res(null); if (H.wk) H.wk(); };

  /* ---------- 조작부 ---------- */
  const seg = (a, cur, l) => `<div class="seg" role="group">${l.map(([v, n]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${n}</button>`).join('')}</div>`;
  const GUESS = [['fb', '빠른 공'], ['br', '변화구'], ['zn', '존에 오면'], ['take', '지켜보기']], MDN = { n: '보통', p: '크게', c: '짧게' };
  U.heroCtl = G => {
    const q = Q(G), H = G.du, w = G.wait;
    if (w && w.steal) { const i = G.g.bs.findIndex(u => u && u.id === G.hero); return `<div class="dk-h"><p class="dk-n" role="status">${i + 1}루에 있습니다. 도루 성공 확률은 ${Math.round((G.stP || .6) * 100)}% 정도입니다.</p><div class="dk-g g2"><button class="bt p" data-a="dst" data-v="go">${Art.i('bolt', 20)}도루 시도</button><button class="bt" data-a="dst" data-v="no">자리 지키기</button></div></div>`; }
    if (!H) return null; if (H.ph === 'card') return '';
    if (H.bat) { const g = G.g, st = !G.hero && !H.s.seq.length && !H.bunt && g.out < 3 && [1, 0].find(i => g.bs[i] && !g.bs[i + 1]), fast = st != null && st !== false && mine(G).pl[g.bs[st].id].a.spd >= 9; return `<div class="dk-h">${q.cfg.hit === 1 ? `<div class="dk-g g4" role="group" aria-label="노릴 공">${GUESS.map(([k, n]) => `<button class="bt ${H.ph === 'guess' ? 'p' : ''}" data-a="dgs" data-v="${k}" ${H.ph === 'guess' ? '' : 'disabled'}>${n}</button>`).join('')}</div>` : '<button class="sw b" data-d="sw">스윙</button>'}<div class="dk"><div class="dk-v" role="group" aria-label="스윙 크기">${Object.entries(MDN).map(([k, n]) => `<button data-a="dmd" data-v="${k}" aria-pressed="${q.cfg.md === k}">${n}</button>`).join('')}</div>${H.canB ? '<button class="db" data-a="dbn">번트</button>' : ''}${fast ? '<button class="db" data-a="dsb">도루</button>' : ''}<button class="db" data-a="drest">자동</button></div></div>`; }
    const R = Object.entries(H.s.p.rep).sort((a, b) => b[1][0] - a[1][0]);
    return `<div class="dk-h pit${G.f && G.f.is3 ? ' px' : ''}"><div class="dk-p" role="group" aria-label="구종">${R.map(([c, x]) => `<button class="pc3" data-a="dpt" data-v="${c}" aria-pressed="${H.c === c}"><b><i style="background:${FC.PITCH[c].c}"></i>${FC.PITCH[c].n}</b><span>${Math.round(x[1])}km/h</span><em>위력 ${Math.round(x[2])}</em></button>`).join('')}</div><div class="dk-r"><button class="sw" data-d="th">${H.ph === 'mtr' ? '지금 놓기' : '던지기'}</button><div class="dk">${!G.g.bs[0] ? '<button class="db" data-a="dibb">고의4구</button>' : ''}<button class="db" data-a="drest">자동</button></div></div>${G.f && G.f.is3 ? '<div class="dk-x" id="dpad"></div>' : ''}</div>`;
  };
  U.duCfg = (S, G) => { const h = S && S.hero && S.ply, q = h ? S.ply.cfg : Q(G).cfg, P = h && S.pl[S.hero].k === 'P', row = (t, h, d) => `<div class="stk g8"><b>${t}</b>${h}${d ? `<p class="sm mut">${d}</p>` : ''}</div>`; return `${row('난이도', U.seg('lv', String(q.lv), [['0', '쉬움'], ['1', '보통'], ['2', '어려움']], 'dcfg'), '쉬움은 위치를 자동으로 맞춰 줍니다. 어려움은 공이 빠르고 신호 원이 나오지 않습니다.')}${P || !h ? row('투구', U.seg('pit', String(q.pit), [['0', '모두 직접'], ['1', '위기만'], ['2', '자동']], 'dcfg')) : ''}${!P ? row('타격', U.seg('hit', String(q.hit), [['0', '직접 스윙'], ['1', '노림수'], ['2', '자동']], 'dcfg'), '노림수는 노릴 공만 고르면 알아서 스윙합니다.') : ''}`; };
  A.dcfg = (v, b) => { const G = U.v === 'match' ? U.G : null, q = G ? Q(G) : U.S && U.S.ply ? U.S.ply : Q(null); q.cfg[b.dataset.k] = +v; keepQ(G); if (G && G.du && G.du.V) { reach(G.du); ctl(G.du); } for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); };
  U.chg.donly = v => { const G = U.G; Q(G).cfg.only = v ? 1 : 0; keepQ(G); if (v && G && !G.du && !G.skip) { rearm(G); if (G.wait) A.mgo(); } };
  const ctl = H => { U.ctl(H.G); pad(H); };
  /* 투구 조준판은 조작부가 비워 둔 칸에 맞춰 그린다 */
  const pad = H => { const V = H.V, e = $('#dpad'), s = $('#mst'); if (!V || !V.is3 || H.bat || !e || !s) return; const r = e.getBoundingClientRect(), b = s.getBoundingClientRect(); V.pb = r.width > 40 ? { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height } : null; };
  /* 결과 글과 타이밍 자: 화면 가운데를 가리지 않게 점수판 아래에 붙여 한 칸으로 보인다 */
  const say = (a, b, c, tg) => { const e = $('#dq'), m = $('#msb'), u = m && m.offsetWidth; if (!e) return; e.className = `dq${u ? ' u' : ''}${a ? ' on' : ''}`; if (a && u) { e.style.left = m.offsetLeft + 'px'; e.style.top = m.offsetTop + m.offsetHeight + 4 + 'px'; e.style.width = u + 'px'; } if (a) e.innerHTML = `<b class="${c || ''}">${a}</b>${b ? `<span>${b}</span>` : ''}${tg ? `<div class="tg" role="img" aria-label="${tg.t}"><i></i><u style="left:${clamp(50 + tg.v * 38, 3, 97)}%"></u></div><div class="tg-l">${tg.t}</div>` : ''}`; };
  const tip = x => { const e = $('#dt'); if (e) { e.textContent = x || ''; e.className = x ? 'dtp on' : 'dtp'; } };
  const rest = (H, ms) => new Promise(r => { if (H.abort) return r(); const f = () => { clearTimeout(t); H.wk = null; r(); }, t = setTimeout(f, ms); H.wk = f; });
  const ask = (H, ph) => new Promise(r => { if (H.abort) return r(null); H.ph = ph; H.res = v => { H.res = null; r(v); }; ctl(H); });
  A.dmd = v => { Q(U.G).cfg.md = v; const H = U.G.du; if (H) { reach(H); ctl(H); } };
  A.dgs = v => { const H = U.G.du; if (H && H.ph === 'guess' && H.res) H.res(v); };
  /* 타석 처음에 도루를 건다. 타석을 물리고 도루부터 진행한다 */
  A.dsb = () => { const H = U.G.du; if (!H || H.s.seq.length) return; H.again = 'steal'; U.heroAbort(U.G); };
  A.drest = () => { const H = U.G.du; if (H) { H.auto = 1; U.heroAbort(U.G); } };
  A.dbn = () => { const H = U.G.du; if (!H || H.live || H.bunt) return; H.bunt = 1; H.V.bunt = true; H.V.draw(); U.toast('다음 공에 번트를 댑니다.'); if (H.ph === 'guess' && H.res) H.res('bunt'); };
  A.dgo = v => { const H = U.G.du; if (H && H.res) H.res(v || 'go'); };
  A.dpt = v => { const H = U.G.du; if (H && H.ph === 'aim') { H.c = v; ctl(H); } };
  A.dibb = () => { const H = U.G.du; if (H && H.res) H.res('ibb'); };
  A.dhelp = () => { const H = U.G.du, b = !H || H.bat; U.modal(`<div class="stk"><h2>${b ? '타격 방법' : '투구 방법'}</h2>${b ? '<p>노란 원이 줄어들어 흰 원과 겹치는 순간에 화면을 누르면 스윙합니다. 누른 자리로 방망이가 나갑니다.</p><p>난이도가 보통 이상이면 공이 들어오는 위치에도 조준 원을 맞춰야 합니다. 볼이라고 생각하면 아무것도 누르지 마세요.</p><p>스윙이 끝나면 점수판 아래에 타이밍이 표시됩니다. 가운데 초록색에 가까울수록 정타입니다.</p><p>키보드에서는 방향키로 조준하고 스페이스로 스윙합니다. 설정에서 노림수를 고르면 노릴 공만 정하고 스윙은 자동으로 합니다.</p>' : '<p>구종을 고르고 오른쪽 조준판에서 던질 곳을 누른 다음 던지기를 누르세요. 투수가 발을 내디딜 때 줄어드는 원이 검은 원과 겹칩니다. 그 순간 한 번 더 누르면 노린 곳에 정확히 들어갑니다.</p><p>빨리 누르면 공이 뜨고 늦으면 낮게 갑니다. 조준판의 붉은 칸은 타자가 강한 코스, 푸른 칸은 약한 코스입니다.</p><p>같은 공을 같은 곳에 계속 던지면 타자가 적응합니다. 빠른 공과 느린 공을 섞어 보세요.</p>'}</div>`, { cls: 'sm1' }); };

  /* ---------- 화면 열고 닫기 ---------- */
  U.heroTurn = async G => {
    if (!U.heroUp(G)) return null;
    const g = G.g, S = G.S, q = Q(G), bat = iB(G), pit = iP(G); if (!bat && !pit) return null; if (bat && (g.ord || {}).def === 'ibb') return null;
    const box = $('#mov'), st = $('#mst'), mx = $('#mx'); if (!box) return null; const s = AB.begin(g), sign = bat && (g.ord || {}).off === 'bunt'; if (g.ord) g.ord.off = null;
    const D3 = G.f && G.f.is3 && FC.G3.Duel, H = G.du = { G, V: null, s, bat, ph: 'card', canB: bat && g.bases && g.out < 2, sign: sign && !!G.hero }; G.du1 = 1; let z = null, un = null; const fast = !G.hero && (G.ch || q.ms['tut3' + (bat ? 'B' : 'P')]);
    if (G.f && U.wear) { if (bat && D3) U.wear(G.f, g.bat.id); else G.f.hue = null; }
    if (fast) { U.ctl(G); await quick(H); if (U.G !== G) return null; if (sign) H.sg = 1; }
    G.hand = 1; U.mLower(G); st.classList.add('hand'); mx.classList.add('hand');
    box.innerHTML = `${D3 ? '' : '<div class="du"><canvas id="dc"></canvas></div>'}<div id="dq" class="dq" role="status" aria-live="polite"></div><div id="dt" class="dtp"></div><p class="sr" id="dhow">${bat ? '타석. 방향키로 조준하고 스페이스로 스윙합니다.' : '투구. 방향키로 던질 곳을 정하고 스페이스로 던집니다.'}</p>`;
    try {
      const v0 = fast ? (H.sg ? 'bunt' : 'go') : await card(H); if (!H.abort) {
        if (D3) H.V = new FC.G3.Duel(G.f, { bat, hot: s.hot }); else { const P = s.p, B = s.b; H.V = new FC.Duel2($('#dc'), { bat, home: g.h.id, away: g.a.id, park: g.park, night: G.tod !== 'day', crowd: G.crowd }); H.V.set({ p: { th: P.th, ang: P.ang || 0, no: P.no, t: g.fld.id }, b: { side: s.side, no: B.no, n: B.n, t: g.bat.id }, top: g.top }); }
        un = bind(H, st); z = bat ? await batPA(H, v0) : await pitPA(H);
      }
    } catch (e) { z = null; if (root.console) console.error(e); }
    if (un) un(); if (H.V) H.V.stop(); G.du = null; G.hand = 0; if (U.G !== G) return null; const b2 = $('#mov'), s2 = $('#mst'), m2 = $('#mx'); if (b2) { const k = H.xl && $('#dq'); b2.innerHTML = ''; if (k) { b2.append(k); setTimeout(() => k.remove(), 1100); } } if (s2) s2.classList.remove('hand'); const fly = z && G.f && G.f.is3 && (s.seq[s.seq.length - 1] || {}).r === 'X'; if (m2) { m2.classList.remove('hand', 'card'); m2.classList.toggle('ply', !!fly); if (fly && G.rest) G.rest(); } if (!fly) U.ctl(G);
    if (H.again && !z) { if (G.f && G.f.is3) G.f.busy = false; return { again: H.again }; }
    if (!z) { z = AB.rest(s); if (G.f && G.f.is3) G.f.busy = false; H.cut = 1; } if (z.np == null) z.np = s.seq.length; H.V = null; return { z, seq: s.seq, skip: H.cut, pf: H.pf, bat };
  };
  /* 직접 경기: 타석마다 타자만 짧게 비추고 바로 시작한다. 누르면 넘어간다 */
  async function quick(H) {
    const { G } = H, f = G.f, x = $('#mst'), go = e => { if (e.type === 'keydown' && e.key !== ' ' && e.key !== 'Enter') return; if (H.wk) { if (e.type === 'keydown') e.preventDefault(); H.wk(); } };
    U.mLower(G, 'bat'); if (G.up2) { U.say(G, G.up2, 2); G.up2 = null; } if (f && f.is3) { f.st.sp = f.st.slow = f.st.hur = 1; f.busy = false; f.sync(); f.card(1.6, 'bat'); }
    x.addEventListener('pointerdown', go); document.addEventListener('keydown', go); await rest(H, f && f.is3 ? 1250 : 700); x.removeEventListener('pointerdown', go); document.removeEventListener('keydown', go);
  }
  function bind(H, st) {
    const V = H.V, pos = e => V.at(e.clientX, e.clientY), stp = e => e.timeStamp > 1e12 ? now() : e.timeStamp || now();
    const set = p => { H.pt = { x: p.x, y: p.y }; if (H.bat) { if (V.aim) { V.aim.x = p.x; V.aim.y = p.y; } } else if (H.ph === 'aim') { V.aim = Object.assign(V.aim || {}, H.pt); V.draw(); } };
    const mv = e => { if (H.ph === 'card' || (e.target.closest && e.target.closest('button'))) return; if (e.pointerType === 'mouse' ? H.bat || e.buttons : e.buttons) { const p = pos(e); if (H.bat || p.in) set(p); } };
    const dn = e => { if (H.ph === 'card' || e.button > 0 || (e.target.closest && e.target.closest('button'))) return; e.preventDefault(); const p = pos(e), t = stp(e), tc = e.pointerType === 'touch'; if (H.bat) { set(p); press(H, t, tc); } else if (H.ph === 'aim') { if (p.in) set(p); } else press(H, t, tc); };
    const kd = e => { const dl = $('#dlg'); if ((dl && dl.open) || H.ph === 'card') return; const k = e.key, m = { ArrowLeft: [H.bat || !V.is3 ? -.17 : .17, 0], ArrowRight: [H.bat || !V.is3 ? .17 : -.17, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15] }[k]; if (m) { e.preventDefault(); const a = H.pt || { x: 0, y: H.bat ? 0 : -.3 }; set({ x: clamp(a.x + m[0], -1.7, 1.7), y: clamp(a.y + m[1], -1.6, 1.6) }); } else if (k === ' ' || k === 'Enter') { const a = document.activeElement; if (a && a.closest && a.closest('button') && !a.dataset.d) return; e.preventDefault(); if (e.repeat) return; if (!H.bat && H.ph === 'aim') { if (H.res) H.res('throw'); } else press(H, stp(e), false, 1); } else if (!H.bat && /^[1-9]$/.test(k)) { const b = document.querySelectorAll('.pc3')[+k - 1]; if (b) b.click(); } };
    const bt = e => { const b = e.target.closest && e.target.closest('[data-d]'); if (!b) return; e.preventDefault(); if (b.dataset.d === 'sw') press(H, stp(e), e.pointerType === 'touch', 1); else if (H.ph === 'aim') { if (H.res) H.res('throw'); } else press(H, stp(e), e.pointerType === 'touch'); };
    st.addEventListener('pointermove', mv); st.addEventListener('pointerdown', dn); document.addEventListener('keydown', kd); document.addEventListener('pointerdown', bt); const rz = () => pad(H); root.addEventListener('resize', rz);
    return () => { root.removeEventListener('resize', rz); st.removeEventListener('pointermove', mv); st.removeEventListener('pointerdown', dn); document.removeEventListener('keydown', kd); document.removeEventListener('pointerdown', bt); };
  }
  const lvl = H => Q(H.G).cfg.lv, winOf = H => AB.win(H.s, { md: Q(H.G).cfg.md, lv: lvl(H), touch: H.touch });
  /* 조준 원. 쉬움에서는 위치를 자동으로 맞춘다 */
  const reach = H => { if (!H.bat || !H.V) return; const q = Q(H.G).cfg, V = H.V; if (q.hit === 1 || q.lv === 0) { V.aim = null; return; } V.aim = Object.assign(V.aim || H.pt || { x: 0, y: 0 }, { r: winOf(H).R, c: { n: '#FFFFFF', p: '#FF9C73', c: '#9BE3B0' }[q.md] }); };
  const press = (H, t, touch, btn) => { if (touch) H.touch = 1; const f = H.live; if (!f || f.hit) return; f.hit = { t: t - (touch ? 34 : LAG), touch, at: btn && lvl(H) ? H.pt || { x: 0, y: 0 } : H.pt }; f.on(f.hit); };

  /* ---------- 타석 시작 전 ---------- */
  const OUT = n => n ? `${n}사` : '무사', ON = b => { const a = ['1', '2', '3'].filter((_, i) => b[i]); return a.length === 3 ? '만루' : a.length ? a.join('·') + '루' : '주자 없음'; };
  const today = (z, b) => b ? `${z.AB}타수 ${z.H}안타${z.HR ? ` ${z.HR}홈런` : ''}${z.SO ? ` ${z.SO}삼진` : ''}` : `${FC.ip(z.O)}이닝 ${z.R}실점 ${z.SO}탈삼진`;
  U.hotSvg = (h, w = 74, m) => `<svg width="${w}" height="${Math.round(w * 1.14)}" viewBox="0 0 74 84" role="img" aria-label="강한 코스는 붉은색, 약한 코스는 푸른색">${h.map((v, i) => { const k = clamp(Math.abs(v), 0, 1); return `<rect x="${1 + (m ? 2 - i % 3 : i % 3) * 24}" y="${1 + Math.floor(i / 3) * 27.4}" width="24" height="27.4" fill="${v > 0 ? '#E23E34' : '#286ED6'}" fill-opacity="${k < .12 ? 0 : .12 + k * .6}" stroke="#141A17" stroke-opacity=".25"/>`; }).join('')}<rect x="1" y="1" width="72" height="82" fill="none" stroke="#141A17" stroke-width="2"/></svg>`;
  async function card(H) {
    const { G, s, bat } = H, g = G.g, q = Q(G), e = document.createElement('div'), first = !q.ms['tut3' + (bat ? 'B' : 'P')], f = G.f, P = s.p, B = s.b;
    const was = G.sc || [0, 0], got = [[g.a, 0], [g.h, 1]].filter(([x, i]) => x.r > was[i]).map(([x, i]) => `${FC.josa(tn(x.id), '이/가')} ${x.r - was[i]}점`);
    const sit = `<p class="dcd-s"><b>${g.inn}회${g.top ? '초' : '말'} ${OUT(g.out)} ${ON(g.bs)}</b><span>${tn(g.a.id)} ${g.a.r} : ${g.h.r} ${tn(g.h.id)}</span></p>${G.hero && got.length ? `<p class="sm mut">${G.sc ? '지난 내 차례 뒤로' : '지금까지'} ${got.join(', ')}을 냈습니다.</p>` : ''}`;
    const x = bat ? P : B, sd = bat ? g.fld : g.bat, me = today(g.bat.bat[B.id] || FC.zb(), 1);
    if (f && f.is3) { f.busy = true; f.hid++; f.sync(); f.busy = true; f.ready(0); const v = bat ? f.vPit() : f.vBat(0); f.st.sp = f.st.slow = f.st.hur = 1; f.st.cut(Object.assign({}, v, { h: v.h * 1.4 })); f.st.go(Object.assign({}, v, { h: v.h * 1.22 }), 6, u => u); }
    const top = `<div class="dcd-h${f && f.is3 ? ' n' : ''}" style="--c:${T_(sd.id).c}">${f && f.is3 ? '' : Face.html(x, 'b', { w: 84, h: 102, t: sd.id, away: sd === g.a })}<div><h2>${esc(x.n)}</h2><p>${bat ? `${P.th === 'L' ? '좌완' : '우완'}${['', ' 사이드암', ' 언더핸드'][P.ang || 0]} 투수` : `${g.bat.idx + 1}번 타자 · ${s.side === 'L' ? '좌타' : '우타'}`}</p><p class="mut">${U.season(G.S, x)}</p><p>오늘 ${today((bat ? g.fld.pit[P.id] : g.bat.bat[B.id]) || (bat ? FC.zp() : FC.zb()), !bat)}</p>${U.onQ(g, B, P, bat ? 'bat' : 'pit', 3, G.hero ? '나' : '우리')}${U.onQ(g, B, P, bat ? 'pit' : 'bat', 2, '상대')}</div>${U.ov(x.ov)}</div>`;
    const mid = bat ? `<ul class="dcd-r">${Object.entries(P.rep).sort((a, b) => b[1][0] - a[1][0]).slice(0, 5).map(([c, r]) => `<li><span><i style="background:${FC.PITCH[c].c}"></i>${FC.PITCH[c].n}</span><u><b style="width:${clamp(r[0], 4, 100)}%"></b></u><em>${Math.round(r[0])}%</em><strong>${Math.round(r[1])}<small>km/h</small></strong></li>`).join('')}</ul>` : `<div class="dcd-z">${U.hotSvg(s.hot, 74, G.f && G.f.is3)}<div><p><i style="background:#E23E34"></i>강한 코스</p><p><i style="background:#286ED6"></i>약한 코스</p><div class="lt-g">${[['정확', B.a.con], ['장타', B.a.pow], ['선구', B.a.eye]].map(([n, v]) => `<div><span>${n}</span><i><u style="width:${clamp(v, 1, 20) * 5}%"></u></i></div>`).join('')}</div></div></div>`;
    e.className = 'dcd'; e.innerHTML = `${sit}${top}${mid}${H.sign ? '<p class="b warn">벤치에서 번트 사인이 나왔습니다.</p>' : first ? `<p class="sm">${bat ? '노란 원이 줄어들어 흰 원과 겹칠 때 화면을 누르면 스윙합니다.' : '구종과 던질 곳을 고르고 던지기를 누르세요. 줄어드는 원이 검은 원과 겹칠 때 한 번 더 누르면 정확히 들어갑니다.'}</p>` : bat && G.hero ? `<p class="sm mut">나는 오늘 ${me}</p>` : ''}<div class="row g8"><button class="bt ib2" data-a="dhelp" aria-label="${bat ? '타격' : '투구'} 방법">${Art.i('q')}</button>${H.sign ? '<button class="bt" data-a="dgo" data-v="swing">강공</button><button class="bt p gr" data-a="dgo" data-v="bunt" id="dgo">번트 대기</button>' : `<button class="bt" data-a="drest">자동으로</button><button class="bt p gr" data-a="dgo" id="dgo">${bat ? '타석 시작' : '승부 시작'}</button>`}</div>`;
    if (G.up2) { Snd.say(G.up2); G.up2 = null; } { const x = $('#mx'); if (x) x.classList.add('card'); } $('#mov').append(e); const p = ask(H, 'card'), b = $('#dgo'); if (b) b.focus({ preventScroll: true }); const v = await p; e.remove(); { const x = $('#mx'); if (x) x.classList.remove('card'); } q.ms['tut3' + (bat ? 'B' : 'P')] = 1; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); return v;
  }

  /* ---------- 공 하나 ---------- */
  const SPD = [1.28, 1, .76], LEAD = .085;
  const flyT = (p, lv) => 1010 * 140 / p.v * SPD[lv];
  /* 공이 날아오는 동안. 결과 r 은 'S'|'F'|'X'|'B'|'L'|'H'. o.user: 직접 치기, o.r: 미리 정해진 결과 */
  async function fly(H, p, o) {
    const V = H.V, q = Q(H.G), lv = o.lv == null ? 1 : o.lv, T = flyT(p, lv), ld = V.is3 ? LEAD * 1000 : 0, Tp = T - ld; let r = null, z = null, tS = null, u0 = 0, tc = null, uc = 1, done = null, fb = null;
    V.fb = null; V.con = false; V.throw(p, T);
    const settle = x => { r = x; if (r === 'X') z = o.z || AB.push(H.s, p, r); };
    const swing = (ms, dt, yc) => { tS = Math.max(0, ms); u0 = Math.min(V.endU, tS / T); if (r !== 'S') { tc = tS + ld + (V.is3 ? 0 : 62); uc = clamp(1 - yc / 16.7, .9, 1.06); } V.swing(p, o.md || q.cfg.md, Math.max(.04, (ld - clamp(V.ms(now()) - tS, 0, 40)) / 1000)); if (r === 'S') Snd.whiff(); };
    const F = H.live = { on: h => {
      if (!o.user || r) return; const ms = V.ms(h.t), dt = ms - Tp, w = AB.win(H.s, { md: q.cfg.md, lv, touch: h.touch }), d = lv === 0 || !h.at ? .12 + FC.R.f(0, .22) : Math.hypot(h.at.x - p.x, (h.at.y - p.y) * 1.2);
      if (ms < T * .16) return void (F.hit = null); /* 손을 떠나자마자 누른 것은 없던 일로 */ fb = { dt, dl: d, w: w.W, R: w.R, at: lv ? h.at : null }; settle(p.hbp ? 'S' : AB.swing(H.s, p, { dt, dl: d, md: q.cfg.md, lv, touch: h.touch })); V.hitAt = r === 'S' && lv ? h.at || p : p; swing(ms, dt, clamp(-dt / 60, -1, 1) * .45);
    } };
    if (o.r) { if ('SFX'.includes(o.r)) { settle(o.r); V.hitAt = p; } else r = o.r; }
    const pre = o.r && 'SFX'.includes(o.r) ? Tp + (o.r === 'S' ? FC.R.f(-34, 40) : 0) : null, h0 = [.30, .46, 2][lv]; let held = 0;
    await V.loop(ms => {
      if (H.abort) return true; if (pre != null && tS == null && ms >= pre) { if (H.bunt) { tS = ms; u0 = tS / T; tc = o.r === 'S' ? null : T; uc = 1; } else swing(pre, 0, 0); }
      if (tS == null && !held && !H.bunt && ms > T - 45 && (o.r || ms > Tp + 125)) { held = 1; V.pass(p); }
      const u = tc != null ? lerp(u0, uc, clamp((ms - tS) / Math.max(1, tc - tS), 0, 1)) : ms / T; V.pos(Math.min(u, V.endU));
      if (o.user && ms / T > h0 && tS == null && ms < Tp + 90) { const k = clamp((ms / Tp - h0) / (1 - h0), 0, 1.12), r0 = .30; V.rg = { x: p.x, y: p.y, r: Math.max(.03, lerp(1.35, r0, k)), r0 }; } else if (o.user) V.rg = null;
      if (tc != null && ms >= tc) { done = 1; return true; }
      if (tS == null && o.user && ms < Tp + 125) return false; return u >= V.endU;
    });
    H.live = null; V.rg = null; if (H.abort) return { r: r || 'B', z };
    if (done) { const g = r === 'X' ? (p.pf ? .95 : clamp(.5 + (p.q || 0) * .4, .2, .84)) : .2; V.contact(p, r, g); if (r === 'X' && V.is3) H.G.nb = 1; if (r === 'X') Snd.rally(); Snd.bat(r === 'X' ? (p.q || 0) * .7 + .25 : -.6, r === 'X' && z && z.dist && FC.evOf ? FC.evOf(z, H.s.b.id).v : 0); if (r === 'X') { if (fb && p.pf) { H.pf = 1; Snd.perfect(); } await V.out(z); } else await V.foul(); }
    else { if (r == null) r = AB.take(p); if (r === 'H') { V.hbp(); await rest(H, 500); } else { V.grab(p); Snd.mitt(p.v); } }
    return { r, z, fb };
  }
  const track = (a, v) => { a.push(v ? 1 : 0); if (a.length > 60) a.shift(); }, mean = a => FC.sum(a) / a.length;
  const nameP = p => `${FC.PITCH[p.c].n} ${p.v}km/h`;
  const RT = { B: ['볼', 'g'], L: ['스트라이크', 'y'], S: ['헛스윙', 'y'], F: ['파울', 'y'], H: ['몸에 맞는 공', 'g'], X: ['타격', ''] };
  const step = (H, p, r) => { const { G, s, V } = H; if (r !== 'X' || !V.is3) V.marks.push({ x: clamp(p.x, -2.3, 2.3), y: clamp(p.y, -1.75, 1.9), r }); G.seq = s.seq; G.v.b = Math.min(3, s.B); G.v.s = Math.min(2, s.S); G.v.np = s.np0 + s.seq.length; if (s.S >= 3) G.v.out = Math.min(3, G.v.out + 1); if (r !== 'X' && 'LS'.includes(r)) V.ump(s.S >= 3); if ('LSB'.includes(r)) Snd.call({ r, s: s.S, b: s.B }); if (r === 'F') Snd.sigh2(); if (r !== 'X') { const x = FC.Cast.show(r === 'F' ? 'foul' : 'call', { L: s.side === 'L' }, { r, b: s.B, s: s.S, c: p.c, v: p.v, x: p.x, y: p.y }); if (x && (x[2] >= 0 || Math.random() < .7)) Snd.say(x); } U.paintC(G); V.draw(); };

  /* ---------- 타격 ---------- */
  const TT = v => v < -1 ? '너무 빨랐습니다' : v < -.32 ? '조금 빨랐습니다' : v > 1 ? '너무 늦었습니다' : v > .32 ? '조금 늦었습니다' : '타이밍이 정확했습니다';
  const back = (H, p, f) => { if (!f.fb) return null; const { dt, w, dl, R, at } = f.fb, v = dt / w; if (at) H.V.fb = { at, p, r: R }; const far = lvl(H) > 0 && dl / R > .55 && Math.abs(v) < .62; return { v, t: far ? (at && at.y - p.y > .25 ? '공보다 높게 휘둘렀습니다' : at && at.y - p.y < -.25 ? '공보다 낮게 휘둘렀습니다' : '공에서 옆으로 벗어났습니다') : TT(v) }; };
  const odds = s => { const r = new FC.Rng(77), n = 160; let f = 0; for (let i = 0; i < n; i++) if (AB.fb(Tx.pickPitch(s.p, s.B, s.S, r))) f++; return Math.round(f / n * 100); };
  async function batPA(H, v0) {
    const { G, s, V } = H, q = Q(G), an = q.shop && q.shop.an === G.S.y; if (H.sg) { H.bunt = 1; V.bunt = true; } if (H.sign && v0 === 'bunt') { H.bunt = 1; V.bunt = true; q.tr = clamp(q.tr + .4, 0, 100); } else if (H.sign && v0 === 'swing') q.tr = clamp(q.tr - .8, 0, 100);
    H.ph = 'live'; reach(H); ctl(H); say(''); await rest(H, 420);
    while (!H.abort) {
      let gs = null; if (an) { const f = odds(s); tip(`전력 분석: 빠른 공 ${f}%, 변화구 ${100 - f}%`); }
      if (q.cfg.hit === 1 && !H.bunt) { gs = await ask(H, 'guess'); if (H.abort) break; if (gs === 'sw' || gs === 'bunt') gs = null; H.ph = 'live'; ctl(H); }
      const adj = q.sw.length >= 14 ? clamp((.46 - mean(q.sw)) * .9, -.12, .28) : 0, p = AB.pitch(s, adj); let f; V.fb = null; say('');
      if (!await V.windup({ wait: FC.R.f(.28, .8) }) || H.abort) break; reach(H);
      if (H.bunt) {
        const ok = AB.inz(p) || FC.R.p(.35), bz = G.g.bunt(s.b, !G.g.bases), ko = bz.k === 'K', two = s.S === 2; f = await fly(H, p, { r: p.hbp ? 'H' : !ok ? 'B' : ko ? 'F' : 'X', z: bz, lv: q.cfg.lv }); if (H.abort) break;
        if (f.r === 'X') { s.seq.push({ c: p.c, v: p.v, x: FC.r2(p.x), y: FC.r2(p.y), r: 'X', b: s.B, s: s.S }); bz.np = s.seq.length; G.seq = s.seq; U.paintC(G); return bz; }
        if (f.r === 'F' && two) { AB.push(s, p, 'F'); bz.np = s.seq.length; s.S = 3; step(H, p, 'F'); say('번트 파울', '쓰리번트 아웃', 'y'); await rest(H, 900); return bz; } }
      else if (gs) f = await fly(H, p, { r: AB.guess(s, p, { t: gs, md: q.cfg.md }), lv: q.cfg.lv });
      else f = await fly(H, p, { user: 1, lv: q.cfg.lv });
      if (H.abort) break; const r = f.r, z = r === 'X' ? f.z : AB.push(s, p, r), tg = back(H, p, f); track(q.sw, 'SFX'.includes(r)); if (r !== 'X') step(H, p, r); else { G.seq = s.seq; U.paintC(G); }
      { const w = r === 'X' && !H.bunt && (H.pf ? ['정타!', 'g'] : (p.q || 0) >= .3 ? ['잘 맞았습니다', 'g'] : tg ? ['빗맞았습니다', ''] : null) || RT[r]; say(w[0], nameP(p), w[1], tg); } if (z) { H.xl = r === 'X' && tg; await rest(H, r === 'X' ? V.hold || (H.pf ? 260 : 60) : 900); return z; }
      if (H.bunt && s.S === 2) { H.bunt = 0; V.bunt = false; } await rest(H, tg ? 1150 : 820);
    }
    return null;
  }

  /* ---------- 투구 ---------- */
  const MT = .95, FT = .32, MW = [430, 310, 225];
  async function pitPA(H) {
    const { G, s, V } = H, q = Q(G), an = q.shop && q.shop.an === G.S.y; q.zr = q.zr || []; if (H.abort) return null;
    H.c = Object.entries(s.p.rep).sort((a, b) => b[1][0] - a[1][0])[0][0]; const cold = s.hot.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0])[0][1]; V.aim = { x: (cold % 3 - 1) * .66, y: (1 - Math.floor(cold / 3)) * .66, r: AB.spread(s), c: '#F4D23E' }; H.pt = { x: V.aim.x, y: V.aim.y };
    while (!H.abort) {
      if (an) { const k = AB.CT[s.B + '' + s.S]; tip(`전력 분석: 이 카운트의 스윙 비율 ${Math.round(k[1] * 100)}%`); }
      V.aim.r = AB.spread(s); V.aim.dash = 0; V.draw(); const v = await ask(H, 'aim'); if (H.abort || !v) break; if (v === 'ibb') return { k: 'IBB', np: 0 };
      /* 투구 동작이 이어지는 동안 놓는 순간을 맞춘다 */
      const lv = q.cfg.lv, r0 = Math.max(.16, V.aim.r * .42), X = { x: V.aim.x, y: V.aim.y }; let err = null, ideal = 0; say(''); H.ph = 'mtr'; ctl(H); V.fb = null;
      const go = new Promise(res => { V.windup({ wait: V.is3 && G.g.bases ? .5 : .16, on: rel => { ideal = rel - FT; } }).then(res); }), st0 = now(); let base = null; H.live = { on: h => { if (base == null) { H.live && (H.live.hit = null); return; } err = clamp((V.ms(h.t) - base - ideal * 1000) / MW[lv], -1, 1); Snd.tick(1 - Math.abs(err)); V.rg = null; } };
      void st0; const ring = V.is3 ? V.loop(ms => { if (!ideal) return H.abort; if (base == null) base = ms; const t = (ms - base) / 1000, u = t / ideal; if (err == null && t > ideal + FT) { err = clamp(FT * 1000 / MW[lv], 0, 1); return true; } if (err == null) V.rg = { x: X.x, y: X.y, r: u <= 1 ? lerp(1.5, r0, u) : Math.max(.03, r0 * (1 - (u - 1) * 1.6)), r0 }; return H.abort || err != null; }) : null;
      if (!V.is3) { base = 0; ideal = .92 - FT + .16; H.live.on = h => { err = clamp((V.ms(h.t) - ideal * 1000) / MW[lv], -1, 1); V.rg = null; }; const tk = setInterval(() => { if (err != null || V.dead) return clearInterval(tk); const t = V.ms(now()) / 1000, u = t / ideal; V.rg = { x: X.x, y: X.y, r: u <= 1 ? lerp(1.5, r0, u) : Math.max(.03, r0 * (1 - (u - 1) * 1.6)), r0, c: '#fff' }; }, 16); go.then(() => clearInterval(tk)); }
      const ok = await go; if (ring) await ring; H.live = null; V.rg = null; if (!ok || H.abort) break; if (err == null) err = clamp(FT * 1000 / MW[lv], 0, 1);
      H.ph = 'live'; ctl(H); s.zr = q.zr.length >= 14 ? mean(q.zr) : null; const p = AB.release(s, { c: H.c, x: X.x, y: X.y, err }); V.aim.dash = 1; track(q.zr, AB.inz(p));
      const r = AB.batAI(s, p), f = await fly(H, p, { r, lv: 0, md: s.b.a.pow > 13 ? 'p' : 'n' }); V.aim.dash = 0; if (H.abort) break; const z = r === 'X' ? f.z : AB.push(s, p, r); step(H, p, r);
      const t = err < -.5 ? '너무 빨리 놓았습니다' : err < -.16 ? '조금 빨리 놓았습니다' : err > .5 ? '너무 늦게 놓았습니다' : err > .16 ? '조금 늦게 놓았습니다' : '정확하게 놓았습니다'; say(RT[r][0], nameP(p), RT[r][1], { v: err * 1.2, t }); if (z) { await rest(H, r === 'X' ? V.hold || 60 : 900); return z; } await rest(H, 760);
    }
    return null;
  }
})(typeof window !== 'undefined' ? window : globalThis);

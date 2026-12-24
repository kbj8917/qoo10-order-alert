/* 선수 모드 경기: 내 타석과 투구를 직접 하는 화면. 경기 중계(ui-match.js)가 부르는 함수들 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { AB, D, L, Tx, Snd, Art, esc, clamp, lerp, josa } = FC, C = FC.Cr, A = U.act, $ = U.$, tn = L.tn;
  const LAG = 12, now = () => performance.now();

  /* ---------- 언제 내가 나서는가 ---------- */
  const key = g => g.lev() >= 1.5 || !!g.bs[1] || !!g.bs[2];
  U.heroUp = G => {
    const g = G.g, q = G.S.ply, h = G.hero; if (!q || g.over || g.out >= 3) return false; if (G.stl) return true;
    if (g.batter && g.batter.id === h) return q.cfg.hit !== 2; if (g.pitcher && g.pitcher.id === h) return q.cfg.pit === 0 || (q.cfg.pit === 1 && key(g));
    return !!chance(G);
  };
  /* 도루를 시도할 만한 자리에 있는가 */
  const chance = G => { const g = G.g, h = G.hero, p = G.S.pl[h], i = g.bs.findIndex(u => u && u.id === h); if (i < 0 || i > 1 || g.bs[i + 1] || p.a.stl < (i ? 13 : 9) || G.S.ply.cfg.hit === 2 || Math.abs(g.h.r - g.a.r) > 6) return null; const k = `${g.inn}${g.top}${i}`; return G.stA === k ? null : k; };
  U.heroHold = async G => { const k = chance(G); if (!k) return; G.stA = k; const v = await new Promise(res => { G.wait = { why: '', steal: 1, res }; U.paint(G); }); if (v === 'go') G.stl = 1; else if (G.S.ply.cfg.only && !G.skip) rearm(G); };
  const rearm = G => { G.skip = { k: 'hero', inn: G.g.inn, top: G.g.top, n: 1 }; };
  A.dst = v => { const G = U.G, w = G.wait; if (!w || !w.steal) return; G.wait = null; w.res(v); U.ctl(G); };
  U.heroPlay = G => { G.stA = ''; if (G.S.ply.cfg.only) rearm(G); };
  U.heroAfter = G => { const q = G.S.ply; if (G.du1) { q.dd = G.S.day; G.du1 = 0; G.sc = [G.g.a.r, G.g.h.r]; } if (q.cfg.only && !G.skip && !G.g.over) rearm(G); };
  U.heroAbort = G => { const H = G.du; if (!H) return; H.abort = 1; if (H.res) H.res(null); if (H.wk) H.wk(); };

  /* ---------- 조작부 ---------- */
  const seg = (a, cur, l) => `<div class="seg" role="group">${l.map(([v, n]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${n}</button>`).join('')}</div>`;
  const GUESS = [['fb', '빠른 공'], ['br', '변화구'], ['zn', '존에 오면'], ['take', '지켜보기']];
  U.heroCtl = G => {
    const q = G.S.ply, H = G.du, w = G.wait;
    if (w && w.steal) { const g = G.g, i = g.bs.findIndex(u => u && u.id === G.hero); return `<div class="stk g8"><p class="b" role="status">${i + 1}루에 나갔습니다. ${i + 2}루가 비어 있습니다.</p><div class="ctl"><button class="bt p" style="min-height:50px" data-a="dst" data-v="go">${Art.i('bolt', 18)}도루 시도</button><button class="bt" style="min-height:50px" data-a="dst" data-v="no">자리 지키기</button></div></div>`; }
    if (H && H.ph !== 'card') {
      if (H.bat) return `<div class="stk g8">${q.cfg.hit === 1 ? `<div class="ctl" role="group" aria-label="노릴 공">${GUESS.map(([k, n]) => `<button class="bt ${H.ph === 'guess' ? 'p' : ''}" style="min-height:50px" data-a="dgs" data-v="${k}" ${H.ph === 'guess' ? '' : 'disabled'}>${n}</button>`).join('')}</div>` : `<button class="bt p big" id="dsw" data-d="sw" style="width:100%">스윙</button>`}${seg('dmd', q.cfg.md, Object.entries(AB.MD).map(([k, x]) => [k, x[0]]))}<div class="ctl">${H.canB ? '<button class="bt" data-a="dbn">번트</button>' : ''}<button class="bt" data-a="dhm">${q.cfg.hit === 1 ? '직접 치기로' : '노림수로'}</button><button class="bt" data-a="drest">이 타석 자동</button></div></div>`;
      const s = H.s, R = Object.entries(s.p.rep).sort((a, b) => b[1][0] - a[1][0]);
      return `<div class="stk g8"><div class="ctl pt" role="group" aria-label="구종">${R.map(([c, x]) => `<button class="bt" data-a="dpt" data-v="${c}" aria-pressed="${H.c === c}"><span><i style="background:${FC.PITCH[c].c}"></i>${FC.PITCH[c].n}</span><small>${Math.round(x[1])}km</small></button>`).join('')}</div><button class="bt p big" data-d="th" style="width:100%">${H.ph === 'mtr' ? '지금 놓기' : '던지기'}</button><div class="ctl">${!G.g.bs[0] ? '<button class="bt" data-a="dibb">고의4구</button>' : ''}<button class="bt" data-a="drest">이 타자 자동</button></div></div>`;
    }
    return `<div class="stk g8">${w && w.why ? `<p class="b" role="status">${esc(w.why)}</p>` : ''}<div class="ctl"><button class="bt p" style="flex:2 1 150px;min-height:50px" data-a="mgo">${w ? `${Art.i('play', 18)}진행` : `${Art.i('pause', 18)}잠깐 멈춤`}</button><button class="bt" data-a="mspd" aria-label="속도 바꾸기">${G.sp}배속</button><button class="bt" data-a="mskip">${Art.i('ff', 18)}건너뛰기</button></div><label class="row g8 sm"><input type="checkbox" data-c="donly" ${q.cfg.only ? 'checked' : ''}>내 차례만 보기</label></div>`;
  };
  U.chg.donly = v => { const G = U.G; U.S.ply.cfg.only = v ? 1 : 0; if (v && G && !G.du && !G.skip) { rearm(G); if (G.wait) A.mgo(); } };
  const ctl = H => U.ctl(H.G), say = (a, b, c) => { const e = $('#dq'); if (e) e.innerHTML = a ? `<b class="${c || ''}">${a}</b>${b ? `<span>${b}</span>` : ''}` : ''; }, tip = x => { const e = $('#dt'); if (e) e.textContent = x || ''; };
  const rest = (H, ms) => new Promise(r => { if (H.abort) return r(); const f = () => { clearTimeout(t); H.wk = null; r(); }, t = setTimeout(f, ms); H.wk = f; });
  const ask = (H, ph) => new Promise(r => { if (H.abort) return r(null); H.ph = ph; H.res = v => { H.res = null; r(v); }; ctl(H); });
  A.dmd = v => { U.S.ply.cfg.md = v; const H = U.G.du; if (H) { reach(H); ctl(H); } };
  A.dgs = v => { const H = U.G.du; if (H && H.ph === 'guess' && H.res) H.res(v); };
  A.dhm = () => { const q = U.S.ply, H = U.G.du; q.cfg.hit = q.cfg.hit === 1 ? 0 : 1; if (!H) return; if (H.ph === 'guess' && H.res) H.res('sw'); H.D.aim = null; reach(H); ctl(H); U.toast(q.cfg.hit ? '노릴 공을 고르면 알아서 스윙합니다.' : '타이밍을 맞춰 직접 스윙합니다.'); };
  A.drest = () => { const H = U.G.du; if (H) { H.auto = 1; U.heroAbort(U.G); } };
  A.dbn = () => { const H = U.G.du; if (!H || H.live || H.bunt) return; H.bunt = 1; H.D.bunt = true; H.D.draw(); U.toast('다음 공에 번트를 댑니다.'); if (H.ph === 'guess' && H.res) H.res('bunt'); };
  A.dgo = v => { const H = U.G.du; if (H && H.res) H.res(v || 'go'); };
  A.dpt = v => { const H = U.G.du; if (H && H.ph === 'aim') { H.c = v; ctl(H); } };
  A.dibb = () => { const H = U.G.du; if (H && H.res) H.res('ibb'); };
  A.dhelp = () => { const H = U.G.du, b = !H || H.bat; U.modal(`<div class="stk"><h2>${b ? '타격 방법' : '투구 방법'}</h2>${b ? '<p>공이 홈플레이트에 닿는 순간 화면을 누르면 스윙합니다. 노란 원이 줄어들어 안쪽 작은 원과 겹치는 때가 맞는 순간입니다.</p><p>난이도가 보통 이상이면 공이 올 위치도 맞혀야 합니다. 누른 자리로 방망이가 나갑니다. 볼이라고 생각하면 아무것도 누르지 마세요.</p><p>키보드에서는 방향키로 조준하고 스페이스로 스윙합니다. 노림수를 쓰면 노릴 공만 고르고 스윙은 자동으로 합니다.</p>' : '<p>구종을 고르고 던질 곳을 누른 다음 던지기를 누르세요. 줄어드는 원이 노란 원과 겹치는 순간 한 번 더 누르면 원하는 곳에 정확히 들어갑니다.</p><p>빨리 누르면 공이 뜨고 늦으면 낮게 갑니다. 같은 공을 같은 곳에 계속 던지면 타자가 적응합니다. 빠른 공과 느린 공을 섞고 모서리를 노려 보세요.</p>'}</div>`, { cls: 'sm1' }); };

  /* ---------- 화면 열고 닫기 ---------- */
  U.heroTurn = async G => {
    if (!U.heroUp(G)) return null;
    const g = G.g, S = G.S, q = S.ply, bat = g.batter.id === G.hero, pit = g.pitcher.id === G.hero; if (!bat && !pit) return null; if (bat && (g.ord || {}).def === 'ibb') return null;
    const box = $('#mov'), st = $('.stage'); if (!box) return null; const s = AB.begin(g), sign = bat && (g.ord || {}).off === 'bunt'; if (g.ord) g.ord.off = null;
    st.classList.add('duel'); box.innerHTML = `<div class="du"><canvas id="dc" tabindex="0" role="application" aria-label="${bat ? '타석. 방향키로 조준하고 스페이스로 스윙합니다.' : '투구. 방향키로 던질 곳을 정하고 스페이스로 던집니다.'}"></canvas><div id="dq" role="status" aria-live="polite"></div><div id="dt"></div></div>`;
    const h = D.wd(G.m.d), Du = new FC.Duel($('#dc'), { home: g.h.id, away: g.a.id, park: g.park, night: G.m.k !== 3 && !(h === 0 || (h === 6 && D.m(G.m.d) < 6)), crowd: G.m.k === 3 ? .16 : .85 }), H = G.du = { G, D: Du, s, bat, ph: 'card', canB: bat && g.bases && g.out < 2, sign };
    G.du1 = 1; const P = s.p, B = s.b; Du.set({ p: { th: P.th, ang: P.ang || 0, no: P.no, t: g.fld.id }, b: { side: s.side, no: B.no, n: B.n, t: g.bat.id }, top: g.top });
    const un = bind(H); let z = null;
    try { z = bat ? await batPA(H) : await pitPA(H); } catch (e) { z = null; if (root.console) console.error(e); }
    un(); Du.stop(); G.du = null; if (U.G !== G) return null; const b2 = $('#mov'); if (b2) b2.innerHTML = ''; const s2 = $('.stage'); if (s2) s2.classList.remove('duel');
    if (!z) z = AB.rest(s); if (z.np == null) z.np = s.seq.length; return { z, seq: s.seq };
  };
  function bind(H) {
    const D = H.D, cv = D.cv, pos = e => { const r = cv.getBoundingClientRect(); return D.at(e.clientX - r.left, e.clientY - r.top); };
    const mv = e => { if (H.ph === 'card') return; if (e.pointerType === 'mouse' || e.buttons) { H.pt = pos(e); if (H.bat) aim(H, H.pt); } };
    const dn = e => { if (H.ph === 'card' || e.button > 0) return; e.preventDefault(); const p = H.pt = pos(e), t = e.timeStamp > 1e12 ? now() : e.timeStamp || now(); if (H.bat) { aim(H, p); press(H, t, e.pointerType === 'touch'); } else if (H.ph === 'aim') { D.aim = Object.assign(D.aim || {}, p); D.draw(); } else press(H, t, e.pointerType === 'touch'); };
    const kd = e => { if ($('dialog[open]') || H.ph === 'card') return; const k = e.key, m = { ArrowLeft: [-.17, 0], ArrowRight: [.17, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15] }[k]; if (m) { e.preventDefault(); const a = H.pt || { x: 0, y: 0 }; H.pt = { x: clamp(a.x + m[0], -1.7, 1.7), y: clamp(a.y + m[1], -1.6, 1.6) }; if (H.bat) aim(H, H.pt); else if (H.ph === 'aim') { D.aim = Object.assign(D.aim || {}, H.pt); D.draw(); } } else if (k === ' ' || k === 'Enter') { const a = document.activeElement; if (a && a !== cv && a.closest && a.closest('#mct') && !a.dataset.d) return; e.preventDefault(); if (e.repeat) return; if (!H.bat && H.ph === 'aim') { if (H.res) H.res('throw'); } else press(H, e.timeStamp || now(), false, 1); } };
    const bt = e => { const b = e.target.closest && e.target.closest('[data-d]'); if (!b) return; e.preventDefault(); if (b.dataset.d === 'sw') press(H, e.timeStamp || now(), e.pointerType === 'touch', 1); else if (H.ph === 'aim') { if (H.res) H.res('throw'); } else press(H, e.timeStamp || now(), e.pointerType === 'touch'); };
    cv.addEventListener('pointermove', mv); cv.addEventListener('pointerdown', dn); document.addEventListener('keydown', kd); document.addEventListener('pointerdown', bt);
    return () => { document.removeEventListener('keydown', kd); document.removeEventListener('pointerdown', bt); };
  }
  const lvl = H => H.G.S.ply.cfg.lv;
  /* 조준 원. 쉬움에서는 위치를 자동으로 맞춘다 */
  const reach = H => { if (!H.bat) return; const q = H.G.S.ply.cfg, D = H.D; if (q.hit === 1 || q.lv === 0) { D.aim = null; return; } D.aim = Object.assign(D.aim || H.pt || { x: 0, y: 0 }, { r: AB.win(H.s, { md: q.md, lv: q.lv, touch: H.touch }).R, c: { n: '#fff', p: '#FFB28A', c: '#A9E3B4' }[q.md] }); };
  const aim = (H, p) => { if (H.D.aim) { H.D.aim.x = p.x; H.D.aim.y = p.y; } };
  const press = (H, t, touch, btn) => { if (touch) H.touch = 1; const f = H.live; if (!f || f.hit) return; f.hit = { t: t - (touch ? 34 : LAG), touch, at: btn && lvl(H) ? H.pt || { x: 0, y: 0 } : H.pt }; f.on(f.hit); };

  /* ---------- 타석 시작 전 ---------- */
  const OUT = n => n ? `${n}사` : '무사', ON = b => { const a = ['1', '2', '3'].filter((_, i) => b[i]); return a.length === 3 ? '만루' : a.length ? a.join(', ') + '루' : '주자 없음'; };
  const today = (z, b) => b ? `${z.AB}타수 ${z.H}안타${z.HR ? ` ${z.HR}홈런` : ''}` : `${FC.ip(z.O)}이닝 ${z.R}실점 ${z.SO}탈삼진`;
  async function card(H) {
    const { G, s, bat } = H, g = G.g, q = G.S.ply, e = document.createElement('div'), first = !q.ms['tut' + (bat ? 'B' : 'P')]; e.className = 'dcard' + (bat && s.side === 'L' ? ' l' : '');
    const was = G.sc || [0, 0], got = [[g.a, 0], [g.h, 1]].filter(([x, i]) => x.r > was[i]).map(([x, i]) => `${tn(x.id)} ${x.r - was[i]}점`);
    const sit = `<p class="sm mut">${g.inn}회${g.top ? '초' : '말'} ${OUT(g.out)} ${ON(g.bs)} · ${tn(g.a.id)} ${g.a.r} : ${g.h.r} ${tn(g.h.id)}${got.length ? `<br>그사이 ${got.join(', ')}` : ''}</p>`;
    if (bat) { const p = s.p, z = g.fld.pit[p.id] || FC.zp(); e.innerHTML = `${sit}<div class="row sp"><h2>${esc(p.n)}</h2>${U.ov(p.ov)}</div><p class="sm">${['우완', '우완 사이드암', '우완 언더핸드'][p.ang || 0].replace('우완', p.th === 'L' ? '좌완' : '우완')} 투수 · 오늘 ${today(z, 0)}</p><ul class="rp">${Object.entries(p.rep).sort((a, b) => b[1][0] - a[1][0]).slice(0, 5).map(([c, x]) => `<li><i style="background:${FC.PITCH[c].c}"></i><span>${FC.PITCH[c].n}</span><b class="tn">${Math.round(x[1])}km</b><span class="tn mut r">${Math.round(x[0])}%</span></li>`).join('')}</ul>${H.sign ? '<p class="b warn">벤치에서 번트 사인이 나왔습니다.</p>' : first ? '<p class="sm">공이 홈플레이트에 닿는 순간 화면을 누르세요. 노란 원이 작은 원과 겹치는 때입니다.</p>' : ''}<div class="row g8">${H.sign ? '<button class="bt" data-a="dgo" data-v="swing">강공</button><button class="bt p gr" data-a="dgo" data-v="bunt" id="dgo">번트 대기</button>' : `<button class="ib" data-a="dhelp" aria-label="타격 방법">${Art.i('q')}</button><button class="bt p gr" data-a="dgo" id="dgo">타석 시작</button>`}</div>`; }
    else { const b = s.b, z = g.bat.bat[b.id] || FC.zb(), T = [['컨택', b.a.con], ['파워', b.a.pow], ['선구안', b.a.eye], ['주력', b.a.spd]]; e.innerHTML = `${sit}<div class="row sp"><h2>${esc(b.n)}</h2>${U.ov(b.ov)}</div><p class="sm">${g.bat.idx + 1}번 타자 · ${s.side === 'L' ? '좌타' : '우타'} · ${b.s && b.s.AB ? `${FC.avg3(b.s.H, b.s.AB)} ${b.s.HR}홈런 · ` : ''}오늘 ${today(z, 1)}</p><div class="row sp" style="margin:4px 0">${T.map(([n, v]) => `<span class="c sm">${n}<br>${U.at(v)}</span>`).join('')}</div>${first ? '<p class="sm">구종과 던질 곳을 고르고 던지기를 누르세요. 줄어드는 원이 노란 원과 겹칠 때 한 번 더 누르면 정확히 들어갑니다.</p>' : ''}<div class="row g8"><button class="ib" data-a="dhelp" aria-label="투구 방법">${Art.i('q')}</button><button class="bt p gr" data-a="dgo" id="dgo">승부하기</button></div>`; }
    $('.du').append(e); const p = ask(H, 'card'), b = $('#dgo'); if (b) b.focus({ preventScroll: true }); const v = await p; e.remove(); q.ms['tut' + (bat ? 'B' : 'P')] = 1; if (!H.abort) $('#dc').focus({ preventScroll: true }); return v;
  }

  /* ---------- 공 하나 ---------- */
  const WIND = 920, SPD = [1.3, 1.06, .86];
  const windup = async (H, p) => { const D = H.D; D.mitt = D.ball = D.ring = null; D.swg = 0; D.hitAt = null; await D.loop(ms => { const u = ms / WIND; D.wind = Math.min(.86, u * .86); if (!D.bunt) D.swg = clamp((u - .5) / .45, 0, 1); return u >= 1 || H.abort; }); };
  /* 공이 날아오는 동안. decide(t) 는 'S'|'F'|'X'… 를 돌려준다. o.at: 컴퓨터 타자의 스윙 시각 */
  async function fly(H, p, o) {
    const D = H.D, q = H.G.S.ply, lv = o.lv == null ? 1 : o.lv, T = 1150 * 140 / p.v * SPD[lv]; let r = null, tS = null, z = null, popped = 0, tE = 0, sw = 0;
    const settle = x => { r = x; if (r === 'X') z = AB.push(H.s, p, r); };
    const F = H.live = { T, on: h => { const dt = h.t - (D.t0 + T); if (!o.user || r) return; sw = 1; tS = Math.max(0, h.t - D.t0); const d = lv === 0 || !h.at ? .12 + FC.R.f(0, .22) : Math.hypot(h.at.x - p.x, (h.at.y - p.y) * 1.2); F.dt = dt; F.dl = d; F.at = h.at; settle(H.bunt ? 'X' : p.hbp ? 'S' : AB.swing(H.s, p, { dt, dl: d, md: q.cfg.md, lv, touch: h.touch })); D.hitAt = r === 'S' && lv ? h.at || p : p; Snd.whiff(); } };
    if (o.r && 'SFX'.includes(o.r)) { sw = 1; tS = T - 75; settle(o.r); D.hitAt = r === 'S' ? { x: p.x + FC.R.f(-.5, .5), y: p.y + FC.R.f(-.7, .7) } : p; } else if (o.r) r = o.r;
    const h0 = [.34, .54, 2][lv], rb = D.f / 4.64 * .043; let hitP = null, vel = null, tH = 0;
    await D.loop(ms => {
      if (H.abort) return true; const u = ms / T; D.wind = Math.min(1.15, .86 + ms / 300 * .29);
      if (tS != null && ms >= tS && !D.bunt) { const a = ms - tS; D.swg = a < 80 ? lerp(1.2, 3, a / 80) : a < 170 ? lerp(3, 4, (a - 80) / 90) : Math.min(5, 4 + (a - 170) / 130); }
      const con = r === 'F' || r === 'X';
      if (con && !tH && ms >= Math.max(tS + 62, T - 40)) { tH = ms; hitP = D.path(p, Math.min(1, u)); D.spark(p, r === 'X' ? 18 : 9); Snd.bat(r === 'X' ? (p.q || 0) * .6 + .2 : -.5); if (r === 'X') { const a = (z.ang || 0) * Math.PI / 180, up = z.bt === 'G' ? -.6 : z.bt === 'L' ? 5 : z.bt === 'P' ? 26 : 17; vel = [Math.sin(a) * 62, Math.cos(a) * 62, up]; } else { const s = FC.R.p(.5) ? 1 : -1; vel = FC.R.p(.55) ? [s * 9, -3.2, 9] : [s * 34, 18, 7]; } }
      if (tH) { const v = (ms - tH) / 520; D.ball = { p: [hitP[0] + vel[0] * v, Math.max(-3.2, hitP[1] + vel[1] * v), Math.max(.05, hitP[2] + vel[2] * v - (r === 'X' && z.bt !== 'G' ? 3 : 1.6) * v * v)], rot: ms * .03 }; D.ring = null; return ms - tH > (r === 'X' ? 470 : 430); }
      if (u < 1.05) { D.ball = { p: D.path(p, Math.min(1.02, u)), rot: ms * .025 }; if (o.user && u > h0) { const k = clamp((u - h0) / (1 - h0), 0, 1); D.ring = { x: p.x, y: p.y, r: lerp(D.zw * .66, rb, k), r0: rb }; } return false; }
      if (o.user && !sw && ms < T + 110) return false;
      if (!popped) { popped = 1; tE = ms; D.ring = null; D.ball = null; if (r == null) r = AB.take(p); if (r !== 'H') D.mitt = { x: p.x, y: p.y }; Snd.mitt(); }
      return ms - tE > 240;
    });
    H.live = null; D.ring = null; return { r, z, dt: F.dt, dl: F.dl, at: F.at };
  }
  const track = (a, v) => { a.push(v ? 1 : 0); if (a.length > 60) a.shift(); }, mean = a => FC.sum(a) / a.length;
  const nameP = p => `${FC.PITCH[p.c].n} ${p.v}km`;
  const RT = { B: ['볼', ''], L: ['스트라이크', 'y'], S: ['헛스윙', 'y'], F: ['파울', 'y'], H: ['몸에 맞는 공', ''], X: ['타격', ''] };
  const step = (H, p, r) => { const { G, s, D } = H; D.marks.push({ x: clamp(p.x, -2.5, 2.5), y: clamp(p.y, -1.65, 1.8), r }); G.seq = s.seq; G.b = Math.min(3, s.B); G.s = Math.min(2, s.S); U.paintC(G); };

  /* ---------- 타격 ---------- */
  const early = (H, f) => { const w = AB.win(H.s, { md: H.G.S.ply.cfg.md, lv: lvl(H), touch: H.touch }), a = f.dt / w.W, b = f.dl / w.R; if (Math.abs(a) >= b || lvl(H) === 0) return a < -.8 ? '너무 빨랐습니다' : a < -.3 ? '조금 빨랐습니다' : a > .8 ? '너무 늦었습니다' : a > .3 ? '조금 늦었습니다' : '타이밍이 정확했습니다'; return b > .55 ? '공과 방망이가 떨어져 있었습니다' : '타이밍이 정확했습니다'; };
  const odds = s => { const r = new FC.Rng(77), n = 160; let f = 0; for (let i = 0; i < n; i++) if (AB.fb(Tx.pickPitch(s.p, s.B, s.S, r))) f++; return Math.round(f / n * 100); };
  async function batPA(H) {
    const { G, s, D } = H, q = G.S.ply, an = q.shop.an === G.S.y, v0 = await card(H); if (H.sign && v0 === 'bunt') { H.bunt = 1; D.bunt = true; q.tr = clamp(q.tr + .4, 0, 100); } else if (H.sign && v0 === 'swing') q.tr = clamp(q.tr - .8, 0, 100);
    H.ph = 'live'; reach(H); ctl(H); say('');
    while (!H.abort) {
      let gs = null; if (an) { const f = odds(s); tip(`예상 구종: 빠른 공 ${f}%, 변화구 ${100 - f}%`); }
      if (q.cfg.hit === 1 && !H.bunt) { gs = await ask(H, 'guess'); if (H.abort) break; if (gs === 'sw' || gs === 'bunt') gs = null; H.ph = 'live'; ctl(H); say(''); }
      const adj = q.sw.length >= 14 ? clamp((.46 - mean(q.sw)) * .9, -.12, .28) : 0, p = AB.pitch(s, adj); let f;
      await windup(H, p); if (H.abort) break; say(''); reach(H);
      if (H.bunt) { const ok = AB.inz(p) || FC.R.p(.35); D.hitAt = p; const x = await fly(H, p, { r: p.hbp ? 'H' : ok ? 'X' : 'B', lv: q.cfg.lv }); if (H.abort) break; if (x.r === 'X') { const z = G.g.bunt(s.b, !G.g.bases), l = s.seq[s.seq.length - 1], ko = z.k === 'K';
          if (ko && s.S < 2) { l.r = 'F'; l.s = ++s.S; step(H, p, 'F'); say('번트 파울', nameP(p), 'y'); if (s.S === 2) { H.bunt = 0; D.bunt = false; } await rest(H, 640); continue; }
          l.r = ko ? 'F' : 'X'; z.np = s.seq.length; step(H, p, l.r); return z; } f = x; }
      else if (gs) { const r = AB.guess(s, p, { t: gs, md: q.cfg.md }); f = await fly(H, p, { r, lv: q.cfg.lv }); }
      else f = await fly(H, p, { user: 1, lv: q.cfg.lv });
      if (H.abort) break; const r = f.r, z = r === 'X' ? f.z : AB.push(s, p, r); track(q.sw, 'SFX'.includes(r)); step(H, p, r);
      say(RT[r][0], `${nameP(p)}${f.dt != null ? ` · ${early(H, f)}` : r === 'L' || r === 'B' ? '' : ''}`, RT[r][1]); if (z) { await rest(H, r === 'X' ? 120 : 620); return z; }
      if (H.bunt && s.S === 2) { H.bunt = 0; D.bunt = false; } await rest(H, 640);
    }
    return AB.rest(s);
  }

  /* ---------- 투구 ---------- */
  const MT = 950, MW = [430, 310, 225];
  async function pitPA(H) {
    const { G, s, D } = H, q = G.S.ply, an = q.shop.an === G.S.y; q.zr = q.zr || []; await card(H); if (H.abort) return AB.rest(s);
    H.c = Object.entries(s.p.rep).sort((a, b) => b[1][0] - a[1][0])[0][0]; D.aim = { x: 0, y: -.3, r: AB.spread(s), c: '#F4D23E' };
    while (!H.abort) {
      if (an) { const k = AB.CT[s.B + '' + s.S]; tip(`이 카운트의 스윙 비율 ${Math.round(k[1] * 100)}%`); }
      D.wind = 0; D.swg = 0; D.ball = null; D.aim.r = AB.spread(s); D.draw(); const v = await ask(H, 'aim'); if (H.abort || !v) break; if (v === 'ibb') return { k: 'IBB', np: 0 };
      /* 놓는 순간 맞추기 */
      const lv = q.cfg.lv, r0 = Math.max(9, D.aim.r * D.zw * .42); let err = null; say(''); H.ph = 'mtr'; ctl(H); const T = { x: D.aim.x, y: D.aim.y };
      H.live = { on: h => { err = clamp((h.t - (D.t0 + MT)) / MW[lv], -1, 1); } };
      await D.loop(ms => { const u = ms / MT; D.ring = { x: T.x, y: T.y, r: u <= 1 ? lerp(D.zw * 1.15, r0, u) : Math.max(2, r0 * (1 - (u - 1) * 2.4)), r0, c: '#fff' }; return H.abort || err != null || ms > MT + 380; });
      H.live = null; if (H.abort) break; if (err == null) err = 1; H.ph = 'live'; ctl(H); s.zr = q.zr.length >= 14 ? mean(q.zr) : null;
      const p = AB.release(s, { c: H.c, x: T.x, y: T.y, err }), a0 = D.aim; D.aim = Object.assign({}, a0, { dash: 1, c: 'rgba(244,210,62,.6)' }); await windup(H, p); if (H.abort) break; track(q.zr, AB.inz(p));
      const r = AB.batAI(s, p), f = await fly(H, p, { r, lv: 1 }); D.aim = a0; if (H.abort) break; const z = r === 'X' ? f.z : AB.push(s, p, r); step(H, p, r);
      const ab = Math.abs(err); say(RT[r][0], `${nameP(p)} · ${ab < .16 ? '정확하게 놓았습니다' : ab < .5 ? (err < 0 ? '조금 빨리 놓았습니다' : '조금 늦게 놓았습니다') : err < 0 ? '너무 빨리 놓았습니다' : '너무 늦게 놓았습니다'}`, RT[r][1]); if (z) { await rest(H, r === 'X' ? 120 : 620); return z; } await rest(H, 420);
    }
    return AB.rest(s);
  }
})(typeof window !== 'undefined' ? window : globalThis);

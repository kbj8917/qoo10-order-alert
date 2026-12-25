/* 경기 중계: 3D 무대 위에 점수판·타자 소개·투구 정보·자막을 얹고, 아래에서 작전을 고른다.
   화면에 보이는 점수와 아웃은 경기 엔진 값이 아니라 G.v(보이는 상태)를 따른다. 장면이 끝나기 전에 결과가 먼저 보이지 않게 하려는 것이다 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, G3 = FC.G3, { Rt, D, L, Art, Tx, Snd, Adv, Cast, Face, esc, clamp, by, josa } = FC, V = U.views, A = U.act, tn = L.tn, $ = U.$;
  const T_ = id => FC.TEAMS[id] || FC.TEAMS.FA, zz = ms => new Promise(r => setTimeout(r, ms)), nm = s => s.id === 'DR' ? '드림' : s.id === 'NA' ? '나눔' : tn(s.id), nb = s => T_(s.id).ab || nm(s); /* nb: 점수판에 쓰는 짧은 이름 */
  const my = G => G.side ? G.g[G.side] : null, bating = G => my(G) === G.g.bat, live = G => U.G === G && !G.dead;
  const set = (id, h) => { const e = $(id); if (e) e.innerHTML = h; return e; };
  /* 다시 그려도 누르던 단추에 초점을 남긴다 */
  const keep = (e, h) => { const a = document.activeElement, k = a && e.contains(a) && a.dataset.a ? [a.dataset.a, a.dataset.v || ''] : null; e.innerHTML = h; if (k) { const b = [...e.querySelectorAll(`[data-a="${k[0]}"]`)].find(x => (x.dataset.v || '') === k[1]); if (b && !b.disabled) b.focus({ preventScroll: true }); } };
  U.use3 = () => !!(G3 && G3.Show && !U.no3 && U.opt.gfx !== '2d' && G3.ok());
  /* 3D 자료 불러오기. 이미 있으면 바로 끝난다 */
  U.load3 = on => U.use3() ? FC.G4.boot(null, on).catch(() => { U.no3 = 1; U.toast('3D 자료를 불러오지 못해 간단한 화면으로 진행합니다.'); }) : Promise.resolve();

  const OFF = [['', '강공'], ['bunt', '번트'], ['steal', '도루'], ['hnr', '치고 달리기'], ['agg', '초구부터'], ['wait', '기다리기']], DEF = [['', '평소대로'], ['atk', '정면 승부'], ['cau', '유인구'], ['ibb', '고의4구'], ['in', '전진 수비']];
  const LV = 2.1; /* 승부처로 보는 상황 중요도 */

  /* o: {dir 직접 치고 던지기, ch 명장면 도전, quit 그만둘 때, end 끝났을 때 갈 곳} */
  U.play = (S, m, g, side, o = {}) => {
    const hero = S.mode === 'ply' ? S.hero : null, c = S.cfg, w0 = g.winProb();
    const G = U.G = { S, m, g, side: hero ? null : side, hside: hero ? side : null, hero, sp: c.sp3 || 1, vw: o.dir ? 1 : c.vw == null ? 1 : c.vw, stop: o.dir ? 0 : c.stop == null ? 1 : c.stop, dir: o.dir ? 1 : 0, ch: o.ch || null, o, st: { pf: 0, hr: 0, h: 0, k: 0 }, log: [], wp: [w0], wpt: [null], seq: [], ord: {}, warn: {}, tab: 'log', skip: null, bb: [], pas: {}, pm: {}, v: null, q: null, n: 0, op: 0, dl: hero || !side || o.dir ? 0 : 3 };
    Object.defineProperties(G, { b: { get: () => G.v.b, set: x => { G.v.b = x; } }, s: { get: () => G.v.s, set: x => { G.v.s = x; } } });
    if (G.side) g[G.side].auto = !!G.dir; if (hero || G.dir) U.heroPlay(G); U.sndOpt(); Snd.wake(); Snd.prep([g.a, g.h].flatMap(s => s.order.map(x => s.pl[x.id].n).concat(s.pl[s.P].n)), [g.h.id, g.a.id]); $('#toast').textContent = ''; snap(G); U.go('match'); loop(G);
  };
  /* 보이는 상태를 엔진과 맞춘다 */
  const snap = G => { const g = G.g, st = g.fld.pst; G.v = { inn: g.inn, top: g.top, out: Math.min(2, g.out), bs: g.bs.map(u => u && u.id), r: [g.a.r, g.h.r], h: [g.a.hits, g.h.hits], e: [g.a.err, g.h.err], b: 0, s: 0, bat: g.batter.id, pit: g.pitcher.id, np: st.np, lim: st.lim }; const b = g.batter, p = g.pitcher, tb = g.bat.bat[b.id] || FC.zb(), tp = g.fld.pit[p.id] || FC.zp(); G.cur = { b, p, bs: g.bat, fs: g.fld, i: g.bat.idx, pos: g.slot.pos, tb: tb.PA ? tdB(tb) : '', tp: tp.BF ? tdP(tp) : '' }; board(G); };
  const board = G => { const f = G.f, g = G.g, v = G.v; if (!f || !f.is3 || !f.st.park) return; const b = g.batter; f.st.park.score({ ln: [g.a.line, g.h.line], inn: v.inn, top: v.top, r: v.r, hh: v.h, e: v.e, bb: [0, 0], la: names(g.a), lh: names(g.h), idx: [g.a.idx, g.h.idx], b: v.b, s: v.s, o: v.out, v: G.seq.length ? G.seq[G.seq.length - 1].v : '', bn: b.n }); };
  const names = s => s.order.map(x => { const p = s.pl[x.id], q = p.s, l = p.h && p.h[p.h.length - 1]; return [U.pos2[x.pos], p.n, q && q.AB > 9 ? FC.avg3(q.H, q.AB) : l && p.k === 'B' ? FC.avg3(l[6], l[4]) : '']; });

  V.match = () => `<div class="mx" id="mx"><div class="mx-in"><div class="mx-st" id="mst"><div class="mv" id="mvw"><div class="bug" id="msb"></div><div class="mtl"><button class="mb" data-a="mdrw" id="mdw" aria-label="경기 기록" aria-pressed="false">${Art.i('table')}</button><button class="mb" data-a="msnd" id="msnd" aria-label="소리 켜고 끄기">${Art.i(Snd.on ? 'snd' : 'mute')}</button><button class="mb" data-a="mset" aria-label="경기 화면 설정">${Art.i('set')}</button><button class="mb" data-a="mquit" aria-label="경기 마치기">${Art.i('x')}</button></div><div class="far" id="mfr" aria-hidden="true"></div><div class="fl" id="mfl"></div><div id="mov"></div><div class="fs" id="mfs"></div></div></div><div class="mx-bt" id="mbt"><div class="cp" id="mcp"></div><div class="pz" id="mpz"></div><button class="who l" id="mwb" data-a="p" hidden></button><div class="mx-dk" id="mct"></div><button class="who r" id="mwp" data-a="p" hidden></button><div class="lt" id="mlt"></div></div></div><aside class="mx-sd" id="msd" aria-label="경기 기록"><div class="sd-h"><h2>경기 기록</h2><button class="ib" data-a="mdrw" aria-label="기록 닫기">${Art.i('x')}</button></div><div id="mtb"></div><div class="log" id="mlog"></div></aside><p class="sr" id="msr" aria-live="polite"></p></div>`;
  U.after.match = () => {
    const G = U.G, g = G.g, el = $('#mst'); U.theme(G.side ? my(G).id : G.hside ? g[G.hside].id : g.h.id); const h = D.wd(G.m.d), mo = D.m(G.m.d), day = G.m.k === 3 || h === 0 || (h === 6 && mo < 6); G.tod = day ? 'day' : mo >= 5 && mo <= 8 ? 'dusk' : 'night'; G.crowd = G.m.k === 1 || G.m.k === 2 ? 1 : G.m.k === 3 ? .12 : G.m.k === 9 ? .9 : .78;
    document.body.classList.add('inm'); U.clean.push(() => { document.body.classList.remove('inm'); G.dead = U.G !== G; });
    G.up = new Promise(res => {
      const mk = () => {
        if (!live(G)) return res();
        if (U.use3()) { try { G.f = new G3.Show(el, { home: g.h.id, away: g.a.id, park: g.park, time: G.tod, crowd: G.crowd, on: (k, d) => onEv(G, k, d) }); G.f.st.setQ(U.opt.gfx); G.f.st.onlost = () => { U.toast('그래픽 연결이 끊겨 간단한 화면으로 바꿉니다.'); U.opt.gfx = '2d'; flat(G, el); }; } catch (e) { flat(G, el); } } else flat(G, el);
        U.clean.push(() => { if (G.f) G.f.stop(); }); if (G.v) board(G); else snap(G); scene(G); paint(G); requestAnimationFrame(() => requestAnimationFrame(res));
      };
      set('#mfs', titleCard(G)); $('#mfs').className = 'fs on ti3'; U.load3(p => { const e = $('#ldb'); if (e) e.style.width = Math.round(p * 100) + '%'; }).then(() => setTimeout(mk, 60));
    });
    el.addEventListener('click', e => { if (e.target.closest('button,a,[data-a]')) return; if (G.f && G.f.is3 && !G.wait && !G.hand) G.f.st.hur = 4; }); paint(G);
  };
  const flat = (G, el) => { if (G.f) { try { G.f.stop(); } catch (e) { /* 이미 멈춤 */ } } let c = $('#mc'); if (!c) { c = document.createElement('canvas'); c.id = 'mc'; el.prepend(c); } const g = G.g; G.f = new FC.Field(c, { home: g.h.id, away: g.a.id, park: g.park, night: G.tod !== 'day', crowd: G.crowd }); };
  const who = (G, id) => { const p = G.g.h.pl[id] || G.g.a.pl[id] || {}; return { id, n: p.n, no: p.no, th: p.th, spd: p.a ? p.a.spd : 10, p }; };
  const scene = G => { const g = G.g, d = {}, s = g.fld; if (!G.f) return; for (const k in s.def) d[k] = who(G, s.def[k]); const b = g.batter, p = g.pitcher, sd = b.bt === 'S' ? (p.th === 'L' ? 'R' : 'L') : b.bt; G.f.set({ def: d, bat: Object.assign(who(G, b.id), { side: sd }), on: g.bs.map(u => u && who(G, u.id)), nx: [1, 2].map(i => who(G, g.bat.order[(g.bat.idx + i) % 9].id)), top: g.top }); };
  /* 경기 속도로 s 초 쉬기 */
  const T = (G, s) => G.skip || !live(G) ? Promise.resolve() : G.f && G.f.is3 ? G.f.st.wait(s) : zz(s * 1000 / G.sp);
  const is3 = G => G.f && G.f.is3, rush = (G, k) => { if (is3(G)) G.f.st.hur = k; };

  /* ================= 무대 위 그림 ================= */
  const lamp = (c, n, k) => `<span class="lp ${c}" aria-label="${{ b: '볼', s: '스트라이크', o: '아웃' }[c]} ${n}">${Array.from({ length: k }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;
  const dia = (b, w = 44) => `<svg class="dia3" width="${w}" height="${w * .72}" viewBox="0 0 50 36" role="img" aria-label="주자 ${['1루', '2루', '3루'].filter((_, i) => b[i]).join(' ') || '없음'}">${[[38, 23], [25, 10], [12, 23]].map(([x, y], i) => `<rect x="${x - 7.4}" y="${y - 7.4}" width="14.8" height="14.8" rx="1.4" transform="rotate(45 ${x} ${y})" fill="${b[i] ? '#E8A200' : 'none'}" stroke="${b[i] ? '#B87E00' : '#A9B0AB'}" stroke-width="2"/>`).join('')}</svg>`;
  U.dia3 = dia;
  const tdB = q => `${q.AB}타수 ${q.H}안타${q.HR ? ` ${q.HR}홈런` : ''}${q.BB + q.HB ? ` ${q.BB + q.HB}볼넷` : ''}`, tdP = q => `${FC.ip(q.O)}이닝 ${q.R}실점 ${q.SO}탈삼진`;
  const bug = G => {
    const g = G.g, v = G.v, e = $('#msb'); if (!e) return; const R = (s, i) => { const t = T_(s.id); return `<div class="bg-t ${i ? 'h' : 'a'}" style="--c:${t.c};--i:${t.ink}"><b>${nb(s)}</b><strong>${v.r[i]}</strong></div>`; }, end = g.over && G.end;
    e.innerHTML = `${R(g.a, 0)}<div class="bg-m"><span class="bg-i">${end || !v.top ? '' : '<i class="a"></i>'}${end ? '경기 종료' : `${v.inn}회${v.top ? '초' : '말'}`}${end || v.top ? '' : '<i class="h"></i>'}</span>${end ? '' : `${dia(v.bs, 42)}<span class="bg-l">${lamp('b', v.b, 3)}${lamp('s', v.s, 2)}${lamp('o', v.out, 2)}</span>`}</div>${R(g.h, 1)}`;
  };
  /* 아래쪽 양옆: 지금 타자와 투수 */
  const mini = G => {
    const c = G.cur, g = G.g; if (!c) return; for (const B of [1, 0]) {
      const e = $(B ? '#mwb' : '#mwp'); if (!e) continue; const p = B ? c.b : c.p, s = B ? c.bs : c.fs, k = [p.id, B ? c.tb + c.i : '', G.end].join(); if (e.dataset.k !== k) {
        e.dataset.k = k; e.dataset.v = p.id; e.hidden = !!(g.over && G.end); e.style.setProperty('--c', T_(s.id).c); const nn = p.no == null ? '' : `<span>${p.no}</span>`;
        e.innerHTML = `<span class="who-f">${Face.html(p, 'b', { w: 82, h: 100, t: s.id, away: s === g.a })}</span><span class="who-b"><h3>${nn}${esc(p.n)}</h3><p class="x">${B ? `${c.i + 1}번 ${FC.POS[c.pos] || '타자'} · ${hb(p)}` : `투수 · ${p.th === 'L' ? '좌완' : '우완'}`}</p>${B ? `<p class="t">${c.tb ? '오늘 ' + c.tb : short(p)}</p>` : '<span class="who-s"><span>투구 <b id="mnp"></b></span><u><i id="mnb"></i></u></span>'}</span>`;
      }
    }
    const r = clamp(G.v.np / Math.max(1, G.v.lim), 0, 1.25), a = $('#mnp'), b = $('#mnb'); if (a) a.textContent = G.v.np; if (b) { b.style.width = 100 - r / 1.25 * 100 + '%'; b.style.background = r > 1 ? '#FF6B5C' : r > .8 ? '#FFC93C' : '#4CC36E'; }
  };
  const short = p => { const s = p.s || {}, l = p.h && p.h[p.h.length - 1]; return s.PA >= 10 || !l ? (s.PA ? `${FC.avg3(s.H || 0, s.AB || 0)} ${s.HR || 0}홈런` : '1군 기록 없음') : `지난해 ${FC.avg3(l[6], l[4])} ${l[9]}홈런`; };
  const hb = p => p.bt === 'S' ? '양타' : p.bt === 'L' ? '좌타' : '우타';
  /* 투구 위치 */
  const RC = { B: '#2E9E4F', L: '#E0A100', S: '#E0A100', F: '#D9772B', X: '#2F6FD0', H: '#D63B31' };
  U.zoneSvg = (seq, w = 104, m = 1) => { /* m: 투수가 보는 방향(중계 화면), 아니면 포수 쪽 */ const X = x => 52 + x * (m ? -26 : 26), Y = y => 60 - y * 33, n = seq.length; return `<svg class="zn" width="${w}" height="${Math.round(w * 1.17)}" viewBox="0 0 104 122" role="img" aria-label="투구 ${n}개의 위치"><rect x="26" y="27" width="52" height="66" fill="var(--zf,#fff)" stroke="var(--zl,#5B645D)" stroke-width="1.8"/><path d="M43.3 27v66M60.7 27v66M26 49h52M26 71h52" stroke="var(--zl,#5B645D)" stroke-opacity=".3"/><path d="M38 107h28l-3 6-11 5-11-5z" fill="var(--zl,#5B645D)" fill-opacity=".35"/>${seq.map((q, i) => { const l = i === n - 1, x = clamp(X(q.x), 8, 96), y = clamp(Y(q.y), 8, 113); return `<circle cx="${x}" cy="${y}" r="${l ? 8.6 : 6.8}" fill="${RC[q.r]}" fill-opacity="${l ? 1 : .55}" ${l ? 'stroke="#fff" stroke-width="1.6"' : ''}/><text x="${x}" y="${y + 3.6}" font-size="${l ? 10.5 : 9}" font-weight="700" text-anchor="middle" fill="#fff">${i + 1}</text>`; }).join('')}</svg>`; };
  const pz = G => { if (is3(G)) G.f.kl = G.seq; const e = $('#mpz'); if (!e) return; const q = G.seq[G.seq.length - 1], E = G.E; if (!G.seq.length && !E) { e.className = 'pz'; return; } e.className = 'pz on'; e.innerHTML = `${is3(G) ? '' : U.zoneSvg(G.seq, 88, !(G.hero && G.cur && G.cur.b.id === G.hero))}<div class="pz-t">${q ? `<i style="background:${(FC.PITCH[q.c] || {}).c || '#999'}"></i>${(FC.PITCH[q.c] || {}).n || '직구'}<strong>${q.v}<small>km/h</small></strong>${E ? '' : `<span>${Tx.RN[q.r]}</span>`}` : ''}</div>${E ? `<dl class="pz-e"><div><dt>타구 속도</dt><dd>${E.v}<small>km/h</small></dd></div><div><dt>발사각</dt><dd>${E.a}<small>도</small></dd></div>${E.d > 40 ? `<div><dt>비거리</dt><dd><span id="pzd">${G.fly == null ? E.d : G.fly}</span><small>m</small></dd></div>` : ''}</dl>` : ''}`; };
  /* 타구가 날아가는 동안 거리를 함께 센다. 담장 근처까지 가는 공은 크게 보여 준다 */
  const far = (G, d) => { const E = d.E, z = d.ev && d.ev.z, f = G.f; if (!is3(G) || !E || !z || E.d <= 40) { G.fly = null; return; } const st = f.st, big = z.bt === 'F' && E.d > 96, e = $('#mfr'); let m = 0; G.fly = 0; const put = () => { const a = $('#pzd'), t = Math.min(E.d, Math.round(m)); G.fly = t; if (a) a.textContent = t; if (e && big && m > 24 && !$('#mov #dq')) { e.textContent = t + 'm'; e.classList.add('on'); } }; const un = st.every(() => { if (!live(G) || G.flx !== fin) return un(); const b = f.bp; m = Math.max(m, Math.hypot(b[0], b[1])); put(); if (m >= E.d - .4) fin(); }), fin = G.flx = () => { G.flx = null; un(); m = E.d; put(); if (e && big) { e.classList.add('f'); setTimeout(() => { e.className = 'far'; }, 1300); } }; };
  /* 타자·투수 소개 */
  const bars = (p, a) => (p.k === 'P' ? [['구위', a.stf], ['제구', a.ctl], ['변화', a.mov]] : [['정확', a.con], ['장타', a.pow], ['주력', a.spd]]).map(([n, v]) => `<div><span>${n}</span><i><u style="width:${clamp(v == null ? 10 : v, 1, 20) * 5}%"></u></i></div>`).join('');
  const season = (S, p) => { const s = p.s || {}, B = p.k !== 'P', l = p.h && p.h[p.h.length - 1]; if (!l && !(B ? s.PA : s.O || s.ER)) return '1군 기록 없음'; if (B) return s.PA >= 10 || !l ? `${FC.avg3(s.H || 0, s.AB || 0)} ${s.HR || 0}홈런 ${s.RBI || 0}타점` : `지난해 ${FC.avg3(l[6], l[4])} ${l[9]}홈런 ${l[10]}타점`; return s.O >= 9 || !l ? `평균자책 ${FC.era(s.ER || 0, s.O || 0)} ${s.W || 0}승 ${s.L || 0}패` : `지난해 평균자책 ${FC.era(l[15], l[8])} ${l[4]}승 ${l[5]}패${l[6] ? ` ${l[6]}세` : ''}`; };
  U.season = season; const nbs = t => t.replace(/(평균자책|지난해|타점|홈런) /g, (a, x) => x === '홈런' ? a : x + '\u00a0').replace(/승 (\d+패)/, '승\u00a0$1');
  /* 지금 상황에서 힘을 내는(또는 발목을 잡는) 특수능력 */
  const onQ = U.onQ = (g, b, p, k, n = 2, lab) => { const a = b && p && b.a && p.a ? FC.Tr.on(g, b, p)[k === 'bat' ? 'b' : 'p'] : []; return a.length ? `<p class="lt-q">${lab ? `<small>${lab}</small>` : ''}${a.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, n).map(([id, l]) => `<span class="${l < 0 ? 'q-d' : l === 2 ? 'q-g' : ''}">${esc(FC.Tr.name(id, l))}</span>`).join('')}</p>` : ''; };
  const lower = (G, k, tag) => { const e = $('#mlt'); if (!e) return; if (!k || G.skip) { e.className = 'lt'; return; } const g = G.g, c = G.cur, B = k === 'bat', s = B ? c.bs : c.fs, p = B ? c.b : c.p, t = T_(s.id), q = B ? c.tb : c.tp; e.style.setProperty('--c', t.c); e.innerHTML = `<div class="lt-f">${Face.html(p, 'b', { w: 172, h: 209, t: s.id, away: s === g.a })}</div><div class="lt-b">${tag ? `<em>${tag}</em>` : ''}<h3>${p.no == null ? '' : `<span>${p.no}</span>`}${esc(U.fn(p))}</h3><p class="lt-r">${B ? `${c.i + 1}번 ${FC.POS[c.pos] || '타자'} · ${hb(p)}` : `투수 · ${p.th === 'L' ? '좌완' : '우완'}${p.ang ? ' 언더' : ''}`}</p><p class="lt-s">${season(G.S, p)}</p><p class="lt-d">${q ? '오늘 ' + q : B ? '오늘 첫 타석' : '오늘 첫 등판'}</p>${onQ(g, c.b, c.p, k)}</div><div class="lt-g">${bars(p, p.a)}</div>`; e.className = `lt ${B ? 'l' : 'r'} on`; };
  /* 자막 */
  const say = (G, x, s = 2.6, mute) => { if (!x || !x[1] || !live(G)) return; const lv = x[2] || 0, vo = !mute && (G.sp < 2 || lv >= (G.sp > 2 ? 2 : 1)); if (vo && lv < 1 && Snd.dur(x) && !Snd.can(x)) return; if (vo) { Snd.say(x); s = Math.max(s, Snd.dur(x) + .4); } if (U.opt.cap === 0) return; const e = $('#mcp'); if (!e) return; e.className = `cp on k${Math.max(0, lv)}`; e.innerHTML = `<b>${x[0] ? '해설' : '캐스터'}</b><span>${esc(x[1].replace(/\s*¦\s*/g, ' ').trim())}</span>`; clearTimeout(G.ct); G.ct = setTimeout(() => { if (e.isConnected) e.className = 'cp'; }, s * 1000 / Math.min(2, G.sp)); };
  U.say = say;
  /* 큰 글자 */
  const flash = (G, t, c, o = {}) => { const e = $('#mfl'); if (!e || G.skip) return; const T0 = typeof c === 'string' && c[0] !== '#' ? T_(c) : null; e.style.setProperty('--c', T0 ? T0.c : c || '#141815'); e.style.setProperty('--i', T0 ? T0.ink : '#fff'); e.innerHTML = `<div class="fl-w${o.big ? ' big' : ''}${o.low ? ' low' : ''}"><b>${t}</b>${o.sub ? `<span>${o.sub}</span>` : ''}</div>`; e.className = 'fl'; void e.offsetWidth; e.className = 'fl on'; clearTimeout(G.ft); G.ft = setTimeout(() => { if (e.isConnected) e.className = 'fl'; }, (o.s || 1.2) * 1000 / Math.min(2.5, G.sp)); };
  U.flash = flash;
  const full = (G, h, cls = '') => { const e = $('#mfs'); if (!e) return; if (!h) { e.classList.remove('on'); /* 자리 잡는 이름은 남겨야 사라지는 동안 가운데로 튀지 않는다 */ return; } e.innerHTML = h; e.className = `fs on ${cls}`; };
  const lineT = (G, cur) => { const g = G.g, n = Math.max(g.len || 9, g.a.line.length), r = (s, i) => `<tr><th scope="row"><i style="background:${T_(s.id).c}"></i>${nm(s)}</th>${Array.from({ length: n }, (_, k) => { const x = s.line[k], open = cur && k === g.inn - 1 && (i === 0 ? g.top : !g.top); return `<td class="${open ? 'now' : ''}">${open ? '' : x == null ? (i && g.over && k === g.inn - 1 ? 'X' : '') : x}</td>`; }).join('')}<td class="b">${s.r}</td><td>${s.hits}</td><td>${s.err}</td></tr>`; return `<table class="fs-l"><thead><tr><th></th>${Array.from({ length: n }, (_, k) => `<th>${k + 1}</th>`).join('')}<th>R</th><th>H</th><th>E</th></tr></thead><tbody>${r(g.a, 0)}${r(g.h, 1)}</tbody></table>`; };
  const KIND = m => m.nm || (m.k === 1 ? '포스트시즌' : m.k === 2 ? '올스타전' : m.k === 3 ? '퓨처스리그' : m.k === 9 ? '친선 경기' : '정규시즌');
  const titleCard = G => { if (G.ch) return U.chCard(G); const g = G.g, m = G.m, side = (s, a) => { const t = T_(s.id), p = s.pl[s.sp || s.P]; return `<div class="tc-s ${a ? 'a' : 'h'}" style="--c:${t.c};--i:${t.ink}"><h2 style="--n:${t.n.length}">${nm(s)}</h2>${Face.html(p, 'f', { w: 420, h: 630, t: s.id, away: a })}<div class="tc-p"><b>선발 ${esc(U.fn(p))}</b><span>${nbs(season(G.S, p))}</span></div></div>`; }; return `${side(g.a, 1)}${side(g.h, 0)}<div class="tc-m" role="status"><b>${KIND(m)}</b><span>${FC.PARKS[T_(m.h).park].n}${g.len && g.len < 9 ? ` · ${g.len}이닝` : ''}</span><div class="ldp"><i id="ldb"></i></div></div>`; };

  /* ================= 옆 판 ================= */
  const paint = (U.paint = G => { if (!live(G) || !$('#msb')) return; $('#mx').classList.remove('old'); bug(G); pz(G); mini(G); ctl(G); logs(G); });
  /* 공 하나마다 바뀌는 부분만 */
  const paintC = (U.paintC = G => { bug(G); pz(G); mini(G); now(G); });
  /* 지금 타석의 공 하나하나 */
  const now = G => { const e = $('#mnw'); if (!e) return; const c = G.cur; e.innerHTML = G.seq.length ? `<small>${esc(c.b.n)} 타석</small>${G.seq.map((q, i) => `<p><i style="background:${RC[q.r]}">${i + 1}</i>${(FC.PITCH[q.c] || {}).n || '직구'} ${q.v}<span>${Tx.RN[q.r]}</span></p>`).reverse().join('')}` : ''; };
  const wpv = G => { const w = G.wp[G.wp.length - 1], s = G.side || G.hside, x = s === 'a' ? 1 - w : w; return Math.round(x * 100); };
  const TAB = [['log', '중계'], ['box', '기록'], ['an', '분석'], ['lu', '타순']];
  const logs = G => {
    const b = $('#mtb'), l = $('#mlog'); if (!l) return; const g = G.g; keep(b, `<div class="tabs" role="tablist">${TAB.map(([k, n]) => `<button role="tab" data-a="mtab" data-v="${k}" aria-selected="${G.tab === k}">${n}</button>`).join('')}</div>`);
    if (G.tab === 'log') { l.innerHTML = '<div class="nw" id="mnw"></div>' + (G.log.slice(-70).reverse().map(x => x.h ? `<p class="hf">${esc(x.h)}</p>` : `<div class="lg${x.s ? ' sc1' : ''}">${x.c ? `<small>${esc(x.c)}</small>` : ''}<p>${x.r ? `<b class="rz ${x.z || ''}">${x.r}</b> ` : ''}${esc(x.t)}</p></div>`).join('') || '<p class="mut">곧 경기가 시작됩니다.</p>'); now(G); }
    else if (G.tab === 'an') l.innerHTML = U.mAnal ? U.mAnal(G) : '';
    else if (G.tab === 'lu') { const f = s => `<div class="lu"><h3 style="--c:${T_(s.id).c}">${nm(s)}</h3>${s.order.map((x, i) => { const p = s.pl[x.id]; return `<div class="lu-r${s === g.bat && i === s.idx ? ' on' : ''}"><b>${i + 1}</b><span class="mut">${U.pos2[x.pos]}</span><button class="pl" data-a="p" data-v="${p.id}">${esc(p.n)}</button><span class="pas">${(G.pas[p.id] || []).map(z => `<i class="${z[1]}">${z[0]}</i>`).join('')}</span></div>`; }).join('')}<div class="lu-r"><b>투</b><span class="mut">${s.porder.length > 1 ? '교체' : '선발'}</span><button class="pl" data-a="p" data-v="${s.P}">${esc(s.pl[s.P].n)}</button><span class="mut">${tdP(s.pit[s.P])}</span></div></div>`; const s = G.side || G.hside || 'a'; l.innerHTML = f(g[s]) + f(g[s === 'a' ? 'h' : 'a']); }
    else { const R = x => `<div class="sc"><table class="sm"><thead><tr><th class="l">${nm(x)} 타자</th><th>타수</th><th>안타</th><th>타점</th><th>득점</th></tr></thead><tbody>${x.order.flatMap((o, i) => x.ent.filter(id => x.slotOf[id] === i)).map(id => { const q = x.bat[id]; return `<tr><td class="l">${x.slotOf[id] + 1} ${esc(x.pl[id].n)}</td><td>${q.AB}</td><td>${q.H}</td><td>${q.RBI}</td><td>${q.R}</td></tr>`; }).join('')}</tbody></table><table class="sm"><thead><tr><th class="l">투수</th><th>이닝</th><th>안타</th><th>자책</th><th>삼진</th><th>투구</th></tr></thead><tbody>${x.porder.map(id => { const q = x.pit[id]; return `<tr><td class="l">${esc(x.pl[id].n)}</td><td>${FC.ip(q.O)}</td><td>${q.H}</td><td>${q.ER}</td><td>${q.SO}</td><td>${q.NP}</td></tr>`; }).join('')}</tbody></table></div>`, s = G.side || G.hside || 'a'; l.innerHTML = `<div class="sc">${lineT(G, 1)}</div>` + R(g[s]) + R(g[s === 'a' ? 'h' : 'a']); }
  };
  /* 분석: 승률 흐름, 타구 위치, 지금 투수의 구종 */
  U.mAnal = G => { const g = G.g, k = G.bs2 || (G.side || G.hside || 'a'), p = G.cur ? G.cur.p : g.pitcher, nmO = id => (g.a.pl[id] || g.h.pl[id] || {}).n || ''; return `<section class="an3"><h3>승률 흐름</h3>${FC.Ch.wp(G.wp, G.wpt, g.a.id, g.h.id)}${FC.Ch.swings(G.wpt)}</section><section class="an3"><div class="row sp"><h3>타구 위치</h3>${U.seg('bs2', k, [['a', nm(g.a)], ['h', nm(g.h)]], 'mbs')}</div>${FC.Ch.spray(G.bb.filter(q => q.s === k).map(q => Object.assign({ n: nmO(q.id) }, q)), g.park)}</section><section class="an3"><h3>${esc(p.n)} 구종</h3>${FC.Ch.mix(G.pm[p.id])}</section>`; };
  A.mbs = v => { U.G.bs2 = v; logs(U.G); };
  A.mtab = v => { U.G.tab = v; logs(U.G); };

  /* ================= 조작부 ================= */
  const pc = x => Math.round(x * 100), dl = d => Math.abs(d) < .0015 ? '<i>±0</i>' : `<i class="${d > 0 ? 'good' : 'bad'}">${d > 0 ? '+' : '−'}${Math.abs(d * 100).toFixed(1)}%p</i>`;
  const adv = G => { const g = G.g, m = my(G), k = [g.inn, g.top, g.out, g.bases, g.bat.idx, g.batter.id, g.pitcher.id, g.a.r, g.h.r].join(); if (!G.ad || G.ad.key !== k) { G.ad = Adv.say(g, m); G.ad.key = k; G.ad.off = bating(G); } return G.ad; };
  const situ = G => { const g = G.g, m = my(G) || g.bat, d = m.r - m.opp.r, on = onT(g.bs); return `${g.inn}회${g.top ? '초' : '말'} ${outsT(g.out)}${on ? ' ' + on : ''}, ${d > 0 ? `${d}점 앞섬` : d < 0 ? `${-d}점 뒤짐` : '동점'}`; };
  const orders = G => {
    const g = G.g, off = bating(G), a = adv(G), by1 = k => a.L.find(x => x.k === k), cur = off ? G.ord.off || '' : G.ord.def || '', n = g.bases;
    return `<div class="dx-o" role="group" aria-label="${off ? '공격' : '수비'} 작전">${(off ? OFF : DEF).map(([k, t]) => { let id = k; if (k === 'bunt' && !n) { id = 'sbunt'; t = '기습번트'; } const x = by1(id), on = id === 'in' ? !!G.ord.inf : cur === id, s = !x ? '지금은 불가' : x.p != null ? `성공 ${pc(x.p)}%` : off ? `출루 ${pc(x.ob)}%` : id === 'ibb' ? '1루로 보냄' : n & 6 ? `실점 ${pc(x.rn)}%` : `출루 ${pc(x.ob)}%`; return `<button class="oc${a.k === id && id ? ' rec' : ''}" data-a="${id === 'in' ? 'minf' : 'mord'}" data-v="${id}" aria-pressed="${on}" ${x ? '' : 'disabled'}><b>${t}</b><span>${s}</span>${!x || !id ? '' : dl(x.d)}</button>`; }).join('')}</div>`;
  };
  const subs = G => { const a = adv(G), n = G.g.bases; return (bating(G) ? [['ph', 'bat', '대타', 0], ['pr', 'bolt', '대주자', !n]] : [['cp', 'swap', '투수 교체', !my(G).pen.length], ['df', 'squad', '수비 교체', 0]]).map(([k, i, t, d]) => `<button class="bt${a.sub && a.sub.k === k ? ' rec' : ''}" data-a="msub" data-v="${k}" ${d ? 'disabled' : ''}>${Art.i(i, 18)}${t}</button>`).join(''); };
  /* 아래쪽 조작부가 가리는 만큼 장면을 위로 올린다 */
  const inset = G => { if (!is3(G) || G.hand) return; const e = $('#mct'), x = $('#mx'), H = G.f.st.H || 1; let b = 0; if (e && x && !x.classList.contains('ply')) { const r = e.getBoundingClientRect(); b = r.height ? Math.max(0, root.innerHeight - r.top) : 0; } G.f.st.sht = [0, -clamp((b - 66) / 2 / H, 0, .15)]; };
  /* 타구가 날아다니는 동안에는 점수판만 남긴다 */
  const cel = G => { const e = $('#mx'); if (e) e.classList.add('cel'); lower(G); };
  const clean = (G, on) => { const x = $('#mx'); if (x) { x.classList.toggle('ply', !!on); inset(G); } };
  const ctl = (U.ctl = G => {
    const g = G.g, e = $('#mct'), x = $('#mx'); if (!e || !x) return; const m = my(G), w = G.wait, cmd = m && !m.auto, H = G.clu ? U.cluDock(G) : G.hero || G.du ? U.heroCtl(G) : null; if (g.over) { x.classList.remove('wt'); keep(e, ''); return; }
    if (H != null) { x.classList.remove('wt'); keep(e, H); inset(G); return; } const open = cmd && (w || G.op); x.classList.toggle('wt', !!open);
    if (open) { const a = adv(G), d = G.dl > 0 && w; keep(e, `<div class="dx"><div class="dx-h" ${w && w.why ? 'role="status"' : ''}><h3>${w && w.why ? esc(w.why) : situ(G)}</h3><p><b>코치</b>${esc(a.t)}</p>${a.k || a.sub ? '<button class="bt s" data-a="mrec">추천대로</button>' : ''}</div>${orders(G)}<div class="dx-f">${subs(G)}<button class="bt" data-a="mauto">코치에게 맡기기</button><span class="gr"></span>${d ? `<button class="bt h" data-a="mdir">${bating(G) ? '직접 치기' : '직접 던지기'}</button>` : ''}${w ? `<button class="bt p" data-a="mgo">${Art.i('play', 20)}진행</button>` : '<button class="bt" data-a="mops">작전판 닫기</button>'}</div></div>`); }
    else keep(e, `<div class="dk"><button class="db go" data-a="mgo">${w ? `${Art.i('play', 20)}진행` : `${Art.i('pause', 20)}${G.paused ? '멈출 예정' : '멈춤'}`}</button><div class="dk-v" role="group" aria-label="속도">${[1, 2, 4].map(v => `<button data-a="mspd" data-v="${v}" aria-pressed="${G.sp === v}">${v}배</button>`).join('')}</div><button class="db sp1" data-a="mspd" aria-label="속도 ${G.sp}배, 눌러서 바꾸기">${G.sp}배</button>${G.ch ? '' : `<button class="db" data-a="mskip" aria-label="건너뛰기">${Art.i('ff', 18)}<span class="w">건너뛰기</span></button>`}${m && !G.dir ? (m.auto ? '<button class="db" data-a="mauto">직접 지휘</button>' : '<button class="db" data-a="mops">작전</button>') : ''}${G.hero || G.dir && !G.ch ? `<label class="ck"><input type="checkbox" data-c="donly" ${U.dq(G).cfg.only ? 'checked' : ''}><span class="w">내 차례만</span></label>` : ''}</div>`);
    inset(G);
  });
  A.mdrw = () => { const x = $('#mx'), b = $('#mdw'), on = !x.classList.contains('sd'); x.classList.toggle('sd', on); b.setAttribute('aria-pressed', on); const e = on ? $('#msd .ib') : b; if (e) e.focus({ preventScroll: true }); };
  A.mops = () => { const G = U.G; G.op = !G.op; ctl(G); };
  /* 감독이 승부처를 직접 맡는다. 한 경기에 세 번 */
  A.mdir = () => { const G = U.G; if (!G.wait || !(G.dl > 0)) return; G.dl--; G.dn = 1; A.mgo(); };
  A.msnd = () => { U.setOpt('snd', Snd.on ? 0 : 1); U.sndOpt(); set('#msnd', Art.i(Snd.on ? 'snd' : 'mute')); };
  A.mvw = (v, b) => { const G = U.G; G.vw = U.S.cfg.vw = +v; if (is3(G) && G.vw) G.f.st.follow(() => null, 1, false); if (b) for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); };
  A.mspd = v => { const G = U.G; G.sp = U.S.cfg.sp3 = +v || (G.sp === 1 ? 2 : G.sp === 2 ? 4 : 1); if (is3(G)) G.f.st.sp = G.sp; ctl(G); };
  A.mord = v => { const G = U.G, k = bating(G) ? 'off' : 'def'; G.ord[k] = G.ord[k] === v ? '' : v; ctl(G); }; A.minf = () => { const G = U.G; G.ord.inf = G.ord.inf ? null : 'in'; ctl(G); };
  A.mrec = () => { const G = U.G, a = adv(G); if (a.sub) { if (!G.wait) { G.paused = true; G.want = a.sub.k; U.toast('이 타석이 끝나면 교체합니다.'); return; } return (a.sub.k === 'cp' ? A.mcp : A.mph)(a.sub.id); } if (a.k === 'in') G.ord.inf = 'in'; else G.ord[a.off ? 'off' : 'def'] = a.k; ctl(G); if (G.wait) A.mgo(); };
  A.mauto = () => { const G = U.G, m = my(G); m.auto = !m.auto; G.op = 0; U.toast(m.auto ? '투수 교체와 작전을 코치진에게 맡깁니다.' : '이제 직접 지휘합니다.'); if (m.auto && G.wait) A.mgo(); else ctl(G); };
  A.mgo = () => { const G = U.G; G.op = 0; if (G.wait) { const w = G.wait; G.wait = null; G.paused = false; w.res(); ctl(G); } else { G.paused = !G.paused; ctl(G); } };
  A.mset = () => { const G = U.G, o = U.opt, row = (t, h, d) => `<div class="stk g8"><b>${t}</b>${h}${d ? `<p class="sm mut">${d}</p>` : ''}</div>`; U.modal(`<div class="stk"><h2>경기 화면 설정</h2>${G.side && !G.dir ? row('멈추는 때', U.seg('stop', String(G.stop), [['0', '멈추지 않음'], ['1', '승부처만'], ['2', '타석마다']], 'mopt'), '승부처에서는 경기를 멈추고 작전을 묻습니다.') : ''}${G.dir ? '' : row('보여 주는 장면', U.seg('vw', String(G.vw), [['0', '주요 장면'], ['1', '타석'], ['2', '모든 공']], 'mvw'))}${row('그래픽', U.seg('gfx', String(o.gfx), [['auto', '자동'], ['2', '높음'], ['1', '보통'], ['0', '가볍게'], ['2d', '2D']], 'mopt'), U.use3() || o.gfx === '2d' ? '화면이 끊기면 한 단계 낮춰 보세요.' : '이 기기에서는 3D를 쓸 수 없어 2D로 보여 줍니다.')}${row('소리', U.seg('snd', String(o.snd), [['1', '켜기'], ['0', '끄기']], 'mopt'))}${row('중계 음성', U.seg('vo', String(o.vo), [['1', '켜기'], ['0', '끄기']], 'mopt'), '캐스터와 해설은 합성 음성입니다. 1배 속도에서 가장 많이 말합니다.')}${row('관중 소리', U.seg('cr', String(o.cr), [['0', '끄기'], ['1', '작게'], ['2', '보통'], ['3', '크게']], 'mopt'))}${row('중계 자막', U.seg('cap', String(o.cap), [['1', '켜기'], ['0', '끄기']], 'mopt'))}${row('홈런 다시 보기', U.seg('rep', String(o.rep), [['1', '켜기'], ['0', '끄기']], 'mopt'))}${G.hero || G.dir || G.dl != null && G.side ? U.duCfg(G.S, G) : ''}<p class="sm mut">화면을 누르면 진행 중인 장면이 빨라집니다. 스페이스 키로 멈추고 다시 진행합니다.</p></div>`, { cls: 'sm1', end: () => { if (live(G)) ctl(G); } }); };
  A.mopt = (v, b) => { const G = U.G, k = b.dataset.k; if (k === 'stop') G.stop = U.S.cfg.stop = +v; else { U.setOpt(k, k === 'gfx' ? (v === 'auto' || v === '2d' ? v : +v) : +v); if (k === 'snd' || k === 'vo' || k === 'cr') { U.sndOpt(); set('#msnd', Art.i(Snd.on ? 'snd' : 'mute')); } if (k === 'gfx') { if (is3(G) && v !== '2d') G.f.st.setQ(U.opt.gfx); else U.toast('다음 경기부터 바뀝니다.'); } } for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); };
  A.mskip = () => { const G = U.G; U.modal(`<div class="stk"><h2>건너뛰기</h2><p class="mut">건너뛰는 동안에는 ${G.hero || G.dir ? '내 타석과 투구도 자동으로 진행합니다.' : G.side ? '코치진이 대신 지휘합니다.' : '결과만 기록합니다.'}</p>${G.hero || G.dir ? '<button class="bt p" data-a="mskgo" data-v="hero">내 차례까지</button>' : ''}<button class="bt" data-a="mskgo" data-v="half">이번 공격이 끝날 때까지</button><button class="bt" data-a="mskgo" data-v="key">다음 승부처까지</button><button class="bt" data-a="mskgo" data-v="end">경기 끝까지</button></div>`, { cls: 'sm1' }); };
  A.mskgo = v => { const G = U.G; U.close(); G.skip = { k: v, inn: G.g.inn, top: G.g.top, n: 0 }; const m = my(G); if (m) { G.was = m.auto; m.auto = true; } rush(G, 60); lower(G); full(G); if (G.wait) { if (G.wait.steal) A.dst('no'); else A.mgo(); } if (G.du) U.heroAbort(G); };
  A.mquit = async () => { const G = U.G; if (G.g.over && !G.ch) return A.mfin(); if (G.ch || G.o.quit) { if (G.cr || await U.ask('그만둘까요?', G.ch ? '이 도전은 기록되지 않습니다.' : G.o.qt || '지금까지의 경기는 기록되지 않습니다.', [['계속하기', 0], ['그만두기', 1, 'p']])) { const q = G.o.quit || (() => U.go('title')); U.G = null; U.S = null; Snd.stop(); q(); } return; } if (await U.ask('경기를 그만 볼까요?', G.m.k === 9 ? '친선 경기를 끝냅니다.' : G.hero ? '남은 경기는 내 차례까지 자동으로 마칩니다.' : '남은 경기는 코치진이 자동으로 마칩니다.', [['계속 보기', 0], ['끝내기', 1, 'p']])) { if (G.m.k === 9) { U.G = null; U.S = null; return U.go('nwf', U.fr.p); } A.mskgo('end'); } };
  A.mfin = () => { const G = U.G; U.last = { i: G.m.i, wp: G.wp, wpt: G.wpt, bb: G.bb, pm: G.pm, home: G.g.h.id, away: G.g.a.id }; U.G = null; Snd.stop(); if (G.o.end) return G.o.end(G); if (G.m.k === 9) return U.go('frpost'); if (G.m.k === 3) return U.fdone(G.m); U.done(G.m.i); };
  /* 글쇠: 스페이스 진행·멈춤, 숫자 작전 */
  document.addEventListener('keydown', e => { const G = U.G, d = $('#dlg'); if (U.v !== 'match' || !G || (d && d.open) || e.ctrlKey || e.metaKey || e.altKey || G.hand) return; const t = e.target, b = t.closest && t.closest('button,input,select,textarea'); if (e.code === 'Space' && !b) { e.preventDefault(); if (G.g.over) { if (G.end) A.mfin(); } else A.mgo(); } else if (/^Digit[1-6]$/.test(e.code) && !(b && b.tagName !== 'BUTTON')) { const m = my(G); if (!m || m.auto) return; if (!$('#mct .oc')) { G.op = 1; ctl(G); } const x = document.querySelectorAll('#mct .oc')[+e.code.slice(5) - 1]; if (x && !x.disabled) x.click(); } });

  /* 선수 교체 */
  A.msub = k => { const G = U.G; if (!G.wait) { G.paused = true; G.want = k; ctl(G); U.toast('이 타석이 끝나면 교체할 수 있습니다.'); return; } subM(G, k); };
  const cand = (G, a, act, f, rec) => `<ul class="li">${a.map(p => `<li>${Face.html(p, 'h', { w: 48, h: 48, t: my(G).id, away: G.side === 'a' })}<span class="gr">${U.pl(p, { no: 0 })}${rec === p.id ? ' <span class="tag b1">코치 추천</span>' : ''}<br><span class="mut sm">${f(p)}</span></span>${U.ov(p.ov)}<button class="bt s p" data-a="${act}" data-v="${p.id}">투입</button></li>`).join('') || '<li class="mut">남은 선수가 없습니다.</li>'}</ul>`;
  const bl = p => `${U.posn(p)} · ${p.bt === 'S' ? '양타' : p.bt === 'L' ? '좌타' : '우타'} · 주력 ${Math.round(p.a.spd)}${p.s && p.s.AB ? ` · ${FC.avg3(p.s.H, p.s.AB)} ${p.s.HR}홈런` : ''}`;
  function subM(G, k) {
    const g = G.g, m = my(G), B = m.bench.map(id => m.pl[id]).filter(p => p.k === 'B'); let h = '';
    if (k === 'cp') { const r = Adv.relief(g, m); h = `<h2>투수 교체</h2><p>${esc(g.pitcher.n)}, 투구 ${m.pst.np}개. 다음 타자는 ${esc(g.batter.n)}(${g.batter.bt === 'L' ? '좌타' : g.batter.bt === 'S' ? '양타' : '우타'})입니다.</p>${cand(G, m.pen.map(id => m.pl[id]).sort(by(p => (r && p.id === r.id ? 999 : 0) + p.ov - (p.fat || 0) * .3, 1)), 'mcp', p => `${U.ROLE[m.role[p.id]] || '중간'} · ${p.th === 'L' ? '좌완' : '우완'} · ${U.line(p)}${(p.fat || 0) > 8 ? ` · 피로 ${Math.round(p.fat)}` : ''}`, r && r.id)}`; }
    else if (k === 'ph') { const th = g.pitcher.th, r = Adv.pinch(g, m); h = `<h2>대타</h2><p>${esc(g.batter.n)} 대신 나갑니다. 상대는 ${th === 'L' ? '좌완' : '우완'} ${esc(g.pitcher.n)}입니다.</p>${cand(G, B.sort(by(p => g.batVal(m, p, th), 1)), 'mph', bl, r && r.id)}`; }
    else if (k === 'pr') { const r = g.bs.map((u, i) => u && [i, m.pl[u.id]]).filter(Boolean); if (!r.length) return; if (!r.some(x => x[0] === G.pr)) G.pr = r[r.length - 1][0]; h = `<h2>대주자</h2>${U.seg('pr', String(G.pr), r.map(([i, p]) => [String(i), `${i + 1}루 ${esc(p.n)}`]), 'mprb')}${cand(G, B.sort(by(p => p.a.spd, 1)), 'mpr', bl)}`; }
    else { const i = G.df == null ? 0 : G.df, sl = m.order[i], P = m.pl[sl.id]; h = `<h2>수비 교체</h2><div class="row wrap g4">${m.order.map((x, j) => `<button class="bt s ${j === i ? 'p' : ''}" data-a="mdfs" data-v="${j}">${U.pos2[x.pos]} ${esc(m.pl[x.id].n)}</button>`).join('')}</div><p>${FC.POS[sl.pos]} ${esc(P.n)}(${Math.round(Rt.ovRaw(P, sl.pos))}) 자리에 넣을 선수를 고르세요.</p>${cand(G, B.sort(by(p => Rt.fam(p, sl.pos) * 100 + Rt.ovRaw(p, sl.pos), 1)), 'mdf', p => `${bl(p)} · 이 자리 ${Math.round(Rt.ovRaw(p, sl.pos))}`)}`; }
    U.modal(`<div class="stk">${h}</div>`, { cls: 'sm1' });
  }
  const did = (G, e) => { G.log.push({ t: Tx.misc(G.g, e) }); G.ad = null; U.close(); snap(G); scene(G); paint(G); subIn(G, e); };
  A.mcp = id => { const G = U.G; did(G, G.g.changeP(my(G), id)); }; A.mph = id => { const G = U.G, m = my(G); did(G, G.g.sub(m, m.idx, id, 'ph')); };
  A.mprb = v => { U.G.pr = +v; subM(U.G, 'pr'); }; A.mpr = id => { const G = U.G, m = my(G), u = G.g.bs[G.pr]; if (!u) return U.close(); did(G, G.g.sub(m, m.order.findIndex(x => x.id === u.id), id, 'pr')); };
  A.mdfs = v => { U.G.df = +v; subM(U.G, 'df'); }; A.mdf = id => { const G = U.G; did(G, G.g.sub(my(G), G.df || 0, id, 'df')); };
  /* 바뀐 선수 소개 */
  const subIn = async (G, e, sec = 1.9) => { if (G.skip || G.vw === 0 && !G.wait) return; const k = e.t === 'cp' ? 'pit' : e.t === 'ph' ? 'bat' : null; if (!k) { if (e.t === 'pr') say(G, [0, Cast.pick('pr', { b: G.g.eN(e.in) })]); flash(G, e.t === 'pr' ? '대주자' : '수비 교체', e.side, { sub: esc(G.g.eN(e.in)), s: 1.2 }); return T(G, 1); } lower(G, k, e.t === 'cp' ? '투수 교체' : '대타'); say(G, [0, e.t === 'cp' ? Cast.pick('pit', { p: G.g.eN(e.in) }) : Cast.pick('ph', { b: G.g.eN(e.in) }), 1]); if (is3(G)) { G.f.busy = false; G.f.sync(); await G.f.card(sec, k); } else await T(G, sec * .6); if (!G.wait) lower(G); };

  /* ================= 장면에 맞춰 바뀌는 것 ================= */
  const put = (G, q) => { if (!q || q.done) return; q.done = 1; G.seq.push(q); const v = G.v; v.b = Math.min(3, q.b); v.s = Math.min(2, q.s); v.np++; paintC(G); };
  U.put = put;
  const lefty = G => { const c = G.cur; return !!c && (c.b.bt === 'L' || c.b.bt === 'S' && c.p.th === 'R'); };
  /* 해설이 두 선수의 특징을 꺼낼 때 보는 상황 */
  const sit = G => { const g = G.g, st = g.fld.pst; return { inn: g.inn, d: g.bat.r - g.fld.r, p2: !!(g.bs[1] || g.bs[2]), n: g.bs.filter(Boolean).length, L: lefty(G), sp: st && st.start }; };
  const onEv = (G, k, d) => {
    if (!live(G) || G.skip) return; const v = G.v, q = G.q, us = G.side || G.hside, home = !v.top;
    if (G.flx && /^(land|over|catch|wall|miss)$/.test(k)) G.flx(); if (k === 'rel') lower(G); else if (k === 'whiff') Snd.whiff(); else if (k === 'mitt') Snd.mitt(q && q.v); else if (k === 'go') Snd.cheer(.4);
    else if (k === 'foul') { Snd.bat(-.6); put(G, q); Snd.sigh2(); } else if (k === 'hbp') { put(G, q); Snd.sigh(.5); }
    else if (k === 'call') { put(G, q); Snd.call(q); if (q.s >= 3) v.out = Math.min(3, v.out + 1), bug(G); }
    else if (k === 'contact') { put(G, q); clean(G, 1); G.E = d.E; far(G, d); if (G.nb) G.nb = 0; else Snd.bat(clamp((d.E.v - 110) / 60, -1, 1), d.E.v); pz(G); }
    else if (k === 'over') { Snd.cheer(!us || (us === 'h') === home ? 1.6 : .7); }
    else if (k === 'land') { const h = Tx.isHit(d.ev.k); if (h) { Snd.cheer(!us || (us === 'h') === home ? .9 : .4); flash(G, Tx.KN[d.ev.k], d.ev.top ? G.g.a.id : G.g.h.id, { s: 1.05 }); } }
    else if (k === 'catch') { if (!d.err) { v.out = Math.min(3, v.out + 1); bug(G); Snd.mitt(120); if (d.dive || d.wall) Snd.cheer(.7); else Snd.sigh(.35); } }
    else if (k === 'judge') { if (d.out) { v.out = Math.min(3, v.out + 1); bug(G); Snd.call({ out: 1 }); } else Snd.call({ safe: 1 }); }
    else if (k === 'run') { if (d && d.all) { v.r = d.all.slice(); v.bs = [null, null, null]; } else v.r[v.top ? 0 : 1]++; bug(G); if (G.lv > 1.2) Snd.cheer(.6); } else if (k === 'boom') Snd.boom(); else if (k === 'bat') Snd.bat(1, d.v);
    else if (k === 'field' || k === 'throw') { if (k === 'field') Snd.mitt(95); if (d && d.dive) Snd.cheer(.6); } else if (k === 'leap') Snd.cheer(.3);
    if (k === 'contact' || k === 'mitt' && q && q.s >= 3) Snd.rally(); const x = Cast.show(k, Object.assign({ ev: G.ev, n: v.out }, d, k === 'run' && d && d.id ? { rn: G.g.eN(d.id) } : null, { nm: G.cur && G.cur.b.n, L: lefty(G) }), q); if (x && !(x[2] < 0 && G.sp > 2)) say(G, x, 2.6, x[2] < 0 && Math.random() < .25);
  };

  /* ================= 진행 ================= */
  const why = G => { const g = G.g, m = my(G); if (!m || m.auto) return ''; if (G.stop === 0) return ''; if (g.fld === m) { const r = m.pst.np / m.pst.lim, k = m.P + (r > 1.14 ? 'b' : 'a'); if (r > .93 && !G.warn[k] && m.pen.length) { G.warn[k] = 1; return `${josa(g.pitcher.n, '이/가')} 공 ${m.pst.np}개를 던졌습니다. ${r > 1.14 ? '많이 지쳤습니다.' : '힘이 떨어질 때가 됐습니다.'}`; } } if (G.stop === 2) return situ(G); if (g.lev() >= LV) return `${bating(G) ? '승부처' : '위기'}, ${situ(G)}`; return ''; };
  const hold = (G, w) => new Promise(res => { clean(G); lower(G); G.wait = { why: w, res }; ctl(G); if (w && w !== '잠깐 멈췄습니다.' && is3(G) && G.f.B) { G.f.busy = false; G.f.sync(); const f = G.f, v = bating(G) || !my(G) ? f.vBat(0) : f.vPit(); f.ready(0); f.st.cut(Object.assign({}, v, { h: v.h * 1.25 })); f.st.go(Object.assign({}, v, { h: v.h * 1.1 }), 5, u => u); } if (G.want) { const k = G.want; G.want = null; subM(G, k); } });
  const push = (G, x) => { G.log.push(x); };
  const outsT = n => n ? `${n}사` : '무사', onT = b => { const a = ['1', '2', '3'].filter((_, i) => b[i]); return a.length === 3 ? '만루' : a.length ? a.join('·') + '루' : ''; };
  const key = (ev, lv) => ev.walkoff || ev.runs.length || ev.k === '2B' || ev.k === '3B' || ev.k === 'HR' || lv > 2.1 || (ev.k === 'DP' && lv > 1.1) || (ev.k === 'E' && lv > .9) || (ev.k === 'K' && ev.out1 >= 3 && lv > 1.3);
  async function loop(G) {
    const g = G.g; await G.up; if (!live(G)) return; await intro(G); if (!live(G)) return; push(G, { h: `${g.inn}회${g.top ? '초' : '말'} ${nm(g.bat)} 공격` }); paint(G);
    while (!g.over && live(G) && !G.cr) {
      if (G.skip) { const s = G.skip; if ((s.k === 'half' && (s.inn !== g.inn || s.top !== g.top)) || (s.k === 'key' && s.n && g.lev() >= LV) || (s.k === 'hero' && s.n && U.heroUp(G))) { G.skip = null; rush(G, 1); const m = my(G); if (m) m.auto = !!G.was; if (is3(G)) G.f.busy = false; G.seq = []; G.E = null; snap(G); scene(G); paint(G); if (G.dir && g.newHalf && g.inn + (g.top ? 0 : 1) > 1) { await hcard(G); if (!live(G)) return; } } }
      if (!G.skip && G.hero) { await U.heroHold(G); if (!live(G)) return; }
      if (!G.skip) { const w = why(G); if (w) await hold(G, w); else if (G.paused) await hold(G, '잠깐 멈췄습니다.'); lower(G); }
      if (!live(G)) return; await turn(G);
    }
    if (live(G)) { if (G.cr) { clean(G); await U.chEnd(G, G.cr); } else await fin(G); }
  }
  async function intro(G) {
    if (G.ch) { const b = $('#chst'); if (b) { b.disabled = false; b.textContent = b.dataset.t; b.focus({ preventScroll: true }); } const l = $('#ldp'); if (l) l.classList.add('ok'); await new Promise(r => { G.go = r; }); if (!live(G)) return; full(G); Cast.start(); Snd.crowd(G.crowd, .5); snap(G); scene(G); paint(G); return; }
    const g = G.g, H = T_(G.m.h), pk = FC.PARKS[H.park]; const e = $('#mfs'); if (e) e.classList.add('rd'); Cast.start(); Snd.crowd(G.crowd, .1);
    const po = G.m.k === 1 && RN[G.m.rn], op = [0, Cast.pick(!po ? 'open' : G.m.rn === 'WC' ? 'openW' : 'openP', { city: pk.s, a: nm(g.a), h: nm(g.h), rn: po, gn: G.m.gn })], od = Math.min(5, Snd.dur(op) + .2); say(G, op, 4); if (is3(G)) { G.f.st.sp = 1; await G.f.intro(Math.max(3.1, od)); } else await T(G, Math.max(1.6, od)); if (!live(G)) return; full(G); G.ev = null;
    if (!G.skip) { say(G, [0, Cast.pick('sp', { a: nm(g.a), h: nm(g.h), pa: g.a.pl[g.a.P].n, ph: g.h.pl[g.h.P].n })], 3); lower(G, 'pit', '선발'); if (is3(G)) await G.f.card(Math.max(1.9, Math.min(4, Snd.left())), 'pit'); else await T(G, Math.max(1.4, Math.min(4, Snd.left()))); lower(G); if (live(G) && !G.skip) { const o = Math.random() < .5 ? [1, Cast.pick(po ? 'aPo' : 'aPre')] : Cast.half(g); say(G, o, 2.6); await T(G, G.sp < 2 ? Math.min(3, Snd.left()) : .2); } }
  }
  /* 응원단: 공격하는 팀 타자의 이름을 외친다. 승부처일수록 커진다 */
  const rally = G => { const g = G.g, lv = G.lv; Snd.crowd(G.crowd, clamp((lv - .7) / 2.4, 0, 1)); if (G.skip || G.sp > 2 || G.crowd < .3) return Snd.rally(); Snd.rally({ n: g.batter.n, home: g.bat === g.h, hot: lv > 2.3 ? 2 : lv > 1.4 || g.bs[1] || g.bs[2] ? 1 : 0 }); };
  U.rally = rally;
  async function turn(G) {
    const g = G.g, f = G.f, fast = !!G.skip, ord = {}, m = my(G); if (G.skip) G.skip.n++; G.ad = null;
    if (G.dir) { if (bating(G)) ord.off = G.ord.off || null; } else if (m && !m.auto) { if (bating(G)) { if (G.ord.off) ord.off = G.ord.off; } else { if (G.ord.def) ord.def = G.ord.def; if (G.ord.inf) ord.inf = 'in'; } } if (G.stl) { ord.off = 'steal'; G.stl = 0; }
    if (!fast && is3(G)) f.st.sp = G.sp;
    const fresh = g.newHalf, pre = g.pre({ ord }); let np = null; G.ord = {}; G.ev = null;
    for (const e of pre) {
      push(G, { t: Tx.misc(g, e) }); if (G.skip) continue; if (!live(G)) return;
      if (e.t === 'sb' || e.t === 'cs') { if (G.vw === 0 && g.lev() < .8) { say(G, [0, Tx.misc(g, e)]); await T(G, .6); } else { G.q = null; await f.walk([{ id: e.id, from: e.to - 1, to: e.to, out: e.t === 'cs' }].concat(e.w ? [{ id: e.w, from: e.to - 2, to: e.to - 1 }] : []), G.sp, id => who(G, id), true); if (!live(G)) return; flash(G, e.t === 'sb' ? (e.w ? '더블 스틸' : '도루 성공') : '도루 실패', e.t === 'sb' ? g.bat.id : g.fld.id, { s: 1.1 }); say(G, [1, Cast.pick(e.t === 'sb' ? 'aSB' : 'aCS')]); await T(G, .5); } }
      else if (e.t === 'wp') { flash(G, '폭투', '#141815', { s: 1 }); say(G, [0, Cast.pick('wp'), 1]); await T(G, 1); }
      snap(G); scene(G); paint(G); if (e.t === 'cp' || e.t === 'ph' || e.t === 'pr' || e.t === 'df') { if (e.t === 'cp' || e.t === 'ph') np = e.t; await subIn(G, e, 1.7); }
    }
    if (!live(G)) return; if (g.out >= 3) { if (G.hero || G.dir) U.heroAfter(G); { const h = g.checkHalf(); if (G.ch && (G.cr = G.ch.check(G, null, h))) return; return half(G, h); } }
    const b = g.batter, p = g.pitcher, st = g.fld.pst, np0 = st.np, lv = G.lv = g.lev(), ctx = `${g.inn}회${g.top ? '초' : '말'} ${outsT(g.out)} ${onT(g.bs)} · ${b.n}`, side = g.top ? 'a' : 'h', wp0 = G.wp[G.wp.length - 1], up = !G.skip && Cast.up(g.bat.idx + 1, b, g.bat.bat[b.id] || FC.zb(), onT(g.bs), g.bs.filter(Boolean).length, { inn: g.inn, top: g.top, out: g.out, d: g.bat.r - g.fld.r, p2: !!(g.bs[1] || g.bs[2]), p3: !!g.bs[2], lead: fresh }); let z, seq;
    G.seq = []; G.E = null; G.q = null; if (!G.skip) { snap(G); scene(G); paint(G); rally(G); }
    if (!G.skip) G.kn = np || lv > 1.5 || Math.random() < .3 ? Cast.know(b, p, Object.assign(sit(G), { ph: np === 'ph', pit: np === 'cp' || !np && Math.random() < .35 })) : null; if (!G.skip && (G.hero || G.dir || G.dn)) G.up2 = up;
    const hand = !G.skip && (G.hero || G.dir || G.dn) ? await U.heroTurn(G) : null; G.dn = 0; if (!live(G)) return; if (hand && hand.again) { G.ord = { off: hand.again }; return; } if (hand) { if (hand.pf) G.st.pf++; z = hand.z; seq = hand.seq; } else { z = g.decide(); seq = Tx.seq(p, z, FC.R, np0, st.lim); }
    let ev = null, E = null, hr = 0, ln = null, see = false; const settle = () => { ev = G.ev = g.apply(z); ev.seq = seq; ev.tn = nm(ev.top ? g.a : g.h); E = z.dist && G3 && FC.evOf ? FC.evOf(z, b.id) : null; hr = ev.k === 'HR' && G.m.k === 0 ? b.s.HR + g[side].bat[b.id].HR : 0; ln = Tx.pa(g, ev, FC.R, hr); see = !G.skip && (hand || G.vw > 0 || key(ev, lv)); G.af = !G.skip && see ? Cast.after(g, ev, seq, E, { np: st.np, lim: st.lim, so: g[side === 'a' ? 'h' : 'a'].pit[p.id].SO }) : null; return ev; };
    /* 승부처: 타구가 나간 뒤 고른 것에 따라 결과가 정해진다 */
    const lt = hand && !hand.skip && !G.skip && U.late ? U.late(G, z) : null; if (lt) { G.ev = lt.ev; lt.ev.seq = seq; lt.fin = r => { z = lt.z(r); z.np = hand.z.np; lt.r = r; lt.ev2 = settle(); if (lt.done) lt.done(ev); return ev; }; await show(G, lt.ev, 0, lt); if (lt.off) lt.off(); if (!live(G)) return; if (!ev) lt.fin('auto'); } else settle();
    /* 장면 */
    if (lt) { if (ev.runs.length || lt.r === 'ok') see = !G.skip; } else if (see) {
      if (!hand || hand.skip) { G.v.np = np0; const star = G.n === 0 || lv > 1.7 || fresh || Math.random() < (G.kn ? .55 : .16); lower(G, 'bat'); say(G, up, 2.2); if (!hand && star && G.sp < 4 && seq.length) { const kn = G.kn && G.sp < 2 && Snd.dur(up); if (is3(G)) await f.card(kn ? clamp(Snd.left(), 1.35, 3) : 1.35, 'bat'); else if (kn) await T(G, Math.min(3, Snd.left())); if (!live(G)) return; if (G.kn) { say(G, G.kn, 2.4); G.kn = null; if (kn) await T(G, clamp(Snd.left() - 1.6, 0, 1.6)); if (!live(G)) return; } } await pitches(G, seq, G.vw === 2 ? 2 : 1, z); if (!live(G)) return; lower(G); }
      if (!G.skip) { await show(G, ev, hr); if (!live(G)) return; }
    } else if (!G.skip) { if (is3(G)) { f.busy = false; f.idle(); } G.seq = seq.slice(-6); paintC(G); say(G, [0, ln[0]], 2.4); await T(G, .95); if (!live(G)) return; }
    if (hand) clean(G); G.n++; if (hand && U.recPA) U.recPA(G, hand, { ev, seq, E, lt, b, p });
    /* 기록 */
    const wp1 = g.winProb(); G.wp.push(wp1); G.wpt.push({ t: `${b.n} ${Tx.KN[ev.k] || ''}`, i: `${ev.inn}회${ev.top ? '초' : '말'}`, d: wp1 - wp0, r: ev.runs.length }); (G.pas[b.id] = G.pas[b.id] || []).push([Tx.short(ev), Tx.isHit(ev.k) ? 'h' : /BB|HBP/.test(ev.k) ? 'w' : 'o']);
    const pm = G.pm[p.id] = G.pm[p.id] || {}; for (const q of seq) { const x = pm[q.c] = pm[q.c] || { n: 0, v: 0, w: 0 }; x.n++; x.v += q.v; if (q.r === 'S') x.w++; } if (z.dist && z.bt) G.bb.push({ s: side, id: b.id, a: z.ang, d: z.dist, k: ev.k, bt: z.bt, v: E ? E.v : 0 });
    push(G, { c: ctx, r: Tx.KN[ev.k] === '내야 땅볼' ? (z.bt === 'G' ? '땅볼' : z.bt === 'L' ? '직선타' : '뜬공') : Tx.KN[ev.k], z: Tx.isHit(ev.k) ? 'h' : /BB|HBP/.test(ev.k) ? 'w' : '', t: ln.join(' '), s: ev.runs.length }); if (!G.skip) { const r = $('#msr'); if (r) r.textContent = ln.join(' '); }
    if (G.hero || G.dir || hand) U.heroAfter(G); const af = !G.skip && G.af, h = g.checkHalf(); if (G.ch && (G.cr = G.ch.check(G, ev, h))) { if (!G.skip) await T(G, .5); return; } G.af = null; const sc = see && !G.skip && Cast.score(ev); if (sc) { if (Snd.left() > .8 && G.sp < 2) await T(G, Math.min(1.4, Snd.left() - .5)); say(G, sc, 3); if (af && G.sp < 2) await T(G, Math.min(3.2, Snd.left())); if (!live(G)) return; } if (af) say(G, af, 2.8);
    if (!h) { if (!G.skip) { G.seq = see ? G.seq : []; snap(G); if (see) { await T(G, Math.max(af ? .9 : .35, G.sp > 1 ? 0 : Math.min(3.2, Snd.left()))); if (!live(G)) return; } /* 끝내기 장면은 경기가 끝날 때까지 이어 간다 */ if (g.over && is3(G) && f.mb) return; if (is3(G)) f.busy = false; scene(G); paint(G); } else if (G.skip.n % 14 === 0) { snap(G); paint(G); await zz(0); } }
    else { if (!G.skip && G.sp < 2) await T(G, Math.min(2.8, Snd.left())); if (live(G)) await half(G, h); }
  }
  async function pitches(G, seq, mode, z) {
    const f = G.f; let i = 0; if (!seq.length) return; const bn = z.bnt || z.k === 'SH' || z.k === 'FCB';
    if (mode === 1 && seq.length > 1) { if (is3(G)) { f.st.cut(f.vPitch()); f.ready(.1); } for (; i < seq.length - 1; i++) { await T(G, seq.length > 6 ? .1 : .16); if (!live(G) || G.skip) return; put(G, seq[i]); } await T(G, .2); }
    for (; i < seq.length; i++) {
      const q = G.q = seq[i], l = i === seq.length - 1; if (!live(G) || G.skip) return;
      if (is3(G)) await f.pitch(G.sp, q, { bunt: bn && l, big: z.k === 'HR' && l, keep: mode === 1 && i > 0 });
      else { await f.pitch(G.sp, q); if (!live(G) || G.skip) return; if (q.r !== 'X') { if (q.r === 'S') Snd.whiff(); if (q.r !== 'F') Snd.mitt(q.v); if (q.r === 'S' || q.r === 'F') await f.anim(110 / G.sp, u => { f.sw = u; }); onEv(G, q.r === 'F' ? 'foul' : q.r === 'H' ? 'hbp' : 'call', {}); await f.catchBall(G.sp); f.sw = 0; } }
      if (!live(G) || G.skip) return; put(G, q); if (!l) { if (G.kn && i > 0 && Snd.left() < .7) { say(G, G.kn, 2.4); G.kn = null; } await T(G, .15); }
    }
  }
  const show = (U.show = async (G, ev, hr, lt) => {
    const f = G.f, sp = lt ? 1 : G.sp; let k = ev.k; const  g = G.g, inf = id => who(G, id), T1 = ev.top ? g.a.id : g.h.id, T2 = ev.top ? g.h.id : g.a.id, us = G.side || G.hside, mine = us && (ev.top ? 'a' : 'h') === us, q = ev.seq[ev.seq.length - 1];
    const pals = !ev.top && g.inn >= 9 && is3(G) && sp <= 2 && (ev.walkoff || lt) ? g.h.order.map(x => inf(x.id)) : null; if (pals) f.pals(pals.filter(p => p.id !== ev.b && !ev.bs0.includes(p.id)), true);
    Snd.rally(); if (k === 'K') { Snd[mine ? 'sigh' : 'cheer'](.6); say(G, Cast.out(ev, { n: ev.out1, r: !!(ev.bs0[1] || ev.bs0[2]), nm: G.cur && G.cur.b.n })); flash(G, '삼진', T2, { s: 1.1, sub: ev.z.look ? '루킹' : '헛스윙' }); if (is3(G)) await f.after('K', sp, G.lv > 1.5); else await T(G, .8); }
    else if (k === 'BB' || k === 'IBB' || k === 'HBP') { say(G, Cast.out(ev, { n: ev.out1, nm: G.cur && G.cur.b.n })); flash(G, k === 'BB' ? '볼넷' : k === 'IBB' ? '고의4구' : '몸에 맞는 공', T1, { s: 1 }); await f.walk(ev.moves, sp, inf); for (let i = 0; i < ev.runs.length; i++) onEv(G, 'run', { id: ev.runs[i] }); }
    else {
      if (!is3(G)) { Snd.bat(k === 'HR' ? .8 : Tx.isHit(k) ? .4 : 0); if (k === 'HR' || Tx.isHit(k)) setTimeout(() => Snd.cheer(k === 'HR' ? 1.4 : .7), 700 / sp); G.E = FC.evOf ? FC.evOf(ev.z, ev.b) : null; say(G, Cast.show('contact', { ev, E: G.E })); }
      await f.hit(ev, sp, inf, lt); if (!live(G) || G.skip) return; if (lt) { if (!lt.ev2) return; ev = lt.ev2; k = ev.k; if (lt.r === 'ok') G.st.dv = (G.st.dv || 0) + 1; } if (!is3(G)) say(G, Cast.result(ev, { n: ev.out1, nm: G.cur && G.cur.b.n }));
      if (k === 'HR') { const mx = $('#mx'); if (is3(G) && mx) mx.classList.add('cel'); /* 얼굴이 보이게 글자는 아래쪽에 */ flash(G, Tx.HRN[Math.max(1, ev.runs.length)], T1, { big: 1, low: is3(G), s: 1.9, sub: hr ? `시즌 ${hr}호` : '' }); if (is3(G)) { await T(G, 1.3); if (live(G) && !G.skip && sp <= 2 && U.opt.rep !== 0) { /* 다시 보기에서는 큰 글자를 걷고, 표는 공이 날아가는 쪽 아래에 둔다 */ $('#mfl').className = 'fl'; full(G, `<div class="rp"><b>다시 보기</b><dl><div><dt>타구 속도</dt><dd>${G.E.v}<small>km/h</small></dd></div><div><dt>발사각</dt><dd>${G.E.a}<small>도</small></dd></div><div><dt>비거리</dt><dd>${ev.z.dist}<small>m</small></dd></div>${q ? `<div><dt>공략한 공</dt><dd class="t">${(FC.PITCH[q.c] || {}).n} ${q.v}<small>km/h</small></dd></div>` : ''}</dl></div>`, 'rpl' + (f.L ? ' lh' : '')); f.st.sp = 1; if (G.af) { say(G, G.af, 3); G.af = null; } await f.replay(ev, q, 2.7); full(G); } } else await T(G, 1.2); if (mx) mx.classList.remove('cel'); }
      else if (k === 'DP' || k === 'LDP') { flash(G, '병살', T2, { s: 1.2 }); await T(G, .5); } else if (k === 'E') { flash(G, '실책', '#141815', { s: 1.1 }); await T(G, .4); } else if (ev.oh) { flash(G, '홈에서 아웃', T2, { s: 1.1 }); await T(G, .5); }
    }
    /* 플레이가 끝나도 다음 타자가 정해질 때까지 지난 타자의 카드는 다시 띄우지 않는다 */ { const x = $('#mx'); if (x && x.classList.contains('ply')) x.classList.add('old'); } clean(G); if (!live(G) || G.skip) return; const [a0, h0] = ev.sc0, [a1, h1] = ev.sc1, d0 = ev.top ? a0 - h0 : h0 - a0, d1 = ev.top ? a1 - h1 : h1 - a1;
    if (ev.walkoff) { const mb = pals && f.B && f.mob; if (mb) { cel(G); G.v.r = ev.sc1.slice(); G.v.bs = [null, null, null]; bug(G); } say(G, [0, Cast.pick('walk'), 2], 4); flash(G, k === 'HR' ? '끝내기 홈런' : '끝내기', T1, { big: 1, low: mb, s: mb ? 2.8 : 2.2, sub: `${nm(g.a)} ${a1} : ${h1} ${nm(g.h)}` }); Snd.cheer(1.8); if (mb) await f.mob(ev, pals); else await T(G, 1.6); } else if (d0 < 0 && d1 > 0) { flash(G, '역전', T1, { big: 1, s: 1.7, sub: `${nm(g.a)} ${a1} : ${h1} ${nm(g.h)}` }); await T(G, 1.2); } else if (d0 < 0 && d1 === 0) { flash(G, '동점', T1, { s: 1.5, sub: `${a1} : ${h1}` }); await T(G, .9); }
  });
  async function half(G, h) {
    const g = G.g; Snd.rally(); if (!h) return; push(G, { h: Tx.misc(g, h) }); G.seq = []; G.E = null; G.q = null; if (h.end) { snap(G); return; } push(G, { h: `${g.inn}회${g.top ? '초' : '말'} ${nm(g.bat)} 공격` }); if (G.skip) { snap(G); return; }
    lower(G); if (is3(G)) { G.f.busy = false; if (G.tod === 'dusk' && g.inn >= 4 && !g.park.dome) { G.tod = 'night'; const o = G.f.o; o.time = 'night'; G.f.st.setPark({ park: o.park, home: o.home, away: o.away, time: 'night', crowd: o.crowd }); G.f.st.park.base = [.08, .10]; } }
    await hcard(G); if (live(G)) g.newHalf = true;
  }
  async function hcard(G) {
    const g = G.g; const s = g.bat, t = T_(s.id), nx = [0, 1, 2].map(i => s.order[(s.idx + i) % 9]); full(G, `<div class="hb"><h2 style="--c:${t.c};--i:${t.ink}"><b>${g.inn}회${g.top ? '초' : '말'}</b>${nm(s)} 공격</h2>${lineT(G, 1)}${G.dir ? `<p class="hb-r">${bating(G) ? '공격' : '수비'} 차례입니다. ${(d => d > 0 ? `${d}점 앞서고 있습니다.` : d < 0 ? `${-d}점 뒤지고 있습니다.` : '동점입니다.')(my(G).r - my(G).opp.r)}</p>` : ''}<div class="hb-n">${nx.map((x, i) => { const p = s.pl[x.id]; return `<div>${Face.html(p, 'h', { w: 52, h: 52, t: s.id, away: s === g.a })}<span><b>${esc(p.n)}</b><small>${(s.idx + i) % 9 + 1}번 ${U.pos2[x.pos]}</small></span></div>`; }).join('')}</div></div>`, 'hbx'); snap(G); scene(G); paint(G); const hl = Cast.half(g); say(G, hl, 3); Snd.crowd(G.crowd, .1);
    const sec = G.vw === 0 ? 1.3 : G.sp > 1 ? 2.5 : clamp(Snd.dur(hl), 2.5, 3.8); if (is3(G)) { G.f.st.sp = G.sp; await G.f.sweep(sec); } else await T(G, sec); if (!live(G)) return; full(G);
  }
  const RN = { WC: '와일드카드 결정전', SPO: '준플레이오프', PO: '플레이오프', KS: '한국시리즈' }, NX = { WC: RN.SPO, SPO: RN.PO, PO: RN.KS };
  async function fin(G) {
    const { g, m, S } = G, d = g.h.r - g.a.r, w = d > 0 ? g.h : d < 0 ? g.a : null; push(G, { h: `경기 종료. ${nm(g.a)} ${g.a.r} : ${g.h.r} ${nm(g.h)}` }); const was = G.skip; G.skip = null; rush(G, 1); G.wait = null; lower(G);
    if (m.k === 9) { m.r = [g.a.r, g.h.r]; m.s = 1; m.w = g.res.win; m.l = g.res.lose; m.v = g.res.sv; let bs = -99; for (const s of [g.h, g.a]) { for (const id in s.bat) { const v = L.gsB(s.bat[id]) + (s === w ? 60 : 0); if (v > bs) { bs = v; m.mvp = id; } } for (const id in s.pit) { const v = L.gsP(s.pit[id]) * .95 + (s === w ? 60 : 0); if (v > bs) { bs = v; m.mvp = id; } } } } else if (m.k === 3) FC.Cr.recFarm(S, m, g, 1); else L.record(S, m, g);
    /* 말 공격 없이 끝났으면 마지막 수비는 홈 팀이다. 교대된 것으로 넘어간 표시를 되돌린다 */
    if (g.h.line.length < g.inn) g.top = true; G.end = 1; G.seq = []; G.E = null; snap(G); if (is3(G)) { G.f.busy = !!G.f.mb; G.f.st.sp = 1; } scene(G); paint(G); if (U.recEnd) U.recEnd(G);
    /* 가을야구: 시리즈 전적, 다음 단계 진출, 한국시리즈 우승 */
    const sr = w && m.k === 1 && S.po ? S.po.r[S.po.cur] : null, up = sr && sr.win === w.id, ks = up && sr.k === 'KS', sw = sr ? sr.w[w.id === sr.hi ? 0 : 1] : 0, sl = sr ? sr.w[w.id === sr.hi ? 1 : 0] : 0, sub = ks ? `${S.y} 한국시리즈` : up ? `${NX[sr.k]} 진출` : sr && sr.k !== 'WC' ? `${RN[sr.k]} ${sw}승 ${sl}패` : '';
    say(G, [0, w ? Cast.pick(ks ? 'champ' : up ? 'adv' : 'end', { w: nm(w), nr: up && !ks ? NX[sr.k] : '', x: Math.max(g.a.r, g.h.r), y: Math.min(g.a.r, g.h.r) }) : Cast.pick('tie', { x: g.a.r, y: g.h.r }), 1], 5); if (w) setTimeout(() => { if (live(G)) say(G, Cast.wrap(w, w === g.h ? g.a : g.h, ks ? 'ks' : up ? 'up' : ''), 4); }, Math.max(1200, Snd.left() * 1000 + 250));
    if (w) { Snd.cheer(ks ? 1.8 : 1.4); const t = T_(w.id); const mb = is3(G) && G.f.mb; if (is3(G)) { G.f.party(t); if (mb) G.f.mobOut(); else if (w === g.fld) { cel(G); G.f.win(g.top); } else G.f.idle(); } else if (G.f.party) G.f.party(t); if (!was) flash(G, `${nm(w)} ${ks ? '우승' : '승리'}`, w.id, { big: 1, low: mb || (is3(G) && w === g.fld), s: ks ? 6 : 2.4, sub }); if (ks && !was) for (const d of [2.6, 5.2]) T(G, d).then(() => { if (live(G) && G.f.party) { G.f.party(t); Snd.cheer(1.3); if (is3(G)) { G.f.st.park.flash('우승', t.c); G.f.st.park.roar(w === g.h ? 1 : 0, 1, 6); } } }); } else { flash(G, '무승부', '#141815', { big: 1, s: 1.8 }); if (is3(G)) G.f.idle(); }
    await T(G, was ? .4 : ks ? 7.4 : w && w === g.fld && is3(G) ? 4 : 2.1); if (!live(G)) return; const N = id => esc(g.eN(id)), mv = m.mvp ? S.pl[m.mvp] : null, ms = mv ? (g.h.pl[mv.id] && (g.h.bat[mv.id] || g.h.pit[mv.id]) ? g.h : g.a) : null, res = g.res || {};
    full(G, `<div class="en"><div class="en-s">${[g.a, g.h].map((s, i) => `<div style="--c:${T_(s.id).c};--i:${T_(s.id).ink}"><span>${nm(s)}</span><b>${s.r}</b></div>`).join('')}</div>${lineT(G)}<div class="en-b">${mv ? `<div class="en-m">${Face.html(mv, 'b', { w: 84, h: 104, t: ms.id, away: ms === g.a })}<div><small>수훈 선수</small><b>${esc(mv.n)}</b><span>${ms.bat[mv.id] && ms.bat[mv.id].PA ? tdB(ms.bat[mv.id]) + (ms.bat[mv.id].RBI ? ` ${ms.bat[mv.id].RBI}타점` : '') : tdP(ms.pit[mv.id])}</span></div></div>` : ''}<dl>${res.win ? `<div><dt>승</dt><dd>${N(res.win)}</dd></div><div><dt>패</dt><dd>${N(res.lose)}</dd></div>${res.sv ? `<div><dt>세이브</dt><dd>${N(res.sv)}</dd></div>` : ''}` : '<div><dt>결과</dt><dd>무승부</dd></div>'}</dl><button class="bt p big" data-a="mfin">${G.o.nx || '경기 결과 보기'}</button></div></div>`, 'enx');
  }
  Object.assign(U, { who, mScene: scene, mSnap: snap, mLower: lower, mCel: cel, mFull: full, mT: T, wpv, lineT, isLive: live });
})(typeof window !== 'undefined' ? window : globalThis);

/* 처음 화면: 살아 있는 구장 장면 위에 메뉴를 놓는다. 고른 항목에 따라 카메라가 옮겨 간다 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { D, L, Art, esc } = FC, V = U.views, A = U.act, tn = L.tn, $ = U.$, T_ = id => FC.TEAMS[id] || FC.TEAMS.FA;
  const lamps = `<span class="tt-l" role="img" aria-label="볼 셋, 스트라이크 둘"><b>B</b><i class="b"></i><i class="b"></i><i class="b"></i><b>S</b><i class="s"></i><i class="s"></i></span>`;
  /* [이름표, 이름, 설명, 오른쪽에 붙는 내 기록] */
  const M = () => { const R = U.rec, st = Object.values(R.ch).reduce((a, x) => a + (x.s || 0), 0); return [
    ['now', '바로 타석에 서기', '9회말 2사 만루, 타석에는 김도영'],
    ['mgr', '감독 모드', '작전, 트레이드, 드래프트까지 지휘'],
    ['ply', '선수 모드', '신인이나 실제 선수가 되어 직접 뛰기'],
    ['fr', '친선 경기', '두 팀을 골라 직접 뛰거나 지휘'],
    ['derby', '홈런 더비', '아웃 일곱 개 전에 담장 넘기기', R.derby.best ? `최고 ${R.derby.best}개` : ''],
    ['chal', '명장면 도전', '승부가 갈리는 열다섯 장면', st ? `별 ${st}/${U.CH.length * 3}` : ''],
    ['run', '도장깨기', '드림팀을 뽑아 여덟 구단 꺾기', R.run.best ? `최고 ${R.run.best}승` : ''],
    ['rec', '기록실', '직접 친 기록과 업적', U.achN()[0] ? `업적 ${U.achN().join('/')}` : '']
  ].filter(m => !/derby|run|rec/.test(m[0]) || V[m[0]]); };
  const row = (m, on) => `<button class="tm-b k-${m[0]}${on ? ' on' : ''}" data-a="tt" data-v="${m[0]}" data-k="${m[0]}"><b>${m[1]}</b><span>${m[2]}</span>${m[3] ? `<em>${m[3]}</em>` : ''}</button>`;
  const cont = () => { const m = FC.Sv.metas[0]; return m ? `<button class="tm-b go on" style="--c:${T_(m.t).c}" data-a="load" data-v="${esc(m.id)}" data-k="mgr">${Art.cap(m.t || 'FA', 44)}<b>이어하기</b><span>${esc(m.nm)}, ${m.mode === 'ply' ? '선수 모드' : '감독 모드'}<br>${U.svT(m)}</span></button>` : ''; };
  const more = () => FC.Sv.metas.length ? `<button class="bt s" data-a="svs">저장 ${FC.Sv.metas.length}개 관리</button>` : '';
  A.tt = v => v === 'now' ? A.now() : /mgr|ply|fr/.test(v) ? A.nw(v) : U.go(v);
  V.title = () => { const c = cont(); return `<div class="tt"><div class="tt-s" aria-hidden="true"><div class="tt-v" id="ttv"></div></div><div class="tt-b"><header class="tt-h"><h1>풀카운트 <i>27</i></h1>${lamps}</header><nav class="tm" id="tm" aria-label="시작하기"><div id="svl">${c}</div>${M().map((m, i) => row(m, !c && !i)).join('')}</nav></div><footer class="tt-f"><span id="svm">${more()}</span><button class="bt s" data-a="codein">저장 코드로 불러오기</button><button class="bt s" data-a="pics">선수 사진 넣기</button><button class="bt s" data-a="about">자료와 고지</button><claude-people></claude-people><claude-comment></claude-comment><claude-share></claude-share><p>팬이 만든 비공식 게임입니다. KBO, 메이저리그, 구단, 선수와 관련이 없습니다.</p></footer></div>`; };
  FC.Sv.on = () => { const e = $('#svl'); if (e && U.v === 'title') { const c = cont(); e.innerHTML = c; $('#svm').innerHTML = more(); if (c) pick(e.firstElementChild, true); } };

  /* ---------- 고르기: 마우스를 올리거나 방향키로 옮기면 뒤 장면도 바뀐다 ---------- */
  let cur = null, scene = null;
  const pick = (b, quiet) => { const n = $('#tm'); if (!n || !b) return; n.querySelectorAll('.tm-b.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); const k = b.dataset.k; if (k === cur) return; cur = k; if (scene && !quiet) scene.want(k); };
  U.after.title = () => {
    U.theme('HT'); let off = false; cur = FC.Sv.metas.length ? 'mgr' : 'now'; scene = null; U.clean.push(() => { off = true; scene = null; }); const n = $('#tm');
    if (n) {
      n.addEventListener('pointerover', e => { const b = e.pointerType !== 'touch' && e.target.closest('.tm-b'); if (b) pick(b); });
      n.addEventListener('focusin', e => { const b = e.target.closest('.tm-b'); if (b && b.matches(':focus-visible')) pick(b); });
      n.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; const a = [...n.querySelectorAll('.tm-b')], i = a.indexOf(root.document.activeElement), b = a[(i + d + a.length) % a.length]; e.preventDefault(); if (b) { b.focus(); pick(b); } });
    }
    const el = $('#ttv'); if (el && U.use3() && !root.matchMedia('(prefers-reduced-motion:reduce)').matches) setTimeout(() => { if (!off) live(el, () => off); }, 120);
  };

  /* ---------- 뒤에서 움직이는 장면 ---------- */
  const { sin, cos } = Math, BX = -.97, BY = .1;
  async function live(el, off) {
    const G3 = FC.G3; let f = null; const gone = () => off() || (f && f.dead);
    try {
      await Promise.all([U.load3(), G3.loadPark ? G3.loadPark() : 0]); if (off() || !U.use3()) return; await new Promise(r => setTimeout(r, 30)); if (off()) return;
      const S = U.prev(), m = { d: D.of(2027, 4, 13), h: 'HT', a: 'OB', k: 9, s: 0, i: 0, tm: 18, wd: 0 }, g = L.mkGame(S, m, true), O = g.h.order, i = Math.max(0, O.findIndex(x => S.pl[x.id].n === '김도영')); g.top = false; g.h.idx = i; g.bs = [1, 2, 3].map(k => ({ id: O[(i + 9 - k) % 9].id, p: g.a.P, er: true })); g.inn = 9; g.out = 2;
      f = new G3.Show(el, { home: 'HT', away: 'OB', park: g.park, time: 'night', crowd: .97, on: () => { } }); const st = f.st, G = { g, f }; st.setQ(U.opt.gfx); st.onlost = () => { f.stop(); el.classList.remove('on'); }; U.clean.push(() => f.stop());
      const set = () => { f.busy = false; U.mScene(G); f.busy = true; f.ready(0); }; set(); st.park.score(U.blank); const low = () => el.clientHeight < 480 && el.clientWidth > 600, wide = () => el.clientWidth > 860 || low();
      let tk = 0; const say = id => () => id === tk && !gone(), hide = on => { for (const x of [f.F.C, f.U[0]]) if (x) x.off = on; };
      /* 타자를 둘러 도는 보기. a 각도, d 거리 */
      const orb = (a, d, z, o) => { const w = wide(); return Object.assign({ p: [BX + sin(a) * d, BY + cos(a) * d, z], t: [BX + .06, BY, 1.13], h: 1.16, w: 1.0, s: 7, ap: 1.7, mv: 1, ox: w ? .19 : .16, oy: w ? .02 : .05 }, o, low() ? { ox: .33 } : null); };
      const turn = (fn, sec) => { const t0 = st.time; st.follow(() => fn(Math.min(1, (st.time - t0) / sec)), 9, true); return st.wait(sec); };
      const swing = async (ok, q) => {
        await f.pitch(1, Object.assign({ c: 'FF', v: 147, x: .05, y: .1, r: 'X', b: 0, s: 0 }, q), { keep: 1, big: 1, fly: 1 }); if (!ok()) return false; const p = f.cp || [0, .3, .9]; f.fly(t => [p[0] - 5 * t, p[1] + 34 * t, Math.max(.05, p[2] + 19 * t - 4.9 * t * t)], 3.6, { o: .6 }); st.slow = .16; const h = f.hid; setTimeout(() => { if (h === f.hid) st.slow = .5; }, 900); setTimeout(() => { st.slow = 1; }, 1700); return ok();
      };
      /* 여러 구단 선수가 나란히 선 장면 */
      let row = null; const line = () => { if (!row) { const T = wide() ? ['SS', 'LG', 'HH', 'LT', 'OB'] : ['LG', 'HH', 'LT']; row = T.map((t, k) => { const p = L.roster(S, t).filter(x => x.k === 'B' && !x.srv).sort(FC.by(x => x.ov, 1))[0]; const x = f.man({ id: p.id, n: p.n, no: p.no, bt: p.bt === 'S' ? 'R' : p.bt, th: p.th, p, tm: t }, 'fld', true); return x; }); } row.forEach((x, k) => { f.use(x); x.place(-13.2 + k * 1.16, 5.4 - Math.abs(k - (row.length - 1) / 2) * .34, 0); x.a.pose(G3.POSES[k % 2 ? 'cardArm' : 'hipsHand'], 0); }); };
      const SH = {
        now: async ok => { let n = 0; while (ok()) { set(); hide(true); const k = n++ % 2, a = k ? 1.02 : .50; await turn(u => orb(a + u * .10, 5.6, k ? 1.02 : 1.2, { h: 1.22 - u * .08 }), 6.2); if (!ok()) return; const v = Object.assign({}, st.v); st.follow(() => orb(a + .10, 5.6, k ? 1.02 : 1.2, { h: 1.14 }), 9, false); if (!await swing(ok)) return; await st.wait(2.6); } },
        mgr: async ok => { hide(false); while (ok()) { set(); await turn(u => ({ p: [30 - u * 16, -38 - u * 2, 25 - u * 2], t: [0, 34, 1.5], h: 17.5, w: 24, s: 55, ox: wide() ? .10 : 0 }), 15); } },
        ply: async ok => { hide(true); while (ok()) { set(); await turn(u => orb(.42 + u * .10, 5.5, 1.62, { t: [BX + .02, BY + .02, 1.55], h: .49, w: .44, ox: wide() ? .20 : .14, oy: .03 }), 11); } },
        fr: async ok => { hide(false); while (ok()) { set(); await turn(u => ({ p: [-2.1 - u * .35, 23.2 - u * .5, 1.75], t: [.25, 6, 1.30], h: 1.25, w: 1.35, s: 14, ox: wide() ? .13 : .04, ap: .5, nb: .1 }), 5.4); if (!ok()) return; if (!await swing(ok, { x: -.1, y: -.1 })) return; await st.wait(1.5); } },
        derby: async ok => { hide(true); const boom = setInterval(() => { if (!ok()) { clearInterval(boom); return; } st.fx.boom((Math.random() - .5) * 74 + 10, 128, 26 + Math.random() * 20, ['#FFD45A', '#FFFFFF', '#FF6A5A'][Math.floor(Math.random() * 3)]); }, 700); while (ok()) { set(); hide(true); await turn(u => ({ p: [-3.1 + u * .5, -5.4, .85], t: [.1, 14, 4.0], h: 4.9, w: 4.6, s: 14, ox: wide() ? .20 : .10, ap: .2 }), 3.4); if (!ok()) return; if (!await swing(ok, { x: .1 })) return; await st.wait(2.4); } },
        chal: async ok => { hide(false); while (ok()) { set(); await turn(u => ({ p: [17 - u * 6, -25, 13.5], t: [.5, 19, 0], h: 10.6, w: 15, s: 40, ox: wide() ? .13 : 0 }), 13); } },
        run: async ok => { hide(false); while (ok()) { set(); line(); await turn(u => ({ p: [-10.9 + (u - .5) * 2.2, -2.4, 1.02], t: [-10.9, 5.2, 1.06], h: 1.10, w: wide() ? 2.7 : 1.5, s: 9, ox: wide() ? .16 : 0 }), 12); } }
      };
      scene = { want(k) { const id = ++tk, ok = say(id); f.hid++; st.slow = st.hur = st.sp = 1; if (row && k !== 'run') row.forEach(x => f.free(x)); if (f.bl && f.bl.res) f.bl.res(); f.ball('none'); (SH[k] || SH.now)(ok).catch(() => { }); } };
      f.hid = f.hid || 0; scene.want(cur || 'now'); await (f.warm ? f.warm() : Promise.race([f.B.a.up, new Promise(r => setTimeout(r, 9000))])); await new Promise(r => setTimeout(r, 160)); if (gone()) return; el.classList.add('on');
      /* 손가락으로 쓰는 기기에서는 장면이 저절로 돌아간다 */
      if (!wide() || !root.matchMedia('(hover:hover)').matches) { const ks = M().map(x => x[0]); let i2 = 0; const go = setInterval(() => { if (gone()) { clearInterval(go); return; } if (root.document.hidden) return; i2 = (i2 + 1) % ks.length; if (scene) scene.want(ks[i2]); }, 9500); }
    } catch (e) { if (f) try { f.stop(); } catch (x) { /* 이미 멈춤 */ } el.classList.remove('on'); if (root.console && root.FCDEV) console.error(e); }
  }
})(typeof window !== 'undefined' ? window : globalThis);

/* 처음 화면: 살아 있는 구장 장면 위에 메뉴를 놓는다. 고른 항목에 따라 카메라가 옮겨 간다 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { D, L, Art, esc } = FC, V = U.views, A = U.act, tn = L.tn, $ = U.$, T_ = id => FC.TEAMS[id] || FC.TEAMS.FA;
  const lamps = `<span class="tt-l" role="img" aria-label="볼 셋, 스트라이크 둘"><b>B</b><i class="b"></i><i class="b"></i><i class="b"></i><b>S</b><i class="s"></i><i class="s"></i></span>`;
  /* [이름표, 이름, 설명, 오른쪽에 붙는 내 기록] */
  const M = () => { const R = U.rec, st = Object.values(R.ch).reduce((a, x) => a + (x.s || 0), 0); return [
    ['now', '바로 타석에 서기', `9회말 2사 만루, 타석에는 ${esc(R.st || '김도영')}`],
    ['mgr', '감독 모드', '작전, 트레이드, 드래프트까지 지휘'],
    ['ply', '선수 모드', '신인이나 실제 선수가 되어 직접 뛰기'],
    ['fr', '친선 경기', '두 팀을 골라 직접 뛰거나 지휘'],
    ['derby', '홈런 더비', '아웃 일곱 개 전에 담장 넘기기', R.derby.best ? `최고 ${R.derby.best}개` : ''],
    ['chal', '명장면 도전', '승부가 갈리는 열다섯 장면', st ? `별 ${st}/${U.CH.length * 3}` : ''],
    ['run', '도장깨기', '드림팀을 뽑아 여덟 구단 꺾기', R.run.best ? `최고 ${R.run.best}승` : ''],
    ['rec', '기록실', '직접 친 기록과 업적', U.achN()[0] ? `업적 ${U.achN().join('/')}` : ''],
    ['pics', '선수 사진', '사진을 넣어 실제 얼굴로 바꾸기', FC.Pic.size() ? `${FC.Pic.size()}장` : '']
  ].filter(m => !/derby|run|rec/.test(m[0]) || V[m[0]]); };
  const row = (m, on) => `<button class="tm-b k-${m[0]}${on ? ' on' : ''}" data-a="tt" data-v="${m[0]}" data-k="${m[0]}"><b>${m[1]}</b><span>${m[2]}</span>${m[3] ? `<em>${m[3]}</em>` : ''}</button>`;
  const cont = () => { const m = FC.Sv.metas[0]; return m ? `<button class="tm-b go on" style="--c:${T_(m.t).c}" data-a="load" data-v="${esc(m.id)}" data-k="mgr">${Art.cap(m.t || 'FA', 44)}<b>이어하기</b><span>${esc(m.nm)}, ${m.mode === 'ply' ? '선수 모드' : '감독 모드'}<br>${U.svT(m)}</span></button>` : ''; };
  const more = () => FC.Sv.metas.length ? `<button class="bt s" data-a="svs">저장 ${FC.Sv.metas.length}개 관리</button>` : '';
  A.tt = v => v === 'now' ? A.now() : v === 'pics' ? A.pics() : /mgr|ply|fr/.test(v) ? A.nw(v) : U.go(v);
  V.title = () => { const c = cont(); return `<div class="tt"><div class="tt-s" aria-hidden="true"><div class="tt-v" id="ttv"></div></div><div class="tt-b"><header class="tt-h"><h1>풀카운트 <i>27</i></h1>${lamps}</header><nav class="tm" id="tm" aria-label="시작하기"><div id="svl">${c}</div>${M().map((m, i) => row(m, !c && !i)).join('')}</nav></div><footer class="tt-f"><span id="svm">${more()}</span><button class="bt s" data-a="codein">저장 코드로 불러오기</button><button class="bt s" data-a="about">자료와 고지</button><claude-people></claude-people><claude-comment></claude-comment><claude-share></claude-share><p>팬이 만든 비공식 게임입니다. KBO, 메이저리그, 구단, 선수와 관련이 없고, 선수 얼굴은 가상 인물입니다.</p></footer></div>`; };
  FC.Sv.on = () => { const e = $('#svl'); if (e && U.v === 'title') { const c = cont(); e.innerHTML = c; $('#svm').innerHTML = more(); if (c) pick(e.firstElementChild, true); } };

  /* ---------- 고르기: 마우스를 올리거나 방향키로 옮기면 뒤 장면도 바뀐다 ---------- */
  const TOD = 'day'; let cur = null, scene = null;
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

  /* ---------- 뒤에서 움직이는 장면 ---------- 실제 중계처럼 멀리서 당겨 잡는다. 메뉴가 왼쪽을 덮으므로 사람은 오른쪽에 선다. 첫 장면은 img/title.jpg 와 같은 구도다 */
  async function live(el, off) {
    const G3 = FC.G3; let f = null; const gone = () => off() || (f && f.dead);
    try {
      await Promise.all([U.load3(), G3.loadPark ? G3.loadPark() : 0]); if (off() || !U.use3()) return; await new Promise(r => setTimeout(r, 30)); if (off()) return;
      const S = U.prev(), m = { d: D.of(2027, 4, 13), h: 'HT', a: 'OB', k: 9, s: 0, i: 0, tm: 18, wd: 0 }, g = L.mkGame(S, m, true), O = g.h.order, i = Math.max(0, O.findIndex(x => S.pl[x.id].n === '김도영')); g.top = false; g.h.idx = i; g.bs = [1, 2, 3].map(k => ({ id: O[(i + 9 - k) % 9].id, p: g.a.P, er: true })); g.inn = 9; g.out = 2;
      f = new G3.Show(el, { home: 'HT', away: 'OB', park: g.park, time: root.FCTOD || TOD, crowd: .97, on: () => { } }); const st = f.st, G = { g, f }; st.setQ(U.opt.gfx); st.onlost = () => { f.stop(); el.classList.remove('on'); }; U.clean.push(() => f.stop());
      const set = () => { f.busy = false; U.mScene(G); for (const x of f.men.values()) x.off = false; f.busy = true; f.ready(0); }; set(); st.park.score(U.blank); const low = () => el.clientHeight < 480 && el.clientWidth > 600, wide = () => el.clientWidth > 860 || low();
      let tk = 0; const say = id => () => id === tk && !gone(), ox = k => low() ? k + .08 : wide() ? k : k * .42;
      /* 타자를 멀리서 당겨 잡는 보기. p 카메라, z 바라보는 높이, h 화면 절반의 높이(m) */
      const tel = (p, z, h, o) => { const n = f.neck(f.B); return u => Object.assign({ p: [p[0], p[1] + u * 1.2, p[2]], t: [n[0], n[1], z], h: h * (1.03 - .09 * u), w: wide() ? .8 : h * .94, s: 6, ap: 1.8, nr: 14, mv: 1, ox: ox(.19), oy: wide() ? 0 : .04 }, o); };
      const turn = (fn, sec) => { const t0 = st.time; st.follow(() => fn(Math.min(1, (st.time - t0) / sec)), 9, true); return st.wait(sec); };
      const swing = async (ok, q) => {
        await f.pitch(1, Object.assign({ c: 'FF', v: 147, x: .05, y: .1, r: 'X', b: 0, s: 0 }, q), { keep: 1, big: 1, fly: 1 }); if (!ok()) return false; const p = f.cp || [0, .3, .9]; f.fly(t => [p[0] - 5 * t, p[1] + 34 * t, Math.max(.05, p[2] + 19 * t - 4.9 * t * t)], 3.6, { o: .4 }); st.slow = .16; const h = f.hid; setTimeout(() => { if (h === f.hid) st.slow = .5; }, 900); setTimeout(() => { st.slow = 1; }, 1700); return ok();
      };
      /* 여러 구단 선수가 나란히 선 장면: 다른 사람은 모두 비우고 카메라를 보고 선다 */
      const V0 = [32, -4, 1.7]; let row = null; const line = () => {
        for (const x of [...Object.values(f.F), ...Object.values(f.U), ...f.R, f.B, ...Object.values(f.X || {})]) if (x) x.off = true;
        if (!row) row = (wide() ? ['LG', 'SS', 'HH', 'LT'] : ['SS', 'LG', 'HH']).map(t => { const p = L.roster(S, t).filter(x => x.k === 'B' && !x.srv).sort(FC.by(x => x.ov, 1))[0]; return f.man({ id: p.id, n: p.n, no: p.no, bt: p.bt === 'S' ? 'R' : p.bt, th: p.th, p, tm: t }, 'fld', true); });
        const c = [-4, 3.4], l = Math.hypot(V0[0] - c[0], V0[1] - c[1]), u = [(V0[0] - c[0]) / l, (V0[1] - c[1]) / l]; row.forEach((x, k) => { const q = (k - (row.length - 1) / 2) * .86, b = k % 2 ? -.62 : 0; f.use(x); x.off = false; x.place(c[0] - u[1] * q + u[0] * b, c[1] + u[0] * q + u[1] * b, Math.atan2(u[0] + u[1] * q * .10, -(u[1] - u[0] * q * .10))); x.a.pose(G3.POSES[k % 2 ? 'hipsHand' : 'cardArm'], 0); x.a.lookAt(V0[0], V0[1], 1.7, .9); }); return c;
      };
      const SH = {
        now: async ok => { while (ok()) { set(); await turn(tel([31, 10, 1.8], 1.30, .90), 6.4); if (!ok()) return; await turn(tel([33, -3, 1.8], 1.31, .84), 5); if (!ok()) return; const v = tel([31, 11, 1.9], 1.02, 1.16, { ap: 1.7 }); await turn(v, 3); if (!ok()) return; st.follow(() => v(1), 9, false); if (!await swing(ok)) return; await st.wait(1.4); if (!ok()) return; const w = tel([27, 22, 3], 1.5, .62); w(0); st.follow(() => w(.6), 9, true); await st.wait(1.6); } },
        mgr: async ok => { while (ok()) { set(); await turn(u => ({ p: [30 - u * 16, -38 - u * 2, 25 - u * 2], t: [0, 34, 1.5], h: 17.5, w: 24, s: 55, ox: wide() ? .10 : 0 }), 15); } },
        ply: async ok => { while (ok()) { set(); await turn(tel([27, 22, 3], 1.47, .60), 11); } },
        fr: async ok => { while (ok()) { set(); if (f.R[1]) f.R[1].off = true; const v = u => Object.assign(f.vPitch(u * .35), { ox: ox(.17) }); await turn(v, 5.4); if (!ok()) return; st.follow(() => v(1), 9, false); if (!await swing(ok, { x: -.1, y: -.1 })) return; await st.wait(1.5); } },
        derby: async ok => { while (ok()) { set(); for (const x of [f.F.C, f.U[0]]) if (x) x.off = true; const w = wide(), v = u => ({ p: [(w ? -3.0 : -2.0) + u * .3, -5.6, .9], t: [.1, 14, 3.3], h: 4.4, w: 4.2, s: 14, ap: .2, nt: 1, ox: low() ? .10 : 0 }); await turn(v, 3.4); if (!ok()) return; st.follow(() => v(1), 9, false); if (!await swing(ok, { x: .1 })) return; await st.wait(2.4); } },
        chal: async ok => { while (ok()) { set(); await turn(u => ({ p: [17 - u * 6, -25, 13.5], t: [.5, 19, 0], h: 10.6, w: 15, s: 40, ox: wide() ? .13 : 0 }), 13); } },
        run: async ok => { while (ok()) { set(); const c = line(); await turn(u => ({ p: [V0[0], V0[1] + u * 1.5, V0[2]], t: [c[0], c[1], 1.26], h: 1.46 - u * .08, w: wide() ? 1.5 : 1.30, s: 8, ap: 1.8, nr: 14, mv: 1, ox: ox(.15) }), 12); } }
      };
      scene = { want(k) { if (k === 'pics') k = 'run'; /* 여러 구단 선수가 나란히 선 장면을 함께 쓴다 */ const id = ++tk, ok = say(id); f.hid++; st.slow = st.hur = st.sp = 1; if (row && k !== 'run') row.forEach(x => f.free(x)); if (f.bl && f.bl.res) f.bl.res(); f.ball('none'); (SH[k] || SH.now)(ok).catch(() => { }); } };
      f.hid = f.hid || 0; scene.want(cur || 'now'); await (f.warm ? f.warm() : Promise.race([f.B.a.up, new Promise(r => setTimeout(r, 9000))])); await new Promise(r => setTimeout(r, 160)); if (gone()) return; el.classList.add('on');
      /* 손가락으로 쓰는 기기에서는 장면이 저절로 돌아간다 */
      if (!wide() || !root.matchMedia('(hover:hover)').matches) { const ks = M().map(x => x[0]).filter(x => x !== 'pics'); let i2 = 0; const go = setInterval(() => { if (gone()) { clearInterval(go); return; } if (root.document.hidden) return; i2 = (i2 + 1) % ks.length; if (scene) scene.want(ks[i2]); }, 9500); }
    } catch (e) { if (f) try { f.stop(); } catch (x) { /* 이미 멈춤 */ } el.classList.remove('on'); if (root.console && root.FCDEV) console.error(e); }
  }
})(typeof window !== 'undefined' ? window : globalThis);

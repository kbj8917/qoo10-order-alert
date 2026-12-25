/* 홈런 더비: 아웃 일곱 개가 되기 전에 담장을 몇 번 넘기는지 겨룬다. 세 라운드를 모두 이기면 우승이다.
   타구는 타이밍과 조준에서 속도, 각도, 방향을 구해 실제 구장 담장과 비교한다. 상대 기록도 같은 계산으로 만든다 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { L, Rt, D, Snd, Face, Art, esc, clamp, lerp, by } = FC, V = U.views, A = U.act, $ = U.$, tn = L.tn, G3 = FC.G3;
  const T_ = id => FC.TEAMS[id] || FC.TEAMS.FA, DEG = Math.PI / 180, now = () => performance.now(), OUTS = 7, RN = ['8강', '준결승', '결승'], GOLD = 3;

  /* ---------- 타구 계산 ---------- */
  const Db = FC.Db = {};
  /* 가장 잘 맞았을 때 타구 속도(km/h) */
  Db.top = p => 171 + p.a.pow * .86;
  /* 비거리(m). v 타구 속도, a 발사각 */
  Db.carry = (v, a) => a <= 0 ? 0 : (101 + (v - 150) * 1.1) * Math.max(.3, 1 - Math.pow((a - 30) / (a < 30 ? 27 : 33), 2));
  /* 날아가는 길. t 초 뒤의 [x, y, z] */
  Db.path = (p0, q) => {
    const c = .55, e1 = 1 - Math.exp(-c), S = Math.sin(q.ang * DEG), C = Math.cos(q.ang * DEG), vz = q.v / 3.6 * Math.sin(Math.max(2, q.la) * DEG);
    if (q.la < 7) { const R = 34 + q.v * .22, k = 1.05; return { T: 3.2, at: t => { const s = 1 - Math.exp(-k * t), b = Math.abs(Math.cos(t * 5.2)) * .55 * Math.exp(-t * 1.6); return [lerp(p0[0], S * R, s), lerp(p0[1], C * R, s), Math.max(.05, p0[2] * Math.max(0, 1 - t * 4) + b)]; } }; }
    const T = clamp(vz * 2 / 9.81 * .93, .5, 6.8), H = clamp(vz * vz / 19.62 * .80, .4, 48); return { T, H, at: t => { const u = t / T, s = (1 - Math.exp(-c * u)) / e1; return [lerp(p0[0], S * q.d, s), lerp(p0[1], C * q.d, s), Math.max(.05, p0[2] * Math.max(0, 1 - u) + H * 4 * u * (1 - u))]; } };
  };
  /* 결과. k: HR 홈런, W 담장, A 뜬공, G 땅볼, F 파울 */
  Db.judge = (q, park) => {
    q.d = Math.round(Db.carry(q.v, q.la)); if (Math.abs(q.ang) > 45) { q.k = 'F'; return q; } if (q.la < 7) { q.k = 'G'; q.d = 0; return q; }
    const w = FC.fence(park, q.ang), h = FC.wallH(park, q.ang), P = Db.path([0, .3, .9], q); q.wall = w; q.wh = h; let tw = null; for (let t = P.T * .3; t <= P.T; t += .02) { const b = P.at(t); if (Math.hypot(b[0], b[1]) >= w) { tw = t; q.zw = b[2]; break; } }
    q.tw = tw; q.k = tw != null && q.zw > h + .15 ? 'HR' : tw != null ? 'W' : 'A'; return q;
  };
  /* 휘두르기: dt 타이밍 차이(-1 빠름 ~ 1 늦음, 헛스윙 기준), dx·dy 조준 차이(반폭 단위), R 조준 원 크기 */
  Db.swing = (p, sd, u, park, r) => {
    const e = Math.hypot(u.dt, Math.hypot(u.dx, u.dy) / u.R); if (e > 1) return { k: 'S', e }; const o = sd === 'R' ? 1 : -1;
    const q = { e, v: Db.top(p) - 54 * Math.pow(e, 1.4) + r.g(0, 2.3), la: 28.5 - u.dy * 44 + r.g(0, 3.2 + e * 6), ang: o * (u.dt * 50 - 7) + (u.px || 0) * 5 + r.g(0, 4) }; q.v = Math.round(q.v); return Db.judge(q, park);
  };
  /* 컴퓨터 타자의 한 라운드. sk 실력(작을수록 정확) */
  Db.sim = (p, sd, park, sk, r) => { let hr = 0, out = 0, best = 0, run = 0; while (out < OUTS && hr < 40) { const q = Db.swing(p, sd, { dt: r.g(0, sk), dx: r.g(0, sk * .55), dy: r.g(0, sk * .55), R: 1, px: r.g(0, .4) }, park, r); if (q.k === 'HR') { hr += run === GOLD || out === OUTS - 1 ? 2 : 1; run = run === GOLD ? 0 : run + 1; best = Math.max(best, q.d); } else { out++; run = 0; } } return { hr, best }; };

  /* ---------- 타자 고르기 ---------- */
  const P0 = () => U.prev(), side = p => p.bt === 'S' ? 'L' : p.bt;
  const powers = M => { const S = P0(), a = []; for (const t of M ? FC.MID : FC.TID) for (const p of L.roster(S, t)) if (p.k === 'B') a.push(p); return a.sort((x, y) => y.a.pow - x.a.pow || y.ov - x.ov).slice(0, 24); };
  const parkOf = id => FC.PARKS[T_(id).park] || FC.PARKS[FC.TEAMS.HT.park];
  const star = M => { const n = M ? '오타니' : '김도영', a = powers(M); return a.find(x => x.n === n) || a[0]; };
  const Q = () => { const R = U.rec.derby, M = R.m == null ? 0 : R.m, S = P0(), p = S.pl[R.p]; return { M: p ? (L.isM(p.t) ? 1 : 0) : M, p: p && p.k === 'B' ? p : star(M) }; };
  const LV = [['0', '쉬움'], ['1', '보통'], ['2', '어려움']];
  V.derby = () => {
    const { M, p } = Q(), R = U.rec.derby, t = T_(p.t), a = powers(M).slice(0, 16), q = U.dq(null), d = Math.round(Db.carry(Db.top(p), 28)), pk = parkOf(p.t); if (!a.some(x => x.id === p.id)) a.unshift(p); U.theme(p.t);
    const st = (n, v, s) => `<div${s ? '' : ' class="pk"'}><dt>${n}</dt><dd>${v}<small>${s}</small></dd></div>`;
    return `${U.top('홈런 더비', R.best ? `한 라운드 최고 ${R.best}개` : '아웃 일곱 개 전에 담장 넘기기')}<main class="dbx"><section class="dbx-h" style="--c:${t.c};--i:${t.ink}"><div class="dbx-p">${Face.html(p, 'f', { w: 420, h: 630, t: p.t, pose: 'bat' })}</div><div class="dbx-t"><p>${esc(t.n)} ${U.posn ? U.posn(p) : ''}</p><h2>${esc(U.fn(p))}</h2><dl>${st('장타력', p.a.pow, '/20')}${st('최고 비거리', d, 'm')}${st('구장', pk.n, '')}</dl><div class="row wrap g8"><b>난이도</b>${U.seg('chlv', String(q.cfg.lv), LV, 'dblv')}</div><button class="bt big" data-a="dbgo">타석에 서기</button></div></section><section class="dbx-l"><div class="row wrap g8">${U.lgSeg('db', p.t, 'dblg')}<span class="gr"></span><button class="bt s" data-a="dbany">다른 선수 찾기</button></div><ul>${a.map(x => `<li><button data-a="dbp" data-v="${esc(x.id)}" aria-pressed="${x.id === p.id}" style="--c:${T_(x.t).c}">${Face.html(x, 'h', { w: 58, h: 64, t: x.t })}<span><b>${esc(x.n)}</b><small>${tn(x.t)}</small></span><em>${x.a.pow}</em></button></li>`).join('')}</ul>${R.best || R.far ? `<p class="mut dbx-r">한 라운드 최고 ${R.best || 0}개, 최장 ${R.far || 0}m, 우승 ${R.win || 0}번</p>` : ''}</section></main>`;
  };
  A.dblv = v => { const q = U.dq(null); q.cfg.lv = +v; U.setOpt('dq', q); U.render(); };
  A.dblg = v => { const R = U.rec.derby; R.m = v === 'M' ? 1 : 0; R.p = star(R.m).id; U.saveRec(); U.render(); };
  A.dbp = v => { U.rec.derby.p = v; U.saveRec(); U.render(); };
  A.dbany = () => {
    const S = P0(), all = Object.values(S.pl).filter(p => p.k === 'B' && FC.TEAMS[p.t] && p.t !== 'FA'); U.modal(`<div class="stk"><h2>선수 찾기</h2><input class="in" id="dbq" type="search" placeholder="이름이나 구단" autocomplete="off" aria-label="선수 이름"><ul class="dbf" id="dbf"></ul></div>`, { cls: 'sm1' }); const e = $('#dbq'), l = $('#dbf');
    const f = () => { const q = e.value.trim().toLowerCase(), r = (q ? all.filter(p => `${p.n} ${p.fn || ''} ${p.en || ''} ${tn(p.t)}`.toLowerCase().includes(q)) : all).sort((a, b) => b.a.pow - a.a.pow).slice(0, 30); l.innerHTML = r.map(p => `<li><button data-a="dbpk" data-v="${esc(p.id)}"><b>${esc(U.fn(p))}</b><span>${tn(p.t)}</span><em>${p.a.pow}</em></button></li>`).join('') || '<li class="mut">찾는 선수가 없습니다.</li>'; }; e.addEventListener('input', f); f(); e.focus();
  };
  A.dbpk = v => { U.close(); A.dbp(v); };

  /* ---------- 대진 ---------- */
  const FOE = [[10, 20, .365, 3], [3, 10, .335, 4], [0, 3, .305, 5]];
  A.dbgo = async () => {
    const { M, p } = Q(), S = P0(), r = new FC.Rng((Date.now() ^ FC.hash(p.id)) >>> 0), a = powers(M).filter(x => x.id !== p.id), pk = parkOf(p.t), lv = U.dq(null).cfg.lv, foes = FOE.map(([x, y, s, m0]) => { const b = a[Math.min(a.length - 1, x + Math.floor(r.next() * (y - x)))], z = [1, 2, 3].map(() => Db.sim(b, side(b), pk, s * [1, 1.1, 1.18][lv], r)).sort((m, n) => m.hr - n.hr)[1]; return { p: b, hr: FC.clamp(z.hr, m0, m0 + 4), best: Math.max(116, z.best) }; });
    U.close(); Snd.wake(); U.sndOpt(); Snd.prep([p.n], [p.t]); U.DB = { S, p, sd: side(p), t: p.t, pk, rd: 0, foes, r, lv, tot: 0, far: 0, L: [], A: [], end: 0, rs: [] }; U.go('dbs');
  };

  /* ---------- 경기 화면 ---------- */
  const alive = G => U.DB === G && U.v === 'dbs' && !G.dead, set = (q, h) => { const e = $(q); if (e) e.innerHTML = h; };
  const lamps = G => `<span class="dbo" role="img" aria-label="아웃 ${G.out}개, ${OUTS + (G.ex || 0) - G.out}개 남음">${Array.from({ length: OUTS + (G.ex || 0) }, (_, i) => `<i class="${i < G.out ? 'on' : i === OUTS - 1 + (G.ex || 0) ? 'g' : ''}"></i>`).join('')}</span>`;
  const hud = G => { const t = T_(G.t), f = G.foes[G.rd], w = G.hr > f.hr; set('#dbh', `<div class="dbh-n" style="--c:${t.c};--i:${t.ink}"><b>${esc(G.p.n)}</b><span>${RN[G.rd]}</span></div><div class="dbh-m"><strong id="dbc">${G.hr}</strong><div><p>${w ? '<b>통과</b>' : `<b>${f.hr + 1 - G.hr}개</b> 더`}</p><p class="mut">${esc(f.p.n)} ${f.hr}개</p></div></div>${lamps(G)}`); };
  V.dbs = () => `<div class="mx hand dby" id="mx"><div class="mx-in"><div class="mx-st hand" id="mst"><div class="mv" id="mvw"><div class="dbh" id="dbh"></div><div class="mtl"><button class="mb" data-a="msnd" id="msnd" aria-label="소리 켜고 끄기">${Art.i(Snd.on ? 'snd' : 'mute')}</button><button class="mb" data-a="dbq" aria-label="그만하기">${Art.i('x')}</button></div><div class="dbk" id="dbk"></div><div class="dbd" id="dbd" aria-hidden="true"></div><div class="fl" id="mfl"></div><div id="mov"><div id="dq" class="dq"></div></div><div class="fs" id="mfs"></div></div></div><div class="mx-bt" id="mbt"><div class="mx-dk" id="mct"></div></div></div><p class="sr" id="msr" aria-live="polite"></p></div>`;
  U.after.dbs = () => {
    const G = U.DB; if (!G) { U.go('derby'); return; } U.theme(G.t); document.body.classList.add('inm'); U.clean.push(() => { document.body.classList.remove('inm'); G.dead = 1; if (G.V) G.V.stop(); if (G.f) { G.f.st.ball.min = 0; G.f.stop(); } Snd.stop(); }); G.dead = 0; G.sp = 1; const el = $('#mst'); el.addEventListener('contextmenu', e => e.preventDefault());
    intro(G, true); U.load3(p => { const e = $('#ldb'); if (e) e.style.width = Math.round(p * 100) + '%'; }).then(() => setTimeout(() => {
      if (!alive(G)) return; const pit = L.roster(G.S, G.t).filter(x => x.k === 'P' && x.th === 'R').sort(by(x => x.ov))[0], fl = L.roster(G.S, G.t).filter(x => x.k === 'B' && x.id !== G.p.id && x.ps !== 'C').slice(-6), c = L.roster(G.S, G.t).filter(x => x.ps === 'C' && x.id !== G.p.id).pop(), w = x => x && { id: x.id, n: x.n, no: x.no, th: x.th, spd: 10, p: x }, def = { P: w(pit), C: w(c), LF: w(fl[0]), CF: w(fl[1]), RF: w(fl[2]) };
      G.b = Object.assign(w(G.p), { side: G.sd }); G.pit = pit;
      if (U.use3()) { try { const f = G.f = new G3.Show(el, { home: G.t, away: G.t, park: G.pk, time: 'dusk' /* 올스타전 전날 저녁처럼. 밤에는 화면 위쪽 절반이 까맣게 비었다 */, crowd: 1, on: () => { } }); f.st.setQ(U.opt.gfx); f.st.ball.min = 3; f.st.onlost = () => { U.toast('그래픽 연결이 끊겼습니다.'); U.go('derby'); }; f.set({ def, bat: G.b, on: [null, null, null], top: false }); for (const i in f.U) if (+i) f.U[i].off = true; screen(f); board(G); U.wear(f, G.t); } catch (e) { if (root.console) console.error(e); G.f = null; } }
      Snd.crowd(1, .6); (G.f && G.f.warm ? G.f.warm() : Promise.resolve()).then(() => { if (!alive(G)) return; const b = $('#dbs'); if (b) { b.disabled = false; b.textContent = b.dataset.t; b.focus({ preventScroll: true }); } const l = $('#ldp'); if (l) l.classList.add('ok'); });
    }, 60));
  };
  /* 투수 앞에 세우는 그물 */
  const screen = f => { const T = root.THREE; if (!T) return; const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#D9DDD8', roughness: .5 }), bar = (a, b) => { const v = new T.Vector3(b[0] - a[0], b[1] - a[1], 0), o = new T.Mesh(new T.CylinderGeometry(.03, .03, v.length(), 8), m); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()); o.castShadow = true; g.add(o); };
    const P = [[-.95, 0], [-.95, 1.28], [.12, 1.28], [.12, 2.1], [.95, 2.1], [.95, 0]]; P.forEach((a, i) => bar(a, P[(i + 1) % P.length])); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(235,238,232,.8)'; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 64; i += 16) { x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); } x.stroke(); const tx = new T.CanvasTexture(c); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(5, 5); const s = new T.Shape(P.map(a => new T.Vector2(...a))), n = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ map: tx, transparent: true, opacity: .4, side: T.DoubleSide, depthWrite: false })); g.add(n);
    g.position.set(.42, 0, -16.6); f.st.sc.add(g); f.net = g; U.clean.push(() => { f.st.sc.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }); };
  /* 전광판: 친 개수, 상대가 친 개수, 남은 아웃 */
  const board = G => { const f = G.f, k = f && f.st.park; if (!k || !k.bg) return; const g = k.bg, W = k.bc.width, H = k.bc.height, KF = '"Black Han Sans",sans-serif', NF = '700 PX "Barlow Condensed",sans-serif', foe = G.foes[G.rd], tx = (t, x, y, px, c, al, fn) => { g.font = fn ? NF.replace('PX', px + 'px') : `${px}px ${KF}`; g.fillStyle = c; g.textAlign = al; g.fillText(t, x, y); }; g.fillStyle = '#0B0E11'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.fillStyle = T_(G.t).c; g.fillRect(0, 0, W, H * .22); tx(G.p.n, W * .04, H * .12, H * .15, T_(G.t).ink || '#fff', 'left'); tx(RN[G.rd], W * .96, H * .12, H * .11, T_(G.t).ink || '#fff', 'right'); tx(G.hr || 0, W * .27, H * .59, H * .58, '#fff', 'center', 1); tx('홈런', W * .27, H * .92, H * .09, '#8FA0A8', 'center'); tx(foe.hr, W * .73, H * .59, H * .58, G.hr > foe.hr ? '#5B666C' : '#F6D860', 'center', 1); tx(foe.p.n, W * .73, H * .92, H * .09, '#8FA0A8', 'center'); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(W * .5 - 1.5, H * .32, 3, H * .56); k.scan(); k.bt.needsUpdate = true; };
  A.dbq = () => { const G = U.DB; if (!G) return U.go('derby'); U.ask('홈런 더비를 그만할까요?', '지금까지 친 홈런은 최고 기록에만 남습니다.', [['계속하기', 0], ['그만하기', 1, 'p']]).then(v => { if (v && U.DB === G) { keep(G); U.go('derby'); } }); };

  /* 라운드 시작 판 */
  const intro = (G, first) => {
    const f = G.foes[G.rd], t = T_(G.t), o = T_(f.p.t), e = $('#mfs'); if (!e) return; const same = t.c === o.c;
    e.innerHTML = `<div class="tc-s a" style="--c:${t.c};--i:${t.ink}"><h2 style="--n:${G.p.n.length}">${esc(G.p.n)}</h2>${Face.html(G.p, 'f', { w: 480, h: 720, t: G.t, pose: 'bat' })}</div><div class="tc-s h" style="--c:${same ? o.c2 || '#222' : o.c};--i:${same ? '#fff' : o.ink}"><h2 style="--n:${f.p.n.length}">${esc(f.p.n)}</h2>${Face.html(f.p, 'f', { w: 480, h: 720, t: f.p.t, away: 1, pose: 'bat' })}</div><div class="tc-m dbi"><b>${RN[G.rd]}</b><p>${esc(FC.josa(f.p.n, '은/는'))} <strong>${f.hr}</strong>개를 넘겼습니다. 가장 먼 공은 ${f.best}m입니다.</p><p>${f.hr + 1}개면 ${G.rd < 2 ? '다음 라운드로 올라갑니다' : '우승입니다'}.</p>${first ? '<p class="sm">세 번 연속 넘기면 황금 공이 나옵니다. 황금 공은 두 개로 셉니다.</p>' : ''}<button class="bt big" id="dbs" data-a="dbst" data-t="타석에 서기" ${first ? 'disabled' : ''}>${first ? '준비하는 중' : '타석에 서기'}</button>${first ? '<div class="ldp" id="ldp"><i id="ldb"></i></div>' : ''}</div>`; e.className = 'fs on ti3'; G.hr = 0; G.out = 0; G.run = 0; G.ex = 0; G.skip = 0; G.pass = 0; G.RL = []; hud(G); const b = $('#dbs'); if (b && !first) b.focus({ preventScroll: true });
  };
  A.dbst = () => { const G = U.DB; if (!G || G.on) return; const e = $('#mfs'); e.classList.add('rd'); setTimeout(() => { if (alive(G)) e.className = 'fs'; }, 850); round(G); };

  /* ---------- 한 라운드 ---------- */
  const say = (a, b, c, v) => { const e = $('#dq'); if (!e) return; e.className = a ? 'dq on' : 'dq'; if (a) e.innerHTML = `<b class="${c || ''}">${a}</b>${b ? `<span>${b}</span>` : ''}${v == null ? '' : `<div class="tg" aria-hidden="true"><i></i><u style="left:${clamp(50 + v * 38, 3, 97)}%"></u></div>`}`; };
  const TT = v => v < -.6 ? '많이 빨랐습니다' : v < -.22 ? '조금 빨랐습니다' : v > .6 ? '많이 늦었습니다' : v > .22 ? '조금 늦었습니다' : '타이밍이 맞았습니다';
  const wait = (G, s) => G.f ? G.f.st.wait(s) : new Promise(r => setTimeout(r, s * 1000));
  const winOf = G => { const lv = G.lv, k = [1.1, .98, .85][lv] * (1 - G.rd * .04); return { W: 96 * k, R: .90 * k * (G.touch ? 1.15 : 1) }; };
  const ball = G => { const r = G.r, w = G.rd, fast = 110 + w * 6, c = r.p(.12 + w * .06) ? 'CH' : 'FF', bad = r.p(.05 + w * .04); return { c, v: Math.round(r.f(fast, fast + 9) - (c === 'CH' ? 12 : 0)), x: bad ? (r.p(.5) ? 1 : -1) * r.f(1.25, 1.5) : clamp(r.g(0, .36), -.8, .8), y: bad ? r.f(-.8, .8) : clamp(r.g(0, .34), -.75, .75), bad }; };
  async function round(G) {
    G.on = 1; const f = G.f, V0 = G.V = f ? new G3.Duel(f, { bat: true }) : new FC.Duel2((() => { const c = document.createElement('canvas'), d = document.createElement('div'); d.className = 'du'; d.append(c); $('#mst').prepend(d); return c; })(), { bat: true, home: G.t, away: G.t, park: G.pk, night: true, crowd: 1 });
    if (!f) V0.set({ p: { th: 'R', ang: 0, no: G.pit.no, t: G.t }, b: { side: G.sd, no: G.p.no, n: G.p.n, t: G.t }, top: true }); if (f && f.net) f.net.visible = true; const un = bind(G); set('#mct', '<div class="dk-h"><button class="sw b" data-d="sw">스윙</button></div>'); if (G.lv) V0.aim = { x: 0, y: 0, r: winOf(G).R, c: '#FFFFFF' };
    if (!U.rec.derby.t) { say('원이 겹칠 때 누르세요', G.lv ? '공이 오는 곳에 조준 원을 맞춥니다' : '누르는 순간 방망이가 나갑니다', 'y'); U.rec.derby.t = 1; U.saveRec(); }
    let miss = 0; while (alive(G) && !G.skip) {
      if (G.out >= OUTS + G.ex) { if (G.hr !== G.foes[G.rd].hr || G.ex) break; G.ex = 1; hud(G); U.flash(G, '동점', G.t, { big: 1, s: 1.4, sub: '아웃 하나를 더 드립니다' }); await wait(G, 1.6); if (!alive(G)) break; }
      G.gold = G.run === GOLD || G.out === OUTS - 1 + G.ex; tint(G); if (f && f.B) { f.B.a.batFree = false; if (f.B.a.bat) f.B.a.bat.visible = true; }
      const p = ball(G); if (f) f.st.hur = 1.35; const ok = await V0.windup({ wait: .12, on: () => { } }); if (f) f.st.hur = 1; if (!ok || !alive(G)) break; const q = await fly(G, V0, p); if (!alive(G)) break;
      if (!q) { if (p.bad || ++miss < 3) { if (!p.bad) say('지켜봤습니다', `세 번 보내면 아웃입니다 (${miss}/3)`, 'y'); await wait(G, .35); say(''); continue; } miss = 0; await out(G, { k: 'L' }); continue; }
      miss = 0; if (q.k === 'S') { await out(G, q); continue; } await flight(G, V0, q); say('');
    }
    un(); set('#mct', ''); set('#dbk', ''); V0.stop(); G.V = null; G.on = 0; tint(G, 1); if (f) { f.st.slow = f.st.hur = f.st.sp = 1; } if (alive(G)) await done(G);
  }
  const tint = (G, off) => { const f = G.f, b = f && f.st.ball, g = G.gold && !off; if (b) { b.m.material.color.set(g ? '#FFC21F' : '#fff'); b.m.material.emissive.set(g ? '#FF9A00' : '#ffffff'); b.m.material.emissiveIntensity = g ? .55 : .16; } const e = $('#mx'); if (e) e.classList.toggle('gold', !!g); };
  /* 공이 오는 동안 */
  async function fly(G, V0, p) {
    const T = 1010 * 140 / p.v * [1.04, .92, .80][G.lv], ld = V0.is3 ? 85 : 0, Tp = T - ld, h0 = [.26, .42, 2][G.lv], w = winOf(G); let q = null, tS = null, u0 = 0, held = 0, hit = false; V0.fb = null; V0.con = false; V0.throw(p, T); if (G.f && G.gold) G.f.st.ball.tail('#FFC21F', .6, 1.2, .16);
    G.live = h => {
      if (q || p.bad && G.lv === 0 && V0.ms(h.t) < T * .3) return; const ms = V0.ms(h.t), dt = (ms - Tp) / w.W; if (ms < T * .18) return; if (h.touch) G.touch = 1; const at = G.lv && h.at ? h.at : { x: p.x + G.r.g(0, .10), y: p.y - .04 + G.r.g(0, .10) };
      q = Db.swing(G.p, G.sd, { dt, dx: at.x - p.x, dy: at.y - p.y, R: w.R, px: p.x }, G.pk, G.r); q.dt = dt; q.p = p; if (G.lv) V0.fb = { at, p, r: w.R }; tS = Math.max(0, ms); u0 = Math.min(V0.endU, tS / T); V0.hitAt = q.k === 'S' ? at : p; V0.swing(p, 'p', Math.max(.05, ld / 1000)); if (q.k === 'S') Snd.whiff();
    };
    await V0.loop(ms => {
      if (!alive(G)) return true; const tc = tS != null && q.k !== 'S' ? tS + ld + (V0.is3 ? 0 : 62) : null, uc = clamp(1 + (q ? q.dt : 0) * .02, .94, 1.05); if (tS == null && !held && ms > Tp + 130) { held = 1; V0.pass(p); }
      const u = tc != null ? lerp(u0, uc, clamp((ms - tS) / Math.max(1, tc - tS), 0, 1)) : ms / T; V0.pos(Math.min(u, V0.endU)); if (ms / T > h0 && tS == null && ms < Tp + 90) { const k = clamp((ms / Tp - h0) / (1 - h0), 0, 1.12), r0 = .30; V0.rg = { x: p.x, y: p.y, r: Math.max(.03, lerp(1.35, r0, k)), r0 }; } else V0.rg = null;
      if (tc != null && ms >= tc) { hit = true; return true; } if (tS == null && ms < Tp + 130) return false; return u >= V0.endU;
    });
    G.live = null; V0.rg = null; if (!alive(G)) return null; if (hit) { const g = q.k === 'HR' ? .95 : q.e < .5 ? .7 : .35; V0.contact(p, 'X', g); Snd.bat(q.k === 'HR' ? .95 : .55 - q.e * .5, q.v); if (q.k === 'HR' && q.e < .3) Snd.perfect(); if (G.f) stop(G); } else { V0.grab(p); Snd.mitt(p.v); } return q;
  }
  /* 맞는 순간 멈칫 */
  const stop = G => { const V0 = G.V, st = G.f.st, h = V0.hs || 0, b = st.ball.p, to = (ms, k) => setTimeout(() => { if (!G.dead) st.slow = k; }, ms); V0.hold = 0; if (G.gold) st.fx.spark(b[0], b[1], b[2], '#FFC21F', 20); to([30, 60, 110][h], .35); to([70, 150, 330][h], 1); };
  /* 아웃 */
  async function out(G, q) { G.out++; G.run = 0; hud(G); const n = { S: ['헛스윙', TT(q.dt || 0)], L: ['세 번 보냈습니다', ''], F: ['파울', TT(q.dt || 0)], G: ['땅볼', '공의 윗부분을 때렸습니다'], A: ['뜬공', q.la > 40 ? '너무 높이 떴습니다' : TT(q.dt || 0)], W: ['담장!', `${Math.max(1, Math.round(q.wh + .3 - q.zw))}m 모자랐습니다`] }[q.k]; G.RL.push(q); G.A.push(q); say(n[0], q.d ? `${q.d}m. ${n[1]}` : n[1], 'y', q.dt); Snd.sigh(q.k === 'W' ? .9 : .35); set('#msr', `${n[0]}. 아웃 ${G.out}개`); await wait(G, q.k === 'S' || q.k === 'L' ? .8 : .5); say(''); }
  async function flight(G, V0, q) {
    const f = G.f, F = q.k === 'F'; if (!f) { if (V0.out) await V0.out({ ang: q.ang, bt: q.la < 7 ? 'G' : 'F' }); if (q.k === 'HR') await homer(G, q); else await out(G, q); return; }
    const st = f.st, p0 = f.cp || [0, .3, .9], P = Db.path(p0, q), H = q.k === 'HR', B = f.B, T0 = q.k === 'W' ? q.tw : P.T, e = $('#dbd'); V0.con = true; V0.marks = []; V0.fb = null; st.post = null; st.clearOv(); f.ball('none'); let land = null;
    const at = q.k === 'W' ? t => { if (t < T0) return P.at(t); const a = P.at(T0), k = t - T0; return [a[0] - a[0] * .06 * k, a[1] - a[1] * .06 * k, Math.max(.05, a[2] - 4.9 * k * k)]; } : P.at; f.fly(at, 9, { c: G.gold ? '#FFC21F' : f.hue || (H ? '#FFE9A8' : '#ffffff'), o: .8, w: .7, k: .16 }); 
    st.wait(.10).then(() => { if (G.dead || G.V !== V0) return; const v0 = V0.view(); st.follow(() => { const b = f.bp, d = Math.hypot(b[0], b[1]), k = clamp(d / 42, 0, 1), s = k * k * (3 - 2 * k), n = V0.narrow; return { p: [v0.p[0] - b[0] * .015, v0.p[1] - 1.6 * s, lerp(v0.p[2], 3.1, s)], t: [b[0], Math.max(.2, b[1]), lerp(v0.t[2], Math.max(1.2, b[2] * .88 + .4), clamp(d / 6, 0, 1)) + (G.up ? 7 : 0)], h: lerp(v0.h, n ? 21 : 15, s) * (G.up ? 1.75 : 1), w: lerp(v0.w, n ? 10 : 15, s) * (G.up ? 1.5 : 1), s: lerp(16, 40, s), ox: lerp(v0.ox || 0, 0, s), oy: lerp(0, -.12, s), ap: 1, nb: .2 }; }, 7, false); });
    B.a.pose && st.wait(.55).then(() => { if (G.V === V0 && !G.dead) { B.a.pose(G3.POSES.admire, .35, { br: .6 }); } });
    const un = st.every(() => { const b = f.bp, d = Math.hypot(b[0], b[1]), z = clamp(d / 48, 0, 1); st.ball.tw = lerp(.6, 1.1, z); st.ball.tk = lerp(.09, .2, z); if (e && d > 12) { e.textContent = Math.min(q.d || 0, Math.round(d)) + 'm'; e.className = 'dbd on' + (land ? ' f' : ''); } });
    if (!F && q.k !== 'G') { const n = q.ang < -15 ? 'LF' : q.ang > 15 ? 'RF' : 'CF', m = f.F[n], R = H ? q.wall - 2.4 : Math.min(q.d, q.wall - 1.6), X = Math.sin(q.ang * DEG) * R, Y = Math.cos(q.ang * DEG) * R; if (m) { const d = Math.hypot(m.x - X, m.y - Y); m.a.relax(); m.go([[X, Y]], Math.max(.5, Math.min(T0 * .96, d / 6.6 + .3)), { delay: .25, dec: .3 }); } }
    st.sp = 1.3; await st.wait(.75); st.sp = 2;
    if (q.wall && !F && q.k !== 'G' && !G.dead && G.V === V0) { /* 뜬 공은 중계처럼 홈 뒤 높은 자리로 넘긴다. 경기와 같은 카메라라 담장이 늘 화면 아래에 걸리고 하늘만 남지 않는다. 넘어간 뒤에는 폭죽이 보이게 연다 */ f.hc = { hr: 1, W: [Math.sin(q.ang * DEG) * q.wall, Math.cos(q.ang * DEG) * q.wall] }; let u = 0; st.follow(dt => { const v = f.vHit(); u += ((G.up ? 1 : 0) - u) * Math.min(1, (dt || 0) * 5); v.h *= 1 + .9 * u; v.w *= 1 + .9 * u; v.t[2] += v.h * .30 * u; return v; }, 3.5, true); }
    const D = H ? q.tw + .25 : F ? 1.7 : q.k === 'G' ? 1.6 : T0; await st.until(() => f.bl.t >= D || G.dead, 8); if (G.dead) { un(); return; }
    if (H) { await homer(G, q); land = 1; const k = clamp(q.wh + (q.d - q.wall) * .42, q.wh + .8, 16); await st.until(() => f.bl.t >= P.T || f.bl.t > q.tw && f.bp[2] < k || G.dead, 5); const b = f.bp; if (!G.dead) { G.gold ? st.fx.spark(b[0], b[1], b[2], '#FFC21F', 18) : st.fx.puff(b[0], b[1], b[2], 1.4); st.ball.show(false); if (e) { e.textContent = q.d + 'm'; e.className = 'dbd on f'; } } st.sp = 1; await st.wait(.6); } else { if (e && q.d) { e.textContent = q.d + 'm'; } await out(G, q); }
    un(); G.up = 0; if (e) e.className = 'dbd'; st.sp = 1; if (!alive(G)) return; f.ball('none'); for (const k in f.F) { const m = f.F[k]; if (m && k !== 'P' && k !== 'C') { m.halt(); const [x, y] = f.spot(k); m.place(x, y, Math.PI); m.a.pose(G3.POSES.outfield, 0); } } f.busy = true; B.a.pose(f.stance(), .3, { wag: 1 }); st.post = (g, W, H2) => V0.paint(g, W, H2); V0.show(false); st.cut(V0.view(1.1)); st.go(V0.view(), .4);
  }
  /* 홈런 */
  async function homer(G, q) {
    const f = G.f, n = G.gold ? 2 : 1, st = f && f.st, w0 = G.hr > G.foes[G.rd].hr; G.hr += n; G.run = G.run === GOLD ? 0 : G.run + 1; G.tot += n; G.up = 1; G.RL.push(q); G.L.push(q); G.A.push(q); const far = q.d > G.far; if (far) G.far = q.d; hud(G); const c = $('#dbc'); if (c) { c.classList.add('pop'); }
    Snd.cheer(q.d > 135 || n > 1 ? 1.3 : .8); if (G.L.length % 3 === 1 || G.run === GOLD) Snd.say([0, FC.Cast.pick('over', { b: G.p.n }), 3]); set('#msr', `홈런 ${q.d}m. ${G.hr}개째`);
    if (st) { st.park.roar(1, 1, 3); const x = Math.sin(q.ang * DEG) * 130; for (let i = 0; i < (n > 1 ? 5 : 3); i++) st.wait(i * .16).then(() => { if (!G.dead) st.fx.boom(x + (Math.random() - .5) * 46, 132, 26 + Math.random() * 16, G.gold ? '#FFC21F' : ['#FFD45A', '#FFFFFF', T_(G.t).c][i % 3]); }); board(G); if (G.L.length % 2) { st.park.flash('홈런', T_(G.t).c); st.wait(1.7).then(() => { if (!G.dead) board(G); }); } }
    const w = !w0 && G.hr > G.foes[G.rd].hr; if (w) { G.pass = 1; setTimeout(() => { if (alive(G)) { U.flash(G, G.rd < 2 ? `${RN[G.rd]} 통과` : '우승!', G.t, { big: 1, s: 1.5, sub: G.rd < 2 ? '남은 아웃으로 기록을 늘려 보세요' : `${G.hr} 대 ${G.foes[2].hr}` }); set('#dbk', `<button class="bt" data-a="dbsk">${G.rd < 2 ? `${RN[G.rd + 1]}으로` : '결과 보기'}</button>`); } }, 500); } else say(n > 1 ? '홈런! 두 개로 셉니다' : G.run === GOLD ? '세 번 연속!' : far && G.L.length > 2 ? '가장 멀리!' : '홈런!', G.run === GOLD ? '다음은 황금 공입니다' : '', 'g');
  }
  A.dbsk = () => { const G = U.DB; if (G && G.pass) { G.skip = 1; if (G.V) G.V.ab = true; } };

  /* ---------- 조작 ---------- */
  function bind(G) {
    const st = $('#mst'), V0 = G.V, stp = e => e.timeStamp > 1e12 ? now() : e.timeStamp || now(), setp = p => { G.pt = { x: p.x, y: p.y }; if (V0.aim) { V0.aim.x = p.x; V0.aim.y = p.y; } }, press = (t, touch) => { if (G.live) G.live({ t: t - (touch ? 34 : 12), touch, at: G.pt }); };
    const mv = e => { if (e.target.closest && e.target.closest('button')) return; if (e.pointerType === 'mouse' || e.buttons) setp(V0.at(e.clientX, e.clientY)); }, dn = e => { if (e.button > 0 || e.target.closest && e.target.closest('button')) return; e.preventDefault(); setp(V0.at(e.clientX, e.clientY)); press(stp(e), e.pointerType === 'touch'); };
    const kd = e => { const dl = $('#dlg'); if (dl && dl.open) return; const k = e.key, m = { ArrowLeft: [-.17, 0], ArrowRight: [.17, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15] }[k]; if (m) { e.preventDefault(); const a = G.pt || { x: 0, y: 0 }; setp({ x: clamp(a.x + m[0], -1.6, 1.6), y: clamp(a.y + m[1], -1.5, 1.5) }); } else if (k === ' ' || k === 'Enter') { const a = document.activeElement; if (a && a.closest && a.closest('button') && !a.dataset.d) return; e.preventDefault(); if (!e.repeat) press(stp(e)); } };
    const bt = e => { const b = e.target.closest && e.target.closest('[data-d=sw]'); if (b) { e.preventDefault(); press(stp(e), e.pointerType === 'touch'); } }; st.addEventListener('pointermove', mv); st.addEventListener('pointerdown', dn); document.addEventListener('keydown', kd); document.addEventListener('pointerdown', bt);
    return () => { st.removeEventListener('pointermove', mv); st.removeEventListener('pointerdown', dn); document.removeEventListener('keydown', kd); document.removeEventListener('pointerdown', bt); };
  }

  /* ---------- 결과 ---------- */
  const keep = G => { const R = U.rec.derby; if ((G.hr || 0) > (R.best || 0)) { R.best = G.hr; R.bn = G.p.n; } if (G.far > (R.far || 0)) { R.far = G.far; R.fn = G.p.n; } U.saveRec(); };
  /* 떨어진 곳: 구장을 위에서 본 그림 */
  U.spray = (LS, pk, w = 300) => { const s = 1.34, OY = 206, X = (r, a) => 150 + Math.sin(a * DEG) * r * s, Y = (r, a) => OY - Math.cos(a * DEG) * r * s, F = []; for (let a = -45; a <= 45; a += 3) F.push([X(FC.fence(pk, a), a), Y(FC.fence(pk, a), a)]); return `<svg class="spr" width="${w}" viewBox="0 0 300 216" role="img" aria-label="타구가 떨어진 곳"><path d="M150 ${OY}L${F.map(p => p.map(x => x.toFixed(1)).join(' ')).join('L')}Z" class="gr"/><path d="M${F.map(p => p.map(x => x.toFixed(1)).join(' ')).join('L')}" class="fn"/><path d="M150 ${OY}L${X(27.4, 45).toFixed(1)} ${Y(27.4, 45).toFixed(1)}L150 ${(OY - 38.8 * s).toFixed(1)}L${X(27.4, -45).toFixed(1)} ${Y(27.4, -45).toFixed(1)}Z" class="in"/>${LS.filter(q => q.d && Math.abs(q.ang) <= 45).map(q => `<circle cx="${X(q.d, q.ang).toFixed(1)}" cy="${Y(q.d, q.ang).toFixed(1)}" r="4" class="${q.k === 'HR' ? 'h' : 'o'}"><title>${q.k === 'HR' ? '홈런' : '아웃'} ${q.d}m</title></circle>`).join('')}</svg>`; };
  async function done(G) {
    const f = G.foes[G.rd], w = G.hr > f.hr, R = U.rec.derby, b0 = R.best || 0, t = T_(G.t); keep(G); G.rs.push([G.hr, f.hr]); await wait(G, .3); if (!alive(G)) return;
    if (w && G.rd < 2) { G.rd++; intro(G); return; } if (w) { R.win = (R.win || 0) + 1; } R.n = (R.n || 0) + 1; U.saveRec(); if (U.achv) U.achv('derby', G, w); if (w) { Snd.cheer(1.5); if (G.f) { G.f.busy = false; G.f.party(t); } } else { Snd.sigh(.8); U.flash(G, '탈락', '#141815', { big: 1, s: 1.4, sub: `${f.hr + 1 - G.hr}개가 모자랐습니다` }); await wait(G, 1.5); } if (!alive(G)) return;
    if (G.f && G.f.B) { const s = G.f; s.busy = false; s.sync(); s.B.a.pose(G3.POSES[w ? 'armsUp' : 'hipsHand'] || G3.POSES.stand, 0); const v = s.vBat(1); s.st.cut(Object.assign({}, v, { h: v.h * 1.5, w: (v.w || 1) * 1.5 })); s.st.go(Object.assign({}, v, { h: v.h * 1.3, w: (v.w || 1) * 1.3 }), 8, u => u); }
    const st = (n, v, u) => `<div><dt>${n}</dt><dd>${v}<small>${u}</small></dd></div>`, H = G.L, avg = H.length ? Math.round(FC.sum(H.map(q => q.d)) / H.length) : 0, e = $('#mfs'); G.end = 1;
    e.innerHTML = `<div class="en dbe" style="--c:${t.c};--i:${t.ink}"><div class="dbe-h"><h2>${w ? '우승' : `${RN[G.rd]} 탈락`}</h2><p>${esc(U.fn(G.p))}</p></div><div class="dbe-b"><div>${U.spray(G.A, G.pk)}</div><dl>${st('홈런', G.tot, '개')}${st('최장', G.far, 'm')}${st('평균', avg, 'm')}</dl></div><ol class="dbe-r">${G.foes.map((x, i) => `<li class="${G.rs[i] ? (G.rs[i][0] > G.rs[i][1] ? 'w' : 'l') : ''}"><span>${RN[i]}</span><b>${G.rs[i] ? G.rs[i][0] : '-'} : ${x.hr}</b><span>${esc(x.p.n)}</span></li>`).join('')}</ol>${G.hr > b0 || Math.max(...G.rs.map(x => x[0])) > b0 ? '<p class="dbe-n">한 라운드 최고 기록입니다.</p>' : ''}<div class="chx-f"><button class="bt p" data-a="dbre">다시 하기</button><button class="bt" data-a="dbls">타자 바꾸기</button><button class="bt" data-a="dbti">처음으로</button></div></div>`; e.className = 'fs on enx'; const p = $('.dbe .bt.p'); if (p) p.focus({ preventScroll: true });
  }
  A.dbre = () => { U.DB = null; A.dbgo(); }; A.dbls = () => { U.DB = null; U.go('derby'); }; A.dbti = () => { U.DB = null; U.go('title'); };
  void Rt; void D;
})(typeof window !== 'undefined' ? window : globalThis);

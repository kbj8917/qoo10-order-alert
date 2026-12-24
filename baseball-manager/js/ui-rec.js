/* 기록실과 업적. 직접 친 타석과 직접 던진 타석을 세어 두고, 정해 둔 일을 해내면 알려 준다.
   기록은 이 기기에 남고, 로그인한 사람은 자기 저장소에도 남는다(다른 기기의 기록과는 큰 쪽으로 합친다) */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { L, Art, Snd, Face, esc, clamp, by } = FC, V = U.views, A = U.act, $ = U.$, tn = L.tn, T_ = id => FC.TEAMS[id] || FC.TEAMS.FA;
  const fix = r => { for (const k of ['ch', 'derby', 'run', 'ach', 'n', 'top', 'pl']) if (!r[k] || typeof r[k] !== 'object') r[k] = {}; return r; }, R = () => U.rec; fix(U.rec);
  const N = k => R().n[k] || 0, B = k => (R().top[k] || {}).v || 0, add = (k, v = 1) => { R().n[k] = N(k) + v; }, mx = (k, v) => { if (v > N(k)) R().n[k] = v; };
  const day = () => { const d = new Date(), z = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }, dt = s => { const [y, m, d] = String(s || '').split('-').map(Number); return m ? `${y === new Date().getFullYear() ? '' : y + '년 '}${m}월 ${d}일` : ''; };
  /* 최고 기록. o: {id, p 선수 이름, t 구단, o 상대 구단} */
  const best = (k, v, o) => { const t = R().top; if (!(v > (t[k] ? t[k].v : 0))) return false; t[k] = Object.assign({ v, d: day() }, o); return true; };

  /* ---------- 업적 목록 ---------- [이름표, 급(1 동, 2 은, 3 금), 그림, 이름, 설명, 지금 값, 목표] */
  const stars = () => Object.values(R().ch).reduce((a, x) => a + (x.s || 0), 0), AC = [
    ['치기', [
      ['h1', 1, 'bat', '첫 안타', '직접 타석에 서서 치기', () => N('h'), 1], ['h50', 2, 'bat', '안타 50개', '', () => N('h'), 50], ['h200', 3, 'bat', '안타 200개', '', () => N('h'), 200],
      ['hr1', 1, 'over', '첫 홈런', '직접 쳐서 담장 넘기기', () => N('hr'), 1], ['hr20', 2, 'over', '홈런 20개', '', () => N('hr'), 20], ['hr100', 3, 'over', '홈런 100개', '', () => N('hr'), 100],
      ['pf30', 2, 'aim', '정타 30개', '공의 한가운데를 맞힌 타구', () => N('pf'), 30], ['f135', 2, 'over', '135m 홈런', '한 번에 135m 넘게 날리기', () => B('far'), 135], ['f145', 3, 'over', '145m 홈런', '한 번에 145m 넘게 날리기', () => B('far'), 145],
      ['gs', 2, 'line', '만루홈런', '', () => N('gs'), 1], ['wo', 2, 'hist', '끝내기 안타', '', () => N('wo'), 1], ['cb', 1, 'swap', '역전타', '뒤지던 점수를 내 안타로 뒤집기', () => N('cb'), 1],
      ['lng', 2, 'eye', '10구 승부', '공 열 개를 보고 나서 안타 치기', () => N('lng'), 1], ['st5', 2, 'up', '다섯 타수 연속 안타', '', () => B('stk'), 5], ['hr3', 3, 'over', '한 경기 홈런 3개', '', () => B('ghr'), 3],
      ['sd10', 2, 'home', '홈 승부 10번 성공', '주자를 홈으로 보내 살리기', () => N('sd'), 10], ['sdl', 2, 'home', '아슬아슬한 득점', '살 확률 45% 아래에서 홈에 들어오기', () => N('sdl'), 1]]],
    ['던지고 막기', [
      ['k1', 1, 'ball', '첫 삼진', '직접 던져서 잡기', () => N('so'), 1], ['k50', 2, 'ball', '삼진 50개', '', () => N('so'), 50], ['k200', 3, 'ball', '삼진 200개', '', () => N('so'), 200],
      ['k3', 1, 'bolt', '삼구삼진', '공 세 개로 끝내기', () => N('k3'), 1], ['kb', 2, 'line', '만루에서 삼진', '', () => N('kb'), 1], ['kv', 2, 'bolt', '155km 삼진', '시속 155km가 넘는 공으로 잡기', () => B('kv'), 155],
      ['gk7', 3, 'ball', '한 경기 삼진 7개', '', () => B('gso'), 7], ['dp10', 2, 'swap', '병살 10번', '', () => N('dp'), 10], ['dv1', 1, 'glove', '몸 날려 잡기', '', () => N('dv'), 1], ['dv25', 3, 'glove', '몸 날려 잡기 25번', '', () => N('dv'), 25]]],
    ['경기', [
      ['w1', 1, 'flag', '첫 승리', '직접 뛴 경기에서 이기기', () => N('w'), 1], ['w20', 2, 'flag', '직접 뛰어 20승', '', () => N('w'), 20], ['wh5', 3, 'flag', '어려움 난이도 5승', '', () => N('wh'), 5],
      ['r10', 1, 'table', '두 자릿수 득점 승리', '', () => N('r10'), 1], ['sho', 2, 'chk', '무실점 승리', '', () => N('sho'), 1], ['cbk', 3, 'swap', '벼랑 끝 역전승', '승리 확률이 5% 아래로 떨어진 경기를 이기기', () => N('cbk'), 1], ['mlb', 2, 'find', '메이저리그 구단 꺾기', 'KBO 구단으로 이기기', () => N('mlb'), 1]]],
    ['도전', [
      ['c10', 1, 'star', '명장면 별 10개', '', stars, 10], ['c30', 2, 'star', '명장면 별 30개', '', stars, 30], ['c45', 3, 'star', '명장면 모두 별 셋', '', stars, U.CH.length * 3], ['c3h', 2, 'star', '어려움에서 별 셋', '명장면 하나를 어려움 난이도로', () => +Object.values(R().ch).some(x => x.s > 2 && x.lv > 1), 1],
      ['d1', 2, 'crown', '홈런 더비 우승', '', () => R().derby.win || 0, 1], ['d10', 3, 'crown', '더비 한 라운드 10개', '', () => R().derby.best || 0, 10], ['r3', 1, 'club', '도장깨기 3승', '', () => R().run.best || 0, 3], ['r8', 3, 'club', '여덟 구단 모두 꺾기', '도장깨기를 끝까지', () => R().run.best || 0, 8]]],
    ['감독 모드', [
      ['m1', 1, 'table', '정규시즌 1위', '', () => N('mpn'), 1], ['mc', 2, 'hist', '한국시리즈 우승', '', () => N('mch'), 1], ['mc2', 3, 'hist', '2년 연속 우승', '', () => N('mrw'), 2], ['mup', 3, 'up', '최하위에서 우승까지', '전해 10위였던 구단으로 우승하기', () => N('mup'), 1], ['m5', 2, 'cal', '다섯 시즌 지휘', '', () => N('my'), 5]]],
    ['선수 모드', [
      ['pg', 2, 'glove', '골든글러브', '', () => N('pgg'), 1], ['pm', 3, 'crown', 'MVP', '정규시즌 최우수선수', () => N('pmv'), 1], ['pc', 2, 'hist', '우승 반지', '한국시리즈 우승 선수 되기', () => N('pch'), 1], ['p100', 3, 'user', '통산 100홈런 또는 100승', '', () => N('p100'), 100]]]
  ].map(([g, a]) => [g, a.map(x => ({ id: x[0], k: x[1], i: x[2], n: x[3], x: x[4], v: x[5], t: x[6] }))]), ALL = AC.flatMap(x => x[1]);
  const got = () => ALL.filter(a => R().ach[a.id]).length; U.achN = () => [got(), ALL.length];

  /* ---------- 업적으로 여는 것 ---------- [이름, 색, 업적 수]. 빈 색은 원래대로, 'club' 은 구단 색 */
  const TRL = [['흰색', '', 0], ['하늘색', '#6FC8FF', 3], ['불꽃색', '#FF8A3C', 8], ['연두색', '#A6EE62', 14], ['금색', '#FFC93C', 22], ['구단 색', 'club', 32]], BAT = [['선수 방망이', '', 0], ['검은 방망이', '#1B1A1C', 5], ['붉은 방망이', '#7A2418', 11], ['흰 방망이', '#EAE4D6', 18], ['금빛 방망이', '#D7A21C', 27]];
  const own = (a, k) => { const x = a[U.opt[k] || 0]; return x && got() >= x[2] ? x[1] : ''; };
  /* 어두운 구단 색은 밤하늘에서 보이지 않으므로 밝은 쪽을 쓴다 */
  const vis = t => { const l = c => { const n = parseInt(c.slice(1), 16); return (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) / 255; }; const c = T_(t); return [c.c, c.c2, '#FFFFFF'].find(x => /^#[0-9a-f]{6}$/i.test(x || '') && l(x) > .28) || '#FFFFFF'; };
  U.myTrail = t => { const c = own(TRL, 'trl'); return c === 'club' ? vis(t) : c; };
  /* 직접 치는 타자에게 고른 방망이와 타구 색을 입힌다 */
  U.wear = (f, t) => { if (!f || !f.B) return; f.hue = U.myTrail(t) || null; const c = own(BAT, 'bat'), a = f.B.a; if (c && a && a.up) a.up.then(() => { if (a.dead || !a.bat) return; a.look = Object.assign({}, a.look, { bat: c }); a.bat.material = FC.G4.bat(c, '#1b1b1d').material; }); };

  /* ---------- 이룬 업적 알리기 ---------- */
  const MC = { 1: ['#B9763A', '#8C5322'], 2: ['#98A4AB', '#6C787F'], 3: ['#DCA414', '#A97A08'] }, EDGE = (() => { let s = ''; for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, r = 29 + Math.cos(a * 12) * 1.7; s += `${i ? 'L' : 'M'}${(32 + Math.sin(a) * r).toFixed(2)} ${(32 - Math.cos(a) * r).toFixed(2)}`; } return s + 'Z'; })();
  const medal = U.medal = (a, s = 56, on = true) => { const c = MC[a.k]; return `<svg class="mdl${on ? '' : ' off'}" width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true"><path d="${EDGE}" ${on ? `fill="${c[1]}"` : ''} class="e"/><circle cx="32" cy="32" r="24.5" ${on ? `fill="${c[0]}"` : ''} class="c"/><g transform="translate(17 17) scale(1.25)">${Art.i(a.i, 24)}</g></svg>`; };
  const Q = []; let busy = 0; const inBox = () => { const G = U.v === 'match' && U.G, H = G && G.du; return !!(H && H.V && H.ph !== 'card'); }; /* 공을 보고 있을 때는 알림을 미룬다 */
  const pop = () => {
    if (busy || !Q.length) return; busy = 1; if (inBox()) { setTimeout(() => { busy = 0; pop(); }, 700); return; } const q = Q.shift(), e = root.document.createElement('div'); e.className = 'acv'; e.setAttribute('role', 'status'); e.innerHTML = `${q.m}<p><small>${q.h}</small><b>${esc(q.n)}</b>${q.x ? `<span>${esc(q.x)}</span>` : ''}</p>`; root.document.body.append(e); Snd.ok(); void e.offsetWidth; e.classList.add('on');
    setTimeout(() => { e.classList.remove('on'); setTimeout(() => { e.remove(); busy = 0; pop(); }, 260); }, Q.length > 2 ? 2000 : 3000);
  };
  const line = c => `<svg class="mdl" width="56" height="56" viewBox="0 0 64 64" aria-hidden="true"><path d="${EDGE}" fill="#2A332D"/>${c}</svg>`;
  const batS = (c, s = 1) => `<path d="M14 52l4 4M16 53L30 38Q44 20 50 16q4-2 5 1t-2 5Q47 29 33 41L18 55z" fill="${c || '#C99A5E'}" stroke="${c === '#1B1A1C' ? '#8D969B' : 'rgba(0,0,0,.35)'}" stroke-width="${s}" stroke-linejoin="round"/>`, trlS = c => `<path d="M8 55Q30 44 46 21l4 5Q36 48 8 55z" fill="${c || '#FFFFFF'}" opacity=".72"/><circle cx="49" cy="21" r="6.5" fill="#fff" stroke="rgba(0,0,0,.35)"/>`;
  const check = () => {
    const r = R(), b = got(); let n = 0; for (const a of ALL) if (!r.ach[a.id] && a.v() >= a.t) { r.ach[a.id] = day(); n++; Q.push({ m: medal(a), h: '업적', n: a.n, x: a.x }); }
    if (n) { const z = got(); for (const [a, h, f] of [[TRL, '새 타구 궤적', trlS], [BAT, '새 방망이', batS]]) for (const x of a) if (x[2] > b && x[2] <= z) Q.push({ m: line(f(x[1] === 'club' ? vis(r.t || 'HT') : x[1])), h, n: x[0], x: '기록실에서 고를 수 있습니다' }); }
    U.saveRec(); if (n) pop(); return n;
  };

  /* ---------- 세기 ---------- */
  /* 직접 친 타석, 직접 던진 타석. hand: 조작 결과, x: {ev, seq, E, lt, b, p} */
  U.recPA = (G, hand, x) => {
    if (!hand || hand.skip) return; const { ev, seq, E, lt } = x, k = ev.k, g = G.g, bt = hand.bat, me = bt ? x.b : x.p, mt = (ev.top ? bt ? g.a : g.h : bt ? g.h : g.a).id, op = (mt === g.a.id ? g.h : g.a).id, H = FC.Tx.isHit(k), q = G.rc || (G.rc = { h: 0, hr: 0, rbi: 0, so: 0, n: 0 }), o = { id: me.id, p: me.n, t: mt, o: op }, on = ev.bs0.filter(Boolean).length; q.n++;
    if (bt) {
      const walk = /^(BB|IBB|HBP)$/.test(k), sac = /^(SF|SH)$/.test(k), d0 = ev.top ? ev.sc0[0] - ev.sc0[1] : ev.sc0[1] - ev.sc0[0], d1 = ev.top ? ev.sc1[0] - ev.sc1[1] : ev.sc1[1] - ev.sc1[0]; add('pa'); if (!walk && !sac) { add('ab'); R().n.stk = H ? N('stk') + 1 : 0; best('stk', N('stk'), o); } if (walk) add('bb'); if (hand.pf) add('pf');
      const rb = k === 'E' || k === 'DP' ? 0 : ev.runs.length; if (rb) add('rbi', rb); q.rbi += rb; best('grbi', q.rbi, o);
      if (H) { add('h'); q.h++; best('gh', q.h, o); if (seq.length >= 10) add('lng'); if (ev.walkoff) add('wo'); if (d0 < 0 && d1 > 0) add('cb'); }
      if (k === 'HR') { add('hr'); q.hr++; best('ghr', q.hr, o); best('far', E ? E.d : ev.z.dist, o); if (on === 3) add('gs'); } if (E) best('ev', E.v, o);
      if (lt && lt.kind !== 'dive' && lt.hit && !lt.hit.auto && lt.hit.v === 'go' && !ev.oh && !ev.moves.some(m => m.id === lt.id && m.out)) { add('sd'); if (lt.o.p < .45) add('sdl'); }
      const P = R().pl, y = P[me.id] || (P[me.id] = { n: me.n, t: mt, pa: 0, h: 0, hr: 0 }); y.t = mt; y.pa++; if (H) y.h++; if (k === 'HR') y.hr++; const ks = Object.keys(P); if (ks.length > 70) for (const i of ks.sort((a, b) => P[b].pa - P[a].pa).slice(50)) if (i !== me.id) delete P[i];
    } else {
      add('bf'); if (H) add('ha'); if (ev.runs.length) add('ra', ev.runs.length); if (k === 'DP' || k === 'LDP') add('dp'); if (lt && lt.r === 'ok') add('dv');
      if (k === 'K') { add('so'); q.so++; best('gso', q.so, o); if (seq.length === 3) add('k3'); if (on === 3) add('kb'); const l = seq[seq.length - 1]; if (l && l.v) best('kv', Math.round(l.v), o); }
    }
    check();
  };
  /* 직접 뛴 경기가 끝났을 때. 타석이나 투구를 다섯 번 넘게 직접 해야 센다 */
  U.recEnd = G => {
    if (!G.dir || G.ch || !G.side || !G.rc || G.rc.n < 5) return; const g = G.g, me = g[G.side], op = me === g.a ? g.h : g.a, w = me.r > op.r; if (me.r === op.r) { add('t'); check(); return; } add(w ? 'w' : 'l');
    if (w) { if (U.dq(G).cfg.lv > 1) add('wh'); if (me.r >= 10) add('r10'); if (!op.r) add('sho'); if (Math.min(...G.wp.map(x => me === g.h ? x : 1 - x)) <= .05) add('cbk'); if (FC.TID.includes(me.id) && FC.MID.includes(op.id)) add('mlb'); }
    check();
  };
  U.achv = () => { check(); };
  /* 감독 모드와 선수 모드: 시즌이 끝날 때마다 */
  let seen = '';
  U.achS = S => {
    if (!S || !S.hist || !/^(mgr|ply)$/.test(S.mode || '')) return; const k = [S.id, S.hist.length, S.ph, S.ply && S.ply.ch].join(); if (k === seen) return; seen = k;
    if (S.mode === 'mgr') { const H = S.hist, my = H.filter(h => h.me); let run = 0, top = 0; for (const h of my.slice().reverse()) { run = h.champ === h.me ? run + 1 : 0; top = Math.max(top, run); } mx('my', my.length); mx('mch', my.filter(h => h.champ === h.me).length); mx('mrw', top); mx('mpn', my.filter(h => h.tb && h.tb[0] && h.tb[0][0] === h.me).length); mx('mup', H.filter((h, i) => h.me && h.champ === h.me && H[i + 1] && H[i + 1].tb && H[i + 1].tb.length && H[i + 1].tb[H[i + 1].tb.length - 1][0] === h.me).length); }
    else { const p = S.pl[S.hero]; if (!p || !S.ply) return; const aw = (p.aw || []).filter(x => x[0] >= 2027).map(x => x[1]), P = p.k === 'P', i = P ? 4 : 9; mx('pgg', aw.filter(x => /골든글러브/.test(x)).length); mx('pmv', aw.filter(x => /^MVP/.test(x)).length); mx('pch', S.ply.ch || 0); mx('p100', (p.h || []).filter(x => x[0] >= 2027).reduce((a, x) => a + (x[i] || 0), 0) + (S.ph !== 'off' && p.s ? p.s[P ? 'W' : 'HR'] || 0 : 0)); }
    check();
  };

  /* ---------- 다른 기기와 맞추기 ---------- */
  const merge = b => {
    const a = R(); fix(b); for (const k in b.n) if (k !== 'stk') a.n[k] = Math.max(a.n[k] || 0, b.n[k] || 0); for (const k in b.ach) if (!a.ach[k] || b.ach[k] < a.ach[k]) a.ach[k] = b.ach[k]; for (const k in b.top) if (!a.top[k] || b.top[k].v > a.top[k].v) a.top[k] = b.top[k]; for (const k in b.ch) if (!a.ch[k] || b.ch[k].s > a.ch[k].s) a.ch[k] = b.ch[k]; for (const k in b.pl) if (!a.pl[k] || b.pl[k].pa > a.pl[k].pa) a.pl[k] = b.pl[k];
    const d = a.derby, e = b.derby; if ((e.best || 0) > (d.best || 0)) { d.best = e.best; d.bn = e.bn; } if ((e.far || 0) > (d.far || 0)) { d.far = e.far; d.fn = e.fn; } for (const k of ['win', 'n']) d[k] = Math.max(d[k] || 0, e[k] || 0); for (const k of ['best', 'n', 'w', 'cl']) if (b.run[k]) a.run[k] = Math.max(a.run[k] || 0, b.run[k]); if (!a.run.cur && b.run.cur) a.run.cur = b.run.cur; if (!a.t && b.t) a.t = b.t;
  };
  const save0 = U.saveRec; let tm = 0; const up = () => { tm = 0; if (FC.Sv.recPut) FC.Sv.recPut(JSON.stringify(R())); }; U.saveRec = () => { save0(); if (FC.Sv.cloud) { if (!tm) tm = setTimeout(up, 9000); } };
  root.document.addEventListener('visibilitychange', () => { if (root.document.visibilityState === 'hidden' && tm) { clearTimeout(tm); up(); } });
  FC.Sv.onrec = j => { try { if (j) merge(JSON.parse(j)); check(); if (U.v === 'rec') U.render(); } catch (e) { /* 읽을 수 없는 기록은 버린다 */ } };

  /* ---------- 기록실 화면 ---------- */
  const pl = x => x && x.id && ((U.S && U.S.pl && U.S.pl[x.id]) || U.prev().pl[x.id]) || null, meta = x => [x.p, x.o ? tn(x.o) + '전' : '', dt(x.d)].filter(Boolean).map(esc).join(' · ');
  const hero = () => {
    const x = R().top.far; if (!x) return `<section class="rch no"><div><h2>아직 직접 친 홈런이 없습니다</h2><p>담장을 넘기면 가장 멀리 날린 한 방이 이 자리에 걸립니다.</p><button class="bt p big" data-a="now">바로 타석에 서기</button></div></section>`;
    const p = pl(x), t = T_(x.t); return `<section class="rch" style="--c:${t.c};--i:${t.ink}"><div><h2>직접 친 가장 먼 홈런</h2><strong>${x.v}<small>m</small></strong><p>${meta(x)}</p></div>${p ? `<span class="rch-p">${Face.html(p, 'b', { w: 320, h: 389, t: x.t })}</span>` : ''}</section>`;
  };
  const BL = [['ev', '가장 빠른 타구', 'km/h'], ['gh', '한 경기 최다 안타', '개'], ['ghr', '한 경기 최다 홈런', '개'], ['grbi', '한 경기 최다 타점', '점'], ['stk', '연속 타수 안타', '타수'], ['gso', '한 경기 최다 삼진', '개'], ['kv', '삼진을 잡은 가장 빠른 공', 'km/h']];
  const bests = () => { const r = R(), d = r.derby, row = (n, v, u, m) => `<li><span>${n}</span><b>${v ? `${v}<small>${u}</small>` : '-'}</b><em>${v ? m : '아직 없음'}</em></li>`; return `<section class="pn"><h2>최고 기록</h2><ul class="rct">${BL.map(([k, n, u]) => { const x = r.top[k]; return row(n, x && x.v, u, x ? meta(x) : ''); }).join('')}${row('홈런 더비 한 라운드', d.best, '개', esc(d.bn || ''))}${row('홈런 더비 최장 거리', d.far, 'm', esc(d.fn || ''))}${row('도장깨기 최다 승', r.run.best, '승', '')}</ul></section>`; };
  const total = () => {
    const q = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`, P = Object.entries(R().pl).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => b.pa - a.pa || b.h - a.h).slice(0, 5);
    return `<section class="pn stk"><h2>지금까지</h2><div class="rcs"><h3>친 타석</h3><dl>${q('타석', N('pa'))}${q('타율', N('ab') ? FC.avg3(N('h'), N('ab')) : '-')}${q('안타', N('h'))}${q('홈런', N('hr'))}${q('타점', N('rbi'))}${q('정타', N('pf'))}</dl><h3>던진 타석</h3><dl>${q('상대', N('bf'))}${q('삼진', N('so'))}${q('피안타', N('ha'))}${q('실점', N('ra'))}${q('호수비', N('dv'))}</dl><h3>직접 뛴 경기</h3><dl>${q('승', N('w'))}${q('패', N('l'))}${q('무', N('t'))}</dl></div>${P.length ? `<h3>자주 친 선수</h3><ul class="rcp">${P.map(x => { const p = pl(x); return `<li>${p ? Face.html(p, 'h', { w: 48, h: 48, t: x.t }) : Art.cap(T_(x.t) === FC.TEAMS.FA ? 'FA' : x.t, 48)}<b>${esc(x.n)}</b><span>${x.pa}타석</span><span>안타 ${x.h}</span><span>홈런 ${x.hr}</span></li>`; }).join('')}</ul>` : ''}</section>`;
  };
  const wearP = () => { const n = got(), nx = TRL.concat(BAT).filter(x => x[2] > n).sort((a, b) => a[2] - b[2])[0], set = (a, k, f, t) => `<h3>${t}</h3><div class="rcw" role="group" aria-label="${t}">${a.map((x, i) => { const on = n >= x[2], c = x[1] === 'club' ? vis(R().t || 'HT') : x[1]; return `<button data-a="rcw" data-v="${k}:${i}" aria-pressed="${on && (U.opt[k] || 0) === i}" ${on ? '' : 'disabled'}><svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">${f(c)}</svg><b>${x[0]}</b><small>${on ? '' : `업적 ${x[2]}개`}</small></button>`; }).join('')}</div>`; return `<section class="pn stk"><h2>내 타구와 방망이</h2><p class="mut">${nx ? `직접 칠 때 쓰입니다. 업적 ${nx[2] - n}개를 더 이루면 ${nx[0]}${FC.josa(nx[0], '이/가').slice(nx[0].length)} 열립니다.` : '직접 칠 때 쓰입니다. 모두 열었습니다.'}</p>${set(TRL, 'trl', trlS, '타구 궤적')}${set(BAT, 'bat', batS, '방망이')}</section>`; };
  const card = a => { const d = R().ach[a.id], v = Math.min(a.t, a.v()), bar = !d && a.t > 1; return `<li class="acc${d ? ' on' : ''}">${medal(a, 60, !!d)}<div><b>${a.n}</b>${a.x ? `<span>${a.x}</span>` : ''}${d ? `<small>${dt(d)}</small>` : bar ? `<div class="acb"><i role="progressbar" aria-label="${a.n}" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="${a.t}"><u style="width:${clamp(v / a.t * 100, 0, 100)}%"></u></i><em>${v} / ${a.t}</em></div>` : ''}</div></li>`; };
  V.rec = () => { const n = got(); U.theme(R().t || (R().top.far || {}).t || 'HT'); return `${U.top('기록실', '직접 친 타석과 던진 타석')}<main class="nwx rcx">${hero()}<div class="rcg">${bests()}${total()}</div>${wearP()}<section><h2 class="chh">업적<small>${n} / ${ALL.length}</small></h2>${AC.map(([g, a]) => `<h3 class="acn">${g}<small>${a.filter(x => R().ach[x.id]).length} / ${a.length}</small></h3><ul class="acg">${a.map(card).join('')}</ul>`).join('')}</section></main>`; };
  A.rcw = v => { const [k, i] = v.split(':'), x = (k === 'trl' ? TRL : BAT)[+i]; if (!x || got() < x[2]) return; U.setOpt(k, +i); Snd.ok(); U.render(); };
  void by; void $;
})(typeof window !== 'undefined' ? window : globalThis);

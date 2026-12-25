/* 선수별 특징을 3D 선수에 입히기.
   표(data-feat.js)에 있는 선수는 표대로, 없는 선수는 선수마다 늘 같은 값으로 정한다. 표에 없는 선수의 비율은
   표에 있는 KBO·메이저리그 선수들에게서 나온 비율(타격 장갑, 보호대, 팔토시, 양말, 방망이 색 …)을 따른다. */
(function (root) {
  'use strict';
  const FC = root.FC, G3 = FC.G3, G = FC.G4, { clamp } = FC;
  const HC = { k: '#14110f', d: '#231812', b: '#4a3222', y: '#a9824a', r: '#6f351e', g: '#8b8781' }, W = '#f2f2f0', K = '#17181b';
  /* 수염 종류마다의 진하기 */
  const BD = { n: 0, w: .28, u: .5, s: .8, f: 1, g: .85, m: .85 };
  const HK = c => { let b = 'k', m = 1e9; for (const k of 'kdbyr') { let d = 0; for (const i of [1, 3, 5]) d += (parseInt(c.slice(i, i + 2), 16) - parseInt(HC[k].slice(i, i + 2), 16)) ** 2; if (d < m) { m = d; b = k; } } return b; };
  const lum = c => G3.lum(c), hex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
  /* 구단 색: [모자 색, 두 번째 색, 받쳐 입은 옷 색] */
  const club = p => { const u = G.uni(p.team || p.t || 'HT', p.home == null ? true : p.home) || {}, a = hex(u.c) ? u.c : K; let b = [u.v, u.t, u.w, u.k].find(x => hex(x) && x !== a && Math.abs(lum(x) - lum(a)) > .12) || (lum(a) > .5 ? K : W); return [a, b, hex(u.u) ? u.u : a]; };

  /* ---------- 특징을 따로 적지 않은 외국 선수의 큰 갈래 ----------
     메이저리그 자료에는 선수마다 피부톤 갈래(W 밝음, L 밝은 갈색, T 갈색, D 짙은 갈색)와 수염 정도가 적혀 있다(tools/mlb_extra.txt). 나머지만 갈래에 맞춰 정한다 */
  let RCM = null; const kind = (p, X) => { if (!RCM) RCM = new Map((root.FC_MLB || []).map(r => [r.id, r.lk && r.lk[4]])); const id = String(p.id || ''), k = RCM.get(id) || RCM.get(id.replace(/p$/, '')); if (k) return k; const h = X && X.head || ''; return /^f(2|11)$/.test(h) ? 'D' : /^f(1|3|9|13|14)$/.test(h) ? 'T' : h === 'f6' ? 'L' : h[0] === 'f' ? 'W' : null; };
  const KD = {
    W: { tone: [[0, 45], [1, 55]], nose: [['m', 88], ['n', 12]], lip: [['n', 62], ['t', 34], ['f', 4]], brow: [['n', 60], ['t', 22], ['k', 18]], hc: [['b', 42], ['d', 26], ['y', 18], ['r', 6], ['k', 8]], hs: [[0, 4], [1, 14], [2, 48], [3, 24], [4, 8], [5, 2]] },
    L: { tone: [[1, 62], [2, 38]], nose: [['m', 80], ['b', 14], ['n', 6]], lip: [['n', 70], ['f', 20], ['t', 10]], brow: [['k', 50], ['n', 45], ['t', 5]], hc: [['k', 62], ['d', 34], ['b', 4]], hs: [[1, 24], [2, 44], [3, 18], [4, 4], [5, 10]] },
    T: { tone: [[2, 45], [3, 55]], nose: [['m', 60], ['b', 40]], lip: [['n', 55], ['f', 45]], brow: [['k', 45], ['n', 50], ['t', 5]], hc: [['k', 1]], hs: [[0, 4], [1, 42], [2, 30], [3, 6], [5, 18]] },
    D: { tone: [[4, 72], [3, 28]], nose: [['b', 78], ['m', 22]], lip: [['f', 85], ['n', 15]], brow: [['n', 60], ['k', 30], ['t', 10]], hc: [['k', 1]], hs: [[0, 14], [1, 52], [2, 14], [5, 20]] } };
  /* 적어 둔 수염 정도(0~1) → 수염 종류 */ const BK = b => b >= .75 ? 'f' : b >= .45 ? 's' : b >= .25 ? 'u' : b >= .1 ? 'w' : 'n';
  const byKind = (D, k, p, X) => { const t = KD[k]; if (t) { const h = new FC.Rng(FC.hash((p.id || p.n || 'x') + 'rc')); for (const q of ['tone', 'nose', 'lip', 'brow']) D.f[q] = h.w(t[q]); D.hk = h.w(t.hc); D.hc = D.bc = HC[D.hk]; D.hs = h.w(t.hs); } if (X && X.beard != null) D.bd = BK(X.beard); return D; };

  /* ---------- 표에 없는 선수의 기본값 ---------- */
  const deflt = (p, fr, age, mlb) => {
    const h = new FC.Rng(FC.hash((p.id || p.n || 'x') + 'ft')), [a, b, u] = club(p), acc = lum(a) > .75 || lum(a) < .1 ? b : a, o = {};
    const two = (l, k) => h.w(l).split('/').map(x => ({ w: W, k: K, a, b, c: acc })[x]);
    o.bg = two(mlb ? [['w/c', 42], ['c/w', 22], ['w/k', 8], ['c/b', 10], ['k/w', 6]] : [['w/c', 52], ['w/k', 18], ['c/w', 10], ['w/w', 8], ['k/w', 6]]);
    o.shoe = two(mlb ? [['w/c', 40], ['c/w', 22], ['w/k', 12], ['k/w', 8], ['c/c', 6]] : [['w/w', 24], ['w/c', 38], ['w/k', 18], ['k/w', 10], ['c/k', 4]]);
    o.batc = h.pick([['#c99a5e', '#c99a5e'], ['#c99a5e', '#c99a5e'], ['#d6ae74', '#1c1b1d'], ['#1d1b1c', '#c39355'], ['#1d1b1c', '#1d1b1c'], ['#6d2320', '#1c1b1d'], ['#7b4527', '#c99a5e'], ['#d8b27c', '#d8b27c']]);
    const guard = mlb ? [[acc, 40], [K, 20], [W, 30]] : [[acc, 30], [K, 20], [W, 42], ['#e8c51e', 5]]; o.elb = h.p(mlb ? .64 : .92) ? h.w(guard) : 0; o.shin = h.p(mlb ? .42 : .74) ? o.elb && h.p(.7) ? o.elb : h.w(guard) : 0;
    o.slv = h.w(mlb ? [[0, 16], [1, 16], [2, 18], [3, 50]] : [[0, 23], [1, 30], [2, 6], [3, 41]]); o.slvc = mlb ? h.w([[u, 70], [K, 22], [W, 8]]) : h.w([[K, 62], [u, 26], ['#8f949b', 6], [W, 6]]);
    o.high = h.p(mlb ? .24 : .17) ? 1 : 0; o.flap = h.p(mlb ? .62 : .87) ? 1 : 0; o.chain = h.p(mlb ? .42 : .28) ? 1 : 0; o.blk = h.p(p.k === 'P' ? .02 : mlb ? .2 : .12) ? 1 : 0;
    o.hs = fr ? h.w([[0, 3], [1, 18], [2, 36], [3, 20], [4, 8], [5, 15]]) : h.w([[1, 3], [2, age > 31 ? 62 : 50], [3, age > 31 ? 32 : 44], [4, 4], [5, 2]]);
    o.bd = fr ? h.w([['n', age < 25 ? 34 : 18], ['w', 9], ['u', 11], ['s', 23], ['f', age < 25 ? 6 : 15], ['g', 17], ['m', 7]]) : h.w([['n', age < 27 ? 94 : 80], ['w', 9], ['u', 4], ['s', 2], ['g', .6]]);
    const f = (l, k) => h.w(l); o.f = { shape: f([['o', 39], ['l', 22], ['r', 19], ['s', 12], ['w', 5], ['a', 3]]), cheek: f([['n', 50], ['l', 29], ['f', 21]]), eye: f(fr ? [['n', 75], ['s', 22], ['l', 3]] : [['s', 42], ['n', 56], ['l', 2]]), lid: f(fr ? [['d', 9], ['s', 1]] : [['s', 7], ['d', 3]]), brow: f([['n', 54], ['k', 30], ['t', 16]]), nose: f(fr ? [['m', 66], ['b', 29], ['n', 5]] : [['m', 76], ['n', 14], ['b', 10]]), lip: f([['n', 60], ['f', 25], ['t', 15]]), tone: fr ? f([[0, 5], [1, 54], [2, 14], [3, 16], [4, 11]]) : f([[0, 7], [1, 70], [2, 23]]), age: clamp(age, 20, 41) };
    o.hc = fr ? o.f.tone >= 3 ? HC.k : HC[h.w([['k', 24], ['d', 30], ['b', 34], ['y', 8], ['r', 4]])] : HC[h.w([['k', 90], ['d', 6], ['b', 3]])]; o.bc = o.hc; o.hk = HK(o.hc);
    o.st = { open: h.w(mlb ? [[.1, 58], [0, 12], [.2, 20], [.3, 7], [-.1, 3]] : [[0, 62], [.1, 24], [.2, 6], [.35, 3], [-.1, 5]]), low: clamp(.3 + h.g(0, .1), .08, .55), hand: h.w([['h', mlb ? 86 : 75], ['m', mlb ? 14 : 25]]), tilt: h.w([['d', mlb ? 69 : 55], ['u', mlb ? 26 : 44], ['f', 4]]), leg: h.w(mlb ? [['l', 59], ['s', 30], ['t', 7], ['h', 4]] : [['l', 44], ['s', 41], ['t', 8], ['h', 7]]), wag: h.f(.1, .6) };
    o.pt = { glove: null, slot: null, kick: h.w([['n', 56], ['h', 40], ['l', 4]]), from: h.w([['w', 80], ['s', 20]]), tempo: h.w([['n', 66], ['q', 22], ['s', 12]]), slv: h.w(mlb ? [['n', 56], ['b', 38], ['g', 6]] : [['b', 70], ['n', 28], ['g', 2]]) };
    return o;
  };

  /* ---------- 얼굴 고르기: 큰 특징이 가장 비슷한 가상의 얼굴 ---------- */
  const SH = { rw: .35, ol: .45, sa: .35, sw: .45, ro: .6, oa: .6, la: .7, ow: .8 }, NUM = { cheek: 'lnf', eye: 'snl', lid: 'sd', brow: 'tnk', nose: 'nmb', lip: 'tnf' }, WT = { cheek: .9, eye: .8, lid: .7, brow: .7, nose: .8, lip: .5 };
  /* 머리 색 차이, 얼굴 그림에 이미 있는 수염(b)과 선수의 수염(a)의 차이. 없는 수염은 나중에 심을 수 있어 덜 센다 */
  const HD = { kd: .3, kb: .8, db: .5, by: .7, br: .8, yr: .8, ky: 1.6, kr: 1.5, dr: 1.2, dy: 1.3 }, BL = { n: 0, w: .15, u: .4, m: .6, g: .8, s: 1, f: 1.5 }, BC = (a, b) => { const d = BL[b] - BL[a]; return d > 0 ? d * 2.4 : -d * (BL[a] >= .8 ? 2 : .5); /* 덥수룩한 수염은 사진에 수염이 있는 얼굴이 훨씬 낫다 */ };
  const far = (a, b) => { let d = 0; if (a.shape && b.shape && a.shape !== b.shape) d += 1.9 * (SH[a.shape + b.shape] || SH[b.shape + a.shape] || 1); for (const k in WT) if (a[k] && b[k]) d += WT[k] * Math.abs(NUM[k].indexOf(a[k]) - NUM[k].indexOf(b[k])); if (a.tone != null && b.tone != null) d += (a.tone - b.tone) ** 2 * 1.7 + Math.abs(a.tone - b.tone) * .5; if (a.hc && b.hc && a.hc !== b.hc) d += 1.1 * (HD[a.hc + b.hc] || HD[b.hc + a.hc] || 1); if (a.bd && b.bd) d += BC(a.bd, b.bd); if (a.age && b.age) d += Math.abs(a.age - b.age) / 7; return d; };
  /* G.LAB = { 얼굴 번호: { shape, cheek, eye, lid, brow, nose, lip, tone, age, g:'k'|'f' } }. data-heads.js 의 lab 에서 만든다 */
  if (!G.LAB) { const a = (FC.HEADS || []).filter(h => h.lab && h.g !== 'u'); if (a.length > 3) G.LAB = Object.fromEntries(a.map(h => [h.id, Object.assign({ g: h.g }, h.lab)])); }
  G.faceFar = far;
  /* 고른 얼굴과 선수의 특징이 다른 만큼 얼굴형을 옮긴다: [턱 너비, 턱 끝, 광대, 코 높이, 코 너비, 눈썹뼈, 볼살, 길이] */
  const FS = { r: [.25, -.2, 0, 0, 0, 0, .55, -.75], o: [0, 0, 0, 0, 0, 0, 0, 0], l: [-.2, .4, 0, .1, -.1, 0, -.25, 1], s: [1, .3, .1, 0, 0, .1, .1, -.1], a: [-.3, .4, .8, .2, -.1, .1, -.5, .2], w: [.55, 0, 1, -.2, .25, 0, .35, -.55] };
  const vec = f => { const v = (FS[f.shape] || FS.o).slice(); v[6] += { l: -.7, f: .85 }[f.cheek] || 0; v[4] += { n: -.75, b: .9 }[f.nose] || 0; v[3] += { n: .3, b: -.2 }[f.nose] || 0; v[5] += { k: .35, t: -.25 }[f.brow] || 0; if (f.age) { v[6] += clamp((f.age - 28) / 24, -.3, .5); } return v; };
  G.faceVec = (f, lab, h) => { const a = vec(f), b = vec(lab), k = h ? () => h.g(0, .15) : () => 0; /* 얼굴은 사진 그대로가 가장 사람 같다: 모양은 조금만 옮긴다 */ return a.map((x, i) => clamp((x - b[i]) * .42 + k(), -.9, .9)); };
  G.pickHead = (p, f, fr) => {
    const L = G.LAB; if (!L) return null; let own = FC.FACE && FC.FACE[p.id]; if (own && !L[own] && FC.HEADX) own = FC.HEADX[own]; if (own && L[own] && !(f.kb && L[own].bd === 'f' && /[nw]/.test(f.bd || ''))) return own; /* 수염 없는 선수에게 덥수룩한 얼굴이 적혀 있으면 다른 얼굴: 온 턱을 지우면 탈처럼 보인다 */ const g = fr ? 'f' : 'k', h = new FC.Rng(FC.hash((p.id || p.n || 'x') + 'hd')); let best = null, bd = 1e9; for (const id in L) if (L[id].g === g) { const d = far(f, L[id]) + h.f(0, 1.5); if (d < bd) { bd = d; best = id; } } return best;
  };

  /* ---------- 입히기 ---------- */
  const look0 = G.look;
  /* 심판과 코치의 얼굴: 나이 든 얼굴. mlb 면 여러 인종, 아니면 한국 사람. ump 면 심판용 얼굴을 앞세운다 */
  const old = (mlb, ump) => { const A = (FC.HEADS || []).filter(h => h.lab), fr = h => h.lab.fr || h.g === 'f', ok = h => mlb ? fr(h) : !fr(h), u = A.filter(h => h.g === 'u' && ok(h)), k = A.filter(h => h.g !== 'u' && ok(h) && (h.lab.age || 0) >= 32).sort((a, b) => b.lab.age - a.lab.age).slice(0, 8), n = ump ? u.concat(k.slice(0, Math.max(0, 4 - u.length))) : k.length > 3 ? k : k.concat(u); return n.length ? n : A; };
  /* 코치: 심판과 겹치지 않는, 서른둘 넘은 얼굴. 같은 구단의 1루·3루 코치는 서로 다르다 */
  G.oldHead = (id, tm, mlb, L) => { const w = old(mlb, 0), h = w.length ? w[(FC.hash(tm + '코치') + (parseInt(String(id).replace(/^\D+/, ''), 10) || 0)) % w.length] : null; if (h && L) own(L, h); return h && h.id; };
  /* 심판과 코치는 사진 속의 머리색·수염·살색을 그대로 쓴다 */
  const own = (L, h) => { const b = h.lab || {}; L.head = h.id; L.own = 1; L.hairc = L.beardc = 0; if (L.hair) L.hair = Object.assign({}, L.hair, { c: 0 }); L.hs = b.hs != null ? b.hs : 2; L.bdt = b.bd || 'n'; L.beard = 0; L.tone = [1, 1, 1]; L.face = null; return L; };
  G.look = (p, o = {}) => {
    const L = look0(p); if (p.role === 'ump' || p.team === 'UM') { /* 네 심판은 서로 다른 얼굴이고, 경기 날마다 얼굴이 돌아간다 */ const w = old(G.mlbG == null ? G.mlbL : G.mlbG, 1), d = (FC.UI && FC.UI.S && FC.UI.S.d) || 0; if (w.length) own(L, w[(FC.hash('심판' + d) + (parseInt(String(p.id || '').replace(/\D/g, ''), 10) || 0)) % w.length]); L.fat = .35 + (FC.hash((p.id || 'u') + 'ft') % 60) / 100; /* 선수와 달리 눈 밑 칠도 목걸이도 없고, 토시 대신 네 사람이 똑같이 긴 속옷을 입거나 맨팔이다 */ L.blk = L.chain = 0; L.slv = FC.hash('심판옷' + d) % 3 ? 0 : 1; return Object.assign(L, o); } const lk = p.lk, X = !lk && FC.lookOf && FC.lookOf(p), F = lk ? null : FC.featOf && FC.featOf(p), mlb = !!p.mlb || (FC.MID && FC.MID.includes(p.team || p.t)); G.mlbL = mlb; /* 경기 자료가 없을 때 심판을 고르는 데 쓴다 */
    const fr = X && X.head ? X.head[0] === 'f' : p.fr === 1 || !!(p.frn || p.imp), age = (F && F.f && F.f.age) || (p.by ? 2026 - p.by : 28), D0 = deflt(p, fr, age, mlb), D = !F && !lk && X && (fr || mlb) ? byKind(D0, fr ? kind(p, X) : null, p, X) : D0, get = k => F && F[k] != null ? F[k] : D[k];
    const f = Object.assign({}, D.f); if (F && F.f) for (const k in F.f) if (F.f[k] != null && F.f[k] !== '-') f[k] = F.f[k]; if (X && !F && X.tone != null && !fr) f.tone = clamp(X.tone, 0, 2); f.hc = get('hc') && f.hc || (F && F.hc ? HK(F.hc) : D.hk); f.bd = F && F.bd ? F.bd : X && X.beard && !(fr || mlb) ? 'f' : D.bd; f.kb = F && F.bd ? 1 : 0; L.f = f;
    if (!lk) { const id = G.pickHead(p, f, fr); if (id) { L.head = id; const bm = X && X.kg && X.cm ? X.kg / (X.cm / 100) ** 2 : 0; L.face = G.faceVec(f, G.LAB[id], new FC.Rng(FC.hash((p.id || p.n || 'x') + 'fv'))); /* 몸무게만큼 얼굴이 붓지는 않는다: 볼이 마른 선수는 거의, 보통이면 조금만 */ if (bm) L.face[6] = clamp(L.face[6] * .6 + (bm - 27) * (f.cheek === 'f' ? .13 : f.cheek === 'l' ? .02 : .07), -1, 1.1); const t = G.LAB[id].tone, dt = f.tone != null && t != null ? clamp(f.tone - t, -1.5, 1.5) : 0, k = Math.pow(.86, dt); L.tone = [k, k * (dt > 0 ? .985 : 1), k * (dt > 0 ? .965 : 1.01)]; } }
    /* 몸의 두께: 실제 경기 화면에서 잰 허리·엉덩이·허벅지 너비에 맞췄다(보통 체격 ≈ 신체질량지수 26.6) */
    { const bm = X && X.kg && X.cm ? X.kg / (X.cm / 100) ** 2 : 0; L.fat = bm ? clamp((bm - 24) * (X.mus ? .09 : .15), -.35, 1.2) : clamp((L.fat || 0) + .26, -.3, 1.2); }
    Object.assign(L, { bg: get('bg'), shoe: get('shoe'), batc: F && F.bat || D.batc, slvc: get('slvc') || D.slvc, chain: get('chain') || 0 }); L.bgc = L.bg[0]; L.bat = L.batc[0];
    L.elb = F ? (F.elb != null ? F.elb : D.elb) : D.elb; L.shin = F ? (F.shin != null ? F.shin : D.shin) : D.shin; L.slv = get('slv') || 0; L.flap = get('flap') ? 1 : 0; L.high = get('high') ? 1 : 0; L.blk = get('blk') ? 1 : 0; L.gls = F ? F.gls || 0 : X && X.gls ? 'c' : L.gls ? 'c' : 0; if (L.gls) L.blk = 0; /* 안경 뒤에는 눈 밑 칠을 하지 않는다 */
    L.hs = get('hs'); if (L.hs == null) L.hs = 2; L.hairc = get('hc') || HC.k; const bd = get('bd') || 'n', tb = X && X.beard ? X.beard : 0; L.bdt = F && F.bd ? F.bd : X && (fr || mlb) ? bd : tb ? tb >= .8 ? 'f' : tb >= .5 ? 's' : 'u' : bd; L.beard = F && F.bd ? BD[F.bd] : X && !(fr || mlb) ? tb : BD[bd]; L.beardc = get('bc') || L.hairc;
    /* 알려진 특징이 없는 선수는 얼굴 그림의 머리색·머리 모양·수염을 그대로 쓴다(지우고 다시 그린 것보다 훨씬 사람 같다). 맨얼굴 그림에만 수염을 얹을 수 있다 */
    { const b = !lk && G.LAB && G.LAB[L.head]; if (b) { if (!(F && F.hc)) { L.hairc = 0; L.own = 1; } if (!(F && F.hs != null) && b.hs != null) L.hs = b.hs; if (L.hs === 0 && b.hs) L.hs = 1; /* 사진에 머리카락이 찍힌 얼굴은 밀지 않고 아주 짧게만 친다 */ const p = b.bd || 'n', kn = F && F.bd || tb, q = L.bdt; if (kn ? /[fsgm]/.test(p) && !/[nw]/.test(q) && !(/[fs]/.test(q) && BL[q] > BL[p]) /* 수염이 있는 선수와 수염이 찍힌 얼굴: 종류가 조금 달라도 찍힌 수염이 낫다 */ : BL[p] >= .6 || BL[q] <= .4) { L.bdt = p; L.beard = BD[p] || 0; } if (!(F && F.bc)) L.beardc = L.hairc; } }
    L.st = Object.assign({}, D.st, F && F.st); L.pt = Object.assign({}, D.pt, F && F.pt); for (const k in L.pt) if (L.pt[k] === '-' || L.pt[k] == null) L.pt[k] = D.pt[k]; for (const k in L.st) if (L.st[k] === '-' || L.st[k] == null) L.st[k] = D.st[k];
    if (F && F.pt && F.pt.glove) L.glove = F.pt.glove; if (p.k === 'P') { const s = L.pt.slv; L.slv = s === 'b' ? 3 : s === 'g' ? 1 : s === 't' ? 2 : 0; }
    if (lk) { /* 직접 만든 선수의 얼굴: 예전 저장에 적힌 얼굴 이름은 새 얼굴 가운데 늘 같은 하나로 바꾼다 */
      const H = (FC.HEADS || []).filter(h => h.g !== 'u'), sk = lk.skin == null ? 1 : lk.skin; if (H.length > 3 && !H.some(h => h.id === L.head)) { const l = H.filter(h => h.g === (sk >= 4 ? 'f' : 'k')); if (l.length) L.head = l[FC.hash((lk.head || 'x') + (lk.fv || 0)) % l.length].id; }
      const lab = G.LAB && G.LAB[L.head]; if (lab && lab.tone != null && sk < 4) { const dt = clamp([.3, 1, 1.8, 2.6][sk] - lab.tone, -1.5, 1.8), k = Math.pow(.86, dt); L.tone = [k, k * (dt > 0 ? .985 : 1), k * (dt > 0 ? .965 : 1.01)]; } }
    if (lk) { /* 선수 모드에서 직접 고른 값이 먼저다 */ if (lk.glove) L.glove = lk.glove; if (lk.bat) { L.bat = lk.bat; L.batc = [lk.bat, K]; } if (lk.high != null) L.high = lk.high ? 1 : 0; if (lk.black != null) L.blk = lk.black ? 1 : 0; L.gls = lk.gls ? 'c' : 0; L.beard = [0, .35, 1][lk.beard || 0]; L.bdt = ['n', 'u', 'f'][lk.beard || 0]; L.beardc = L.hairc = HC.k; }
    return Object.assign(L, o);
  };
})(typeof window !== 'undefined' ? window : globalThis);

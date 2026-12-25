/* 유니폼 그림: 구단 옷(공용 아틀라스)과 선수별 이름·번호.
   2026시즌 중계 화면과 구단 영상에서 색·줄·글자 배치를 보고 맞췄다. 구단 로고 파일은 쓰지 않고 글자는 직접 그린 도형(g4-word.js)을 쓴다 */
(function () {
  const FC = window.FC, G = FC.G4 = FC.G4 || {};
  const wh = '#F4F4F2', K = '#1C1C20', KR = '#D0152E', SB = '#0E4DAA', LR = '#C40F3A', DN = '#151C39', DR_ = '#C8193A', SR = '#C1122B', GO = '#E3AE45', LN = '#14223F', LD = '#D41E34', NN = '#183A68', NG = '#C6A676', HN = '#1B2234', HO = '#EE5518', WB = '#69122F', WP = '#DFA9BF';
  /* b 상의 p 바지 u 언더셔츠 c 모자 v 챙 k 양말 s 신발 bl 벨트 co 목깃 세 줄(위→아래) cu 소매 끝 띠[끝에서 거리, 폭, 색]
     wm 가슴 글자{k 도형, w 폭, y 높이, r 기울기, f 색, o 외곽선(바깥부터)[색, 폭], n 속선, star, line, sh 그림자} sm 작은 글자[글자, 가운데에서 거리, 크기, 색]
     no 번호{a 글자꼴, sk 기울기, f 색, o 외곽선, n 이름 색} fn 앞 번호(1 왼가슴 쪽, -1 오른가슴 쪽) x 무늬 ps 바지 옆줄 pin 줄무늬(상의·바지) pp 바지만 줄무늬 cap 모자 글자 */
  const U = G.UNI = {
    HT: { m: 'TIGERS', cap: { k: 'cT', w: .062, f: K, o: [['#FFFFFF', .0045]] },
      h: { b: wh, p: wh, w: K, o: KR, t: KR, u: KR, c: KR, v: KR, k: KR, s: KR, bl: KR, wm: { k: 'TIGERS', w: .345, y: 1.330, f: K, o: [[KR, .0040]] }, sm: ['KIA', .100, .0215, K], no: { a: 'c', f: K, o: [[KR, .0050]], n: K }, fn: 1, x: 'kia', x1: KR, x2: K },
      a: { b: K, p: wh, w: wh, o: KR, t: KR, u: KR, c: KR, v: KR, k: KR, s: KR, bl: KR, wm: { k: 'TIGERS', w: .345, y: 1.330, f: wh, o: [[KR, .0040]] }, sm: ['KIA', .100, .0215, wh], no: { a: 'c', f: wh, o: [[KR, .0050]], n: wh }, fn: 1, x: 'kia', x1: KR, x2: '#E9E9EA' } },
    SS: { m: 'LIONS', cap: { k: 'cSL', w: .058, f: wh, o: [], o2: [SB, .0026] },
      h: { b: wh, p: wh, w: SB, o: '#C9CED6', t: SB, u: SB, c: SB, v: SB, k: SB, s: SB, bl: SB, co: [SB, wh, SB], cu: [[0, .0065, SB], [.0135, .0065, SB]], wm: { k: 'LIONS', w: .292, y: 1.318, f: SB, o: [['#C2CAD6', .0045], [wh, .0022]], sw: SB }, sm: ['SAMSUNG', -.082, .0160, SB], no: { a: 'b', f: SB, o: [['#C2CAD6', .0062], [wh, .0030]], n: SB }, fn: 0 },
      a: { b: SB, p: wh, w: wh, o: SB, t: wh, u: SB, c: SB, v: SB, k: SB, s: SB, bl: SB, co: [wh, SB, wh], cu: [[0, .0065, wh], [.0135, .0065, wh]], wm: { k: 'LIONS', w: .292, y: 1.318, f: wh, o: [['#0A3577', .0036]], sw: wh }, sm: ['SAMSUNG', -.082, .0160, wh], no: { a: 'b', f: '#F3EFE0', o: [['#0A3577', .0042]], n: '#F3EFE0' }, fn: 0 } },
    LG: { m: 'TWINS', cap: { k: 'cT', w: .058, f: LR, o: [['#FFFFFF', .0040]] },
      h: { b: wh, p: wh, w: LR, o: K, t: K, u: K, c: K, v: LR, k: K, s: K, bl: K, pin: 1, x: 'lg', x1: K, wm: { k: 'TWINS', w: .330, y: 1.330, f: LR, o: [[K, .0040]], sh: [.0030, .0036, K] }, sm: ['LG', .100, .0280, '#9A9DA3'], no: { a: 'b', f: K, o: [[LR, .0062], [wh, .0032]], n: K }, fn: 0 },
      a: { b: K, p: wh, w: LR, o: wh, t: wh, u: K, c: K, v: LR, k: K, s: K, bl: K, pp: 1, x: 'lg', x1: wh, wm: { k: 'TWINS', w: .330, y: 1.330, f: LR, o: [[wh, .0036]] }, sm: ['LG', .100, .0280, '#9A9DA3'], no: { a: 'b', f: wh, o: [[LR, .0052]], n: wh }, fn: 0 } },
    KT: { m: 'KT WIZ', cap: { k: 'cKT', w: .058, f: '#EDEEF1', o: [['#3A3C44', .0020]] },
      h: { b: wh, p: wh, w: K, o: '#B8BBC2', t: K, u: K, c: K, v: K, k: K, s: K, bl: K, co: [K, wh, wh], cu: [[.004, .0040, K]], ps: [K, .0045], wm: { k: 'KTWIZ', w: .300, y: 1.318, r: 12, f: K, o: [['#A9ADB5', .0034], [wh, .0014]], star: '#DE2230' }, no: { a: 'c', sk: -7, f: K, o: [['#A9ADB5', .0052], [wh, .0024]], n: K }, fn: 0 },
      a: { b: K, p: wh, w: wh, o: '#8D929C', t: wh, u: K, c: K, v: K, k: K, s: K, bl: K, cu: [[.004, .0040, wh]], ps: [K, .0045], wm: { k: 'KTWIZ', w: .300, y: 1.318, r: 12, f: '#EEF0F3', o: [['#7D838E', .0022]], star: '#E02430' }, no: { a: 'c', sk: -7, f: '#EEF0F3', o: [['#8D929C', .0052], [K, .0026]], n: wh }, fn: 0 } },
    OB: { m: 'BEARS', cap: { k: 'cDs', w: .056, f: wh, o: [[DR_, .0055]] },
      h: { b: wh, p: wh, w: DR_, o: DN, t: DN, u: DN, c: DN, v: DN, k: DN, s: DN, bl: DN, co: [DN, wh, wh], x: 'three', x1: DN, wm: { k: 'BEARS', w: .312, y: 1.322, f: DR_, o: [[DN, .0060], [wh, .0030]] }, sm: ['DOOSAN', .092, .0180, DN], no: { a: 'b', f: DN, o: [[DR_, .0052], [wh, .0026]], n: DN }, fn: 0 },
      a: { b: DN, p: wh, w: wh, o: DR_, t: wh, u: DN, c: DN, v: DN, k: DN, s: DN, bl: DN, x: 'three', x1: wh, em: 1, no: { a: 'b', f: wh, o: [], n: wh }, fn: -1 } },
    SK: { m: 'LANDERS', cap: { k: 'cL', w: .056, f: wh, o: [], star: GO },
      h: { b: wh, p: wh, w: SR, o: GO, t: SR, u: SR, c: SR, v: SR, k: SR, s: SR, bl: SR, co: [SR, wh, SR], cu: [[0, .0100, SR], [.0155, .0040, SR]], ps: [SR, .0050], wm: { k: 'LANDERS', w: .345, y: 1.322, f: SR, o: [[GO, .0036], [wh, .0018]], line: GO, star: GO }, no: { a: 'b', f: SR, o: [[GO, .0050], [wh, .0026]], n: K }, fn: 0 },
      a: { b: SR, p: wh, w: wh, o: GO, t: wh, u: SR, c: SR, v: SR, k: SR, s: SR, bl: SR, co: [wh, wh, SR], cu: [[0, .0080, wh]], ps: [SR, .0050], wm: { k: 'LANDERS', w: .345, y: 1.322, f: wh, o: [['#7E0A1B', .0024]], line: GO, star: GO }, no: { a: 'b', f: wh, o: [['#7E0A1B', .0036]], n: wh }, fn: 0 } },
    LT: { m: 'GIANTS', cap: { k: 'cG', w: .048, f: LD, o: [['#FFFFFF', .0026]], n: '#F6D9DB' },
      h: { b: '#F3F1EA', p: '#F3F1EA', w: LD, o: LN, t: LN, u: LN, c: LN, v: LN, ve: LD, k: LN, s: LN, bl: LN, x: 'lotte', x1: LN, x2: '#F3F1EA', wm: { k: 'GIANTS', w: .328, y: 1.322, f: LD, o: [[LN, .0040], ['#FFFFFF', .0020]], n: '#F3C9CB' }, no: { a: 'c', sk: -12, f: LD, o: [[LN, .0050], ['#FFFFFF', .0026]], n: LN }, fn: 0 },
      a: { b: LN, p: wh, w: LD, o: wh, t: LD, u: LN, c: LN, v: LN, ve: LD, k: LN, s: LN, bl: LN, wm: { k: 'GIANTS', w: .328, y: 1.322, f: LD, o: [['#E9EBEF', .0024]], n: '#7E1826' }, no: { a: 'c', sk: -12, f: LD, o: [['#E9EBEF', .0040]], n: wh }, fn: 0 } },
    NC: { m: 'DINOS', cap: { k: 'cD', w: .054, f: wh, o: [[NG, .0052]] },
      h: { b: wh, p: wh, w: NN, o: NG, t: NN, u: NN, c: NN, v: NN, k: NN, s: NN, bl: NN, x: 'nc', x1: NG, x2: NN, cu: [[.006, .0034, NG]], ps: [NN, .0045], wm: { k: 'DINOS', w: .322, y: 1.322, r: 3, f: NN, o: [[NG, .0046], [wh, .0018]] }, sm: ['NC', .092, .0300, NN], no: { a: 'c', sk: -10, f: NN, o: [[NG, .0052], [wh, .0024]], n: NN }, fn: 0 },
      a: { b: NN, p: wh, w: NG, o: wh, t: NG, u: NN, c: NN, v: NN, k: NN, s: NN, bl: NN, x: 'nc', x1: NG, x2: wh, cu: [[.006, .0034, wh]], ps: [NN, .0045], wm: { k: 'DINOS', w: .322, y: 1.322, r: 3, f: '#D3B486', o: [[wh, .0040], [NN, .0012]] }, sm: ['NC', .092, .0300, '#8FC4EA'], no: { a: 'c', sk: -10, f: wh, o: [[NG, .0042]], n: wh }, fn: 0 } },
    HH: { m: 'EAGLES', cap: { k: 'cE', w: .058, f: HO, o: [] },
      h: { wy: 1.4255, /* 큰 E 의 머리와 겹치지 않게 상표를 올린다 */ b: wh, p: wh, w: HN, o: HO, t: HO, u: HN, c: HN, v: HN, k: HN, s: HN, bl: HN, fy: -.016, wm: { k: 'EAGLES', w: .315, y: 1.322, r: 5, f: HN, o: [[HO, .0040], [wh, .0018]] }, no: { a: 'b', f: HO, o: [[HN, .0044]], n: HN }, fn: 1 },
      a: { b: '#B6BBC2', p: '#B6BBC2', w: HN, o: '#B6BBC2', t: HO, u: HN, c: HN, v: HN, k: HN, s: HN, bl: HN, pin: 1, pc: 'rgba(27,34,52,.70)', ps: [HN, .0140], wm: { k: 'EAGLESa', w: .325, y: 1.318, f: HN, o: [['#E4E6E9', .0024]] }, no: { a: 'b', f: HO, o: [[HN, .0040]], n: HN }, fn: 1 } },
    WO: { m: 'KIWOOM', cap: { k: 'cK', w: .060, f: wh, o: [] },
      h: { b: wh, p: wh, w: WB, o: '#2A0A16', t: WB, u: '#2A2026', c: WB, v: WB, k: WB, s: WB, bl: WB, co: [WB, WP, WB], cu: [[0, .0080, WB], [.0080, .0045, WP], [.0125, .0050, WB]], wm: { k: 'KIWOOM', w: .345, y: 1.328, f: WB, o: [['#D98CA8', .0040], [wh, .0018]] }, no: { a: 'b', f: WB, o: [['#D98CA8', .0050], [wh, .0024]], n: WB }, fn: 0 },
      a: { b: WB, p: wh, w: wh, o: WP, t: wh, u: '#2A2026', c: WB, v: WB, k: WB, s: WB, bl: WB, co: [wh, WP, wh], cu: [[0, .0065, wh], [.0065, .0050, WP], [.0115, .0050, wh]], wm: { k: 'KIWOOM', w: .345, y: 1.328, f: wh, o: [[WP, .0036]] }, no: { a: 'b', f: wh, o: [[WP, .0050]], n: wh }, fn: 0 } },
    DR: { m: 'DREAM', h: { b: '#1B529A', p: wh, w: wh, o: '#0D2A54', t: wh, u: '#0D2A54', c: '#1B529A', v: '#0D2A54', k: '#0D2A54', s: '#0D2A54', wm: { t: 'DREAM', a: 'b', w: .325, f: wh, o: [['#0D2A54', .0040]] }, no: { a: 'b', f: wh, o: [['#0D2A54', .0044]], n: wh }, cu: [[0, .012, '#0D2A54']], fn: 0 } },
    NA: { m: 'NANUM', h: { b: '#C73228', p: wh, w: wh, o: '#6E130E', t: wh, u: '#6E130E', c: '#C73228', v: '#6E130E', k: '#6E130E', s: '#6E130E', wm: { t: 'NANUM', a: 'b', w: .325, f: wh, o: [['#6E130E', .0040]] }, no: { a: 'b', f: wh, o: [['#6E130E', .0044]], n: wh }, cu: [[0, .012, '#6E130E']], fn: 0 } },
    /* 심판: 경기마다 하늘색(h)이나 검은색(a) 한 벌 */
    UM: { m: '', h: { b: '#3A97CB', p: '#33363C', w: '#1D2025', o: '#1D2025', t: '#17191D', u: '#17191D', c: '#17191D', v: '#17191D', k: '#1D2025', s: '#141518', bl: '#0E0F11', um: '#EDEFF1', cu: [[0, .004, '#2B7FAE']], co: ['#2B7FAE', '#3A97CB', '#3A97CB'] }, a: { b: '#1F2126', p: '#33363C', w: '#1D2025', o: '#1D2025', t: '#17191D', u: '#17191D', c: '#17191D', v: '#17191D', k: '#1D2025', s: '#141518', bl: '#0E0F11', um: '#C9CCD0', ush: '#7F848B', cu: [[0, .004, '#7F848B']], co: ['#15171B', '#1F2126', '#1F2126'] } }
  };
  G.uni = (id, home) => { const u = U[id] || U.UM; return Object.assign({ m: u.m, cap: u.cap }, home || !u.a ? u.h : u.a); };
  const PX = 1.6, KF = '"Black Han Sans","Pretendard",sans-serif', SF = '"Barlow Condensed","Arial Narrow",Arial,sans-serif', CF = .28, CB = .855;
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  G.rgb = rgb; G.lum = c => { const [r, g, b] = rgb(c); return (r * .299 + g * .587 + b * .114) / 255; };
  const mix = G.mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); };
  /* --- 글자 도형 --- */
  const pc = {}, P2 = d => pc[d] || (pc[d] = new Path2D(d)), sh = {};
  G.shape = function (k) { if (sh[k]) return sh[k]; const D = G.WD[k]; return sh[k] = { b: D.b, d: P2(D.d), n: D.n && P2(D.n), star: D.star && P2(D.star), line: D.line && P2(D.line), top: D.top && P2(D.top) }; };
  /* 글자꼴로 단어를 짠다. arc: 아치 반지름(글자 높이의 배수) */
  G.typeset = function (t, a, o) {
    o = o || {}; const key = [t, a, o.arc, o.tr, o.sk, o.sx].join('|'); if (sh[key]) return sh[key]; const F = G.AL[a], d = new Path2D(), tr = o.tr == null ? (a === 'b' ? 40 : 0) : o.tr, sx = o.sx || 1; let x = 0; const L = [], M = []; for (const c of t) { if (c === ' ') { x += 330; continue; } const g = F[c]; if (!g) continue; L.push([g, x * sx]); x += g[0] + tr; }
    const W = (x - tr) * sx, R = o.arc ? o.arc * 1000 : 0, s = o.sk ? Math.tan(o.sk * Math.PI / 180) : 0; let hi = 1e9, lo = -1e9; for (const [g, x0] of L) { let m; if (R) { const cx = x0 + g[0] * sx / 2 - W / 2, q = cx / R, C = Math.cos(q), S = Math.sin(q), px = Math.sin(q) * R + W / 2, py = R - Math.cos(q) * R, h = g[0] * sx / 2; m = [C * sx, S * sx, -S, C, px - C * h, py - S * h]; hi = Math.min(hi, py - 1000 * C - Math.abs(S) * h); lo = Math.max(lo, py + Math.abs(S) * h); } else { m = [sx, 0, s, 1, x0, 0]; hi = -1000; lo = a === 's' ? 120 : 0; } M.push(m); d.addPath(P2(g[1]), { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }); }
    return sh[key] = { b: [0, hi, W, lo], d, l: L.map((q, i) => [q[0][1], M[i]]) };
  };
  /* 겹쳐 놓은 머리글자(메이저리그 모자). [글자꼴, 글자, x, y, 가로 배율, 세로 배율, 기울기] 를 차례로 쌓고, 뒤에 온 글자 둘레는 바탕색으로 비운다 */
  G.MONO = {};
  G.mono = function (k) { if (sh['m:' + k]) return sh['m:' + k]; const d = new Path2D(), parts = [], l = []; let b = [1e9, 1e9, -1e9, -1e9]; for (const [a, c, x, y, sx, sy, r] of G.MONO[k]) { const g = G.AL[a][c], q = (r || 0) * Math.PI / 180, C = Math.cos(q), S = Math.sin(q), m = [C * sx, S * sx, -S * (sy || sx), C * (sy || sx), x, y], p = new Path2D(); p.addPath(P2(g[1]), { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }); d.addPath(p); parts.push(p); l.push([g[1], m]); for (const [u, v] of [[0, 0], [g[0], 0], [0, -1000], [g[0], -1000]]) { const X = m[0] * u + m[2] * v + x, Y = m[1] * u + m[3] * v + y; b = [Math.min(b[0], X), Math.min(b[1], Y), Math.max(b[2], X), Math.max(b[3], Y)]; } } return sh['m:' + k] = { b, d, parts, l }; };
  /* 도형 하나를 (cx,cy) 가운데 폭 w(px)로 그린다. m 은 1미터의 화면 길이 */
  function mark(g, S, cx, cy, w, m, o, fx) {
    const b = S.b, s = w / (b[2] - b[0]); g.save(); g.translate(cx, cy); if (o.r) g.rotate(-o.r * Math.PI / 180); g.scale(s * (fx || 1), s); g.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); g.lineJoin = 'round';
    const all = [S.d]; if (o.line && S.line) all.push(S.line); if (o.star && S.star) all.push(S.star); if (o.sw) { const q = new Path2D('M430 60 C1000 -40 2100 -20 3050 -90 C2200 60 1200 60 640 190z'); S.sw = q; all.push(q); } if (o.tail && !S.tail) { const x0 = b[0] + (b[2] - b[0]) * .10, x1 = b[2] - 30, w = x1 - x0, y = b[3] + 20; S.tail = new Path2D(`M${x1} ${y - 250}C${x1 + 60} ${y - 60} ${x1 - w * .2} ${y + 10} ${x0 + w * .3} ${y + 90}C${x0 + w * .12} ${y + 125} ${x0 + 60} ${y + 165} ${x0} ${y + 215}C${x0 + w * .1} ${y + 60} ${x0 + w * .35} ${y + 5} ${x0 + w * .6} ${y - 40}C${x1 - w * .12} ${y - 75} ${x1 - 90} ${y - 130} ${x1} ${y - 250}z`); } if (o.tail) all.push(S.tail);
    if (o.bar) { const w = b[2] - b[0], y = b[3] + 40; const q = S.bar || (S.bar = new Path2D(`M${b[0] - w * .03} ${y + 4}L${b[0] + w * .30} ${y - 6}C${b[0] + w * .6} ${y - 22} ${b[0] + w * .8} ${y - 62} ${b[2]} ${y - 62}C${b[2] + 70} ${y - 62} ${b[2] + 70} ${y + 78} ${b[2]} ${y + 78}C${b[0] + w * .8} ${y + 78} ${b[0] + w * .6} ${y + 50} ${b[0] + w * .30} ${y + 38}L${b[0] - w * .03} ${y + 34}z`)); g.fillStyle = o.bar; g.strokeStyle = (o.o[0] || ['#000'])[0]; g.lineWidth = .003 * m / s; g.stroke(q); g.fill(q); }
    if (o.sh) { g.save(); g.translate(o.sh[0] * m / s, o.sh[1] * m / s); g.fillStyle = g.strokeStyle = o.sh[2]; g.lineWidth = 2 * (o.o[0] || [0, 0])[1] * m / s; g.stroke(S.d); g.fill(S.d); g.restore(); }
    for (const [c, lw] of o.o || []) { g.strokeStyle = c; g.lineWidth = 2 * lw * m / s; all.forEach(p => g.stroke(p)); }
    if (o.line && S.line) { g.fillStyle = o.line; g.fill(S.line); } if (o.sw) { g.fillStyle = o.sw; g.fill(S.sw); } if (o.tail) { g.fillStyle = o.tail; g.fill(S.tail); } g.fillStyle = o.f; if (S.parts) S.parts.forEach((q, i) => { if (i) { g.strokeStyle = o.g || '#000000'; g.lineWidth = 2 * (o.gw || .0013) * m / s; g.stroke(q); } g.fillStyle = o.fs && o.fs[i] || o.f; g.fill(q); }); else g.fill(S.d); if (S.top) { if (o.o2) { g.strokeStyle = o.o2[0]; g.lineWidth = 2 * o.o2[1] * m / s; g.stroke(S.top); } g.fillStyle = o.f; g.fill(S.top); } if (o.n && S.n) { g.fillStyle = o.n; g.fill(S.n); } if (o.star && S.star) { g.fillStyle = o.star; g.fill(S.star); } g.restore();
  }
  G.mark = mark; const shp = w => w.m ? G.mono(w.m) : w.t ? G.typeset(w.t, w.a || 'b', { arc: w.arc, sk: w.sk, sx: w.sx, tr: w.tr }) : G.shape(w.k); G.markOf = shp;
  /* 구단마다 하나씩, 광고판·모자와 같은 가상 상표 */
  G.SPON = { HT: '든든보험', SS: '고래전자', LG: '한아름마트', KT: '바른정형외과', OB: '백두타이어', SK: '별빛은행', LT: '새벽우유', NC: '푸른바다', HH: '남도김치', WO: '달려라택배', DR: '한입치킨', NA: '솔숲생수' };
  /* --- 아틀라스 --- */
  G.paintKit = function (cv, S, u, shoe, neck, ump) {
    cv.width = cv.height = S; const g = cv.getContext('2d'), k = S / PX, X = x => x * k, Y = y => S - y * k, R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * k, h * k); }, L = (c, w, pts) => { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); };
    const path = pts => { g.beginPath(); pts.forEach((p, i) => p.length > 2 ? g.quadraticCurveTo(X(p[0]), Y(p[1]), X(p[2]), Y(p[3])) : i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); };
    g.lineJoin = 'round'; g.lineCap = 'butt';
    R(u.b, 0, 1.032, 1.6, .568); R(u.p, 0, 0, 1.13, 1.034); R(u.b, 1.14, .955, .46, .65);
    const dk = G.lum(u.b) < .5, sl = [.978, 1.298];
    if (u.pin || u.pp) { const c = u.pc || 'rgba(24,24,30,.66)', w = .0017; for (let i = -9; i <= 9; i++) { if (u.pin) for (const c0 of [CF, CB]) L(c, w, [[c0 + (i + .5) * .029, 1.034], [c0 + (i + .5) * .029, 1.6]]); for (const c0 of [.28, .84]) L(c, w, [[c0 + (i + .5) * .029, 0], [c0 + (i + .5) * .029, 1.034]]); } if (u.pin) for (let i = -8; i <= 7; i++) for (const y of sl) L(c, w, [[1.375 + (i + .5) * .029, y - .01], [1.375 + (i + .5) * .029, y + .312]]); }
    const both = f => { f(1); f(-1); }, seam = (c0, v) => { const t = c0 === CF ? [[1.03, .256], [1.085, .260], [1.125, .275], [1.165, .289], [1.34, .288]] : [[1.03, .236], [1.085, .206], [1.165, .224], [1.245, .236], [1.34, .262]]; for (let i = 1; i < t.length; i++) if (v <= t[i][0] || i === t.length - 1) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + (q - p) * Math.max(0, Math.min(1, (v - a) / (b - a))); } };
    /* 어깨 솔기를 따라가는 줄(앞판과 뒤판에 반씩). 도면의 솔기는 앞 (.0837,1.6050)→(.2129,1.5500), 뒤 (.0837,1.6000)→(.2182,1.5500) */
    const shoulder = (c, w, q) => { L(c, w, [[CF + q * .0600, 1.6151], [CF + q * .0837, 1.6050], [CF + q * .2129, 1.5500], [CF + q * .2200, 1.5470]]); L(c, w, [[CB + q * .0600, 1.6088], [CB + q * .0837, 1.6000], [CB + q * .2182, 1.5500], [CB + q * .2260, 1.5471]]); };
    /* 옆솔기에서 w(v)만큼 안쪽을 지나는 선 */
    const edge = (c0, s, w, v0, v1) => Array.from({ length: 13 }, (_, i) => { const v = v0 + (v1 - v0) * i / 12; return [c0 + s * (seam(c0, v) - w(v, i / 12)), v]; }), wall = (c0, s, w, v0, v1, c) => { const e = edge(c0, s, w, v0, v1); path([...e, [c0 + s * .29, v1], [c0 + s * .29, v0]]); g.fillStyle = c; g.fill(); return e; };
    if (u.x === 'kia') { // 옆구리에서 등 아래로 모이는 V
      both(s => { const e = wall(CF, s, (v, t) => .092 - .052 * t - .012 * Math.sin(t * Math.PI), 1.03, 1.352, u.x1); L(u.x2, .0048, e); });
      const V = [[CB - .275, 1.292], [CB - .225, 1.246], [CB, 1.090], [CB + .225, 1.246], [CB + .275, 1.292]]; path([...V, [CB + .275, 1.03], [CB - .275, 1.03]]); g.fillStyle = u.x1; g.fill(); L(u.x2, dk ? .0085 : .0055, V);
      for (const y of sl) for (const [a, w] of [[1.14, .030], [1.580, .030]]) R(u.x1, a, y - .01, w, .125);
    }
    if (u.x === 'lg') { // 어깨 세 줄: 목에서 소매 끝까지
      const c = u.x1, w = .0095; both(q => { shoulder(c, w * 1.1, q); L(c, w, [[CF + q * .0555, 1.5947], [CF + q * .2049, 1.5311], [CF + q * .2150, 1.5255]]); L(c, w, [[CB + q * .0560, 1.5885], [CB + q * .2111, 1.5308], [CB + q * .2240, 1.5262]]); }); for (const y of sl) for (const d of [-.0205, 0, .0205]) R(c, 1.375 + d - w / 2, y - .01, w, .325);
    }
    if (u.x === 'three') both(s => { L(u.x1, .0085, edge(CF, s, () => .036, 1.03, 1.236)); L(u.x1, .0085, edge(CF, s, () => .012, 1.03, 1.246)); L(u.x1, .0085, edge(CB, s, () => .012, 1.03, 1.236)); });
    if (u.x === 'lotte') { // 옆구리와 소매 아래 남색 바탕에 흰 물결
      for (const c0 of [CF, CB]) both(s => { const w = c0 === CF ? .046 : .034; wall(c0, s, (v, t) => w + .010 * t, 1.03, 1.350, u.x1); for (let i = 0; i < 4; i++) { const y = 1.055 + i * .072, a = seam(c0, y) + .012, x = d => c0 + s * (a - d); path([[x(-.02), y], [x(.020), y + .020, x(w + .008), y + .058], [x(.022), y + .032, x(-.02), y + .015]]); g.fillStyle = u.x2; g.fill(); } });
      for (const y of sl) for (const [a, s] of [[1.140, 1], [1.610, -1]]) { path([[a, y - .01], [a + s * .066, y - .01], [a + s * .072, y + .08, a + s * .052, y + .17], [a, y + .17]]); g.fillStyle = u.x1; g.fill(); path([[a + s * .040, y - .01], [a + s * .050, y + .07, a + s * .030, y + .16], [a + s * .036, y + .07, a + s * .024, y - .01]]); g.fillStyle = u.x2; g.fill(); }
    }
    if (u.x === 'nc') for (const c0 of [CF, CB]) both(s => { const e = wall(c0, s, (v, t) => (c0 === CF ? .034 : .022) - .006 * Math.sin(t * Math.PI), 1.03, 1.345, dk ? u.x1 : u.x2); L(dk ? u.x2 : u.x1, .0052, e); });
    for (const [d, w, c] of u.cu || []) for (const y of sl) R(c, 1.14, y - (d ? 0 : .006) + d, .46, w + (d ? 0 : .006));
    // 앞단과 단추
    if (!ump) { L(mix(u.b, dk ? '#000000' : '#6e6e74', dk ? .32 : .20), .0010, [[CF + .0165, 1.03], [CF + .0165, 1.6]]); for (let i = 0; i < 5; i++) { const y = 1.085 + i * .0825; g.fillStyle = mix(u.b, dk ? '#000000' : '#5a5a60', dk ? .45 : .26); g.beginPath(); g.arc(X(CF), Y(y) + .0011 * k, .0062 * k, 0, 7); g.fill(); g.fillStyle = mix(u.b, dk ? '#9a9aa2' : '#c6c5c4', dk ? .26 : .42); g.beginPath(); g.arc(X(CF), Y(y), .0056 * k, 0, 7); g.fill(); } } else {
      if (u.ush) both(q => { L(u.ush, .026, [[CF + q * .105, 1.603], [CF + q * .176, 1.588], [CF + q * .258, 1.548]]); L(u.ush, .026, [[CB + q * .095, 1.594], [CB + q * .161, 1.580], [CB + q * .236, 1.546]]); });
      /* 앞트임 단과, 접어 내린 깃 */ { const e = mix(u.b, '#000000', dk ? .45 : .34), lt = mix(u.b, '#ffffff', dk ? .10 : .12); for (const d of [-.017, .017]) L(e, .0012, [[CF + d, 1.315], [CF + d, 1.6]]); L(e, .0012, [[CF - .017, 1.315], [CF + .017, 1.315]]); both(q => { const f = [[CF + q * .004, 1.452], [CF + q * .066, 1.424], [CF + q * .118, 1.560], [CF + q * .080, 1.600], [CF + q * .060, 1.560]]; g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = .012 * k; g.shadowOffsetY = .004 * k; path(f); g.fillStyle = lt; g.fill(); g.restore(); L(e, .0012, f.slice(0, 4)); }); }
      const x = X(CF + .082), y = Y(1.318), r = .0175 * k, W = .054 * k; g.strokeStyle = mix(u.b, '#000000', .38); g.lineWidth = .0014 * k; g.strokeRect(x - W, Y(1.352), W * 2, .092 * k); g.fillStyle = u.um; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#17191D'; g.beginPath(); g.arc(x, y, r * .80, 0, 7); g.fill(); g.fillStyle = u.um; g.beginPath(); g.moveTo(x - r * .5, y - r * .1); g.lineTo(x, y - r * .5); g.lineTo(x + r * .5, y - r * .1); g.lineTo(x + r * .32, y + r * .5); g.lineTo(x - r * .32, y + r * .5); g.closePath(); g.fill();
    }
    // 가슴 글자
    if (u.wm) { const w = u.wm; mark(g, shp(w), X(CF + (w.x || 0)), Y(w.y || 1.325), w.w * k, k, w); }
    if (u.sm) { const [t, dx, h, c] = u.sm; g.fillStyle = c; g.font = '700 ' + h * 1.36 * k + 'px ' + SF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, X(CF + dx), Y(u.smy || 1.330 + .062 + h * .35)); }
    if (u.em) { const x = X(CF + .078), y = Y(1.345), r = .036 * k; g.fillStyle = '#C8193A'; g.beginPath(); g.arc(x, y, r * 1.10, 0, 7); g.fill(); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#1D2A55'; g.beginPath(); g.arc(x, y, r * .86, 0, 7); g.fill(); g.fillStyle = '#F6F6F4'; g.beginPath(); g.arc(x, y, r * .60, 0, 7); g.fill(); g.strokeStyle = '#C8193A'; g.lineWidth = r * .055; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * .86, y, r * .56, s > 0 ? 2.35 : -.79, s > 0 ? 3.93 : .79); g.stroke(); } mark(g, G.shape('BEARS'), x, y + r * .04, .094 * k, k, { r: 7, f: '#C8193A', o: [['#1D2A55', .0040], ['#FFFFFF', .0022]] }); }
    // 소매에 덧댄 천(모두 지어낸 상표와 직접 그린 글자): 왼쪽 소매는 단 바로 위에 흰 후원사 천, 오른쪽 소매는 모자 글자로 만든 둥근 휘장. 메이저리그는 휘장만
    const kbo = !!G.SPON[u.id], twill = f => { g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .5; f(); g.fill(); g.restore(); };
    if (kbo && !ump) { const w = .105, h = .052, x = X(1.375 - w / 2), y = Y(1.298 + .032 + h), c = G.lum(u.c) < .45 ? u.c : K, box = () => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w * k, h * k, .005 * k) : g.rect(x, y, w * k, h * k); }; g.fillStyle = '#FFFFFF'; box(); g.fill(); g.strokeStyle = dk ? '#C9CBCF' : '#B9BCC2'; g.lineWidth = .0011 * k; g.stroke(); g.fillStyle = c; g.font = .0300 * k + 'px ' + KF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(G.SPON[u.id], X(1.375), y + h * k * .54, w * k * .86); twill(box); }
    if (u.cap && !ump && u.id !== 'NYY') { const x = X(1.375), y = Y(.978 + .118), r = .0385 * k, disc = q => { g.beginPath(); g.arc(x, y, r * q, 0, 7); }, on = G.lum(u.c) < .5 ? '#FFFFFF' : K; g.fillStyle = '#FFFFFF'; disc(1); g.fill(); g.fillStyle = u.c; disc(.945); g.fill(); g.strokeStyle = on; g.lineWidth = r * .035; disc(.70); g.stroke(); const S = shp(u.cap), b = S.b, ar = (b[3] - b[1]) / (b[2] - b[0]); mark(g, S, x, y, Math.min(.036, .033 / ar) * k, k, u.cap);
      /* 테두리에 두른 구단 이름 */ const t = (u.m || '').slice(0, 12); g.fillStyle = on; g.font = '700 ' + r * .235 + 'px ' + SF; g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((c, i) => { const a = (i - (t.length - 1) / 2) * .235; g.save(); g.translate(x + Math.sin(a) * r * .825, y - Math.cos(a) * r * .825); g.rotate(a); g.fillText(c, 0, 0); g.restore(); }); for (const a of [2.2, Math.PI, -2.2]) { g.beginPath(); g.arc(x + Math.sin(a) * r * .825, y - Math.cos(a) * r * .825, r * .045, 0, 7); g.fill(); } twill(() => disc(1)); }
    // 가슴의 옷 상표: 지어낸 '바람'의 물결 두 줄. 작은 글자의 반대쪽
    const wave = q => { const w = .026 * k, x = X(CF - Math.sign(u.sm ? u.sm[1] : 1) * .095) - w / 2, y0 = Y(u.wy || 1.4005); q.lineCap = 'round'; q.lineWidth = w * .125; for (const y of [y0, y0 + w * .28]) { q.beginPath(); q.moveTo(x, y + w * .06); q.bezierCurveTo(x + w * .2, y - w * .18, x + w * .36, y - w * .12, x + w * .5, y); q.bezierCurveTo(x + w * .64, y + w * .12, x + w * .8, y + w * .18, x + w, y - w * .06); q.stroke(); } }; if (!ump) { g.strokeStyle = u.sm ? u.sm[3] : dk ? '#F3F3F1' : G.lum(u.c) < .42 ? u.c : K; wave(g); }
    // 덧댄 글자(트윌)의 자리를 투명도 반으로 적어 둔다: 천 재질(g4-cloth.js)이 테두리를 도톰하게 그린다
    if (u.wm || u.sm || u.em) { const q = document.createElement('canvas'), h = q.getContext('2d'); q.width = Math.ceil(.46 * k); q.height = Math.ceil(.30 * k); h.translate(-X(CF - .23), -Y(1.48)); if (u.wm) mark(h, shp(u.wm), X(CF + (u.wm.x || 0)), Y(u.wm.y || 1.325), u.wm.w * k, k, u.wm); if (u.sm) { h.textAlign = 'center'; h.textBaseline = 'middle'; h.font = '700 ' + u.sm[2] * 1.36 * k + 'px ' + SF; h.fillText(u.sm[0], X(CF + u.sm[1]), Y(u.smy || 1.330 + .062 + u.sm[2] * .35)); } if (u.em) { h.beginPath(); h.arc(X(CF + .078), Y(1.345), .0396 * k, 0, 7); h.fill(); } h.strokeStyle = '#000'; wave(h); g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = .5; g.drawImage(q, X(CF - .23), Y(1.48)); g.restore(); }
    // 바지 옆줄
    if (u.ps) for (const x of [.28, .84]) R(u.ps[0], x - u.ps[1] / 2, 0, u.ps[1], 1.034);
    // 벨트
    const bl = u.bl || u.u; R(bl, 1.13, .455, .47, .05); g.fillStyle = '#B9BBBE'; for (const x of [1.135, 1.5815]) g.fillRect(X(x), Y(.491), .0085 * k, .025 * k); g.fillStyle = '#6e7074'; g.fillRect(X(1.137), Y(.486), .0045 * k, .015 * k);
    // 양말·언더셔츠·목깃
    R(u.k, 1.385, .10, .215, .345); R(u.u, 1.13, 0, .47, .095);
    { const c = u.co || [u.b, u.b, u.b]; R(c[0], 1.27, .9330, .33, .0110); R(c[2], 1.27, .9440, .33, .0130); if (c[1] !== c[0] || c[1] !== c[2]) R(c[1], 1.27, .9434, .33, .0050); /* 같은 색 칸 사이에 실금이 비치지 않게 넉넉히 겹친다 */ R(mix(c[0], '#000000', .07), 1.27, .9335, .33, .0022); }
    // 모자와 헬멧
    R(u.c, 1.13, .776, .47, .1585); R(u.v, 1.132, .684, .222, .093); if (u.ve) R(u.ve, 1.132, .7645, .222, .0125); R(mix(u.v, '#3a3d42', .35), 1.362, .684, .222, .093); R(u.c, 1.352, .925, .03, .0095); R(ump ? '#17191D' : u.c, 1.13, .497, .47, .180);
    if (u.cap && !ump) for (const [y, fx, z] of [[.8385, .70, 1], [.5905, .66, 1.12]]) mark(g, shp(u.cap), X(1.3625), Y(y), u.cap.w * z * k, k, u.cap, fx);
    // 신발: 회색 원본에 색을 곱한다
    if (shoe) { const x = X(1.13), y = Y(.439), w = .235 * k, h = .334 * k; g.save(); g.filter = 'none'; g.drawImage(shoe, x, y, w, h); g.globalCompositeOperation = 'multiply'; const s = u.s, t = mix(s, '#ffffff', G.lum(s) < .2 ? .10 : .04); g.fillStyle = t; g.fillRect(x, y, w, h); g.globalCompositeOperation = 'source-over'; g.fillStyle = mix(s, '#000000', .55); g.fillRect(x + w * .46, y + h * .795, w * .13, h * .03); g.restore(); }
  };
  /* 등 이름·번호와 앞 번호. 그림은 폭 S, 높이 1.25S: 위 S×S 가 등판(35cm), 아래 띠가 앞 번호 */
  G.NUMR = { back: [CB - .175, 1.137, .35, .35], front: [CF + .022, 1.190, .13, .0875] }; const NM = G.NUMR;
  G.paintNum = function (cv, S, u, no, name) {
    cv.width = S; cv.height = Math.round(S * 1.25); const g = cv.getContext('2d'), m = S / .35, n = u.no || { a: 'b', f: u.w, o: [], n: u.w }; g.clearRect(0, 0, cv.width, cv.height);
    const Yb = v => (NM.back[1] + NM.back[3] - v) * m;
    if (name && !u.nb) G.paintName(g, String(name), S / 2, Yb(1.4385), m, n.n);
    if (no != null && no !== '') {
      const t = String(no), T = G.typeset(t, n.a, { sk: n.sk ? -n.sk : 0, sx: .94, tr: n.a === 'c' ? 20 : 34 }), h = .170, w = (T.b[2] - T.b[0]) / 1000 * h, mx = .250; mark(g, T, S / 2, Yb(1.2700), Math.min(w, mx) * m, m, { f: n.f, o: n.o });
      if (u.fn) { const h2 = .068, w2 = (T.b[2] - T.b[0]) / 1000 * h2 * .98, W = NM.front[2] * m, H = NM.front[3] * m; mark(g, T, W / 2, S + H / 2, Math.min(w2, .115) * m, m, { f: u.fc || n.f, o: (u.fo || n.o || []).map(([c, w]) => [c, w * .72]) }); }
    }
  };
  /* 등 이름: 한글은 한 글자씩 부채꼴로 벌려 쓰고, 영문은 대문자 아치 */
  G.paintName = function (g, s, cx, cy, m, col) {
    if (/^[A-Z .'\-]+$/.test(s)) { const T = G.typeset(s.replace(/'/g, ' '), 'b', { arc: 9.5, tr: 90 }), h = .047, w = Math.min((T.b[2] - T.b[0]) / 1000 * h, .285); mark(g, T, cx, cy + .010 * m, w * m, m, { f: col, o: [] }); return; }
    const a = s.length > 7 ? s.slice(0, 7).split('') : s.split(''), n = a.length, gap = [0, 0, .112, .0835, .0640, .0530, .0455, .0400][n], fs = [0, .066, .068, .068, .061, .055, .049, .044][n], Rr = .43; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = fs * m + 'px ' + KF;
    a.forEach((c, i) => { const q = (i - (n - 1) / 2) * gap / Rr; g.save(); g.translate(cx + Math.sin(q) * Rr * m, cy + (1 - Math.cos(q)) * Rr * m); g.rotate(q); g.scale(1.10, 1); g.fillText(c, 0, 0); g.restore(); });
  };
})();

/* 유니폼 그림: 구단 옷(공용 아틀라스)과 선수별 등번호·이름. 공식 로고는 쓰지 않고 글자만 넣는다 */
(function () {
  const FC = window.FC, G = FC.G4 = FC.G4 || {};
  /* b 상의 p 바지 w 글자 o 외곽 t 띠 u 언더셔츠 c 모자 v 챙 k 양말 s 신발 x 무늬(pin 줄무늬, side 옆 패널, rag 소매 배색) */
  const U = G.UNI = {
    HT: { m: 'KIA', h: { b: '#F4F3EF', p: '#F4F3EF', w: '#B8082A', o: '#17171A', t: '#B8082A', u: '#B8082A', c: '#B8082A', v: '#17171A', k: '#B8082A', s: '#B8082A' }, a: { b: '#222226', p: '#C9CBCE', w: '#DA1238', o: '#F2F2F2', t: '#B8082A', u: '#B8082A', c: '#B8082A', v: '#17171A', k: '#B8082A', s: '#17171A' } },
    SS: { m: 'SAMSUNG', h: { b: '#F5F5F3', p: '#F5F5F3', w: '#0A4FA6', o: '#B9C0CA', t: '#0A4FA6', u: '#0A4FA6', c: '#0A4FA6', v: '#0A4FA6', k: '#0A4FA6', s: '#0A4FA6' }, a: { b: '#0A4FA6', p: '#D3D6DA', w: '#F6F7F8', o: '#08305F', t: '#F6F7F8', u: '#08356F', c: '#0A4FA6', v: '#0A4FA6', k: '#0A4FA6', s: '#F0F0F0' } },
    LG: { m: 'TWINS', h: { b: '#F5F5F3', p: '#F5F5F3', w: '#B70034', o: '#18181C', t: '#18181C', u: '#18181C', c: '#18181C', v: '#B70034', k: '#18181C', s: '#18181C', x: 'pin' }, a: { b: '#83878E', p: '#B4B7BC', w: '#B70034', o: '#F4F4F4', t: '#18181C', u: '#18181C', c: '#18181C', v: '#B70034', k: '#18181C', s: '#18181C' } },
    KT: { m: 'KT', h: { b: '#F4F4F4', p: '#F4F4F4', w: '#17171A', o: '#D2102A', t: '#17171A', u: '#17171A', c: '#17171A', v: '#D2102A', k: '#17171A', s: '#17171A', x: 'side' }, a: { b: '#1A1B1F', p: '#C6C8CC', w: '#F4F4F4', o: '#D2102A', t: '#D2102A', u: '#D2102A', c: '#17171A', v: '#D2102A', k: '#17171A', s: '#D2102A' } },
    OB: { m: 'DOOSAN', h: { b: '#F5F5F3', p: '#F5F5F3', w: '#151C48', o: '#C81C35', t: '#151C48', u: '#151C48', c: '#151C48', v: '#C81C35', k: '#151C48', s: '#151C48' }, a: { b: '#171E49', p: '#CACED5', w: '#F6F6F6', o: '#C81C35', t: '#C81C35', u: '#151C48', c: '#151C48', v: '#C81C35', k: '#151C48', s: '#C81C35' } },
    SK: { m: 'LANDERS', h: { b: '#F5F3EF', p: '#F5F3EF', w: '#B41229', o: '#E3A82C', t: '#B41229', u: '#B41229', c: '#B41229', v: '#B41229', k: '#B41229', s: '#B41229' }, a: { b: '#A9ADB4', p: '#BBBEC3', w: '#B41229', o: '#F6F6F6', t: '#B41229', u: '#B41229', c: '#B41229', v: '#E3A82C', k: '#B41229', s: '#B41229' } },
    LT: { m: 'GIANTS', h: { b: '#F0EADB', p: '#F0EADB', w: '#0F2A52', o: '#D43F35', t: '#0F2A52', u: '#0F2A52', c: '#0F2A52', v: '#D43F35', k: '#0F2A52', s: '#0F2A52' }, a: { b: '#93B0CE', p: '#AFC3D7', w: '#0F2A52', o: '#F6F6F6', t: '#D43F35', u: '#0F2A52', c: '#0F2A52', v: '#D43F35', k: '#D43F35', s: '#0F2A52' } },
    NC: { m: 'DINOS', h: { b: '#F4F5F5', p: '#F4F5F5', w: '#1F4872', o: '#B6956E', t: '#1F4872', u: '#1F4872', c: '#1F4872', v: '#1F4872', k: '#1F4872', s: '#1F4872' }, a: { b: '#275684', p: '#C7CCD2', w: '#F6F6F6', o: '#152F4B', t: '#B6956E', u: '#152F4B', c: '#1F4872', v: '#B6956E', k: '#1F4872', s: '#B6956E' } },
    HH: { m: 'EAGLES', h: { b: '#F5F3EE', p: '#F5F3EE', w: '#DA4F08', o: '#1F2127', t: '#DA4F08', u: '#1F2127', c: '#1F2127', v: '#DA4F08', k: '#1F2127', s: '#DA4F08' }, a: { b: '#D6530E', p: '#CDCECF', w: '#F6F6F6', o: '#1F2127', t: '#1F2127', u: '#1F2127', c: '#1F2127', v: '#DA4F08', k: '#1F2127', s: '#1F2127' } },
    WO: { m: 'HEROES', h: { b: '#F5F2F1', p: '#F5F2F1', w: '#6E102F', o: '#BF9CA4', t: '#6E102F', u: '#6E102F', c: '#6E102F', v: '#6E102F', k: '#6E102F', s: '#6E102F' }, a: { b: '#6E102F', p: '#CFC9CB', w: '#F6F6F6', o: '#43091C', t: '#CDB292', u: '#43091C', c: '#6E102F', v: '#CDB292', k: '#6E102F', s: '#CDB292' } },
    DR: { m: 'DREAM', h: { b: '#1B529A', p: '#EDEEF0', w: '#F8F8F8', o: '#0D2A54', t: '#F8F8F8', u: '#0D2A54', c: '#1B529A', v: '#0D2A54', k: '#0D2A54', s: '#0D2A54' } }, NA: { m: 'NANUM', h: { b: '#C73228', p: '#EDEEF0', w: '#F8F8F8', o: '#6E130E', t: '#F8F8F8', u: '#6E130E', c: '#C73228', v: '#6E130E', k: '#6E130E', s: '#6E130E' } },
    UM: { m: '', h: { b: '#1D2025', p: '#5B5F66', w: '#1D2025', o: '#1D2025', t: '#1D2025', u: '#1D2025', c: '#17191D', v: '#17191D', k: '#1D2025', s: '#141518' } }
  };
  G.uni = (id, home) => { const u = U[id] || U.UM; return Object.assign({ m: u.m, cap: (FC.TEAMS && FC.TEAMS[id] || {}).cap || '' }, home || !u.a ? u.h : u.a); };
  const PX = 1.6, NF = '"Graduate",Georgia,serif', KF = '"Black Han Sans","Pretendard",sans-serif';
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  G.rgb = rgb; G.lum = c => { const [r, g, b] = rgb(c); return (r * .299 + g * .587 + b * .114) / 255; };
  const mix = G.mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); };
  /* 아틀라스 그리기. body.meta.neck 은 목둘레 선(UV) */
  G.paintKit = function (cv, S, u, shoe, neck, ump) {
    cv.width = cv.height = S; const g = cv.getContext('2d'), k = S / PX, X = x => x * k, Y = y => S - y * k, R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * k, h * k); }, L = (c, w, pts) => { g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); };
    R(u.b, 0, 1.032, 1.6, .568); R(u.p, 0, 0, 1.13, 1.034); R(u.b, 1.14, .95, .46, .65);
    if (u.x === 'pin') { const c = 'rgba(24,24,30,.62)'; for (let i = -9; i <= 9; i++) { for (const c0 of [.28, .855]) L(c, .0016, [[c0 + i * .029, 1.03], [c0 + i * .029, 1.6]]); for (const c0 of [.28, .84]) L(c, .0016, [[c0 + (i + .5) * .029, 0], [c0 + (i + .5) * .029, 1.04]]); } for (let i = -7; i <= 7; i++) for (const y of [.985, 1.305]) L(c, .0016, [[1.375 + i * .029, y], [1.375 + i * .029, y + .3]]); }
    if (u.x === 'side') { for (const [a, b] of [[0, .035], [.525, .06], [1.095, .045]]) R(u.o, a, 1.03, b, .57); }
    if (!ump) {
      // 앞단·목둘레·소매·바지 옆 띠
      g.lineJoin = g.lineCap = 'round';
      L(u.t, .0055, [[.28 - .0195, 1.03], [.28 - .0195, 1.6]]); L(u.t, .0055, [[.28 + .0195, 1.03], [.28 + .0195, 1.6]]);
      for (const y of [.985, 1.305]) { R(u.t, 1.14, y, .46, .0225); R(u.o, 1.14, y + .0265, .46, .0045); }
      for (const x of [.28, .84]) { R(u.t, x - .0075, 0, .015, 1.04); }
      for (let i = 0; i < 6; i++) { g.fillStyle = mix(u.b, G.lum(u.b) > .5 ? '#8a8a8a' : '#d0d0d0', .35); g.beginPath(); g.arc(X(.28), Y(1.085 + i * .078), .0062 * k, 0, 7); g.fill(); }
      // 가슴 글자
      const m = u.m; if (m) { g.save(); g.translate(X(.28), Y(1.372)); let fs = .098 * k; g.font = fs + 'px ' + NF; const w0 = g.measureText(m).width, mx = .275 * k; if (w0 > mx) fs *= mx / w0; g.font = Math.min(fs, .098 * k) + 'px ' + NF; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = m.length, tw = g.measureText(m).width; let x = -tw / 2; const arc = .10; for (let i = 0; i < n; i++) { const w = g.measureText(m[i]).width, cx = x + w / 2, a = cx / (tw || 1) * arc * 2; g.save(); g.translate(cx, -Math.cos(a * 2.2) * .05 * k + .05 * k * .97); g.rotate(a * .55); g.lineWidth = .012 * k; g.strokeStyle = u.o; g.strokeText(m[i], 0, 0); g.fillStyle = u.w; g.fillText(m[i], 0, 0); g.restore(); x += w; } g.restore(); }
    } else { L('#101215', .006, [[.28 - .012, 1.32], [.28 - .012, 1.6]]); }
    // 벨트
    const bl = ump ? '#0E0F11' : G.lum(u.p) > .5 ? (G.lum(u.t) < .55 ? u.t : u.u) : '#17181B'; R(bl, 1.13, .455, .47, .05); g.fillStyle = '#B9BBBE'; for (const x of [1.135, 1.5815]) g.fillRect(X(x), Y(.491), .0085 * k, .025 * k); g.fillStyle = '#6e7074'; g.fillRect(X(1.137), Y(.486), .0045 * k, .015 * k);
    // 양말·언더셔츠
    R(u.k, 1.385, .10, .215, .345); if (!ump) { R(u.o, 1.385, .355, .215, .012); R(u.o, 1.385, .325, .215, .012); } R(u.u, 1.13, 0, .47, .095);
    // 모자
    R(u.c, 1.13, .776, .47, .16); R(u.v, 1.132, .684, .222, .093); R(mix(u.v, '#3a3d42', .35), 1.362, .684, .222, .093); R(u.v, 1.352, .925, .03, .013); R(ump ? u.b : u.t, 1.27, .9385, .33, .0115);
    // 헬멧
    R(ump ? '#17191D' : u.c, 1.13, .497, .47, .180);
    if (u.cap && !ump) for (const [y, h] of [[.838, .054], [.590, .060]]) { g.save(); g.translate(X(1.3625), Y(y)); g.scale(.74, .95); g.font = h * 1.22 * k + 'px ' + NF; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = .009 * k; g.strokeStyle = G.lum(u.w) > .6 ? u.o : '#F4F4F2'; const ch = u.cap; g.strokeText(ch, 0, 0); g.fillStyle = G.lum(u.c) < .35 && G.lum(u.w) < .28 ? '#F4F4F2' : (u.w === u.c ? '#F4F4F2' : u.w); g.fillText(ch, 0, 0); g.restore(); }
    // 신발: 회색 원본에 색을 곱한다
    if (shoe) { const x = X(1.13), y = Y(.439), w = .235 * k, h = .334 * k; g.save(); g.filter = 'none'; g.drawImage(shoe, x, y, w, h); g.globalCompositeOperation = 'multiply'; const s = u.s, t = mix(s, '#ffffff', G.lum(s) < .2 ? .10 : .04); g.fillStyle = t; g.fillRect(x, y, w, h); g.globalCompositeOperation = 'source-over'; g.fillStyle = mix(s, '#000000', .55); g.fillRect(x + w * .46, y + h * .795, w * .13, h * .03); g.restore(); }
  };
  /* 등번호·이름·가슴 번호 (512×512: 위 3/4 등판, 아래 오른쪽 가슴 번호) */
  G.paintNum = function (cv, S, u, no, name) {
    cv.width = cv.height = S; const g = cv.getContext('2d'); g.clearRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const wc = u.w, oc = u.o;
    const T = (t, x, y, fs, f, w, mx, ls) => { g.font = fs + 'px ' + f; const mw = g.measureText(t).width; g.save(); g.translate(x, y); if (mw > mx) g.scale(mx / mw, 1); if (w) { g.lineWidth = w; g.strokeStyle = oc; g.strokeText(t, 0, 0); } g.fillStyle = wc; g.fillText(t, 0, 0); g.restore(); };
    if (name) { const n = String(name), sp = n.length <= 3 ? n.split('').join(' ') : n; g.font = S * .115 + 'px ' + KF; T(sp, S * .5, S * .085, S * .118, KF, S * .012, S * .80); }
    if (no != null && no !== '') { const s = String(no); T(s, S * .5, S * .455, S * .50, NF, S * .034, S * .74); T(s, S * .86, S * .885, S * .185, NF, S * .016, S * .24); }
  };
  /* 번호 그림이 붙는 자리(아틀라스 m) */
  G.NUMR = { back: [.855 - .175, 1.05 + .125, .35, .35 * .76], front: [.28 + .055, 1.05 + .185, .105, .105] };
})();

/* 3D 공통: 유니폼 색, 선수마다 고정된 생김새 값, 색 섞기 */
(function (root) {
  'use strict';
  const FC = root.FC, G3 = FC.G3 = FC.G3 || {}, { clamp, lerp } = FC;

  /* ---------- 유니폼 ---------- */
  /* b 상의 p 바지 w 글자색 o 글자 외곽 t 띠 s 소매 u 안에 받쳐 입은 옷 c 모자 v 챙 k 양말 x 무늬 */
  const UNI = G3.UNI = {
    UM: { m: '', h: { b: '#23262B', p: '#6A6E75', w: '#23262B', o: '#23262B', t: '#23262B', u: '#23262B', c: '#1B1D21', v: '#1B1D21', k: '#23262B' } }
  };
  G3.uni = (id, home) => { const G = FC.G4; if (G && G.UNI && G.UNI[id]) { const q = G.uni(id, home); return Object.assign({}, q, { x: q.pin ? 'pin' : '' }); } const u = UNI[id] || UNI.UM; return Object.assign({ m: u.m }, home || !u.a ? u.h : u.a); };

  /* ---------- 생김새: 선수마다 고정된 값 ---------- */
  const SKIN = G3.SKIN = ['#F1C9A8', '#E8B892', '#DDA67E', '#C98F66', '#9C6844', '#70452B'];
  G3.look = (p, o = {}) => {
    const h = new FC.Rng(FC.hash((p.id || p.n || 'x') + 'f')), pk = p.k === 'P', pos = (p.ps || [])[0], pow = p.a ? p.a.pow || 10 : 10, fr = !!(p.fr || p.frn || p.imp);
    const lk = { skin: fr ? h.w([[0, 3], [1, 2], [3, 2], [4, 2], [5, 1]]) : h.w([[0, 2], [1, 5], [2, 3]]), hair: h.w([['#15120F', 8], ['#221A14', 5], ['#3A2A1E', fr ? 4 : 1.2], ['#6B4A2C', fr ? 2 : .3]]), brow: h.i(0, 4), eye: h.i(0, 5), mouth: h.i(0, 3), hw: h.f(.955, 1.05), hh: h.f(.975, 1.035), beard: h.w([[0, fr ? 3 : 9], [1, 2], [2, fr ? 3 : .6]]), long: h.p(.16), black: h.p(.3), high: h.p(.32), slv: h.w([[0, 4], [1, 3], [2, 2], [3, 2]]), wrist: h.p(.5), bat: h.pick(['#D9B27A', '#C98F4E', '#2A2320', '#7B3B22', '#E3C79A']), glove: h.pick(['#8A5226', '#A5642C', '#2A2523', '#6E2C1D', '#C08A4B', '#24375C']), bg: h.pick([0, 0, 1, 2]) };
    lk.h = clamp((pk ? 1.02 : pos === 'SS' || pos === '2B' || pos === 'CF' ? .985 : 1) + h.g(0, .018), .95, 1.075); lk.g = clamp((pos === 'C' ? 1.07 : pos === '1B' || pos === 'DH' ? 1.07 : pk ? 1.0 : .985) + (pow - 11) * .008 + h.g(0, .025), .92, 1.2);
    const X = !p.lk && FC.lookOf && FC.lookOf(p); if (X) { if (X.cm) lk.h = clamp(X.cm / 182, .89, 1.1); if (X.kg) lk.g = clamp(1 + (X.kg / (X.cm / 100) ** 2 - 26) * .024, .92, 1.2); if (X.head) { lk.beard = !X.beard ? 0 : X.beard > .6 ? 2 : 1; lk.skin = X.head === 'f2' || X.head === 'f11' ? 5 : /^f(1|3|9|13|14)$/.test(X.head) ? 3 : X.head[0] === 'f' ? 0 : X.tone == null ? 1 : X.tone; lk.black = false; } }
    return Object.assign(lk, p.lk, o); /* p.lk: 선수 모드에서 직접 고른 생김새 */
  };

  /* ---------- 색 ---------- */
  const mix = G3.mix = (a, b, t) => { const c = x => { const n = parseInt(x.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, A = c(a), B = c(b); return '#' + A.map((x, i) => Math.round(lerp(x, B[i], t)).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t) => mix(c, '#000000', t), lt = (c, t) => mix(c, '#ffffff', t);
  const lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
  Object.assign(G3, { lum, dk, lt });
  /* 마운드 높이 */
  G3.gh = (x, y) => { const d = Math.hypot(x, y - 17.94); return d >= 2.74 ? 0 : d < .9 ? .254 : .254 * (1 - Math.pow((d - .9) / 1.84, 1.15)); };
})(typeof window !== 'undefined' ? window : globalThis);

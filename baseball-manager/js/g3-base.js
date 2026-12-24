/* 3D 공통: 유니폼 색, 선수마다 고정된 생김새 값, 색 섞기 */
(function (root) {
  'use strict';
  const FC = root.FC, G3 = FC.G3 = FC.G3 || {}, { clamp, lerp } = FC;

  /* ---------- 유니폼 ---------- */
  /* b 상의 p 바지 w 글자색 o 글자 외곽 t 띠 s 소매 u 안에 받쳐 입은 옷 c 모자 v 챙 k 양말 x 무늬 */
  const UNI = G3.UNI = {
    HT: { m: 'KIA', h: { b: '#FAFAF7', p: '#FAFAF7', w: '#C4082B', o: '#1B1B1D', t: '#C4082B', u: '#C4082B', c: '#C4082B', v: '#1B1B1D', k: '#C4082B' }, a: { b: '#2A2A2E', p: '#D9DBDD', w: '#E4123A', o: '#FFFFFF', t: '#C4082B', u: '#C4082B', c: '#C4082B', v: '#1B1B1D', k: '#C4082B' } },
    SS: { m: 'SAMSUNG', h: { b: '#FBFBFA', p: '#FBFBFA', w: '#0B56B0', o: '#C9CED6', t: '#0B56B0', u: '#0B56B0', c: '#0B56B0', v: '#0B56B0', k: '#0B56B0' }, a: { b: '#0B56B0', p: '#E4E7EA', w: '#FFFFFF', o: '#0A3F82', t: '#FFFFFF', u: '#0B3F84', c: '#0B56B0', v: '#0B56B0', k: '#0B56B0' } },
    LG: { m: 'TWINS', h: { b: '#FBFBFA', p: '#FBFBFA', w: '#C30037', o: '#1E1E22', t: '#1E1E22', u: '#1E1E22', c: '#1E1E22', v: '#C30037', k: '#1E1E22', x: 'pin' }, a: { b: '#8D9197', p: '#C9CCD0', w: '#C30037', o: '#FFFFFF', t: '#1E1E22', u: '#1E1E22', c: '#1E1E22', v: '#C30037', k: '#1E1E22' } },
    KT: { m: 'KT', h: { b: '#FAFAFA', p: '#FAFAFA', w: '#1A1A1D', o: '#E3132B', t: '#1A1A1D', u: '#1A1A1D', c: '#1A1A1D', v: '#E3132B', k: '#1A1A1D', x: 'side' }, a: { b: '#1C1D21', p: '#D5D7DA', w: '#FFFFFF', o: '#E3132B', t: '#E3132B', u: '#E3132B', c: '#1A1A1D', v: '#E3132B', k: '#1A1A1D' } },
    OB: { m: 'DOOSAN', h: { b: '#FBFBFA', p: '#FBFBFA', w: '#1A2150', o: '#D8203A', t: '#1A2150', u: '#1A2150', c: '#1A2150', v: '#D8203A', k: '#1A2150' }, a: { b: '#1D2450', p: '#DCDFE4', w: '#FFFFFF', o: '#D8203A', t: '#D8203A', u: '#1A2150', c: '#1A2150', v: '#D8203A', k: '#1A2150' } },
    SK: { m: 'LANDERS', h: { b: '#FBFAF8', p: '#FBFAF8', w: '#C2142C', o: '#F2B632', t: '#C2142C', u: '#C2142C', c: '#C2142C', v: '#C2142C', k: '#C2142C' }, a: { b: '#B9BDC3', p: '#CDD0D4', w: '#C2142C', o: '#FFFFFF', t: '#C2142C', u: '#C2142C', c: '#C2142C', v: '#F2B632', k: '#C2142C' } },
    LT: { m: 'GIANTS', h: { b: '#F7F2E6', p: '#F7F2E6', w: '#12305B', o: '#E2483D', t: '#12305B', u: '#12305B', c: '#12305B', v: '#E2483D', k: '#12305B' }, a: { b: '#A9C3DE', p: '#C6D5E4', w: '#12305B', o: '#FFFFFF', t: '#E2483D', u: '#12305B', c: '#12305B', v: '#E2483D', k: '#E2483D' } },
    NC: { m: 'DINOS', h: { b: '#FAFBFB', p: '#FAFBFB', w: '#24507F', o: '#C2A27C', t: '#24507F', u: '#24507F', c: '#24507F', v: '#24507F', k: '#24507F' }, a: { b: '#2C5F92', p: '#D9DEE3', w: '#FFFFFF', o: '#1B3A5C', t: '#C2A27C', u: '#1B3A5C', c: '#24507F', v: '#C2A27C', k: '#24507F' } },
    HH: { m: 'EAGLES', h: { b: '#FBFAF7', p: '#FBFAF7', w: '#E4560B', o: '#25282E', t: '#E4560B', u: '#25282E', c: '#25282E', v: '#E4560B', k: '#25282E' }, a: { b: '#E05A12', p: '#DFE0E1', w: '#FFFFFF', o: '#25282E', t: '#25282E', u: '#25282E', c: '#25282E', v: '#E4560B', k: '#25282E' } },
    WO: { m: 'HEROES', h: { b: '#FBF9F8', p: '#FBF9F8', w: '#7A1335', o: '#C9A7AF', t: '#7A1335', u: '#7A1335', c: '#7A1335', v: '#7A1335', k: '#7A1335' }, a: { b: '#7A1335', p: '#E1DCDD', w: '#FFFFFF', o: '#4C0A20', t: '#D9BFA0', u: '#4C0A20', c: '#7A1335', v: '#D9BFA0', k: '#7A1335' } },
    DR: { m: 'DREAM', h: { b: '#1E5AA8', p: '#F2F3F4', w: '#FFFFFF', o: '#0E2F5C', t: '#FFFFFF', u: '#0E2F5C', c: '#1E5AA8', v: '#0E2F5C', k: '#0E2F5C' } }, NA: { m: 'NANUM', h: { b: '#D8382E', p: '#F2F3F4', w: '#FFFFFF', o: '#7A150F', t: '#FFFFFF', u: '#7A150F', c: '#D8382E', v: '#7A150F', k: '#7A150F' } },
    UM: { m: '', h: { b: '#23262B', p: '#6A6E75', w: '#23262B', o: '#23262B', t: '#23262B', u: '#23262B', c: '#1B1D21', v: '#1B1D21', k: '#23262B' } }
  };
  G3.uni = (id, home) => { const u = UNI[id] || UNI.UM; return Object.assign({ m: u.m }, home || !u.a ? u.h : u.a); };

  /* ---------- 생김새: 선수마다 고정된 값 ---------- */
  const SKIN = G3.SKIN = ['#F1C9A8', '#E8B892', '#DDA67E', '#C98F66', '#9C6844', '#70452B'];
  G3.look = (p, o = {}) => {
    const h = new FC.Rng(FC.hash((p.id || p.n || 'x') + 'f')), pk = p.k === 'P', pos = (p.ps || [])[0], pow = p.a ? p.a.pow || 10 : 10, fr = !!(p.fr || p.frn || p.imp);
    const lk = { skin: fr ? h.w([[0, 3], [1, 2], [3, 2], [4, 2], [5, 1]]) : h.w([[0, 2], [1, 5], [2, 3]]), hair: h.w([['#15120F', 8], ['#221A14', 5], ['#3A2A1E', fr ? 4 : 1.2], ['#6B4A2C', fr ? 2 : .3]]), brow: h.i(0, 4), eye: h.i(0, 5), mouth: h.i(0, 3), hw: h.f(.955, 1.05), hh: h.f(.975, 1.035), beard: h.w([[0, fr ? 3 : 9], [1, 2], [2, fr ? 3 : .6]]), long: h.p(.16), black: h.p(.3), high: h.p(.32), slv: h.w([[0, 4], [1, 3], [2, 2], [3, 2]]), wrist: h.p(.5), bat: h.pick(['#D9B27A', '#C98F4E', '#2A2320', '#7B3B22', '#E3C79A']), glove: h.pick(['#8A5226', '#A5642C', '#2A2523', '#6E2C1D', '#C08A4B', '#24375C']), bg: h.pick([0, 0, 1, 2]) };
    lk.h = clamp((pk ? 1.02 : pos === 'SS' || pos === '2B' || pos === 'CF' ? .985 : 1) + h.g(0, .018), .95, 1.075); lk.g = clamp((pos === 'C' ? 1.07 : pos === '1B' || pos === 'DH' ? 1.07 : pk ? 1.0 : .985) + (pow - 11) * .008 + h.g(0, .025), .92, 1.2);
    return Object.assign(lk, G3.LOOKS && G3.LOOKS[p.n], p.lk, o); /* p.lk: 선수 모드에서 직접 고른 생김새 */
  };

  /* ---------- 색 ---------- */
  const mix = G3.mix = (a, b, t) => { const c = x => { const n = parseInt(x.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, A = c(a), B = c(b); return '#' + A.map((x, i) => Math.round(lerp(x, B[i], t)).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t) => mix(c, '#000000', t), lt = (c, t) => mix(c, '#ffffff', t);
  const lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
  Object.assign(G3, { lum, dk, lt });
  /* 마운드 높이 */
  G3.gh = (x, y) => { const d = Math.hypot(x, y - 17.94); return d >= 2.74 ? 0 : d < .9 ? .254 : .254 * (1 - Math.pow((d - .9) / 1.84, 1.15)); };
})(typeof window !== 'undefined' ? window : globalThis);

/* 3D 선수 모델: 뼈대 치수, 몸 메시, 장비, 유니폼과 얼굴 그림.
   모든 모양은 코드로 만든다. 길이 단위는 m, 선수는 +Z 를 바라보고 왼손이 +X 쪽이다. */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3 = FC.G3 || {};
  if (!T) return;
  const { clamp, lerp } = FC;

  /* ---------- 뼈대 ---------- */
  const J = G3.J = {
    hips: [0, .98, 0], spine: [0, 1.08, 0], chest: [0, 1.25, 0], neck: [0, 1.485, -.005], head: [0, 1.56, .005],
    uaL: [.186, 1.41, -.010], faL: [.186, 1.13, -.010], hdL: [.186, .88, -.010],
    uaR: [-.186, 1.41, -.010], faR: [-.186, 1.13, -.010], hdR: [-.186, .88, -.010],
    thL: [.098, .925, 0], shL: [.098, .505, .004], ftL: [.098, .092, 0],
    thR: [-.098, .925, 0], shR: [-.098, .505, .004], ftR: [-.098, .092, 0]
  };
  const BN = G3.BN = Object.keys(J), BI = G3.BI = {}; BN.forEach((k, i) => BI[k] = i);
  G3.LEN = { ua: .28, fa: .25, th: .42, sh: .413 };

  /* ---------- 그림판 배치(1024 기준) ---------- */
  const AT = G3.AT = { jersey: [0, 0, 1024, 416], head: [0, 416, 512, 320], cap: [512, 416, 512, 192], armL: [512, 608, 256, 128], armR: [768, 608, 256, 128], legL: [0, 736, 256, 288], legR: [256, 736, 256, 288], slvL: [512, 736, 256, 128], slvR: [768, 736, 256, 128], sw: [512, 864, 512, 160] };
  const SW = { belt: 0, shoe: 1, sole: 2, glove: 3, gtrim: 4, handL: 5, handR: 6, skin: 7, brim: 8, under: 9, helm: 10, hair: 11, gear: 12, gear2: 13, metal: 14, collar: 15 };
  const uvAt = (r, u, v) => { const a = AT[r]; return [(a[0] + clamp(u, .004, .996) * a[2]) / 1024, 1 - (a[1] + clamp(v, .004, .996) * a[3]) / 1024]; };
  const uvSw = k => { const i = SW[k], a = AT.sw; return [(a[0] + (i % 8 + .5) * 64) / 1024, 1 - (a[1] + ((i >> 3) + .5) * 80) / 1024]; };

  /* ---------- 메시 만들기 ---------- */
  class Mesher {
    constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.g = []; this.si = []; this.sw = []; this.ix = []; this.ft = 0; }
    /* rings: {c 중심, u 가로축, v 세로축, rx, rf 앞, rb 뒤, e 모서리, w 뼈 가중치, t 세로 위치, ao 밝기}. 아래에서 위로 쌓는다 */
    loft(rings, seg, uv, o = {}) {
      if (o.pole) { const e = rings[rings.length - 1], b = rings[0], z = r => Object.assign({}, r, { rx: 1e-4, rf: 1e-4, rb: 1e-4, mod: null }); rings = [z(b), ...rings, z(e)]; }
      const base = this.p.length / 3, R = rings.length, P = [], a0 = o.a0 == null ? Math.PI : o.a0, F = !o.flip, an = j => a0 - j / seg * Math.PI * 2;
      for (const r of rings) {
        const U = r.u || [1, 0, 0], V = r.v || [0, 0, 1], e = 2 / (r.e || 2.2), row = [];
        for (let j = 0; j < seg; j++) {
          const a = an(j), ca = Math.cos(a), sa = Math.sin(a), x = Math.sign(ca) * Math.pow(Math.abs(ca), e) * r.rx * (r.fx ? r.fx(a) : 1), z = Math.sign(sa) * Math.pow(Math.abs(sa), e) * (sa >= 0 ? r.rf : r.rb == null ? r.rf : r.rb) * (r.fz ? r.fz(a) : 1);
          const q = [0, 1, 2].map(k => r.c[k] + U[k] * x + V[k] * z); if (r.mod) r.mod(q, a); row.push(q);
        }
        P.push(row);
      }
      for (let i = 0; i < R; i++) for (let j = 0; j <= seg; j++) {
        const jj = j % seg, q = P[i][jj], up = P[Math.min(R - 1, i + 1)][jj], dn = P[Math.max(0, i - 1)][jj], nx = P[i][(jj + 1) % seg], pv = P[i][(jj + seg - 1) % seg];
        const a = [up[0] - dn[0], up[1] - dn[1], up[2] - dn[2]], b = [nx[0] - pv[0], nx[1] - pv[1], nx[2] - pv[2]];
        let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...n); if (l < 1e-9) n = o.pole ? (i < R / 2 ? o.pole.map(x => -x) : o.pole) : [0, 1, 0]; else n = n.map(x => x / l * (F ? -1 : 1));
        const r = rings[i]; this.v(q, n, uv(j / seg, r.t == null ? i / (R - 1) : r.t, an(j), r), r.w || o.w, r.ao == null ? 1 : typeof r.ao === 'function' ? r.ao(an(j)) : r.ao, r.gl == null ? o.gl || 0 : r.gl);
      }
      const S = seg + 1, tri = (a, b, c) => F ? this.ix.push(base + a, base + c, base + b) : this.ix.push(base + a, base + b, base + c);
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) { const a = i * S + j; tri(a, a + S, a + 1); tri(a + S, a + S + 1, a + 1); }
      return this;
    }
    v(p, n, uv, w, ao, gl) {
      this.p.push(...p); this.n.push(...n); this.uv.push(uv[0], uv[1]); this.c.push(ao, ao, ao); this.g.push(gl || 0, this.ft);
      const a = (w || [['hips', 1]]).slice(0, 3); while (a.length < 4) a.push(['hips', 0]); const s = a.reduce((x, y) => x + y[1], 0) || 1;
      for (const [b, k] of a) { this.si.push(BI[b]); this.sw.push(k / s); }
      return this.p.length / 3 - 1;
    }
    /* 격자 면: f(u,v) → [x,y,z] */
    sheet(nu, nv, f, uv, o = {}) {
      const base = this.p.length / 3, h = .001;
      for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
        const u = j / nu, v = i / nv, q = f(u, v), a = f(Math.min(1, u + h), v), b = f(Math.max(0, u - h), v), c = f(u, Math.min(1, v + h)), d = f(u, Math.max(0, v - h)), A = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], B = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l * (o.flip ? -1 : 1)); this.v(q, n, uv(u, v), o.w, o.ao || 1, o.gl);
      }
      const S = nu + 1; for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = base + i * S + j; if (o.flip) this.ix.push(a, a + S, a + 1, a + S, a + S + 1, a + 1); else this.ix.push(a, a + 1, a + S, a + S, a + 1, a + S + 1); }
      return this;
    }
    geo(skin) {
      const g = new T.BufferGeometry(), A = (k, a, n, C = Float32Array) => g.setAttribute(k, new T.BufferAttribute(new C(a), n));
      A('position', this.p, 3); A('normal', this.n, 3); A('uv', this.uv, 2); A('color', this.c, 3); A('mx', this.g, 2); if (skin) { A('skinIndex', this.si, 4, Uint16Array); A('skinWeight', this.sw, 4); }
      g.setIndex(this.ix); g.computeBoundingSphere(); return g;
    }
  }
  G3.Mesher = Mesher;
  const sw = k => { const q = uvSw(k); return () => q; };
  /* 뼈 하나에 붙는 반구+관: 관절이 어느 방향으로 꺾여도 틈이 안 보인다 */
  const limb = (m, x, z, rows, seg, uv, o) => m.loft(rows.map(([y, rx, rf, rb, w, ao, e, dz]) => ({ c: [x, y, z + (dz || 0)], rx, rf, rb, w, ao, e: e || 2, t: (rows[rows.length - 1][0] - y) / (rows[rows.length - 1][0] - rows[0][0]) })), seg, uv, o);

  const bodyGeo = (kind) => {
    const m = new Mesher(); m.ft = 1; /* 체격에 따라 부풀릴 곳 */
    /* 상의: 허리에서 살짝 부풀고 어깨선이 목으로 모인다 */
    const jv = y => (1.535 - y) / .575, W = y => y <= 1.0 ? [['hips', 1]] : y < 1.07 ? [['hips', .7], ['spine', .3]] : y < 1.14 ? [['hips', .3], ['spine', .7]] : y < 1.21 ? [['spine', .75], ['chest', .25]] : y < 1.29 ? [['spine', .35], ['chest', .65]] : y < 1.47 ? [['chest', 1]] : [['chest', .7], ['neck', .3]];
    const T0 = [[.985, .150, .106, .106, .62], [1.005, .163, .119, .115, .8], [1.05, .168, .124, .117, .95], [1.11, .168, .122, .114, 1], [1.18, .174, .124, .120, 1], [1.25, .184, .132, .130, 1], [1.32, .193, .138, .136, 1], [1.38, .196, .134, .136, 1], [1.42, .193, .122, .131, 1], [1.45, .175, .105, .119, 1], [1.475, .140, .087, .102, 1], [1.497, .101, .074, .087, .96], [1.513, .081, .068, .077, .84], [1.520, .066, .058, .066, .6]];
    m.loft(T0.map(([y, rx, rf, rb, ao]) => ({ c: [0, y, y > 1.4 ? -.008 : 0], rx, rf, rb, e: y > 1.45 ? 2.1 : 2.45, w: W(y), t: jv(y), ao: a => ao * (1 - .16 * Math.pow(Math.abs(Math.cos(a)), 6) * (y > 1.12 && y < 1.42 ? 1 : 0)) })), 28, (u, t) => uvAt('jersey', u, t));
    /* 목깃: 도톰한 띠 */
    m.loft([[1.503, .0800, .0670, .0755, .7], [1.514, .0835, .0705, .0790, 1], [1.529, .0785, .0680, .0755, 1], [1.533, .0725, .0640, .0710, .9], [1.522, .0670, .0590, .0665, .55]].map(([y, rx, rf, rb, ao]) => ({ c: [0, y, -.008], rx, rf, rb, e: 2.05, w: [['chest', .7], ['neck', .3]], ao })), 32, sw('collar'));
    /* 허리띠 */
    m.loft([[.962, .1645, .1215, .1235], [.968, .1685, .1255, .1275], [.996, .1685, .1255, .1255], [1.002, .1645, .1215, .1215]].map(([y, rx, rf, rb]) => ({ c: [0, y, 0], rx, rf, rb, e: 2.4, w: [['hips', 1]] })), 24, sw('belt'), { gl: .35 });
    /* 골반 */
    m.loft([[.80, .03, .04, .04, .6], [.83, .085, .075, .075, .7], [.87, .135, .100, .103, .86], [.91, .158, .115, .124, .95], [.95, .165, .121, .134, 1], [.98, .162, .120, .124, .9]].map(([y, rx, rf, rb, ao]) => ({ c: [0, y, 0], rx, rf, rb, e: 2.3, w: [['hips', 1]], ao })), 24, () => uvAt('legL', .30, .36));
    for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
      m.ft = 1; const x = s * .098, th = 'th' + L, sh = 'sh' + L, ft = 'ft' + L;
      /* 다리: 넉넉한 바지 → 양말 */
      const k = (y, a) => y > .60 ? [[th, 1]] : y > .55 ? [[th, .85], [sh, .15]] : y > .51 ? [[th, .6], [sh, .4]] : y > .46 ? [[th, .32], [sh, .68]] : y > .41 ? [[th, .1], [sh, .9]] : y > .14 ? [[sh, 1]] : [[sh, .75], [ft, .25]];
      const D = [[.098, .046, .046, .05, .78], [.115, .058, .060, .062, .86], [.16, .0585, .058, .066, .93], [.24, .0615, .058, .076, 1], [.32, .0655, .060, .084, 1], [.39, .0665, .062, .081, 1], [.45, .0675, .068, .073, 1], [.50, .0705, .076, .072, 1], [.55, .0745, .078, .076, 1], [.62, .081, .083, .084, 1], [.70, .089, .091, .092, .98], [.78, .0965, .098, .107, .96], [.84, .1020, .104, .119, .94], [.89, .1010, .104, .123, .93], [.93, .0920, .098, .116, .92], [.965, .0740, .082, .096, .9], [1.0, .045, .050, .058, .8], [1.012, .004, .004, .004, .8]];
      limb(m, x, 0, D.map(([y, rx, rf, rb, ao]) => [y, rx, rf, rb, k(y), ao, 2.15]), 16, (u, t) => uvAt('leg' + L, u, t), { a0: s > 0 ? 0 : Math.PI });
      /* 신발 */
      m.ft = 0;
      const S = [[-.098, .012, .02, .052], [-.090, .034, .046, .05], [-.06, .042, .064, .048], [-.01, .043, .071, .047], [.05, .045, .060, .044], [.10, .050, .049, .038], [.145, .050, .042, .034], [.18, .040, .034, .030], [.202, .016, .018, .026]];
      m.loft(S.map(([z, rx, h, yc]) => ({ c: [x + s * (z > .05 ? .006 : 0), .012 + h * .72, z], u: [-1, 0, 0], v: [0, 1, 0], rx, rf: h * .72, rb: h * .60, e: 2.5, w: z > .08 ? [[ft, 1]] : [[ft, 1]] })), 12, (u, t, a) => uvSw(Math.sin(a) < -.45 ? 'sole' : 'shoe'), { pole: [0, 0, 1], gl: .3 });
      /* 소매 */
      m.ft = 1;
      const ax = s * .186, az = -.010, DY = -.015, ua = 'ua' + L, fa = 'fa' + L, hd = 'hd' + L;
      limb(m, ax, az, [[1.212, .060, .064, .064, [[ua, 1]], .5], [1.216, .068, .072, .072, [[ua, 1]], .92], [1.25, .068, .073, .073, [[ua, 1]], 1], [1.30, .067, .073, .073, [[ua, 1]], 1], [1.35, .066, .074, .075, [[ua, .97], ['chest', .03]], 1], [1.385, .064, .073, .075, [[ua, .86], ['chest', .14]], 1], [1.412, .058, .067, .070, [[ua, .68], ['chest', .32]], 1], [1.434, .046, .055, .059, [[ua, .5], ['chest', .5]], 1], [1.449, .028, .035, .038, [[ua, .35], ['chest', .65]], 1], [1.454, .003, .003, .003, [[ua, .3], ['chest', .7]], 1]], 16, (u, t) => uvAt('slv' + L, u, t), { a0: s > 0 ? 0 : Math.PI });
      /* 팔 */
      const kw = y => y > 1.22 ? [[ua, 1]] : y > 1.17 ? [[ua, .8], [fa, .2]] : y > 1.13 ? [[ua, .5], [fa, .5]] : y > 1.09 ? [[ua, .2], [fa, .8]] : y > .93 ? [[fa, 1]] : [[fa, .7], [hd, .3]];
      limb(m, ax, az, [[.885, .0275, .034, .034], [.93, .0295, .037, .036], [.99, .035, .041, .040], [1.05, .0425, .047, .045], [1.10, .0455, .049, .046], [1.145, .0445, .046, .046], [1.19, .0465, .049, .048], [1.25, .0495, .054, .052], [1.30, .05, .055, .054]].map(([y, a, b, c]) => [y + DY, a, b, c, kw(y), 1, 2]), 12, (u, t) => uvAt('arm' + L, u, t), { a0: s > 0 ? 0 : Math.PI });
      m.ft = 0;
      /* 손: 가볍게 쥔 모양. 손바닥은 몸 쪽, 엄지는 앞쪽 */
      const H = sw('hand' + L), hw = [[hd, 1]];
      m.loft([[.788, .012, .02], [.793, .030, .036], [.812, .038, .046], [.838, .0385, .049], [.862, .034, .044], [.885, .0275, .035], [.90, .027, .034]].map(([y, rx, rz], i) => ({ c: [ax - s * (i < 4 ? .008 : 0), y + DY, az], rx, rf: rz, rb: rz * .96, e: 2.7, w: hw })), 12, H, { pole: [0, 1, 0] });
      m.loft([[.0, .008], [.004, .014], [.022, .0165], [.045, .0165], [.060, .013], [.066, .004]].map(([d, r], i) => ({ c: [ax - s * (.012 + d * .52), .868 + DY - d * .72, az + .036 + d * .10], rx: r, rf: r, e: 2, w: hw })).reverse(), 8, H, { pole: [0, 1, 0] });
      for (let f = 0; f < 4; f++) m.loft([[-.027, .004], [-.022, .0125], [-.004, .0145], [.012, .0135], [.02, .005]].map(([d, r]) => ({ c: [ax - s * (.030 + d * .55), .800 + DY + Math.abs(d) * .28 + (f === 3 ? .005 : 0), az + .034 - f * .0225], u: [s * -.83, -.55 * (d > 0 ? -1 : 1), 0], v: [0, 0, 1], rx: r, rf: r * .86, e: 2, w: hw })), 6, H, { pole: [-s, 0, 0], flip: s > 0 });
    }
    /* 목 */
    m.loft([[1.47, .064, .060, .066, .6], [1.52, .0595, .056, .064, .74], [1.56, .0585, .056, .066, .8], [1.605, .062, .058, .07, .62]].map(([y, rx, rf, rb, ao]) => ({ c: [0, y, .002 + (y - 1.47) * .1], rx, rf, rb, e: 2, w: y < 1.5 ? [['chest', .5], ['neck', .5]] : y < 1.58 ? [['neck', .7], ['head', .3]] : [['head', 1]], ao })), 14, sw('skin'));
    m.ft = 0; head(m, kind);
    return m.geo(true);
  };

  /* 머리: 턱에서 정수리까지. 얼굴 그림은 원통 전개로 붙인다 */
  const HY = [1.552, 1.852], hv = y => (HY[1] - y) / (HY[1] - HY[0]);
  const HR = [[1.552, .020, .030, .012, .034], [1.557, .041, .050, .030, .026], [1.570, .062, .070, .056, .016], [1.592, .0775, .083, .074, .008], [1.618, .0865, .0895, .090, .004], [1.648, .0925, .0915, .102, .002], [1.678, .0960, .0925, .110, 0], [1.705, .0970, .0945, .114, 0], [1.733, .0970, .0960, .116, 0], [1.763, .0950, .0930, .114, 0], [1.793, .0875, .0850, .105, 0], [1.821, .0720, .0690, .086, -.002], [1.842, .045, .043, .054, -.004], [1.852, .002, .002, .002, -.005]];
  const headR = y => { for (let i = 1; i < HR.length; i++) if (y <= HR[i][0]) { const a = HR[i - 1], b = HR[i], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3, 4].map(k => lerp(a[k], b[k], t)); } return HR[HR.length - 1].slice(1); };
  function head(m) {
    const w = [['head', 1]];
    m.loft(HR.map(([y, rx, rf, rb, dz]) => ({ c: [0, y, dz + .004], rx, rf, rb, e: y < 1.62 ? 2.15 : 2.3, w, t: hv(y), ao: y < 1.575 ? .72 : 1, mod: (q, a) => { /* 눈두덩과 볼 */ const f = Math.sin(a); if (f > .5) { const e = Math.exp(-Math.pow((y - 1.692) / .016, 2)) * .0065, c = Math.exp(-Math.pow((y - 1.645) / .022, 2)) * .004; q[2] += (c - e) * (f - .5) * 2; } } })), 28, (u, t) => uvAt('head', u, t));
    /* 코 */
    m.loft([[1.632, .012, .006, .1], [1.636, .0185, .016, .098], [1.646, .0195, .0205, .097], [1.66, .0145, .0165, .096], [1.68, .0105, .011, .095], [1.70, .0095, .005, .094], [1.712, .006, .001, .092]].map(([y, rx, rf, z], i) => ({ c: [0, y, z - .006], rx, rf, rb: .012, e: 2, w, ao: i < 2 ? .8 : 1 })), 10, sw('skin'), { pole: [0, 1, 0] });
    /* 귀 */
    for (const s of [1, -1]) m.loft([[1.622, .004, .008], [1.632, .010, .015], [1.655, .0125, .0205], [1.678, .0125, .0225], [1.694, .008, .015], [1.70, .002, .004]].map(([y, rx, rz]) => ({ c: [s * .0965, y, -.012 - (y - 1.66) * .12], u: [1, 0, 0], v: [s * -.35, 0, .94], rx, rf: rz, e: 2, w })), 8, sw('skin'), { pole: [0, 1, 0] });
    /* 머리카락: 옆과 뒤에만 부피를 준다 */
    const hr = (a, y) => { const f = Math.sin(a), lo = y < 1.64 ? -.62 : y < 1.68 ? -.34 : -.02, w0 = y < 1.68 ? .16 : .30; return f > lo + w0 ? .93 : f > lo ? lerp(1.045, .93, (f - lo) / w0) : 1.045; };
    m.loft([1.585, 1.60, 1.63, 1.67, 1.71, 1.745, 1.78, 1.812, 1.836, 1.858].map((y, i) => { const [rx, rf, rb, dz] = headR(Math.min(y, 1.851)), k = i === 0 ? .9 : y > 1.72 ? .955 : 1; return { c: [0, y, dz + .003], rx: Math.max(.002, rx * k + (i > 8 ? 0 : .004)), rf: Math.max(.002, rf * k), rb: Math.max(.002, rb * k + (i ? .006 : 0)), fx: a => y > 1.78 ? 1.04 : hr(a, y), fz: a => y > 1.78 ? 1.05 : hr(a, y), e: 2.25, w, ao: .92 }; }), 24, sw('hair'));
  }

  /* 모자·헬멧·마스크: 머리 뼈에 붙는다(머리뼈 원점 기준) */
  const O = J.head, rel = q => [q[0] - O[0], q[1] - O[1], q[2] - O[2]];
  const brim = (m, r0, y0, len, wid, drop, o = {}) => { const f = (u, v, th) => { const a = lerp(-wid, wid, u), L = len * Math.pow(Math.cos(a / wid * 1.45), .55), r = r0 + v * Math.max(0, L), x = Math.sin(a) * r * (1 - v * .06), z = Math.cos(a) * r * 1.03 + .008; return rel([x, y0 - drop * (1 - Math.cos(a)) * 2.6 - v * .012 - th, z]); }; m.sheet(14, 4, (u, v) => f(u, v, 0), sw('brim'), { flip: true, gl: o.gl || .05 }); m.sheet(14, 4, (u, v) => f(u, v, .006), sw('under'), { ao: .7 }); };
  const tilt = (q, a) => { q[1] += .012 * Math.sin(a); };
  const capGeo = () => { const m = new Mesher(); m.loft([[1.724, .1005, .0995, .1225, .7], [1.728, .1030, .1025, .1255, .95], [1.745, .1040, .1045, .1265, 1], [1.773, .1035, .1060, .1255, 1], [1.803, .0992, .1030, .1190, 1], [1.830, .0890, .0930, .1060, 1], [1.853, .0715, .0745, .0845, 1], [1.868, .0480, .0495, .0560, 1], [1.876, .021, .021, .024, 1], [1.878, .002, .002, .002, 1]].map(([y, rx, rf, rb, ao], i) => ({ c: rel([0, y, .002]), rx, rf, rb, e: 2.15, t: (1.88 - y) / .156, ao, mod: i < 4 ? tilt : null })), 28, (u, t) => uvAt('cap', u, t), { pole: [0, 1, 0] }); m.loft([[1.874, .011], [1.880, .010], [1.883, .003]].map(([y, r]) => ({ c: rel([0, y, .002]), rx: r, rf: r, e: 2 })), 8, sw('brim'), { pole: [0, 1, 0] }); brim(m, .098, 1.7455, .078, 1.06, .016); return m.geo(); };
  /* flap: 귀를 덮는 쪽(+1 왼쪽) */
  const helmGeo = flap => { const m = new Mesher(), low = a => { const c = Math.cos(a) * flap, s = Math.sin(a); return c > .2 ? -.112 * clamp((c - .2) / .45, 0, 1) * (s > .75 ? .2 : 1) : s < -.4 ? -.05 : 0; }; m.loft([[1.726, .108, .109, .131, .6], [1.730, .1145, .1155, .1375, .95], [1.752, .1165, .1185, .1395, 1], [1.782, .1160, .1190, .1380, 1], [1.814, .1105, .1140, .1310, 1], [1.844, .0985, .1015, .1155, 1], [1.869, .0780, .0800, .0905, 1], [1.887, .0490, .0500, .0555, 1], [1.896, .020, .020, .022, 1], [1.898, .002, .002, .002, 1]].map(([y, rx, rf, rb, ao], i) => ({ c: rel([0, y, .002]), rx, rf, rb, e: 2.15, t: (1.90 - y) / .175, ao, mod: i < 3 ? (q, a) => { q[1] += low(a) * (i < 2 ? 1 : .35); } : null })), 30, (u, t) => uvAt('cap', u, t), { pole: [0, 1, 0], gl: .92 }); brim(m, .112, 1.742, .056, .95, .012, { gl: .9 }); return m.geo(); };
  /* 포수·심판 마스크 */
  const maskGeo = () => { const m = new Mesher(), w = null; m.loft([[1.712, .112, .10, .135, .7], [1.720, .1175, .108, .140, 1], [1.75, .120, .117, .143, 1], [1.79, .117, .117, .138, 1], [1.83, .103, .104, .120, 1], [1.865, .078, .079, .090, 1], [1.888, .045, .045, .05, 1], [1.896, .002, .002, .002, 1]].map(([y, rx, rf, rb, ao]) => ({ c: rel([0, y, .002]), rx, rf, rb, e: 2.2, t: (1.92 - y) / .22, ao, mod: (q, a) => { if (y < 1.76 && Math.sin(a) < .35) q[1] -= .095 * clamp((.35 - Math.sin(a)) / .4, 0, 1) * (1.76 - y) / .05; } })), 24, (u, t) => uvAt('cap', u, t), { pole: [0, 1, 0], gl: .75 });
    const bar = (pts, r, k) => { const n = pts.length; m.loft(pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, D = d.map(x => x / l), U = Math.abs(D[1]) > .9 ? [1, 0, 0] : [D[2], 0, -D[0]], ul = Math.hypot(...U), u = U.map(x => x / ul), v = [D[1] * u[2] - D[2] * u[1], D[2] * u[0] - D[0] * u[2], D[0] * u[1] - D[1] * u[0]]; return { c: rel(p), u, v, rx: r, rf: r, e: 2 }; }), 6, sw(k), { gl: .5, flip: true }); };
    const arc = (y, wd, dz) => Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.15, 1.15, i / 8) * wd; return [Math.sin(a) * .122, y, Math.cos(a) * .128 + dz]; });
    for (const [y, w1, z] of [[1.750, 1, .014], [1.712, 1.05, .022], [1.652, 1.05, .026], [1.612, 1, .026], [1.572, .85, .018]]) bar(arc(y, w1, z), .0062, 'metal');
    for (const x of [-.036, .036]) bar([[x * 1.5, 1.74, .135], [x, 1.70, .146], [x * .9, 1.65, .15], [x, 1.60, .149], [x * 1.2, 1.565, .135]], .0056, 'metal'); m.loft([[1.52, .045, .02], [1.53, .062, .028], [1.566, .068, .03], [1.58, .05, .02]].map(([y, rx, rf]) => ({ c: rel([0, y, .108]), rx, rf, rb: .008, e: 2.4 })), 12, sw('gear'), { pole: [0, 1, 0] }); return m.geo(); };
  /* 글러브: 손 뼈 원점 기준. s 는 왼손 +1 */
  const HB = J.hdL;
  const gloveGeo = (s, big) => { const m = new Mesher(), k = big ? 1.12 : 1, P = (x, y, z) => [s * x, y, z];
    /* 손바닥은 -x*s 쪽을 본다. 주머니가 오목하도록 앞뒤 두께를 다르게 */
    const rows = [[.02, .026, .034], [.005, .036, .045], [-.03, .042, .062], [-.07, .046, .080], [-.11, .047, .092], [-.15, .043, .096], [-.19, .035, .090], [-.222, .024, .072], [-.240, .010, .042]];
    m.loft(rows.map(([y, rx, rz], i) => ({ c: P(-.004 + (i > 3 ? -.004 * (i - 3) : 0), y * k, -.004), rx: rx * k * .8, rf: rz * k, rb: rz * k * .96, e: 2.3, ao: 1, mod: (q, a) => { const inn = Math.cos(a) * -s; if (inn > .1 && i > 1) q[0] += s * .032 * k * inn * Math.sin(Math.min(1, i / 7) * Math.PI) * (1 - Math.pow(Math.abs(Math.sin(a)), 3)); } })).reverse(), 18, sw('glove'), { pole: [0, 1, 0] });
    if (!big) for (let f = 0; f < 4; f++) { const z0 = .058 - f * .040, t = f === 0 ? .9 : f === 3 ? .82 : 1; m.loft([[-.10, .017], [-.15, .0215], [-.20, .0215], [-.24, .019], [-.262, .009]].map(([y, r]) => ({ c: P(.012 - (-.1 - y) * .10, (y * t) * k, (z0 + (-.1 - y) * (.18 - f * .12)) * k), rx: r * k, rf: r * k * 1.02, e: 2, ao: 1 })).reverse(), 8, sw('glove'), { pole: [0, 1, 0] }); }
    /* 엄지와 그물 */
    m.loft([[-.03, .018], [-.07, .0235], [-.12, .025], [-.165, .021], [-.185, .008]].map(([y, r]) => ({ c: P(-.012 + (y + .03) * .22, y * k, (.066 + (-.03 - y) * .34) * k), rx: r * k, rf: r * k, e: 2 })).reverse(), 8, sw('glove'), { pole: [0, 1, 0] });
    m.sheet(4, 4, (u, v) => { const y = lerp(-.105, -.215, v) * k, z = lerp(.055, .118, u) * k; return P(-.018 - Math.sin(v * 3.14) * .012 * u, y, z + Math.sin(v * 3.14) * .006); }, sw('gtrim')); m.sheet(4, 4, (u, v) => { const y = lerp(-.105, -.215, v) * k, z = lerp(.055, .118, u) * k; return P(-.014 - Math.sin(v * 3.14) * .012 * u, y, z + Math.sin(v * 3.14) * .006); }, sw('gtrim'), { flip: true }); return m.geo(); };
  /* 포수 가슴 보호대와 정강이 보호대(뼈에 묶이는 껍질) */
  const gearGeo = () => { const m = new Mesher(), W = y => y < 1.1 ? [['hips', .4], ['spine', .6]] : y < 1.24 ? [['spine', .6], ['chest', .4]] : [['chest', 1]];
    m.loft([[.995, .06, .10], [1.01, .125, .152], [1.08, .160, .166], [1.17, .176, .170], [1.27, .196, .180], [1.36, .205, .180], [1.42, .188, .162], [1.462, .150, .134], [1.485, .10, .10]].map(([y, rx, rf]) => ({ c: [0, y, -.002], rx, rf, rb: .02, e: 2.3, w: W(y), ao: a => Math.sin(a) < 0 ? .5 : (Math.round((y - .98) / .085) % 2 ? .86 : 1) })), 24, (u, t, a) => uvSw(Math.abs(Math.cos(a)) > .72 ? 'gear2' : 'gear'));
    for (const [s, L] of [[1, 'L'], [-1, 'R']]) m.loft([[.10, .040, .06], [.12, .060, .084], [.2, .066, .086], [.32, .073, .088], [.42, .076, .092], [.48, .078, .106], [.54, .076, .108], [.585, .058, .09]].map(([y, rx, rf]) => ({ c: [s * .098, y, .004], rx, rf, rb: .03, e: 2.4, w: y > .5 ? [['th' + L, .35], ['sh' + L, .65]] : [['sh' + L, 1]] })), 14, (u, t) => uvSw(t > .16 && t < .34 ? 'gear2' : 'gear'), { gl: .4 });
    return m.geo(true); };
  const batGeo = () => { const p = [[0, 0], [.021, .001], [.0255, .008], [.0235, .018], [.0145, .03], [.0125, .06], [.0125, .22], [.0145, .34], [.0205, .46], [.0290, .58], [.0332, .68], [.0338, .80], [.0325, .845], [.024, .862], [.012, .858], [0, .852]], g = new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), 14); return g; };

  /* 필요할 때 한 번만 만든다 */
  const memo = {}, once = (k, f) => memo[k] || (memo[k] = f());
  G3.geo = { body: () => once('body', () => bodyGeo('b')), cap: () => once('cap', capGeo), helmL: () => once('hL', () => helmGeo(1)), helmR: () => once('hR', () => helmGeo(-1)), mask: () => once('mk', maskGeo), glove: (s, big) => once('g' + s + !!big, () => gloveGeo(s, big)), gear: () => once('gear', gearGeo), bat: () => once('bat', batGeo) };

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

  /* ---------- 그림 ---------- */
  const mix = G3.mix = (a, b, t) => { const c = x => { const n = parseInt(x.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, A = c(a), B = c(b); return '#' + A.map((x, i) => Math.round(lerp(x, B[i], t)).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t) => mix(c, '#000000', t), lt = (c, t) => mix(c, '#ffffff', t);
  const lum = c => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
  const NF = '"Graduate",Georgia,serif', KF = '"Black Han Sans","Pretendard",sans-serif';

  /* s: {n 이름, no 번호, team, home, look, role 'bat'|'fld'|'pit'|'cat'|'ump', mood} */
  const paint = G3.paint = (s, size = 512) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), K = size / 1024, L = s.look, U = G3.uni(s.team, s.home), sk = SKIN[L.skin]; g.scale(K, K);
    const reg = (k, f) => { const a = AT[k]; g.save(); g.beginPath(); g.rect(a[0], a[1], a[2], a[3]); g.clip(); g.translate(a[0], a[1]); f(a[2], a[3]); g.restore(); };
    const F = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    /* 상의 */
    reg('jersey', (W, H) => {
      F(U.b, 0, 0, W, H);
      if (U.x === 'pin') { g.fillStyle = 'rgba(30,30,34,.5)'; for (let x = 8; x < W; x += 21) g.fillRect(x, 0, 2.4, H); }
      if (U.x === 'side') for (const x of [0, W / 2]) F(U.t, x - 34, 90, 68, H);
      /* 옷 주름과 음영 */
      for (const [x, y, w, h, a] of [[250, 300, 330, 60, .10], [770, 320, 360, 70, .10], [120, 230, 120, 150, .07], [400, 230, 120, 150, .07], [640, 230, 120, 150, .06], [900, 230, 120, 150, .06]]) { const q = g.createRadialGradient(0, 0, 4, 0, 0, 1); g.save(); g.translate(x, y); g.scale(w, h); const r = g.createRadialGradient(0, 0, 0, 0, 0, .6); r.addColorStop(0, `rgba(20,24,40,${a})`); r.addColorStop(1, 'rgba(20,24,40,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
      g.strokeStyle = 'rgba(16,20,34,.035)'; g.lineCap = 'round'; for (const [x0, y0, x1, y1, w] of [[60, 392, 130, 330, 7], [180, 402, 170, 340, 6], [330, 402, 345, 345, 6], [450, 392, 390, 330, 7], [590, 396, 640, 330, 7], [720, 404, 715, 350, 6], [830, 404, 838, 348, 6], [960, 394, 910, 330, 7], [36, 150, 110, 190, 8], [476, 150, 404, 190, 8], [560, 150, 622, 196, 8], [986, 150, 922, 196, 8]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 8, (y0 + y1) / 2, x1, y1); g.stroke(); }
      const X = 1.27, txt = (t, x, y, f, c, o, w, sp = 0) => { g.save(); g.translate(x, y); g.scale(X, 1); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const n = [...t], ws = n.map(q => g.measureText(q).width + sp), tot = ws.reduce((a, b) => a + b, 0) - sp; let u = -tot / 2; n.forEach((q, i) => { const cx = u + (ws[i] - sp) / 2; u += ws[i]; if (o) { g.lineWidth = w; g.strokeStyle = o; g.strokeText(q, cx, 0); } }); u = -tot / 2; n.forEach((q, i) => { const cx = u + (ws[i] - sp) / 2; u += ws[i]; g.fillStyle = c; g.fillText(q, cx, 0); }); g.restore(); };
      if (s.team !== 'UM') {
        /* 앞: 단추선, 목 띠, 구단 이름, 작은 번호 */
        g.fillStyle = 'rgba(16,20,34,.13)'; g.fillRect(253, 60, 2.4, H); g.fillStyle = U.t; g.fillRect(243, 70, 2.6, H); g.fillRect(266, 70, 2.6, H); g.fillStyle = lt(U.b, .5); for (let y = 120; y < H; y += 52) { g.beginPath(); g.ellipse(256, y, 5.6, 4.4, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(16,20,34,.28)'; g.lineWidth = 1.4; g.stroke(); }
        F(U.t, 0, 0, W, 24); F(dk(U.t, .25), 0, 24, W, 3); g.fillStyle = U.t; g.beginPath(); g.moveTo(196, 20); g.lineTo(256, 78); g.lineTo(316, 20); g.lineTo(300, 20); g.lineTo(256, 60); g.lineTo(212, 20); g.closePath(); g.fill();
        const wl = U.m.length, fs = wl > 6 ? 47 : wl > 5 ? 52 : wl > 4 ? 58 : wl > 2 ? 78 : 90; txt(U.m, 256, 168, `${fs}px ${NF}`, U.w, U.o, fs * .15, wl > 5 ? 0 : 3);
        if (s.no != null) txt(String(s.no), 336, 262, `58px ${NF}`, U.w, U.o, 9);
        /* 뒤: 한글 이름과 큰 번호 */
        if (s.n) { const n = [...String(s.n)].slice(0, 6), f = n.length > 4 ? 40 : 50; txt(n.join(''), 768, 88, `${f}px ${KF}`, U.w, lum(U.b) > .6 ? null : U.o, 7, n.length < 4 ? 12 : 3); }
        if (s.no != null) txt(String(s.no), 768, 226, `188px ${NF}`, U.w, U.o, 20, 4);
      } else { F('#2F333A', 0, 0, W, 26); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(253, 40, 3, H); }
      const sh = g.createLinearGradient(0, H - 64, 0, H); sh.addColorStop(0, 'rgba(16,18,30,0)'); sh.addColorStop(1, 'rgba(16,18,30,.22)'); g.fillStyle = sh; g.fillRect(0, H - 64, W, 64);
    });
    for (const k of ['slvL', 'slvR']) reg(k, (W, H) => { F(U.x === 'rag' ? U.t : U.b, 0, 0, W, H); if (U.x === 'pin') { g.fillStyle = 'rgba(30,30,34,.5)'; for (let x = 6; x < W; x += 13) g.fillRect(x, 0, 1.8, H); } if (s.team !== 'UM') { F(U.t, 0, H - 30, W, 14); F(U.o === '#FFFFFF' || U.o === U.b ? U.w : U.o, 0, H - 12, W, 12); } const q = g.createLinearGradient(0, H * .3, 0, H * .7); q.addColorStop(0, 'rgba(16,18,30,0)'); q.addColorStop(1, 'rgba(16,18,30,.10)'); g.fillStyle = q; g.fillRect(0, 0, W, H); });
    /* 팔: 맨살, 언더셔츠, 토시 */
    const arm = (k, m) => reg(k, (W, H) => { F(sk, 0, 0, W, H); const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, 'rgba(90,40,20,.16)'); q.addColorStop(.25, 'rgba(90,40,20,0)'); q.addColorStop(.75, 'rgba(90,40,20,.10)'); q.addColorStop(1, 'rgba(90,40,20,.16)'); g.fillStyle = q; g.fillRect(0, 0, W, H); if (m === 1) { F(U.u, 0, 0, W, H * .97); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, H * .5); g.lineTo(W, H * .5); g.stroke(); } if (m === 2) F(U.u, 0, 0, W, H * .56); if (m === 3) { F(lum(U.t) > .7 ? U.u : U.t, 0, H * .40, W, H * .5); F('rgba(255,255,255,.75)', 0, H * .40, W, 3); } if (L.wrist && m !== 1) F(U.t === '#FFFFFF' ? U.u : U.t, 0, H * .87, W, H * .10); });
    const um = s.team === 'UM', sl = um ? 0 : L.slv; arm('armL', sl === 1 ? 1 : sl === 2 ? 2 : 0); arm('armR', sl === 1 ? 1 : sl === 2 ? 2 : sl === 3 ? 3 : 0);
    /* 바지와 양말 */
    for (const k of ['legL', 'legR']) reg(k, (W, H) => { F(U.p, 0, 0, W, H); if (U.x === 'pin') { g.fillStyle = 'rgba(30,30,34,.45)'; for (let x = 5; x < W; x += 15) g.fillRect(x, 0, 1.8, H); } if (!um) { F(U.t, -5, 0, 10, H); F(U.t, W - 5, 0, 10, H); } g.strokeStyle = 'rgba(16,20,34,.03)'; g.lineWidth = 6; g.lineCap = 'round'; for (const [x, y] of [[40, 128], [90, 146], [150, 140], [210, 126], [60, 156], [180, 162]]) { g.beginPath(); g.moveTo(x - 20, y); g.quadraticCurveTo(x, y + 9, x + 20, y - 4); g.stroke(); } const q = g.createLinearGradient(0, 0, 0, 90); q.addColorStop(0, 'rgba(16,18,30,.18)'); q.addColorStop(1, 'rgba(16,18,30,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 90); if (L.high && !um) { F(U.k, 0, H * .575, W, H); F('rgba(16,18,30,.3)', 0, H * .565, W, 5); F(U.o === U.k ? '#fff' : U.o, 0, H * .66, W, 6); } else { F('rgba(16,18,30,.20)', 0, H * .955, W, 4); F(U.k, 0, H * .975, W, H); } });
    /* 얼굴 */
    reg('head', (W, H) => {
      F(sk, 0, 0, W, H); const cx = W * .25, Y = y => hv(y) * H, X = x => cx - Math.asin(clamp(x / .094, -1, 1)) / 6.283 * W, warm = L.skin > 3 ? 'rgba(120,40,30,' : 'rgba(224,104,84,';
      const blob = (x, y, rx, ry, c, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, c + a + ')'); r.addColorStop(1, c + '0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); };
      for (const s1 of [-1, 1]) { blob(X(s1 * .047), Y(1.640), 30, 24, warm, .26); blob(X(s1 * .035), Y(1.694), 27, 17, 'rgba(86,44,30,', .20); } blob(cx, Y(1.622), 24, 9, 'rgba(86,44,30,', .22); blob(cx, Y(1.572), 46, 14, 'rgba(86,44,30,', .20);
      /* 수염 자국·수염 */
      if (L.beard) { const jaw = k => { g.beginPath(); g.moveTo(X(.089), Y(1.668 - k * .006)); g.quadraticCurveTo(X(.084), Y(1.600 - k * .004), X(.046), Y(1.620 - k * .007)); g.quadraticCurveTo(cx, Y(1.642 - k * .008), X(-.046), Y(1.620 - k * .007)); g.quadraticCurveTo(X(-.084), Y(1.600 - k * .004), X(-.089), Y(1.668 - k * .006)); g.lineTo(X(-.092), Y(1.55)); g.lineTo(X(.092), Y(1.55)); g.closePath(); g.fill(); }; g.save(); g.fillStyle = L.beard === 2 ? L.hair : '#2A211C'; g.globalAlpha = L.beard === 2 ? .30 : .030; for (let k = 0; k < 6; k += L.beard === 2 ? 1.5 : 1) jaw(k); g.restore(); }
      /* 눈 */
      const md = s.mood || 0, ew = [19, 17.5, 20.5, 18.5, 18, 19.5][L.eye], eh = [10.6, 9.0, 11.8, 8.6, 10.2, 9.6][L.eye], tilt = [0, -.10, .02, .08, -.05, .12][L.eye], iris = L.skin < 3 && L.hair === '#6B4A2C' ? '#54778A' : ['#4A2D1C', '#38220F', '#5A3A22', '#2C1A10'][L.brow % 4];
      for (const s1 of [-1, 1]) {
        const x = X(s1 * .0355), y = Y(1.690), sx = -s1; g.save(); g.translate(x, y); g.scale(sx, 1); g.rotate(tilt);
        /* 바깥쪽 눈꼬리가 +x */
        const lid = k => { g.beginPath(); g.moveTo(-ew, 2.2); g.bezierCurveTo(-ew * .62, -eh * 1.12 * k, ew * .42, -eh * 1.30 * k, ew, -.4); g.bezierCurveTo(ew * .55, eh * .92, -ew * .45, eh * 1.0, -ew, 2.2); g.closePath(); }; const op = md === 1 ? .62 : 1;
        lid(op); g.fillStyle = '#FCFBF8'; g.fill(); g.save(); g.clip(); const ir = eh * .98, ix = -.6; g.fillStyle = iris; g.beginPath(); g.arc(ix, -.6, ir, 0, 7); g.fill(); const q = g.createRadialGradient(ix, 2, 1, ix, -.6, ir); q.addColorStop(0, 'rgba(255,210,150,.34)'); q.addColorStop(1, 'rgba(0,0,0,.30)'); g.fillStyle = q; g.fill(); g.fillStyle = '#0B0706'; g.beginPath(); g.arc(ix, -.6, ir * .50, 0, 7); g.fill(); g.fillStyle = 'rgba(24,10,6,.34)'; g.fillRect(-26, -eh * 1.4, 52, eh * .74); g.fillStyle = '#fff'; g.beginPath(); g.arc(ix + sx * 3.4, -3.6, 2.7, 0, 7); g.fill(); g.globalAlpha = .55; g.beginPath(); g.arc(ix - sx * 3, 3, 1.5, 0, 7); g.fill(); g.restore();
        /* 속눈썹 선과 쌍꺼풀 */
        g.lineCap = 'round'; g.strokeStyle = '#140C08'; g.lineWidth = 4.4; g.beginPath(); g.moveTo(-ew - .5, 2.4); g.bezierCurveTo(-ew * .62, -eh * 1.16 * op, ew * .42, -eh * 1.34 * op, ew + 2.2, -1.6); g.stroke(); g.strokeStyle = 'rgba(70,30,18,.42)'; g.lineWidth = 2; if (L.eye % 2 === 0) { g.beginPath(); g.moveTo(-ew * .7, -eh * .92 * op); g.bezierCurveTo(-ew * .3, -eh * 1.62 * op, ew * .5, -eh * 1.62 * op, ew + 1, -eh * .72 * op); g.stroke(); } g.lineWidth = 1.5; g.beginPath(); g.moveTo(-ew * .5, eh * .86); g.quadraticCurveTo(ew * .1, eh * 1.16, ew * .72, eh * .55); g.stroke(); g.restore();
        /* 눈썹 */
        g.save(); g.translate(X(s1 * .0372), Y(1.7150)); g.scale(sx, 1); g.rotate(md === 2 ? .20 : md === 3 ? -.18 : [.02, .10, -.02, .13, .06][L.brow]); const bw = [7.4, 9.2, 6.2, 8.4, 10][L.brow]; g.fillStyle = L.hair; g.beginPath(); g.moveTo(-19, 2.5); g.quadraticCurveTo(-18, -bw * .55, -6, -bw * .62 - 1.2); g.quadraticCurveTo(10, -bw * .72 - 2, 22, 1.6); g.quadraticCurveTo(8, bw * .16, -5, bw * .42); g.quadraticCurveTo(-16, bw * .62, -19, 2.5); g.fill(); g.restore();
        if (L.black && s.role !== 'por') { g.save(); g.translate(X(s1 * .038), Y(1.6655)); g.fillStyle = 'rgba(16,14,16,.72)'; g.beginPath(); g.ellipse(0, 0, 13, 4.2, s1 * -.12, 0, 7); g.fill(); g.restore(); }
      }
      /* 콧방울 그늘 */
      for (const s1 of [-1, 1]) { g.fillStyle = 'rgba(70,28,18,.34)'; g.beginPath(); g.ellipse(X(s1 * .0085), Y(1.6365), 3.6, 2.2, s1 * .3, 0, 7); g.fill(); }
      /* 입 */
      { const y = Y(1.6045), w = [19, 23, 17, 21][L.mouth], dk1 = L.skin > 3 ? '#4A1F1A' : '#7C322C', lp = L.skin > 3 ? 'rgba(120,56,48,' : 'rgba(196,96,84,';
        if (md === 1) { g.fillStyle = '#6E2422'; g.beginPath(); g.moveTo(cx - w, y - 4); g.quadraticCurveTo(cx, y + 20, cx + w, y - 4); g.quadraticCurveTo(cx, y + 1, cx - w, y - 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - w * .86, y - 2); g.quadraticCurveTo(cx, y + 9, cx + w * .86, y - 2); g.quadraticCurveTo(cx, y + 1.5, cx - w * .86, y - 2); g.fill(); g.strokeStyle = dk1; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - w - 1, y - 5); g.quadraticCurveTo(cx, y + 1, cx + w + 1, y - 5); g.stroke(); }
        else { const c = md === 3 ? -5 : [3, 5, 1.6, 4][L.mouth], e = md === 3 ? 3 : -1.4; g.fillStyle = lp + '.55)'; g.beginPath(); g.moveTo(cx - w * .86, y); g.quadraticCurveTo(cx - w * .34, y - 6.4, cx, y - 3.4); g.quadraticCurveTo(cx + w * .34, y - 6.4, cx + w * .86, y); g.quadraticCurveTo(cx, y + 13 + c * .5, cx - w * .86, y); g.fill(); g.strokeStyle = dk1; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - w, y + e); g.quadraticCurveTo(cx, y + c, cx + w, y + e); g.stroke(); g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.ellipse(cx, y + 6, w * .34, 1.8, 0, 0, 7); g.fill(); } }
      /* 옆·뒷머리 그림 */
      g.fillStyle = L.hair; g.beginPath(); g.moveTo(X(.0932), 0); g.lineTo(X(.0932), Y(L.beard === 2 ? 1.62 : 1.668)); g.lineTo(-2, Y(1.655)); g.lineTo(-2, 0); g.closePath(); g.fill(); g.fillRect(-2, 0, 14, Y(1.665)); g.beginPath(); g.moveTo(X(-.0932), 0); g.lineTo(X(-.0932), Y(L.beard === 2 ? 1.62 : 1.668)); g.lineTo(W * .52, Y(1.655)); g.lineTo(W * .56, Y(1.60)); g.lineTo(W * .94, Y(1.60)); g.lineTo(W, Y(1.655)); g.lineTo(W, 0); g.closePath(); g.fill(); g.fillRect(0, 0, W, Y(1.775));
    });
    /* 모자 */
    reg('cap', (W, H) => { const c = s.role === 'bat' || s.role === 'cat' ? U.c : U.c; F(c, 0, 0, W, H); const helm = s.role === 'bat' || s.role === 'cat'; if (!helm) { g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const x = W * (i / 6 + 1 / 12); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, H * .92, W, H * .08); }
      if (!um) { const t = FC.TEAMS[s.team], l = s.team === 'DR' ? 'D' : s.team === 'NA' ? 'N' : t ? t.cap : ''; g.font = `92px ${NF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 10; const a = lum(U.c) > .6 ? U.w : '#FFFFFF'; g.strokeStyle = U.v === U.c ? dk(U.c, .35) : U.v; g.save(); g.translate(W * .25, H * .60); g.scale(.86, 1); g.strokeText(l, 0, 0); g.fillStyle = a; g.fillText(l, 0, 0); g.restore(); } });
    /* 단색 칸 */
    const bg = L.bg === 0 ? U.t : L.bg === 1 ? '#F4F4F2' : '#1E1F23', bt = s.role === 'bat', gl = L.glove, col = { belt: um ? '#111' : lum(U.p) > .5 && lum(U.t) < .5 ? U.t : '#1A1B1E', shoe: um ? '#141518' : L.bg === 1 ? '#F1F1EF' : lum(U.k) > .8 ? '#1c1c1f' : U.k, sole: L.bg === 1 ? '#D5D7DA' : '#ECEDEB', glove: gl, gtrim: dk(gl, .3), handL: bt ? bg : sk, handR: bt ? bg : sk, skin: sk, brim: U.v, under: dk(U.v, .35), helm: U.c, hair: L.hair, gear: U.t === '#FFFFFF' ? U.u : lum(U.c) > .7 ? U.u : U.c, gear2: dk(U.c, .28), metal: '#2B2E33', collar: um ? '#101114' : U.pin ? U.t : U.col || U.t };
    for (const k in SW) { const i = SW[k], a = AT.sw; F(col[k], a[0] + (i % 8) * 64, a[1] + (i >> 3) * 80, 64, 80); }
    return cv;
  };
  /* 옷 주름: 모든 선수가 함께 쓰는 요철 그림 */
  G3.folds = () => once('folds', () => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'), R = new FC.Rng(77); g.scale(.5, .5); g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024);
    const f = (x, y, l, w, a, k) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(l, w); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1), c = k > 0 ? '255,255,255' : '0,0,0', q = Math.abs(k); r.addColorStop(0, `rgba(${c},${q})`); r.addColorStop(.45, `rgba(${c},${q * .55})`); r.addColorStop(1, `rgba(${c},0)`); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); };
    const box = (k, fn) => { const a = AT[k]; g.save(); g.beginPath(); g.rect(a[0], a[1], a[2], a[3]); g.clip(); g.translate(a[0], a[1]); fn(a[2], a[3]); g.restore(); };
    box('jersey', (W, H) => { for (const c of [0, 512, 1024]) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) f(c + s * R.f(20, 150), R.f(170, 330), R.f(60, 120), R.f(8, 17), s * R.f(.35, 1.0), (i % 2 ? -1 : 1) * R.f(.22, .5)); for (let i = 0; i < 46; i++) f(R.f(0, W), R.f(H - 100, H - 8), R.f(26, 74), R.f(6, 12), 1.57 + R.f(-.6, .6), (i % 2 ? -1 : 1) * R.f(.25, .55)); for (let i = 0; i < 20; i++) f(R.f(0, W), R.f(100, 330), R.f(50, 130), R.f(12, 26), R.f(-1.2, 1.2), (i % 2 ? -1 : 1) * R.f(.10, .24)); });
    for (const k of ['slvL', 'slvR']) box(k, (W, H) => { for (let i = 0; i < 16; i++) f(R.f(0, W), R.f(20, H), R.f(30, 80), R.f(6, 12), R.f(-.7, .7), (i % 2 ? -1 : 1) * R.f(.18, .42)); });
    for (const k of ['legL', 'legR']) box(k, (W, H) => { for (let i = 0; i < 14; i++) f(R.f(0, W), R.f(0, 70), R.f(30, 70), R.f(6, 12), R.f(-.8, .8), (i % 2 ? -1 : 1) * R.f(.2, .45)); for (let i = 0; i < 18; i++) f(R.f(0, W), R.f(118, 176), R.f(24, 60), R.f(5, 10), R.f(-.5, .5), (i % 2 ? -1 : 1) * R.f(.22, .5)); for (let i = 0; i < 12; i++) f(R.f(0, W), R.f(60, 270), R.f(40, 90), R.f(10, 18), 1.57 + R.f(-.4, .4), (i % 2 ? -1 : 1) * R.f(.12, .3)); for (let i = 0; i < 12; i++) f(R.f(0, W), R.f(238, 284), R.f(20, 50), R.f(5, 9), R.f(-.4, .4), (i % 2 ? -1 : 1) * R.f(.2, .45)); });
    const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
  });
  G3.lum = lum; G3.dk = dk; G3.lt = lt;
})(typeof window !== 'undefined' ? window : globalThis);

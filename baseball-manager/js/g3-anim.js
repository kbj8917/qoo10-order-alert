/* 3D 선수 움직임: 자세(숫자 묶음) → 뼈 각도. 손발은 목표점에 맞춰 관절을 푼다(IK).
   선수 좌표: +Z 앞, +X 왼손 쪽, +Y 위. 우투·우타 기준으로 만들고 좌투·좌타는 좌우를 뒤집는다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3;
  if (!T || !G3) return;
  const { clamp, lerp } = FC, { J, BN } = G3, V3 = T.Vector3, Q4 = T.Quaternion;
  const PAR = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', uaL: 'chest', faL: 'uaL', hdL: 'faL', uaR: 'chest', faR: 'uaR', hdR: 'faR', thL: 'hips', shL: 'thL', ftL: 'shL', thR: 'hips', shR: 'thR', ftR: 'shR' };

  /* ---------- 자세 채널 ----------
     hip 골반 위치, pel 골반 각도(숙임·돌림·기울임), spn 허리·가슴 각도, hed 머리
     fl/fr 발목 위치+발 방향+발끝 숙임, kn 무릎 벌림, hl/hr 손(어깨 기준, 가슴 좌표), el/er 팔꿈치 방향
     wl/wr 손목, al/ar 손(선수 좌표)과 그 비중 aw, bg/bd 방망이 쥔 곳과 방향, bw 방망이를 쥔 손 비중 */
  const CH = {}; let N = 0;
  for (const [k, n] of [['hip', 3], ['pel', 3], ['spn', 3], ['hed', 3], ['fl', 5], ['fr', 5], ['kn', 2], ['hl', 3], ['hr', 3], ['el', 3], ['er', 3], ['wl', 3], ['wr', 3], ['al', 3], ['ar', 3], ['aw', 2], ['bg', 3], ['bd', 3], ['bw', 2]]) { CH[k] = [N, n]; N += n; }
  const BASE = new Float32Array(N);
  const put = (a, o) => { for (const k in o) { const c = CH[k], v = o[k]; for (let j = 0; j < v.length; j++) if (v[j] != null) a[c[0] + j] = v[j]; } return a; };
  put(BASE, { hip: [0, .965, 0], fl: [.115, .092, 0, .16, 0], fr: [-.115, .092, 0, -.16, 0], hl: [.045, -.505, .045], hr: [-.045, -.505, .045], el: [.35, 0, -1], er: [-.35, 0, -1], bd: [0, 1, 0], bg: [-.2, 1.2, .2] });
  const P = (base, o) => put(base.slice(), o);
  /* 좌우 뒤집기 */
  const SWP = [['fl', 'fr'], ['hl', 'hr'], ['el', 'er'], ['wl', 'wr'], ['al', 'ar']], NEGX = ['hip', 'fl', 'fr', 'hl', 'hr', 'el', 'er', 'al', 'ar', 'bg', 'bd'], ROT = ['pel', 'spn', 'hed', 'wl', 'wr'];
  const mirror = a => { const o = a.slice(); for (const [x, y] of SWP) { const [i, n] = CH[x], j = CH[y][0]; for (let k = 0; k < n; k++) { o[i + k] = a[j + k]; o[j + k] = a[i + k]; } } for (const k of ['kn', 'aw', 'bw']) { const i = CH[k][0]; o[i] = a[i + 1]; o[i + 1] = a[i]; } for (const k of NEGX) o[CH[k][0]] *= -1; for (const k of ROT) { o[CH[k][0] + 1] *= -1; o[CH[k][0] + 2] *= -1; } for (const k of ['fl', 'fr']) o[CH[k][0] + 3] *= -1; return o; };

  /* ---------- 키프레임 ---------- 채널마다 넘치지 않는 3차 보간 */
  const clip = (keys, o = {}) => {
    const n = keys.length, t = keys.map(k => k[0]), p = keys.map(k => k[1]), m = keys.map(() => new Float32Array(N));
    for (let c = 0; c < N; c++) for (let i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) { m[i][c] = 0; continue; }
      const a = (p[i][c] - p[i - 1][c]) / (t[i] - t[i - 1]), b = (p[i + 1][c] - p[i][c]) / (t[i + 1] - t[i]); m[i][c] = a * b <= 0 ? 0 : 2 * a * b / (a + b) * 1.12;
    }
    return Object.assign({ t, p, m, d: t[n - 1] }, o);
  };
  const evalClip = (c, t, out) => {
    const T0 = c.t, n = T0.length; if (t <= T0[0]) { out.set(c.p[0]); return; } if (t >= T0[n - 1]) { out.set(c.p[n - 1]); return; }
    let i = 0; while (t > T0[i + 1]) i++; const h = T0[i + 1] - T0[i], u = (t - T0[i]) / h, u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * h, d = -2 * u3 + 3 * u2, e = (u3 - u2) * h, A = c.p[i], B = c.p[i + 1], C = c.m[i], D = c.m[i + 1];
    for (let k = 0; k < N; k++) out[k] = a * A[k] + b * C[k] + d * B[k] + e * D[k];
  };
  const mirClip = c => c._m || (c._m = Object.assign({}, c, { p: c.p.map(mirror), m: c.m.map(mirror) }));

  /* ---------- 자세 모음 ---------- */
  const S = G3.POSES = {};
  S.stand = BASE;
  S.hipsHand = P(BASE, { hip: [.02, .962, 0], pel: [0, 0, .03], spn: [.02, 0, -.05], fl: [.16, .092, .03, .3, 0], fr: [-.13, .092, -.02, -.25, 0], hl: [.16, -.36, -.03], el: [1, .1, -.7], hr: [-.16, -.36, -.03], er: [-1, .1, -.7], wl: [0, 0, .5], wr: [0, 0, -.5] });
  S.ready = P(BASE, { hip: [0, .70, -.17], pel: [.55, 0, 0], spn: [.34, 0, 0], hed: [-.72, 0, 0], fl: [.38, .092, .04, .35, 0], fr: [-.38, .092, -.02, -.35, 0], kn: [.1, .1], al: [.17, .50, .33], ar: [-.17, .50, .33], aw: [1, 1], el: [1, .2, -.6], er: [-1, .2, -.6] });
  S.knees = P(BASE, { hip: [0, .80, -.20], pel: [.52, 0, 0], spn: [.20, 0, 0], hed: [-.55, 0, 0], fl: [.27, .092, .03, .25, 0], fr: [-.27, .092, -.01, -.25, 0], al: [.215, .58, .16], ar: [-.215, .58, .16], aw: [1, 1], el: [1, .15, -.5], er: [-1, .15, -.5], wl: [.5, 0, 0], wr: [.5, 0, 0] });
  S.outfield = P(S.knees, { hip: [0, .84, -.15], pel: [.40, 0, 0], spn: [.20, 0, 0], hed: [-.45, 0, 0], al: [.20, .66, .22], ar: [-.20, .66, .22] });

  /* 타격 자세: 우타자. 투수는 +X 쪽에 있다 */
  const ST = P(BASE, { hip: [-.03, .885, -.035], pel: [.16, -.05, 0], spn: [.24, -.16, 0], hed: [-.10, 1.42, 0], fl: [.29, .092, .03, .18, 0], fr: [-.29, .092, 0, -.10, 0], kn: [.10, .10], bg: [-.235, 1.335, .165], bd: [-.24, .86, -.44], bw: [1, 1], el: [.55, -.75, .30], er: [-.80, -.35, -.35] });
  S.stance = [ST,
    P(ST, { hip: [-.02, .855, -.05], fl: [.36, .092, -.03, .35, 0], fr: [-.36, .092, .02, -.05, 0], pel: [.18, .10, 0], bg: [-.22, 1.27, .16], bd: [-.42, .72, -.55] }),
    P(ST, { hip: [-.04, .915, -.02], fl: [.20, .092, .05, .15, .25], fr: [-.24, .092, 0, -.1, 0], bg: [-.25, 1.43, .13], bd: [-.05, .95, -.30], er: [-1, .05, -.35] }),
    P(ST, { hip: [-.05, .90, -.03], fl: [.27, .092, .09, .05, 0], pel: [.14, -.20, 0], spn: [.22, -.22, 0], bg: [-.20, 1.30, .19], bd: [-.50, .82, -.28] })];
  S.load = P(ST, { hip: [-.10, .885, -.03], pel: [.16, -.30, .02], spn: [.24, -.34, 0], hed: [-.08, 1.62, 0], fl: [.27, .20, .04, .02, .35], bg: [-.36, 1.345, .115], bd: [-.13, .92, -.36] });
  S.kick = P(S.load, { hip: [-.12, .90, -.03], pel: [.14, -.42, .03], fl: [.12, .46, .13, -.15, .55] });
  S.toe = P(S.load, { hip: [-.02, .86, -.03], pel: [.16, -.16, 0], spn: [.25, -.46, 0], fl: [.40, .098, .03, .30, .05], bg: [-.385, 1.33, .10], bd: [-.16, .90, -.40] });
  const swingKeys = o => {
    const k = [[0, S.toe],
      [.045, P(S.toe, { hip: [.02, .845, -.01], pel: [.14, .38, 0], spn: [.26, -.44, .05], hed: [.05, 1.06, 0], fl: [.40, .092, .03, .55, 0], fr: [-.28, .10, -.01, .15, .25], bg: [-.245, 1.215, .235], bd: [-.80, .50, -.34], er: [-.45, -.9, -.1], el: [.45, -.75, .45] })],
      [.085, P(S.toe, { hip: [.05, .84, 0], pel: [.10, .86, 0], spn: [.28, -.28, .10], hed: [.18, .52, -.04], fl: [.40, .092, .03, .75, 0], fr: [-.26, .125, -.02, .60, .60], bg: [-.05, 1.055, .33], bd: [-.90, .06, .42], er: [-.35, -.95, 0], el: [.40, -.80, .4] })],
      [.120, P(S.toe, { hip: [.07, .85, 0], pel: [.06, 1.08, 0], spn: [.28, -.08, .13], hed: [.22, .20, -.05], fl: [.40, .092, .03, .85, 0], fr: [-.25, .14, -.03, .85, .85], bg: [.12, .985, .375], bd: [.02, -.13, .99], er: [-.3, -.95, .1], el: [.55, -.80, .1] })],
      [.160, P(S.toe, { hip: [.075, .86, 0], pel: [.04, 1.20, 0], spn: [.25, .16, .10], hed: [.18, .06, -.03], fl: [.40, .092, .03, .95, -.1], fr: [-.24, .15, -.03, .95, .95], bg: [.33, 1.045, .30], bd: [.93, .02, .35], er: [.1, -1, .2], el: [.5, -.8, -.4] })],
      [.215, P(S.toe, { hip: [.075, .87, 0], pel: [.02, 1.30, 0], spn: [.18, .40, .04], hed: [.10, -.10, 0], fl: [.40, .092, .03, 1.0, -.15], fr: [-.22, .15, -.02, 1.05, 1.0], bg: [.395, 1.22, .075], bd: [.58, .28, -.76], er: [.6, -.8, .3], el: [.35, -.65, -.75] })],
      [.300, P(S.toe, { hip: [.07, .885, 0], pel: [0, 1.36, 0], spn: [.08, .58, 0], hed: [.02, -.25, 0], fl: [.40, .092, .03, 1.0, -.15], fr: [-.21, .145, -.01, 1.1, 1.0], bg: [.30, 1.40, -.115], bd: [-.45, .38, -.81], er: [.8, -.5, .5], el: [.2, -.5, -1] })],
      [.420, P(S.toe, { hip: [.06, .90, 0], pel: [0, 1.38, 0], spn: [0, .66, -.02], hed: [-.06, -.35, 0], fl: [.40, .092, .03, 1.0, -.1], fr: [-.21, .14, -.01, 1.1, .95], bg: [.215, 1.475, -.125], bd: [-.86, -.02, -.50], er: [.8, -.4, .6], el: [.2, -.4, -1] })],
      [.75, P(S.toe, { hip: [.05, .91, 0], pel: [0, 1.34, 0], spn: [0, .60, -.02], hed: [-.08, -.30, 0], fl: [.40, .092, .03, 1.0, 0], fr: [-.21, .135, -.01, 1.1, .85], bg: [.21, 1.47, -.12], bd: [-.88, -.12, -.46], er: [.8, -.4, .6], el: [.2, -.4, -1] })]];
    return o ? k.map(([t, p], i) => [t, P(p, o(i, p) || {})]) : k;
  };
  S.swingC = .120; /* 맞는 순간 */
  const C = G3.CLIPS = {};
  C.swing = clip(swingKeys(), { hit: S.swingC });
  /* 크게: 한 손으로 놓으며 마무리, 짧게: 몸통 회전을 줄인다 */
  C.swingP = clip(swingKeys((i, p) => i >= 5 ? { spn: [i === 5 ? .10 : -.06, p[CH.spn[0] + 1] + .16, -.06], bw: [1, i === 5 ? .9 : i === 6 ? .15 : 0], hr: [.10, -.42, .16], bg: i === 6 ? [.42, 1.42, -.10] : i > 6 ? [.40, 1.40, -.16] : [null], bd: i > 6 ? [-.60, .10, -.80] : [null] } : {}), { hit: S.swingC });
  C.swingS = clip(swingKeys((i, p) => i >= 5 ? { pel: [.04, 1.18, 0], spn: [.14, p[CH.spn[0] + 1] * .72, 0], bg: [null, p[CH.bg[0] + 1] - .06, null] } : {}), { hit: S.swingC });
  C.load = clip([[0, ST], [.28, S.load], [.46, S.toe]]);
  C.loadK = clip([[0, ST], [.26, S.kick], [.46, S.toe]]);
  C.take = clip([[0, S.toe], [.25, P(S.toe, { hip: [.0, .875, -.03], spn: [.22, -.36, 0], hed: [.12, 1.05, 0], bg: [-.33, 1.31, .12] })], [.9, P(ST, { hip: [0, .89, -.03], hed: [.05, .95, 0] })], [1.4, ST]]);
  S.bunt = P(ST, { hip: [.02, .80, -.05], pel: [.22, .85, 0], spn: [.24, .10, 0], hed: [-.18, .55, 0], fl: [.30, .092, -.02, 1.2, 0], fr: [-.24, .092, .06, .9, .2], bg: [.12, 1.06, .33], bd: [.18, .16, .97], el: [.6, -.7, -.3], er: [-.6, -.6, -.2] });
  C.bunt = clip([[0, ST], [.32, S.bunt]]);
  /* 방망이를 놓고 뛰기 직전 */
  S.drop = P(BASE, { hip: [.10, .86, .05], pel: [.14, 1.45, 0], spn: [.20, .10, 0], hed: [-.15, 0, 0], fl: [.44, .092, .02, 1.3, 0], fr: [-.02, .20, -.02, 1.45, .6], bg: [.05, .80, -.35], bd: [-.6, -.35, -.72], bw: [.35, 0], hl: [.14, -.44, -.18], hr: [.02, -.34, .26] });
  /* 홈런을 바라보며 천천히 걸어 나가기 */
  S.admire = P(BASE, { hip: [.10, .945, .02], pel: [0, 1.05, 0], spn: [-.06, .10, 0], hed: [-.28, .10, 0], fl: [.34, .092, .05, 1.1, 0], fr: [-.10, .092, -.05, .8, .15], bg: [.42, 1.02, .16], bd: [.45, .60, .66], bw: [1, 0], hr: [-.08, -.49, .04] });
  S.flip = P(S.admire, { hip: [.13, .95, .02], bg: [.52, 1.42, .10], bd: [.3, .90, -.3], hed: [-.34, .05, 0] });

  /* 투구: 우투수, 홈은 +Z. 팔 각도 ang 0 오버핸드, 1 사이드암, 2 언더핸드 */
  const PS = P(BASE, { hip: [0, .955, 0], pel: [0, -1.30, 0], spn: [.05, 0, 0], hed: [.02, 1.22, 0], fr: [0, .092, -.02, -1.5, 0], fl: [.03, .092, .27, -1.35, 0], al: [-.20, 1.16, .16], ar: [-.21, 1.17, .09], aw: [1, 1], el: [.3, -1, .35], er: [-.3, -1, -.35] });
  S.set = PS;
  S.sign = P(BASE, { hip: [0, .90, .0], pel: [.34, -.72, 0], spn: [.20, .10, 0], hed: [-.38, .60, 0], fr: [0, .092, -.03, -1.3, 0], fl: [.12, .092, .30, -.35, 0], al: [.20, .74, .32], ar: [-.30, .92, -.14], aw: [1, 1], el: [.7, -.5, -.4], er: [-.6, 0, -.8] });
  const pitchKeys = a => {
    const u = a === 2, s = a === 1, lo = u ? 1 : s ? .5 : 0;
    const rel = u ? [-.70, .56, 1.50] : s ? [-.80, 1.14, 1.55] : [-.50, 1.70, 1.50], rl = u ? -.62 : s ? -.10 : .30;
    return [[0, PS],
      [.30, P(PS, { hip: [0, .955, -.01], pel: [0, -1.45, 0], fl: [-.03, .34, .24, -1.45, .3], al: [-.20, 1.24, .15], ar: [-.21, 1.25, .08] })],
      [.52, P(PS, { hip: [-.01, .945, -.03], pel: [-.03, -1.78, -.02], spn: [.12, -.06, 0], hed: [.02, 1.55, 0], fl: [-.24, .66, .20, -1.75, .45], fr: [0, .092, -.02, -1.55, 0], al: [-.21, 1.22, .12], ar: [-.22, 1.23, .05] })],
      [.72, P(PS, { hip: [-.01, .855, .22 - .04 * lo], pel: [.06, -1.66, .10], spn: [.14 + .16 * lo, -.12, .02], hed: [.02, 1.48, 0], fl: [-.02, .30, .62, -1.45, .25], fr: [0, .094, -.02, -1.5, 0], al: [-.10, 1.22, .62], ar: [-.20, .86, -.12], el: [.6, -.2, .2], er: [-.3, -.4, -.9] })],
      [.88, P(PS, { hip: [.0, .755, .68], pel: [.10, -1.28, .10], spn: [.10 + .22 * lo, -.40, .02], hed: [.04, 1.42, 0], fl: [.02, .13, 1.32, -.55, -.15], fr: [0, .11, -.02, -1.35, .35], al: [-.06, 1.32, 1.18], ar: u ? [-.20, 1.05, -.16] : s ? [-.28, 1.22, -.02] : [-.24, 1.34, .02], el: [.7, .3, .1], er: [-.5, .5, -.7] })],
      [.98, P(PS, { hip: [.03, .715, .93], pel: [.14, -.62, .02], spn: [.05 + .30 * lo, -.62, rl * .3], hed: [.05, 1.05, 0], fl: [.05, .092, 1.42, -.12, 0], fr: [0, .16, .02, -1.0, .8], al: [.18, 1.22, 1.30], ar: u ? [-.62, .72, .40] : s ? [-.62, 1.20, .42] : [-.46, 1.60, .50], el: [1, .2, -.2], er: u ? [-.6, .5, -.6] : [-1, -.1, -.3] })],
      [1.055, P(PS, { hip: [.05, .72, 1.03], pel: [.20, -.10, 0], spn: [.12 + .34 * lo, -.16, rl * .75], hed: [.02, .30, 0], fl: [.05, .092, 1.42, -.05, 0], fr: [-.03, .22, .20, -.7, 1.15], al: [.30, 1.06, 1.18], ar: u ? [-.74, .48, 1.02] : s ? [-.80, 1.16, 1.02] : [-.58, 1.62, .92], el: [1, -.1, -.5], er: u ? [-.7, .8, -.2] : [-1, .15, .15] })],
      [1.105, P(PS, { hip: [.06, .735, 1.09], pel: [.28, .16, 0], spn: [.26 + .26 * lo, .16, rl], hed: [-.12, -.10, 0], fl: [.05, .092, 1.42, 0, 0], fr: [-.06, .28, .32, -.45, 1.3], al: [.30, 1.00, 1.10], ar: rel, el: [.9, -.3, -.6], er: u ? [-.5, 1, 0] : [-1, .1, .1] })],
      [1.165, P(PS, { hip: [.06, .76, 1.15], pel: [.42, .34, 0], spn: [.46 + .10 * lo, .36, rl * .6], hed: [-.38, -.35, 0], fl: [.05, .092, 1.42, .05, 0], fr: [-.12, .38, .48, -.2, 1.35], al: [.30, 1.02, 1.05], ar: u ? [-.20, .92, 1.88] : [-.10, 1.12, 1.86], el: [.8, -.4, -.7], er: [-1, .5, 0] })],
      [1.29, P(PS, { hip: [.05, .80, 1.24], pel: [.52, .52, 0], spn: [.56, .42, .10], hed: [-.62, -.50, 0], fl: [.05, .092, 1.42, .1, 0], fr: [-.26, .56, .78, 0, 1.1], al: [.34, 1.02, .98], ar: u ? [.22, 1.12, 1.66] : [.30, .74, 1.56], el: [.7, -.5, -.8], er: [-.8, .8, .3] })],
      [1.52, P(BASE, { hip: [-.03, .76, 1.36], pel: [.40, .20, 0], spn: [.42, .16, 0], hed: [-.62, -.22, 0], fl: [.08, .092, 1.42, .12, 0], fr: [-.38, .13, 1.40, -.15, .1], al: [.26, .82, 1.66], ar: [.02, .66, 1.72], aw: [1, 1], el: [.9, .1, -.5], er: [-.9, .3, -.3] })],
      [1.85, P(S.ready, { hip: [-.10, .74, 1.30], pel: [.48, 0, 0], fl: [.24, .092, 1.44, .3, 0], fr: [-.44, .092, 1.42, -.3, 0], al: [.10, .62, 1.72], ar: [-.32, .62, 1.72] })]];
  };
  C.pitch = [0, 1, 2].map(a => clip(pitchKeys(a), { rel: 1.105 }));
  /* 주자가 있을 때: 다리를 낮게 들고 빠르게 */
  C.quick = [0, 1, 2].map(a => { const k = pitchKeys(a), cut = .34; return clip([[0, PS], [.20, P(k[2][1], { fl: [.02, .34, .30, -1.5, .3], pel: [0, -1.5, 0], hip: [0, .92, .04] })], ...k.slice(3).map(([t, p]) => [t - cut, p])], { rel: 1.105 - cut }); });

  /* 포수: 미트 위치는 실행 중에 바꾼다 */
  S.catch = P(BASE, { hip: [0, .40, -.16], pel: [.30, 0, 0], spn: [.30, .06, 0], hed: [-.52, 0, 0], fl: [.30, .10, .04, .62, .12], fr: [-.30, .10, .0, -.62, .12], kn: [.35, .35], al: [.08, .62, .56], ar: [-.26, .30, -.06], aw: [1, 1], el: [.9, -.5, -.1], er: [-.8, .2, -.8] });
  S.catchUp = P(BASE, { hip: [0, .78, -.05], pel: [.26, 0, 0], spn: [.18, 0, 0], hed: [-.36, 0, 0], fl: [.26, .092, .12, .3, 0], fr: [-.26, .092, -.12, -.5, 0], al: [.06, 1.02, .44], ar: [-.06, 1.02, .36], aw: [1, 1] });
  S.ump = P(BASE, { hip: [0, .74, -.18], pel: [.46, 0, 0], spn: [.24, 0, 0], hed: [-.54, 0, 0], fl: [.27, .092, .18, .25, 0], fr: [-.27, .092, -.16, -.4, 0], al: [.21, .60, .28], ar: [-.21, .60, .04], aw: [1, 1], el: [1, .2, -.4], er: [-1, .2, -.4] });
  S.umpUp = P(BASE, { hip: [0, .95, 0], fl: [.15, .092, .02, .2, 0], fr: [-.15, .092, -.02, -.2, 0] });
  C.strike = clip([[0, S.ump], [.16, P(S.umpUp, { hip: [0, .90, -.03], ar: [-.30, 1.42, .30], aw: [0, 1], er: [-.8, -.6, 0] })], [.30, P(S.umpUp, { pel: [0, -.45, 0], ar: [-.72, 1.40, .10], aw: [0, 1], er: [-.6, -.8, -.2], hed: [0, -.4, 0] })], [.62, P(S.umpUp, { pel: [0, -.42, 0], ar: [-.70, 1.38, .10], aw: [0, 1], er: [-.6, -.8, -.2], hed: [0, -.35, 0] })], [1.05, S.umpUp]]);
  C.punch = clip([[0, S.ump], [.18, P(S.umpUp, { hip: [0, .88, .02], pel: [.05, .5, 0], ar: [.16, 1.36, .44], al: [.34, 1.06, .34], aw: [1, 1] })], [.42, P(S.umpUp, { hip: [0, .86, -.05], pel: [.10, -.85, 0], ar: [-.38, 1.22, -.22], al: [.30, 1.30, .36], aw: [1, 1], fl: [.24, .092, .22, .1, 0], fr: [-.22, .092, -.24, -.8, 0], hed: [.05, .2, 0] })], [.8, P(S.umpUp, { hip: [0, .87, -.05], pel: [.10, -.80, 0], ar: [-.38, 1.20, -.20], al: [.30, 1.26, .36], aw: [1, 1], fl: [.24, .092, .22, .1, 0], fr: [-.22, .092, -.24, -.8, 0] })], [1.3, S.umpUp]]);
  C.out = clip([[0, S.umpUp], [.18, P(S.umpUp, { ar: [-.30, 1.62, .12], aw: [0, 1], er: [-1, 0, -.2] })], [.34, P(S.umpUp, { hip: [0, .91, .03], pel: [.12, .1, 0], ar: [-.24, 1.32, .46], aw: [0, 1], er: [-.7, -.7, 0] })], [.8, P(S.umpUp, { ar: [-.24, 1.34, .42], aw: [0, 1], er: [-.7, -.7, 0] })], [1.2, S.umpUp]]);
  C.safe = clip([[0, S.umpUp], [.18, P(S.umpUp, { hip: [0, .84, 0], pel: [.2, 0, 0], ar: [.10, 1.20, .42], al: [-.10, 1.16, .42], aw: [1, 1] })], [.36, P(S.umpUp, { hip: [0, .82, 0], pel: [.22, 0, 0], fl: [.26, .092, .02, .2, 0], fr: [-.26, .092, -.02, -.2, 0], ar: [-.70, 1.12, .20], al: [.70, 1.12, .20], aw: [1, 1] })], [.85, P(S.umpUp, { hip: [0, .84, 0], pel: [.2, 0, 0], fl: [.26, .092, .02, .2, 0], fr: [-.26, .092, -.02, -.2, 0], ar: [-.70, 1.12, .20], al: [.70, 1.12, .20], aw: [1, 1] })], [1.25, S.umpUp]]);

  /* 수비: 글러브는 왼손(우투) */
  S.scoop = P(BASE, { hip: [0, .56, -.18], pel: [.72, .06, 0], spn: [.52, 0, 0], hed: [-.60, 0, 0], fl: [.40, .092, .12, .35, 0], fr: [-.36, .092, -.12, -.35, .1], kn: [.2, .2], al: [.07, .20, .50], ar: [-.08, .32, .46], aw: [1, 1], wl: [-.6, 0, 0], el: [.9, .3, -.4], er: [-.9, .3, -.4] });
  S.catchHi = P(BASE, { hip: [0, .94, 0], pel: [-.05, -.10, 0], spn: [-.10, 0, 0], hed: [-.62, 0, 0], fl: [.18, .092, .10, .1, 0], fr: [-.16, .092, -.14, -.3, .1], al: [.12, 1.86, .28], ar: [-.10, 1.72, .30], aw: [1, 1], el: [.8, -.3, .4], er: [-.8, -.4, .4] });
  S.catchCh = P(BASE, { hip: [0, .88, -.03], pel: [.12, 0, 0], spn: [.08, 0, 0], hed: [-.10, 0, 0], fl: [.24, .092, .14, .1, 0], fr: [-.22, .092, -.10, -.4, .1], al: [.06, 1.20, .46], ar: [-.10, 1.12, .40], aw: [1, 1] });
  S.stretch = P(BASE, { hip: [.03, .60, .28], pel: [.24, .10, 0], spn: [.16, .05, 0], hed: [-.28, 0, 0], fl: [.10, .092, .98, .05, -.05], fr: [-.10, .13, -.42, -.9, .75], al: [.10, 1.02, 1.02], ar: [-.30, .74, .10], aw: [1, 1], el: [.5, -.8, 0] });
  S.jump = P(S.catchHi, { hip: [0, 1.20, 0], fl: [.12, .40, -.06, .1, .7], fr: [-.12, .26, -.20, -.1, .8], al: [.12, 2.18, .20], ar: [-.30, 1.55, .14] });
  S.dive = P(BASE, { hip: [0, .30, 0], pel: [1.42, 0, 0], spn: [-.16, 0, 0], hed: [-.95, 0, 0], fl: [.12, .22, -.80, 0, 1.4], fr: [-.12, .30, -.86, 0, 1.4], al: [.12, .20, 1.10], ar: [-.28, .12, .76], aw: [1, 1] });
  /* 송구: 앞(+Z)으로 */
  const TH = [[0, P(S.catchCh, { al: [.02, 1.22, .22], ar: [-.02, 1.22, .20], pel: [.05, -.45, 0] })], [.16, P(BASE, { hip: [0, .90, 0], pel: [.02, -1.25, .04], spn: [.05, -.12, .02], hed: [0, 1.25, 0], fl: [.06, .22, .32, -.4, .1], fr: [-.02, .092, -.12, -1.3, 0], al: [.10, 1.30, .46], ar: [-.26, 1.22, -.42], aw: [1, 1], el: [.8, .2, 0], er: [-.4, .5, -.8] })], [.28, P(BASE, { hip: [.02, .85, .18], pel: [.08, -.75, 0], spn: [.05, -.40, .06], hed: [0, 1.05, 0], fl: [.10, .092, .62, -.05, 0], fr: [-.03, .10, -.12, -1.0, .3], al: [.20, 1.28, .60], ar: [-.44, 1.58, -.14], aw: [1, 1], el: [1, .1, 0], er: [-1, .1, -.3] })], [.37, P(BASE, { hip: [.03, .85, .32], pel: [.22, .05, 0], spn: [.22, .12, .22], hed: [-.1, 0, 0], fl: [.10, .092, .62, 0, 0], fr: [-.06, .18, -.06, -.5, .9], al: [.30, 1.02, .40], ar: [-.48, 1.70, .68], aw: [1, 1], el: [.9, -.2, -.5], er: [-1, .1, .1] })], [.50, P(BASE, { hip: [.02, .86, .40], pel: [.36, .35, 0], spn: [.40, .30, .10], hed: [-.4, -.3, 0], fl: [.10, .092, .62, 0, 0], fr: [-.18, .30, .22, -.2, 1.0], al: [.28, 1.02, .36], ar: [.12, .86, .92], aw: [1, 1], er: [-.8, .7, .2] })], [.85, P(BASE, { hip: [-.02, .92, .48], pel: [.12, .10, 0], fl: [.12, .092, .62, .1, 0], fr: [-.16, .092, .44, -.2, 0], al: [.26, .98, .72], ar: [-.20, .92, .74], aw: [1, 1] })]];
  C.throw = clip(TH, { rel: .37 });
  C.scoop = clip([[0, S.ready], [.20, S.scoop], [.34, S.scoop], [.55, TH[0][1]]]);
  C.catchHi = clip([[0, S.stand], [.25, S.catchHi], [.55, P(S.catchHi, { al: [.10, 1.72, .30] })], [.95, S.catchCh]]);
  C.jump = clip([[0, S.ready], [.18, S.jump], [.36, S.jump], [.60, P(S.ready, { al: [.12, 1.40, .30] })], [.95, S.catchCh]]);
  C.dive = clip([[0, P(BASE, { hip: [0, .72, 0], pel: [.7, 0, 0], fl: [.15, .092, .3, 0, 0], fr: [-.15, .2, -.4, 0, .8] })], [.22, S.dive], [.8, S.dive], [1.35, P(S.scoop, { al: [.10, .70, .34], ar: [-.16, .40, .30] })], [1.7, S.catchCh]]);

  /* 주루 */
  S.lead = P(S.ready, { hip: [0, .76, -.10], pel: [.40, 0, 0], spn: [.30, 0, 0], hed: [-.40, .95, 0], al: [.36, .74, .22], ar: [-.36, .74, .22] });
  C.slide = clip([[0, P(BASE, { hip: [0, .70, 0], pel: [-.10, 0, 0], spn: [.25, 0, 0], fl: [.12, .20, .45, 0, -.2], fr: [-.12, .30, -.30, 0, .8], hl: [.14, -.30, -.20], hr: [-.14, -.20, .30] })], [.20, P(BASE, { hip: [0, .20, 0], pel: [-1.05, .20, 0], spn: [.45, -.1, 0], hed: [.15, 0, 0], fl: [.10, .20, .80, .1, -.35], fr: [-.05, .13, .22, .9, .2], kn: [0, -.6], al: [.46, .52, -.30], ar: [-.42, .62, -.26], aw: [1, 1], el: [.5, 0, -1], er: [-.5, 0, -1] })], [.70, P(BASE, { hip: [0, .17, 0], pel: [-1.0, .20, 0], spn: [.50, -.1, 0], hed: [.20, 0, 0], fl: [.10, .17, .82, .1, -.35], fr: [-.05, .12, .24, .9, .2], kn: [0, -.6], al: [.44, .22, -.32], ar: [-.42, .60, -.20], aw: [1, 1], el: [.5, 0, -1], er: [-.5, 0, -1] })], [1.25, P(BASE, { hip: [0, .80, .35], pel: [.25, .1, 0], fl: [.14, .092, .55, .1, 0], fr: [-.12, .092, .20, -.2, .2] })], [1.6, P(BASE, { hip: [0, .965, .40], fl: [.115, .092, .42, .16, 0], fr: [-.115, .092, .38, -.16, 0] })]]);

  /* 기쁨과 아쉬움 */
  S.armsUp = P(BASE, { hip: [0, .955, 0], spn: [-.12, 0, 0], hed: [-.25, 0, 0], fl: [.17, .092, .03, .2, 0], fr: [-.17, .092, -.02, -.2, 0], al: [.42, 1.98, .06], ar: [-.42, 1.98, .06], aw: [1, 1], el: [1, 0, 0], er: [-1, 0, 0] });
  S.down = P(BASE, { hip: [0, .955, -.02], spn: [.18, 0, 0], hed: [.42, .1, 0], pel: [.03, 0, 0] });
  C.fist = clip([[0, BASE], [.18, P(BASE, { hip: [0, .86, -.04], pel: [.22, .25, 0], spn: [.2, .2, 0], ar: [-.20, 1.02, .34], aw: [0, 1], er: [-.6, -.8, -.3] })], [.36, P(BASE, { hip: [0, .90, 0], pel: [.05, -.12, 0], spn: [-.04, -.10, 0], hed: [-.12, 0, 0], fl: [.22, .092, .12, .2, 0], fr: [-.2, .092, -.1, -.3, 0], ar: [-.30, 1.36, .30], aw: [0, 1], er: [-.7, -.8, -.1] })], [.75, P(BASE, { hip: [0, .90, 0], fl: [.22, .092, .12, .2, 0], fr: [-.2, .092, -.1, -.3, 0], ar: [-.30, 1.34, .30], aw: [0, 1], er: [-.7, -.8, -.1], hed: [-.1, 0, 0] })], [1.2, BASE]]);
  C.joy = clip([[0, BASE], [.22, P(S.armsUp, { hip: [0, .80, -.05], al: [.30, 1.0, .20], ar: [-.30, 1.0, .20], hed: [0, 0, 0] })], [.46, P(S.armsUp, { hip: [0, 1.16, 0], fl: [.16, .34, -.10, .1, .7], fr: [-.16, .28, -.16, -.1, .8] })], [.72, P(S.armsUp, { hip: [0, .84, -.04] })], [1.0, S.armsUp], [1.6, S.armsUp], [2.1, BASE]]);

  /* 카드용 정지 자세 */
  S.cardBat = P(BASE, { hip: [.02, .955, 0], pel: [0, -.30, .03], spn: [-.02, .08, -.02], hed: [.02, .20, 0], fl: [.20, .092, .06, .25, 0], fr: [-.16, .092, -.06, -.45, 0], bg: [-.20, 1.19, .245], bd: [-.30, .80, -.52], bw: [0, 1], er: [-.75, -.9, 0], hl: [.13, -.38, .02], el: [1, -.1, -.7], wl: [0, 0, .4] });
  S.cardPit = P(BASE, { hip: [0, .955, 0], pel: [0, .34, -.02], spn: [0, -.06, .02], hed: [.02, -.26, 0], fl: [.18, .092, .02, .5, 0], fr: [-.16, .092, 0, -.1, 0], al: [.07, 1.17, .30], ar: [-.03, 1.15, .27], aw: [1, 1], el: [.9, -.55, .1], er: [-.9, -.55, .1] });
  S.cardArm = P(BASE, { hip: [.02, .958, 0], pel: [0, .12, .03], spn: [-.03, 0, -.03], hed: [0, -.12, 0], fl: [.19, .092, .04, .3, 0], fr: [-.17, .092, -.02, -.25, 0], al: [-.115, 1.235, .225], ar: [.12, 1.20, .245], aw: [1, 1], el: [.9, -.45, .25], er: [-.9, -.45, .25], wl: [0, .3, 1.2], wr: [0, -.3, -1.2] });

  /* ---------- 달리기: 속도에 따라 보폭이 달라진다 ---------- */
  const LEG = [[0, .34, .100, -.12], [.14, .00, .092, .02], [.30, -.46, .185, .75], [.45, -.60, .47, 1.25], [.62, -.18, .53, 1.0], [.80, .36, .42, .15], [.92, .50, .22, -.22]];
  const leg = (f, i) => { f -= Math.floor(f); const n = LEG.length; let a = 0; while (a < n - 1 && f >= LEG[a + 1][0]) a++; const g = k => LEG[(k + n) % n], A = g(a), B = g(a + 1), Z = g(a - 1), Y = g(a + 2), t0 = A[0], t1 = a === n - 1 ? 1 : B[0], u = (f - t0) / (t1 - t0), m0 = (B[i] - Z[i]) * .42, m1 = (Y[i] - A[i]) * .42, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * B[i] + (u3 - u2) * m1; };
  const runPose = (out, ph, v, o = {}) => {
    const k = clamp(v / 8, .12, 1.05), am = lerp(.34, 1, k), hi = lerp(.30, 1, k * k); out.set(BASE);
    const s = Math.sin(ph * 6.2832), c2 = Math.cos(ph * 12.566), bob = lerp(.012, .035, k);
    const put1 = (key, f, sd) => { const i = CH[key][0]; out[i] = sd * lerp(.10, .075, k); out[i + 1] = lerp(.092, leg(f, 2), hi) + .0; out[i + 2] = leg(f, 1) * am; out[i + 3] = sd * .05; out[i + 4] = leg(f, 3) * lerp(.55, 1, k); };
    put1('fl', ph, 1); put1('fr', ph + .5, -1);
    const h = CH.hip[0]; out[h + 1] = lerp(.945, .905, k) - c2 * bob; out[h + 2] = 0; const L = CH.pel[0]; out[L] = lerp(.04, .16, k); out[L + 1] = s * .16 * am; out[L + 2] = -Math.cos(ph * 6.2832) * .04;
    const q = CH.spn[0]; out[q] = lerp(.04, .22, k); out[q + 1] = -s * .34 * am; out[q + 2] = Math.cos(ph * 6.2832) * .03; const d = CH.hed[0]; out[d] = -lerp(.04, .28, k); out[d + 1] = s * .16 * am;
    const arm = (key, w, sd, e) => { const i = CH[key][0]; out[i] = sd * lerp(.03, -.035, clamp(w * .5 + .5, 0, 1)); out[i + 1] = lerp(-.47, w > 0 ? lerp(-.30, -.11, w) : lerp(-.30, -.27, -w), clamp(k * 1.5, .1, 1)); out[i + 2] = w > 0 ? lerp(.10, .37, w) * am : lerp(.10, -.27, -w) * am; const j = CH[e][0]; out[j] = sd * .35; out[j + 1] = -.2; out[j + 2] = -1; };
    arm('hl', -Math.cos(ph * 6.2832 - .25), 1, 'el'); arm('hr', Math.cos(ph * 6.2832 - .25), -1, 'er');
    if (o.arm) { const i = CH.ar[0]; out[i] = -.30; out[i + 1] = 1.98; out[i + 2] = .12; out[CH.aw[0] + 1] = o.arm; }
    return out;
  };

  /* ---------- 재질 ---------- */
  const glsl = (s, a, b) => s.replace(a, b);
  G3.U = { rim: { value: .22 }, rimC: { value: new T.Color('#dfe9ff') } };
  G3.mat = (map, o = {}) => {
    const m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: .84, metalness: 0, transparent: !!o.fade, side: o.dbl ? T.DoubleSide : T.FrontSide }); if (!o.flat) { m.bumpMap = G3.folds(); m.bumpScale = 3.2; } m.userData.fat = { value: o.fat || 0 };
    m.onBeforeCompile = s => {
      s.uniforms.uFat = m.userData.fat; s.uniforms.uRim = G3.U.rim; s.uniforms.uRimC = G3.U.rimC;
      s.vertexShader = glsl(glsl(glsl(s.vertexShader, '#include <common>', '#include <common>\nattribute vec2 mx; uniform float uFat; varying float vGl;'), '#include <begin_vertex>', '#include <begin_vertex>\nvGl = mx.x; transformed += normal * uFat * mx.y;'), '#include <uv_vertex>', '#include <uv_vertex>');
      s.fragmentShader = glsl(glsl(glsl(s.fragmentShader, '#include <common>', '#include <common>\nvarying float vGl; uniform float uRim; uniform vec3 uRimC;'), '#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .24, vGl);'), '#include <opaque_fragment>', 'float rimF = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.2); outgoingLight += uRimC * rimF * uRim * (.35 + .65 * saturate(normal.y * .5 + .5)) * (.35 + diffuseColor.rgb);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'g3body' + (o.flat ? 0 : 1); return m;
  };

  /* ---------- 선수 하나 ---------- */
  const _e = new T.Euler(), qe = (q, x, y, z) => q.setFromEuler(_e.set(x, y, z, 'YXZ'));
  const t1 = new V3(), t2 = new V3(), t3 = new V3(), t4 = new V3(), X = new V3(), Y = new V3(), Z = new V3(), gp = new V3(), sv = new V3(), M = new T.Matrix4(), qa = new Q4(), qb = new Q4();
  const rel = {}; for (const k of BN) { const p = PAR[k]; rel[k] = new V3(...J[k]); if (p) rel[k].sub(new V3(...J[p])); }
  const LA = [G3.LEN.ua, G3.LEN.fa], LL = [G3.LEN.th, G3.LEN.sh];

  class Actor {
    /* s: {id,n,no,team,home,role,look,bt,th} role: bat fld pit cat ump */
    constructor(s, o = {}) {
      this.s = s; this.root = new T.Group(); this.w = {}; this.q = {}; this.b = {}; const bones = [];
      for (const k of BN) { const b = new T.Bone(); b.name = k; b.position.copy(rel[k]); this.b[k] = b; bones.push(b); if (PAR[k]) this.b[PAR[k]].add(b); this.q[k] = new Q4(); this.w[k] = new V3(); }
      this.look = s.look || (s.look = G3.look(s)); const cv = G3.paint(s, o.tex || 512), tx = this.tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = o.aniso || 4; tx.generateMipmaps = true; tx.minFilter = T.LinearMipmapLinearFilter;
      const fat = (this.look.g - 1) * .11, mt = this.mt = G3.mat(tx, { fat });
      const inv = BN.map(k => new T.Matrix4().makeTranslation(-J[k][0], -J[k][1], -J[k][2])), sk = this.sk = new T.Skeleton(bones, inv);
      const body = this.body = new T.SkinnedMesh(G3.geo.body(), mt); body.bindMode = 'attached'; body.add(this.b.hips); body.bind(sk, new T.Matrix4()); body.frustumCulled = false; body.castShadow = true; body.receiveShadow = true; this.root.add(body);
      const add = (g, b) => { const m = new T.Mesh(g, mt); m.castShadow = true; m.frustumCulled = false; this.b[b].add(m); return m; };
      const r = s.role, lh = r === 'bat' ? s.bt === 'L' : s.th === 'L'; this.mir = lh; this.gh = s.th === 'L' ? 'R' : 'L';
      this.hat = add(r === 'bat' ? (s.bt === 'L' ? G3.geo.helmR() : G3.geo.helmL()) : r === 'cat' || r === 'ump' ? G3.geo.mask() : G3.geo.cap(), 'head');
      if (r === 'cat' || (r === 'ump' && s.gear)) { const m = this.gear = new T.SkinnedMesh(G3.geo.gear(), mt); m.bind(sk, new T.Matrix4()); m.frustumCulled = false; m.castShadow = true; this.root.add(m); }
      if (r === 'fld' || r === 'pit' || r === 'cat') this.glv = add(G3.geo.glove(this.gh === 'L' ? 1 : -1, r === 'cat'), 'hd' + this.gh);
      if (r === 'bat') this.bat = this.mkBat();
      this.sc = this.look.h; this.root.scale.setScalar(this.sc); this.b.head.scale.set(1.06 * (this.look.hw || 1), 1.05 * (this.look.hh || 1), 1.05);
      this.cur = new Float32Array(N); this.tmp = new Float32Array(N); this.snap = new Float32Array(N); this.cur.set(BASE); this.fade = 0; this.fd = 0; this.t = Math.random() * 9; this.ph = Math.random(); this.v = 0; this.mode = null; this.lkW = 0; this.lkT = 0; this.lk = new V3(); this.off = {}; this.ev = []; this.solve(this.cur);
    }
    mkBat() { const m = new T.Mesh(G3.geo.bat(), G3.batMat(this.look.bat)); m.castShadow = true; m.frustumCulled = false; this.root.add(m); return m; }
    at(x, y, ry) { this.root.position.set(x, 0, -y); if (ry != null) this.root.rotation.y = ry; return this; }
    get x() { return this.root.position.x; } get y() { return -this.root.position.z; }
    dispose() { this.tx.dispose(); this.mt.dispose(); this.sk.dispose(); if (this.root.parent) this.root.parent.remove(this.root); }

    /* 정지 자세(반복): fn(t, out) 또는 자세 */
    pose(p, fade = .25, o = {}) { this._snap(fade); const m = this.mir && !o.raw; this.mode = { k: 'pose', f: typeof p === 'function' ? p : null, p: typeof p === 'function' ? null : m ? mirror(p) : p, br: o.br == null ? 1 : o.br, wag: o.wag || 0, m }; return this; }
    play(c, o = {}) { this._snap(o.fade == null ? .12 : o.fade); this.mode = { k: 'clip', c: this.mir && !o.raw ? mirClip(c) : c, t: o.t || 0, sp: o.sp || 1, ev: (o.on || []).slice().sort((a, b) => a[0] - b[0]), end: o.end, loop: o.loop }; return this; }
    /* v: 초속(m). 실제 이동은 바깥에서 한다 */
    run(v, fade = .18, o = {}) { if (!this.mode || this.mode.k !== 'run') { this._snap(fade); this.mode = { k: 'run' }; } this.v = v; this.mode.o = o; return this; }
    _snap(f) { if (f > 0) { this.snap.set(this.cur); this.fade = this.fd = f; } else this.fade = 0; }
    lookAt(x, y, z, w = 1) { this.lk.set(x, z, -y); this.lkW = w; }

    tick(dt) {
      this.t += dt; const m = this.mode, c = this.cur; if (m) {
        if (m.k === 'run') { const step = lerp(.95, 2.05, clamp(this.v / 8, 0, 1)) * 2; this.ph += this.v * dt / step; runPose(c, this.ph, this.v, m.o || {}); }
        else if (m.k === 'clip') { m.t += dt * m.sp; while (m.ev.length && m.t >= m.ev[0][0]) m.ev.shift()[1](this); evalClip(m.c, m.t, c); if (m.t >= m.c.d) { if (m.loop) m.t -= m.c.d; else if (m.end) { const e = m.end; m.end = null; e(this); } } }
        else { if (m.f) { m.f(this.t, c); } else c.set(m.p); if (m.br) this.breathe(c, m.br, m.wag); }
      }
      if (this.mod) this.mod(c, dt);
      if (this.fade > 0) { this.fade = Math.max(0, this.fade - dt); const u = 1 - this.fade / this.fd, w = u * u * (3 - 2 * u); for (let i = 0; i < N; i++) this.tmp[i] = lerp(this.snap[i], c[i], w); this.cur.set(this.tmp); }
      this.lkC = lerp(this.lkC || 0, this.lkW, 1 - Math.exp(-dt * 8)); this.solve(this.cur);
    }
    breathe(c, k, wag) { const s = Math.sin(this.t * 1.9), a = CH.hip[0]; c[a + 1] += s * .0045 * k; c[a] += Math.sin(this.t * .7) * .006 * k; c[CH.spn[0]] += s * .012 * k; c[CH.hed[0]] -= s * .008 * k; c[CH.al[0] + 1] += s * .006 * k; c[CH.ar[0] + 1] += s * .006 * k; if (wag) { const w = Math.sin(this.t * 4.6) * .5 + Math.sin(this.t * 2.9 + 1) * .5, i = CH.bd[0], j = CH.bg[0]; c[i] += w * .10 * wag; c[i + 2] += Math.cos(this.t * 4.6) * .08 * wag; c[j + 1] += w * .012 * wag; c[j] += Math.sin(this.t * 2.3) * .010 * wag; } }

    /* ---------- 자세 → 뼈 ---------- */
    solve(p) {
      const w = this.w, q = this.q, b = this.b, G = k => CH[k][0];
      let i = G('hip'); w.hips.set(p[i], p[i + 1], p[i + 2]); i = G('pel'); qe(q.hips, p[i], p[i + 1], p[i + 2]);
      i = G('spn'); const fk = k => { const a = PAR[k]; w[k].copy(rel[k]).applyQuaternion(q[a]).add(w[a]); };
      fk('spine'); qe(qa, p[i] * .45, p[i + 1] * .42, p[i + 2] * .45); q.spine.copy(q.hips).multiply(qa); fk('chest'); qe(qa, p[i] * .55, p[i + 1] * .58, p[i + 2] * .55); q.chest.copy(q.spine).multiply(qa);
      /* 머리: 시선 목표가 있으면 섞는다 */
      i = G('hed'); let hx = p[i], hy = p[i + 1]; const hz = p[i + 2]; fk('neck');
      if (this.lkC > .01) { t1.copy(this.lk); this.root.worldToLocal(t1); t1.sub(w.neck); t1.y -= .1; qa.copy(q.chest).invert(); t1.applyQuaternion(qa); const yw = clamp(Math.atan2(t1.x, t1.z), -1.35, 1.35), pt = clamp(-Math.atan2(t1.y, Math.hypot(t1.x, t1.z)), -1.0, .8); hx = lerp(hx, pt, this.lkC); hy = lerp(hy, yw, this.lkC); }
      qe(qa, hx * .4, hy * .42, hz * .4); q.neck.copy(q.chest).multiply(qa); fk('head'); qe(qa, hx * .6, hy * .58, hz * .6); q.head.copy(q.neck).multiply(qa);
      /* 다리 */
      for (const L of ['L', 'R']) { const f = G('f' + L.toLowerCase()), th = 'th' + L, sh = 'sh' + L, ft = 'ft' + L, sd = L === 'L' ? 1 : -1; fk(th); t1.set(p[f], p[f + 1], p[f + 2]); const ya = p[f + 3] * .62 + p[G('pel') + 1] * .38 + sd * p[G('kn') + (L === 'L' ? 0 : 1)]; t2.set(Math.sin(ya), .10, Math.cos(ya)); this.ik(th, sh, ft, t1, t2, LL, false); qe(q[ft], p[f + 4], p[f + 3], 0); }
      /* 팔 */
      const bw0 = p[G('bw')], bw1 = p[G('bw') + 1], bat = this.bat && !this.batFree && Math.max(bw0, bw1) > .02; if (this.bat && !this.batFree) this.bat.visible = !!bat; let gx, gy, gz;
      if (bat) { i = G('bd'); Z.set(p[i], p[i + 1], p[i + 2]).normalize(); this.bdir = (this.bdir || new V3()).copy(Z); i = G('bg'); this.bpos = (this.bpos || new V3()).set(p[i], p[i + 1], p[i + 2]);
        /* 두 손이 닿지 않으면 방망이를 몸 쪽으로 당긴다 */
        for (let n = 0; n < 2; n++) { gx = gy = gz = 0; let c = 0; for (const L of ['L', 'R']) { const wt = L === 'L' ? bw0 : bw1; if (wt < .5) continue; const u = 'ua' + L; fk(u); t1.copy(this.bpos).addScaledVector(this.bdir, this.gripY(L)); t2.copy(w[u]).sub(t1); const d = t2.length(), over = d - .575; if (over > 0) { t2.multiplyScalar(over / d); gx += t2.x; gy += t2.y; gz += t2.z; c++; } } if (!c) break; this.bpos.x += gx / c; this.bpos.y += gy / c; this.bpos.z += gz / c; } }
      for (const L of ['L', 'R']) {
        const s = L === 'L' ? 1 : -1, l = L.toLowerCase(), ua = 'ua' + L, fa = 'fa' + L, hd = 'hd' + L, k = L === 'L' ? 0 : 1; fk(ua);
        i = G('h' + l); t1.set(p[i], p[i + 1], p[i + 2]).applyQuaternion(q.chest).add(w[ua]); const aw = p[G('aw') + k]; if (aw > 0) { i = G('a' + l); t2.set(p[i], p[i + 1], p[i + 2]); t1.lerp(t2, Math.min(1, aw)); }
        i = G('e' + l); const pole = t4.set(p[i], p[i + 1], p[i + 2]).applyQuaternion(q.chest); const wt = bat ? (L === 'L' ? bw0 : bw1) : 0;
        if (wt > .02) { /* 방망이를 쥔 손: 손의 앞쪽(+Z)이 방망이 방향 */
          gp.copy(this.bpos).addScaledVector(this.bdir, this.gripY(L)); sv.copy(t1); let fd = Y.copy(w[ua]).sub(gp).normalize();
          for (let n = 0; n < 2; n++) { Y.copy(fd); Y.addScaledVector(this.bdir, -Y.dot(this.bdir)); if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize(); X.crossVectors(Y, this.bdir).normalize(); M.makeBasis(X, Y, this.bdir); qb.setFromRotationMatrix(M); t1.set(-s * .024, -.070, 0).applyQuaternion(qb).negate().add(gp); if (wt < 1) t1.lerpVectors(sv, t2.copy(t1), wt); this.ik(ua, fa, hd, t1, pole, LA, true); fd = Z.copy(w[fa]).sub(w[hd]).normalize(); }
          q[hd].copy(qb); if (wt < 1) { qa.copy(q[fa]).slerp(qb, wt); q[hd].copy(qa); }
        } else { /* 어깨가 팔을 따라 조금 움직인다 */
          t2.copy(t1).sub(w[ua]); const up = clamp(t2.y / .53, 0, 1), fw = clamp(t2.dot(t3.set(0, 0, 1).applyQuaternion(q.chest)) / .53, -.5, 1); w[ua].addScaledVector(t3, fw * .035); t3.set(0, 1, 0).applyQuaternion(q.chest); w[ua].addScaledVector(t3, up * .045); this.ik(ua, fa, hd, t1, pole, LA, true); i = G('w' + l); qe(qa, p[i], p[i + 1], p[i + 2]); q[hd].copy(q[fa]).multiply(qa);
        }
      }
      if (bat) { this.bat.position.copy(this.bpos).addScaledVector(this.bdir, -.12); this.bat.quaternion.setFromUnitVectors(t1.set(0, 1, 0), this.bdir); }
      /* 부모 기준 각도로 바꿔 넣는다 */
      for (const k of BN) { const a = PAR[k], o = b[k]; if (!a) { o.position.copy(w[k]); o.quaternion.copy(q[k]); } else { qa.copy(q[a]).invert(); o.quaternion.copy(qa).multiply(q[k]); if (k === 'uaL' || k === 'uaR') o.position.copy(w[k]).sub(w[a]).applyQuaternion(qa); } }
    }
    gripY(L) { return (L === 'L') === !this.mir ? -.045 : .045; }
    /* 두 마디 관절 풀이. arm: 팔꿈치는 뒤로, 무릎은 앞으로 꺾인다 */
    ik(u, f, h, H, pole, L, arm) {
      const S0 = this.w[u], a = L[0], b = L[1], D = X.copy(H).sub(S0); let d = D.length(); const mx = (a + b) * .999, mn = Math.abs(a - b) + .02; if (d > mx) { D.multiplyScalar(mx / d); d = mx; } else if (d < mn) { D.multiplyScalar(mn / Math.max(d, 1e-4)); d = mn; } const dir = Y.copy(D).multiplyScalar(1 / d), ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
      const pp = Z.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (pp.lengthSq() < 1e-5) pp.set(0, 0, arm ? -1 : 1).addScaledVector(dir, -(arm ? -dir.z : dir.z)); pp.normalize();
      const E = this.w[f].copy(S0).addScaledVector(dir, a * ca).addScaledVector(pp, a * sa), Hh = this.w[h].copy(S0).add(D);
      /* 관절 축 */
      const hx = arm ? t2.crossVectors(dir, pp) : t2.crossVectors(pp, dir);
      const uy = X.copy(S0).sub(E).normalize(); hx.addScaledVector(uy, -hx.dot(uy)).normalize(); Z.crossVectors(hx, uy); M.makeBasis(hx, uy, Z); this.q[u].setFromRotationMatrix(M);
      const fy = X.copy(E).sub(Hh).normalize(); t3.copy(hx).addScaledVector(fy, -hx.dot(fy)).normalize(); Z.crossVectors(t3, fy); M.makeBasis(t3, fy, Z); this.q[f].setFromRotationMatrix(M);
    }
    /* 손 위치(월드) */
    hand(L, out) { const s = L === 'L' ? 1 : -1; out.set(-s * .03, -.085, .02); return this.b['hd' + L].localToWorld(out); }
    get thr() { return this.gh === 'L' ? 'R' : 'L'; }
  }
  G3.batMat = c => { G3._bm = G3._bm || {}; if (G3._bm[c]) return G3._bm[c]; const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 8, 256); g.fillStyle = 'rgba(0,0,0,.10)'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 8, 0, .6, 256); g.fillStyle = '#26221F'; g.fillRect(0, 196, 8, 60); g.fillStyle = 'rgba(255,255,255,.25)'; for (let y = 198; y < 254; y += 7) g.fillRect(0, y, 8, 1.4); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, 70, 8, 3); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return (G3._bm[c] = new T.MeshStandardMaterial({ map: t, roughness: .38 })); };
  Object.assign(G3, { Actor, CH, N, poseOf: P, mirror, clip, evalClip, runPose });
})(typeof window !== 'undefined' ? window : globalThis);

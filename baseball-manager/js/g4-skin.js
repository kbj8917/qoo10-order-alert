/* 살결·눈·수염 재질. 얼굴 모양과 상관없이 꼭짓점 값(aK, aF0~3)과 쉬는 자세의 위치만 보고 그린다.
   살: 두 겹 윤기(얇은 기름막 + 넓은 결), 굽은 정도에 따라 번지는 붉은 경계, 모공과 잔굴곡, 부위마다 다른 윤기와 핏기, 모자·턱·코 그림자.
   눈: 홍채·동공·흰자·각막 반사를 식으로 그려서 어느 얼굴에나 같은 눈을 쓰고, 시선도 옮길 수 있다.
   화질 2 전부, 1 결 지도를 한 번만 읽고 그림자는 앞의 두 빛만, 0 간단한 음영 */
(function () {
  const FC = window.FC, G = FC && FC.G4, T = window.THREE; if (!T || !G || !G.Man) return; const B = G.B, C = T.ShaderChunk, { clamp } = FC, U = v => ({ value: v });
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, gs = (x, w) => Math.exp(-(x * x) / (w * w)), rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  /* ---------- 결 지도 ---------- 한 번만 만들어 모든 선수가 함께 쓴다. 256², 이어 붙여도 표가 나지 않는다 */
  const N = 256;
  /* 주기 p 로 되풀이되는 부드러운 잡음을 out 에 더한다 */
  const noise = (out, p, k, sd, f) => { const r = rnd(sd), L = Float32Array.from({ length: p * p }, r), s = p / N; for (let y = 0; y < N; y++) { const v = y * s, j = v | 0, b = v - j, w = b * b * (3 - 2 * b), j0 = j * p, j1 = (j + 1) % p * p; for (let x = 0; x < N; x++) { const u = x * s, i = u | 0, a = u - i, e = a * a * (3 - 2 * a), i1 = (i + 1) % p, q = (L[j0 + i] * (1 - e) + L[j0 + i1] * e) * (1 - w) + (L[j1 + i] * (1 - e) + L[j1 + i1] * e) * w; out[y * N + x] += (f ? f(q) : q - .5) * k; } } };
  const data = (a, an) => { const t = new T.DataTexture(a, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.needsUpdate = true; return t; };
  /* R,G 기울기  B 패인 곳  A 넓은 얼룩 */
  let DT = null; const detail = () => {
    if (DT) return DT; const h = new Float32Array(N * N), lo = new Float32Array(N * N), r = rnd(4711), o = new Uint8Array(N * N * 4);
    /* 모공: 크기와 깊이가 제각각인 작은 구멍 */
    for (let i = 0; i < 1500; i++) { const x = r() * N, y = r() * N, R = .9 + r() * r() * 1.7, d = .35 + r() * .75, m = Math.ceil(R * 2); for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) { const X = (x | 0) + a, Y = (y | 0) + b, q = ((X - x) ** 2 + (Y - y) ** 2) / (R * R); if (q < 4) h[((Y + N) % N) * N + (X + N) % N] -= d * Math.exp(-q * 1.6); } }
    /* 모공 사이를 잇는 그물 같은 잔주름과 완만한 굴곡 */
    const ln = q => { const e = Math.abs(q * 2 - 1); return e < .16 ? -(1 - e / .16) : 0; }; noise(h, 32, .30, 91, ln); noise(h, 47, .24, 17, ln); noise(h, 23, .40, 5); noise(h, 11, .45, 6);
    noise(lo, 4, 1, 31); noise(lo, 9, .8, 32); noise(lo, 21, .55, 33); noise(lo, 43, .35, 34);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[(y + 1) % N * N + x] - h[(y + N - 1) % N * N + x], k = i * 4; o[k] = clamp(127.5 - dx * 92, 0, 255); o[k + 1] = clamp(127.5 - dy * 92, 0, 255); o[k + 2] = clamp(h[i] * 120 + 176, 0, 255); o[k + 3] = clamp(127.5 + lo[i] * 150, 0, 255); }
    return DT = data(o, 4);
  };

  /* 털 지도: 한 칸 40~48mm(세로는 털 길이에 맞춰 늘여 읽는다). R 가닥 밝기  G 높이(가운데가 높다)  B 가닥 번호(숱이 옅은 곳에서 남을 가닥을 고른다)  A 숱을 고르지 않게 하는 얼룩. 세로가 털이 눕는 방향 */
  let FT = null; G.furTex = () => {
    if (FT) return FT; const h = new Float32Array(N * N), lo = new Float32Array(N * N), a = new Uint8Array(N * N * 4), r = rnd(313); noise(lo, 5, 1, 61); noise(lo, 11, .8, 62); noise(lo, 25, .5, 63); for (let i = 0; i < N * N; i++) { a[i * 4] = 110; a[i * 4 + 2] = 255; a[i * 4 + 3] = clamp(127.5 + lo[i] * 170, 0, 255); }
    for (let i = 0; i < 5200; i++) { const x = r() * N, y = r() * N, H = .38 + .62 * r(), A = .75 + r() * .55, L = 2.6 + r() * 3.6, id = r() * 250, b = 60 + r() * 120 + r() * r() * 60, sl = (r() - .5) * .55; for (let j = -6; j <= 6; j++) for (let k = -4; k <= 4; k++) { const X = (x | 0) + k, Y = (y | 0) + j, dy = Y + .5 - y, dx = X + .5 - x - dy * sl, v = H * (1 - (dx / A) ** 2 - (dy / L) ** 2), q = ((Y + N) % N) * N + (X + N) % N; if (v > h[q]) { h[q] = v; const o = q * 4; a[o] = b; a[o + 1] = v * 255; a[o + 2] = id; } } }
    return FT = data(a, 8);
  };

  /* ---------- 얼굴마다 한 번: 부위 값 ---------- 머리 꼭짓점에는 몸 접힘 값(aB)과 옷 값(aM.yz)이 비어 있어서 그 자리를 빌린다
     aM.y 굽은 정도(1/m ÷ 120)  aB = (기름기, 핏기, 머리숱, 수염 자리) */
  const FM = (x, y, z) => { /* x 는 절댓값 */
    const fr = ss(.030, .085, z), nose = gs(x, .015) * gs(y - 1.662, .021) * ss(.105, .122, z), brow = ss(1.692, 1.708, y) * ss(.066, .030, x) * fr, cheek = gs(x - .050, .015) * gs(y - 1.663, .013) * fr, chin = gs(x, .016) * gs(y - 1.587, .011) * fr, lip = gs(x, .024) * gs(y - 1.632, .006) * fr, ear = ss(.074, .083, x) * ss(-.05, -.02, z) * ss(.05, .02, z) * ss(1.622, 1.640, y) * ss(1.712, 1.698, y);
    const oil = clamp(.10 + nose * .85 + brow * .75 + cheek * .55 + chin * .42 + lip * .25 + ss(1.58, 1.55, y) * .12, 0, 1), red = clamp(gs(x, .017) * gs(y - 1.655, .013) * ss(.105, .125, z) * .85 + gs(x - .047, .020) * gs(y - 1.650, .017) * fr * .62 + ear * .9 + gs(x, .016) * gs(y - 1.588, .010) * fr * .22, 0, 1);
    /* 수염: 구레나룻에서 입꼬리로 내려오는 뺨 선 아래, 목 위. 입술은 비운다 */
    const yc = 1.620 + clamp((.100 - z) * .62, 0, .044), jaw = ss(yc + .006, yc - .010, y) * ss(1.542, 1.566, y) * ss(.004, .030, z), le = Math.hypot(x / .0285, (y - 1.6165) / (y > 1.6165 ? .0085 : .0095)), lp = ss(1.18, .92, le) * ss(.080, .092, z), mus = ss(.034, .025, x + Math.max(0, y - 1.632) * .9) * ss(1.6235, 1.6265, y) * ss(1.6435, 1.638, y) * ss(.098, .106, z), cor = ss(.041, .033, x) * ss(.022, .028, x) * ss(1.594, 1.602, y) * ss(1.640, 1.630, y) * ss(.07, .085, z), ug = 1 - .55 * ss(.022, .014, x) * ss(.004, .010, x) * ss(1.608, 1.604, y) * ss(1.594, 1.600, y);
    return [oil, red, Math.max(jaw * ug, mus, cor) * (1 - lp) * (1 - ear)];
  };
  /* 머리 선: 앞은 모자 속, 관자놀이에서 구레나룻으로 내려왔다가 귀 뒤로 돌아 뒷덜미까지. 0 맨살 ~ 1 빽빽 */
  const HLN = [[0, 1.752], [.55, 1.752], [.80, 1.742], [.98, 1.722], [1.09, 1.706], [1.16, 1.674], [1.23, 1.655], [1.33, 1.655], [1.39, 1.690], [1.50, 1.707], [1.86, 1.704], [1.98, 1.676], [2.10, 1.640], [2.30, 1.616], [2.70, 1.600], [3.15, 1.596]];
  const hln = a => { let i = 1; while (i < HLN.length - 1 && HLN[i][0] < a) i++; const p = HLN[i - 1], q = HLN[i], t = clamp((a - p[0]) / (q[0] - p[0]), 0, 1); return p[1] + (q[1] - p[1]) * t; };
  const hairD = (x, y, z) => ss(-.007, .009, y - hln(Math.atan2(Math.abs(x), z - .004)));
  G.hairD = hairD; G.hairLine = hln;
  const key3 = (P, i) => Math.round(P[i * 3] * 20000) * 1e10 + Math.round(P[i * 3 + 1] * 20000) * 1e5 + Math.round(P[i * 3 + 2] * 20000);
  function prep(g, H, o) {
    const A = g.attributes, P = A.position.array, Q = A.normal.array, K = A.aK.array, M = A.aM.array, W = A.aB.array, F = g.index.array, UV = A.uv.array; let n = 0; while (n < K.length / 3 && K[n * 3] < .005) n++; g.userData.hn = n;
    /* 굽은 정도: 이웃과 법선이 벌어지는 만큼. 같은 자리의 점은 하나로 본다 */
    const id = new Int32Array(n), mp = new Map(); let c = 0; for (let i = 0; i < n; i++) { const k = key3(P, i); let q = mp.get(k); if (q == null) mp.set(k, q = c++); id[i] = q; } const S = new Float32Array(c), W0 = new Float32Array(c), Ea = [], Eb = []; let a3 = 0, au = 0;
    for (let f = 0; f < F.length; f += 3) { const t = [F[f], F[f + 1], F[f + 2]]; if (t[0] >= n) continue; for (let e = 0; e < 3; e++) { const i = t[e], j = t[(e + 1) % 3], x = P[i * 3] - P[j * 3], y = P[i * 3 + 1] - P[j * 3 + 1], z = P[i * 3 + 2] - P[j * 3 + 2], d = x * x + y * y + z * z; if (d < 1e-8) continue; const k = ((Q[i * 3] - Q[j * 3]) * x + (Q[i * 3 + 1] - Q[j * 3 + 1]) * y + (Q[i * 3 + 2] - Q[j * 3 + 2]) * z) / d; for (const v of [id[i], id[j]]) { S[v] += k; W0[v]++; } Ea.push(id[i]); Eb.push(id[j]); }
      /* 그림 한 칸이 실제로 몇 m 인지(얼굴 앞쪽 면적으로) */
      const [i, j, k] = t; if (P[i * 3 + 2] > .06 && P[i * 3 + 1] > 1.60 && P[i * 3 + 1] < 1.70 && K[i * 3 + 1] < .04) { const ux = P[j * 3] - P[i * 3], uy = P[j * 3 + 1] - P[i * 3 + 1], uz = P[j * 3 + 2] - P[i * 3 + 2], vx = P[k * 3] - P[i * 3], vy = P[k * 3 + 1] - P[i * 3 + 1], vz = P[k * 3 + 2] - P[i * 3 + 2]; a3 += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); au += Math.abs((UV[j * 2] - UV[i * 2]) * (UV[k * 2 + 1] - UV[i * 2 + 1]) - (UV[j * 2 + 1] - UV[i * 2 + 1]) * (UV[k * 2] - UV[i * 2])); } }
    for (let i = 0; i < c; i++) S[i] /= W0[i] || 1; for (let q = 0; q < 2; q++) { const Z = Float32Array.from(S), w = new Float32Array(c).fill(1); for (let e = 0; e < Ea.length; e++) { Z[Ea[e]] += S[Eb[e]] * .5; Z[Eb[e]] += S[Ea[e]] * .5; w[Ea[e]] += .5; w[Eb[e]] += .5; } for (let i = 0; i < c; i++) S[i] = Z[i] / w[i]; }
    const HD = o && o.H; let tz = 0, ty = 1.655; const E = [];
    for (let i = 0; i < n; i++) { const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2], e = K[i * 3 + 1]; M[i * 3 + 1] = clamp(Math.abs(S[id[i]]) / 120, 0, 1) * 255; if (e > .9) { if (P[i * 3] > 0) E.push(P[i * 3], y, z); continue; } if (x < .012 && y > 1.640 && y < 1.672 && z > tz) { tz = z; ty = y; } const q = FM(x, y, z), k = i * 4; W[k] = q[0] * 255; W[k + 1] = q[1] * 255; W[k + 2] = (y < 1.712 ? ss(.0842, .0816, x) : 1) * (HD ? Math.max(HD[i] / 255, hairD(x, y, z) * ss(1.44, 1.32, Math.atan2(x, z - .004))) : hairD(x, y, z)) * 255; W[k + 3] = q[2] * 255; }
    A.aM.needsUpdate = A.aB.needsUpdate = true; g.userData.nose = [ty, tz || .142]; g.userData.uvm = au > 0 ? Math.sqrt(a3 / au) : .5; const me = H.o && H.o.meta && H.o.meta.eye, F0 = A.aF0 && A.aF0.array; g.userData.eye = me ? me.slice() : ball(E); g.userData.eye2 = H.o && H.o.meta && H.o.meta.eyer || g.userData.eye;
    /* 윗눈꺼풀 끝: 눈동자 바로 위의 가장 낮은 살 점들. [눈 가운데보다 높은 정도, 감는 표정이 내리는 거리] */
    g.userData.lid = [g.userData.eye, g.userData.eye2].map((e, s) => { const c = []; for (let i = 0; i < n; i++) { if (K[i * 3 + 1] > .3) continue; const x = P[i * 3] * (s ? -1 : 1) - Math.abs(e[0]), y = P[i * 3 + 1] - e[1], z = P[i * 3 + 2] - e[2]; if (Math.abs(x) < .0045 && y > -.0004 && y < .012 && z > e[3] * .55) c.push([y, F0 ? -F0[i * 3 + 1] : 0]); } if (!c.length) return null; c.sort((a, b) => a[0] - b[0]); const m = c.slice(0, 4); return [m.reduce((a, b) => a + b[0], 0) / m.length, m.reduce((a, b) => a + b[1], 0) / m.length]; });
  }
  /* 눈알 점들에 맞는 공: 중심과 반지름(최소 제곱) */
  function ball(E) { const n = E.length / 3; if (n < 6) return [.032, 1.686, .095, .0125]; const M = Array.from({ length: 4 }, () => new Float64Array(5)); let mx = 0, my = 0, mz = 0; for (let i = 0; i < n; i++) { mx += E[i * 3] / n; my += E[i * 3 + 1] / n; mz += E[i * 3 + 2] / n; } for (let i = 0; i < n; i++) { const v = [E[i * 3] - mx, E[i * 3 + 1] - my, E[i * 3 + 2] - mz, 1], b = v[0] * v[0] + v[1] * v[1] + v[2] * v[2]; for (let a = 0; a < 4; a++) { for (let c = 0; c < 4; c++) M[a][c] += v[a] * v[c]; M[a][4] += v[a] * b; } } for (let a = 0; a < 4; a++) { let p = a; for (let b = a + 1; b < 4; b++) if (Math.abs(M[b][a]) > Math.abs(M[p][a])) p = b; [M[a], M[p]] = [M[p], M[a]]; if (Math.abs(M[a][a]) < 1e-14) return [.032, 1.686, .095, .0125]; for (let b = 0; b < 4; b++) if (b !== a) { const f = M[b][a] / M[a][a]; for (let c = a; c < 5; c++) M[b][c] -= f * M[a][c]; } } const s = M.map((r, i) => r[4] / r[i]), x = s[0] / 2, y = s[1] / 2, z = s[2] / 2; return [mx + x, my + y, mz + z, Math.sqrt(Math.max(1e-6, s[3] + x * x + y * y + z * z))]; }
  { let last = null; const hg = G.headGeo; if (hg) G.headGeo = (...a) => last = hg(...a); const sg = G.skinGeo; G.skinGeo = function (H, ...a) { last = null; const g = sg.call(this, H, ...a); if (!g.userData.hn) prep(g, H, last || H.o); return g; }; }

  /* ---------- 셰이더 ---------- */
  const VDEC = 'attribute vec3 aD; attribute vec4 aB; attribute vec3 aM; attribute vec3 aK; attribute vec3 aF0,aF1,aF2,aF3; uniform float uBend[5]; uniform float uFat,uSq; uniform vec4 uF; varying vec3 vK, vRest; varying vec4 vH; varying float vCv;\n';
  const VBEG = `vec3 transformed = position; vRest = position; vK = aK; vCv = aM.y; float arm = step(.005, aK.x); vH = arm > .5 ? vec4(0.) : aB; float bd = arm*clamp(aB.x*uBend[0]+aB.y*uBend[1]+aB.z*uBend[2]+aB.w*(position.x>0.?uBend[3]:uBend[4]),0.,1.);
    transformed += aD*bd + normal*aM.x*uFat + aF0*(uF.x+(1.-uF.x)*uSq)+aF1*uF.y+aF2*uF.z+aF3*uF.w; if (aK.x > .01 && aK.x < 1.93) transformed += normal*.0022;\n`;
  /* 머리 전체는 머리 앞쪽 한 점의 그림자값을 함께 쓴다(구장 그늘에 들어가면 고르게 어두워진다) */
  const HEADSH = '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\nif (aK.x < .01) { vec3 ld = -normalize(vec3(directionalShadowMatrix[0][0][2], directionalShadowMatrix[0][1][2], directionalShadowMatrix[0][2][2])); worldPosition = vec4((modelMatrix * (getBoneMatrix(skinIndex.x) * vec4(0., 1.70, .03, 1.))).xyz + ld * .9, 1.); }\n#endif\n';
  const LFB = () => C.lights_fragment_begin.replace(/(directionalLight = directionalLights\[ i \];\s*getDirectionalLightInfo\([^;]*;)/, '$1\n#if SKQ > 1 || UNROLLED_LOOP_INDEX < 2\n\t\tif ( isArm < .5 ) directLight.color *= hdSh( vRest, uHv * directLight.direction );\n#endif');
  /* 모자 아랫단 높이. 장비 파일의 G.capRim 과 같은 선(오차 1.5mm)을 셰이더에서 쓸 수 있게 옮긴 것. 없으면 예전 모자 */
  const NC = !!G.capRim; G.capGL = NC ? 'float capR(float a) { float b = (a-1.08)/.44; return 1.724+.0305*cos(a)-.006*exp(-b*b); }\n' : 'float capR(float a) { return 1.716-max(a-1.2,0.)*.0118; }\n';
  const HDSH = G.skinHD = `
  /* 모자챙·모자·턱·코가 빛을 가리는 만큼을 빛마다 식으로 구한다. 조명이 넓을수록(uSoft) 경계가 부드럽고, 붉은 빛은 그늘 안쪽까지 스민다 */
  vec3 hdSh(vec3 p, vec3 l) {
    vec3 sh = vec3(1.); float ly = max(l.y,.07);
    if (uCap > .01) { vec2 R = mix(vec2(.0885,.1135), vec2(.1005,.1275), uHt); vec4 cv = mix(${NC ? 'vec4(1.724,.0305,.0205,1.9)' : 'vec4(1.7135,.02,.0095,2.58)'}, vec4(1.7135,.02,.0095,2.58), uHt); float t = max(${NC ? 'mix(1.733,1.722,uHt)' : '1.722'}-p.y,0.)/ly; vec2 q = p.xz+l.xz*t;
      float yb = cv.x+cv.y*clamp((q.y-.0205)/.1135,-1.,1.)-(cv.z+cv.w*min(q.x*q.x,.0076))*clamp((q.y-.115)*11.,0.,1.); t = max(yb-p.y,0.)/ly; q = p.xz+l.xz*t; float x = abs(q.x), rx = R.x, fr = .0205+R.y*sqrt(max(0.,1.-x*x/(R.x*R.x)));
      ${NC ? 'if (uHt < .5) { fr = max(fr,.05+.1555*pow(max(0.,1.-pow(x/.0935,2.8)),.283)); rx = mix(R.x,.0935,smoothstep(.03,.06,q.y)); } else ' : ''}fr += mix(.074,.054,uHt)*pow(max(0.,1.-pow(x/(R.x*.904),2.6)),.62);
      float d = max(max(q.y-fr, x-rx), -.0725-q.y); vec3 w = vec3(.0045+(.04+uSoft*.7)*t)+vec3(.0040,.0012,.0004); sh = mix(vec3(1.), smoothstep(-w,w,vec3(d)), uCap); }
    { vec3 r = vec3(.064,.082,.086), a = (p-vec3(0.,1.638,.030))/r, b = normalize(l/r); float ab = dot(a,b), e = sqrt(max(0.,dot(a,a)-ab*ab)); sh *= 1.-.86*smoothstep(vec3(1.30,1.25,1.22),vec3(.56,.66,.69),vec3(e))*smoothstep(.10,-.45,ab)*smoothstep(1.612,1.580,p.y); }
#if SKQ > 1
    if (p.z > .06 && p.y > 1.56) { vec3 a = vec3(0.,1.690,uNose.y-.032), v = vec3(0.,uNose.x,uNose.y-.0125)-a, w = p-a; float b = dot(l,v), c = dot(v,v), d = dot(l,w), e = dot(v,w), s = clamp((e-b*d)/max(c-b*b,1e-7),0.,1.), t = s*b-d; if (t > .004) { float r = mix(.0050,.0112,s), h = length(w+l*t-v*s)-r, k = .0016+(.03+uSoft*.6)*t; sh *= mix(vec3(1.), smoothstep(vec3(-k)-vec3(.0022,.0008,.0003), vec3(k)+vec3(.0022,.0008,.0003), vec3(h)), smoothstep(.006,.018,t)*.72); } }
#endif
    return mix(vec3(1.), sh, uShk);
  }
`;
  /* 털 자리: 살결 재질(뿌리)과 털 겹(g4-hair.js)이 같은 식을 써서 뿌리와 털이 어긋나지 않는다 */
  G.furGL = `uniform sampler2D tFur; uniform vec4 uBd,uHr; uniform float uSb; /* uBd 턱·코밑·턱끝의 숱, 진하기  uHr 숱, 구레나룻 끝 높이, 짧게 친 정도, 곱슬 */
  vec2 furS(vec3 p) { float a = atan(abs(p.x),p.z-.004); return vec2(a*.092+(p.y-1.69)*.40*smoothstep(2.8,1.9,a),(p.y-1.69)*mix(.30,1.,uHr.w))/.048; }
  vec2 furB(vec3 p) { float a = atan(p.x,p.z-.010); return vec2(a*.084+(p.y-1.60)*.30*clamp(p.x*40.,-1.,1.),(p.y-p.z*.62)*(uBd.w < .7 ? .85 : .50))/(uBd.w < .7 ? .027 : .040); }
  float gau(float x) { return exp(-x*x); }
  /* 수염: 뺨 선은 구레나룻에서 내려오다 입꼬리로 휘고, 뺨과 목에서 2cm 에 걸쳐 성겨진다. lp 입술 */
  float brdW(vec3 p, float lp) {
    float x = abs(p.x), y = p.y, z = p.z, t = clamp((.104-z)/.088,0.,1.), yc = 1.627+.050*t*t, yn = 1.547+clamp((.066-z)*.55,0.,.042);
    float jw = smoothstep(yc+.005,yc-.020,y)*smoothstep(yn-.006,yn+.018,y)*smoothstep(-.004,.024,z)*(1.-.5*gau((x-.0155)/.0065)*gau((y-1.6010)/.006));
    float mh = mix(.0060,.0038,smoothstep(.008,.032,x)), ms = smoothstep(1.35,.30,abs(y-1.6370+10.*x*x)/mh)*smoothstep(.042,.020,x)*smoothstep(.086,.100,z)*(1.-.35*gau(x/.0035));
    float cn = smoothstep(1.15,.50,length(vec2(x/.032,(y-1.582)/.027)))*smoothstep(.040,.070,z), cr = smoothstep(.0095,.0020,abs(x-mix(.0270,.0335,smoothstep(1.590,1.618,y))))*smoothstep(1.584,1.598,y)*smoothstep(1.631,1.615,y)*smoothstep(.065,.085,z)*.85*min(uBd.y,uBd.z);
    return max(max(jw*uBd.x,ms*uBd.y),max(cn*uBd.z,cr))*(1.-smoothstep(.15,.6,lp));
  }
  /* 옆머리: 그림이 없는 곳까지 식으로 잇는다. 관자놀이 앞선은 위로 갈수록 앞으로, 귀 옆에서는 귀 쪽으로 좁아지며 귀 가운데 높이에서 끝난다. 귀는 비운다(부위 그림이 없으면 uSb 뒤쪽을 자른다) */
  float sidW(vec3 p) { float y = p.y, zf = .0405+.25*max(0.,y-1.704)-.95*clamp(1.698-y,0.,.030); return smoothstep(zf+.0035,zf-.0060,p.z)*smoothstep(-.007,.001,p.z)*mix(smoothstep(uSb,uSb+.006,p.z),1.,smoothstep(1.698,1.706,y))*smoothstep(uHr.y-.004,uHr.y+.012,y)*step(.055,abs(p.x))*smoothstep(.0842,.0816,abs(p.x)); }
  /* 머리숱 w. 구레나룻은 아래로 갈수록 귀 쪽으로 좁아지고 길이는 선수마다 다르다(uHr.y). 부위 그림이 없으면 옆머리 식과 합친다 */
  float hairW(vec3 p, float w) { float s = smoothstep(.02,.028,p.z)*step(.05,abs(p.x)), zf = .0600-.42*max(0.,1.700-p.y); w = smoothstep(.06,.94,w)*mix(1.,smoothstep(uHr.y-.004,uHr.y+.012,p.y),smoothstep(0.,.008,p.z)*step(.05,abs(p.x)))*mix(1.,smoothstep(zf+.0035,zf-.0055,p.z),s*step(p.y,1.706)); return uSb > 0. ? max(w,sidW(p)) : w; }
  /* 숱을 고르지 않게 */
  float furN(float w, float n) { return clamp(w+(n-.5)*.85*smoothstep(0.,.30,w)*smoothstep(1.,.60,w),0.,1.); }
  /* 가닥이 남는 정도: 숱 w 에 못 미치는 번호의 가닥은 사라진다 */
  float furX(float w, float id) { return smoothstep(-.10,.10,w*1.20-.10-id)*(.28+.72*smoothstep(.10,.80,w)); }
  float furF(vec2 u) { vec2 a = dFdx(u), b = dFdy(u); return clamp((.5*log2(max(max(dot(a,a),dot(b,b)),1e-12))+8.-1.1)/1.7,0.,1.); }
`;
  const PARS = `uniform sampler2D tArm,tArmN,tDt,tM,tM2; uniform vec3 uTone,uArm,uNeck,uIris,uNrm,uHue; uniform float uHk,uPb; uniform vec4 uSlv,uGlv,uBeard,uEye,uEye2,uF; uniform vec3 uHairC,uBeardC; uniform vec2 uGz,uNose; uniform float uLid,uBlk,uSlvR,uHide,uHt,uCap,uShk,uSoft,uDs,uOilK,uShv,uOld,uHp,uHdr; uniform mat3 uHv; varying vec3 vK, vRest; varying vec4 vH; varying float vCv;
${G.furGL}  float hsh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  float vns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
#if SKQ > 1
  /* 표정 주름: 웃으면 눈꼬리와 코 옆, 힘을 주면 미간까지. 0~1 */
  float wrk(vec3 p) {
    float x = abs(p.x), y = p.y, sm = uF.y, ef = uF.w; vec2 q = vec2(x-.0470,y-1.6850); float l = length(q), a = atan(q.y,q.x), nx = .0195+.0175*smoothstep(1.650,1.614,y);
    float r = min(1.,sm*.9+ef*.8)*smoothstep(.003,.0065,l)*smoothstep(.020,.011,l)*smoothstep(1.0,.5,abs(a+.12))*pow(.5+.5*cos(a*10.+l*120.+.6),6.)*.8;
    r += min(1.,sm*.8+ef*.5)*smoothstep(.0050,.0002,abs(x-nx))*smoothstep(1.604,1.616,y)*smoothstep(1.654,1.646,y);
    r += ef*(smoothstep(.0022,.0004,abs(x-.0060))*smoothstep(1.689,1.694,y)*smoothstep(1.711,1.703,y)); return clamp(r,0.,1.)*smoothstep(.055,.075,p.z);
  }
#endif
${HDSH}  struct SkinM { vec3 diffuseColor; float roughness; vec3 nr,ng,nb; vec3 w; float kind,spec,r1,r2,k2,f0,f90,thin; };
  /* 부드러운 경계: 넓은 빛과 살 속 번짐을 합친 폭 w 만큼 흐린 코사인 */
  vec3 soft3(vec3 x, vec3 w) { return .5*(x+sqrt(x*x+.6366*w*w))*(1.-.42*w*w); }
  float ggx(float a, float nh) { float a2 = a*a, d = nh*nh*(a2-1.)+1.; return RECIPROCAL_PI*a2/(d*d); }
  float vis(float a, float nl, float nv) { float a2 = a*a; return .5/max(nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl),1e-4); }
  void RE_Direct_Skin(const in IncidentLight L, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cN, const in SkinM m, inout ReflectedLight o) {
    vec3 l = L.direction, h = normalize(l+V), x = vec3(dot(m.nr,l),dot(m.ng,l),dot(m.nb,l)), E = soft3(x,m.w)*L.color; o.directDiffuse += E*RECIPROCAL_PI*m.diffuseColor;
    float nl = saturate(dot(N,l)+.02), nv = saturate(abs(dot(N,V))+1e-3), nh = saturate(dot(N,h)), f = pow(1.-saturate(dot(l,h)),5.), F = m.f0+(m.f90-m.f0)*f, a1 = m.r1*m.r1, a2 = m.r2*m.r2;
    o.directSpecular += nl*L.color*F*vis(mix(a1,a2,m.k2*.5),nl,nv)*mix(ggx(a1,nh),ggx(a2,nh),m.k2)*m.spec;
#if SKQ > 1
    if (m.thin > .01) o.directDiffuse += L.color*m.diffuseColor*vec3(1.,.22,.10)*(m.thin*.34*pow(saturate(dot(-l,V)*.55+.45),2.)*saturate(.35-x.b));
#endif
  }
  void RE_IndirectDiffuse_Skin(const in vec3 E, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cN, const in SkinM m, inout ReflectedLight o) { o.indirectDiffuse += E*RECIPROCAL_PI*m.diffuseColor; }
  void RE_IndirectSpecular_Skin(const in vec3 R, const in vec3 E, const in vec3 cR, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cN, const in SkinM m, inout ReflectedLight o) {
    float nv = saturate(dot(N,V)); vec4 r = m.roughness*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a = min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y; vec2 f = vec2(-1.04,1.04)*a+r.zw; float F = m.f0*f.x+m.f90*f.y; o.indirectSpecular += R*F*m.spec; o.indirectDiffuse += E*RECIPROCAL_PI*m.diffuseColor*(1.-F);
  }
#define RE_Direct RE_Direct_Skin
#define RE_IndirectDiffuse RE_IndirectDiffuse_Skin
#define RE_IndirectSpecular RE_IndirectSpecular_Skin
`;
  /* 살색을 정하는 부분. 이 뒤로 kind: 0 살 1 옷감 2 눈 3 입안 */
  const MAP = `
  if (uHide > .5 && vK.x > 1.985 && (vRest.x > 0.) == (uHide < 1.5)) discard; if (vK.x > .01 && vK.x < .74) discard;
  float isArm = step(.01, vK.x), kind = 0., rgS = .5, oil = .12, cav = 0., wet = 0.; vec3 nT = vec3(0.,0.,1.), eN = vec3(0.,0.,1.), eD = vec3(0.,0.,1.); vec2 dn = vec2(0.); float eSh = 1., eGl = 0., thn = -1., lpM = 0., eFar = 0.;
#if SKQ > 0
  vec2 dv = vMapUv*uDs; if (isArm > .5) dv = vMapUv*vec2(14.,18.); else if (vRest.y < 1.590 || abs(vRest.x) > .056 || vRest.z < .05) dv = vec2(atan(vRest.x,vRest.z-.005)*.080,vRest.y-vRest.z*.5)/.040;
  vec4 d1 = texture2D(tDt, dv*.29+.37); dn = (d1.xy*2.-1.)*.30; float blot = d1.a-.5;
#if SKQ > 1
  vec4 d0 = texture2D(tDt, dv); dn += (d0.xy*2.-1.)*.70; cav = saturate(.69-d0.b)*1.5;
#endif
#else
  float blot = 0.;
#endif
  if (isArm > .5) {
    vec3 c = texture2D(tArm, vMapUv).rgb; nT = texture2D(tArmN, vMapUv).xyz*2.-1.; bool rt = vRest.x < 0.; float on = (uSlvR < .5 || (uSlvR < 1.5) == rt) ? uSlv.w : 0.; float hnd = smoothstep(1.93,2.02,vK.x);
    diffuseColor.rgb *= c*uArm*uNrm*vec3(.95,.92,.91)*(1.+blot*vec3(.03,.09,.10)); oil = mix(.10,.16,hnd); rgS = .5;
    if (on > .5 && vK.x < 1.93) { diffuseColor.rgb = uSlv.rgb; kind = 1.; nT = vec3(0.,0.,1.); rgS = .74; } if (uGlv.w > .5 && vK.x > 1.94) { diffuseColor.rgb = uGlv.rgb*(vK.x < 2.04 ? .8 : 1.); kind = 1.; nT.xy *= .5; rgS = .6; }
  } else if (vK.y > .7) {
    /* 눈: 쉬는 자세의 눈알 공 위에서 계산한다 */
    kind = 2.; float sd = vRest.x < 0. ? -1. : 1.; vec4 ey = sd < 0. ? uEye2 : uEye; vec3 q = vRest-vec3(abs(ey.x)*sd,ey.yz), n = normalize(q), g = normalize(vec3(uGz.x+sd*.035,uGz.y,1.)), V = uHv*normalize(vViewPosition), t = n-g*dot(n,g); float r = length(t)*ey.w, ri = .00595, front = step(0.,n.z);
    float k = saturate(1.-r/.0074); vec3 dp = V-g*dot(V,g); vec3 u3 = t*ey.w-dp/max(dot(V,g),.35)*.0021*sqrt(k); float ru = length(u3), a = atan(u3.y,u3.x); float ir = smoothstep(ri+.00045,ri-.00045,mix(r,ru,.7)), fp = length(fwidth(q)); /* 눈이 몇 화소뿐이면 흰자와 눈동자가 번갈아 깜박이지 않게 평균으로 */ ir = mix(ir,.55,smoothstep(.0030,.0085,fp)); eFar = smoothstep(.0012,.0060,fp);
    float fb = vns(vec2(a*9.5,ru*420.))*.55+vns(vec2(a*21.+7.,ru*900.))*.45, pu = .00205; vec3 ic = uIris*(.62+.76*fb)*(1.+.30*smoothstep(.0036,.0022,ru)); ic *= mix(1.,.32,smoothstep(ri*.66,ri*1.02,ru)); ic *= smoothstep(pu-.0003,pu+.0005,ru)*.93+.07;
    float vx = smoothstep(.0055,.012,abs(q.x)), ve = smoothstep(.62,.95,vns(vec2(q.x*900.+vns(q.yx*700.)*3.,q.y*1900.)))*vx; vec3 sc = vec3(.60,.525,.475)*mix(vec3(1.),vec3(1.,.79,.72),vx*.70+ve*.50); /* 안쪽 구석은 붉은 살, 양 끝은 그늘 */ sc *= mix(vec3(1.),vec3(.86,.50,.44),smoothstep(-.0078,-.0118,q.x*sd)*.85)*mix(1.,.50,smoothstep(.0075,.0125,abs(q.x)));
    diffuseColor.rgb = mix(sc, ic, ir); eD = normalize(mix(n, normalize(g*1.2-t*.8), ir)); vec3 cn = normalize(g*sqrt(max(.05,1.-min(r*r/.0000608,.95)))+t/max(length(t),1e-4)*min(r/.0078,.97)); eN = normalize(mix(n, cn, smoothstep(ri+.0011,ri-.0009,r)));
    /* 윗눈꺼풀과 속눈썹이 드리우는 그늘. 눈꺼풀 끝(uLid)은 눈 모양을 따라 양 끝에서 내려온다 */ float lid = mix(uLid,-.0012,uF.x)-26.*q.x*q.x; eSh = smoothstep(lid+.0003,lid-.0040,q.y)*.74+.26; eSh *= mix(.60,1.,smoothstep(.0125,.0080,abs(q.x))); eGl = 1.; rgS = .10;
  } else {
    vec3 c = texture2D(map, vMapUv).rgb; nT = texture2D(normalMap, vMapUv).xyz*2.-1.; float ev = step(.3, vK.y); wet = smoothstep(.03,.06,vK.y)*(1.-smoothstep(.10,.30,vK.y));
    if (uOld > .5) { float hk = smoothstep(.22,.5,dot(c,vec3(.3,.6,.1))/max(.004,dot(uNeck,vec3(.3,.6,.1))))*smoothstep(.075,.055,vRest.z); c = mix(c, uNeck*(.95+blot*.16), max(smoothstep(1.566,1.552,vRest.y), hk*smoothstep(1.594,1.572,vRest.y))); nT.xy *= mix(smoothstep(1.535,1.565,vRest.y), smoothstep(1.560,1.590,vRest.y), hk); }
    if (ev > .5) { kind = 3.; rgS = .24; dn = vec2(0.); diffuseColor.rgb *= c; }
    else {
      vec4 mA = vec4(0.), mB = vec4(0.);
#if SKM > 0
      mA = texture2D(tM, vMapUv); mB = texture2D(tM2, vMapUv);
#endif
      /* dk 그려진 머리카락·눈썹. 살은 얼룩진 색기를 고르고, 볼·코·귀에 핏기를 준다. 입술은 살보다 조금 짙게, 눈썹은 또렷하게 */
      const vec3 LW = vec3(.3,.6,.1); float lm = dot(c,LW);
      if (uPb > 0. && vRest.y < 1.672) { /* 수염 난 얼굴 사진을 수염 없는 선수가 쓸 때: 짙은 곳을 살색으로 덮는다(입술·콧구멍·귀는 두고) */ float x = abs(vRest.x), l = lm/uPb, k = smoothstep(1.672,1.660,vRest.y)*smoothstep(1.520,1.535,vRest.y)*smoothstep(-.014,.002,vRest.z)*(1.-smoothstep(.10,.5,mA.r))*(1.-smoothstep(.2,.6,mB.g))*(1.-smoothstep(.026,.020,x)*smoothstep(1.6430,1.6465,vRest.y)*step(.09,vRest.z))*smoothstep(.92,.62,l); c = mix(c, uHue*uPb*(.91+.10*min(l,1.)), k); nT.xy *= 1.-.85*k; lm = dot(c,LW); }
      float dk = max(smoothstep(.075,.030,lm), mA.g*smoothstep(.20,.07,lm)); c = mix(c, uHue*lm, uHk*(1.-dk)*(1.-mA.r)*smoothstep(.02,.06,lm)); c *= uTone*mix(uNrm,vec3(1.),dk); oil = vH.x; lpM = mA.r;
      c *= mix(vec3(1.), vec3(.88,.80,.80), mA.r*.9)*mix(vec3(1.), vec3(.74,.70,.68), mA.g*dk); c *= mix(vec3(1.), vec3(1.04,.80,.77), vH.y*.62*(1.-dk)); c *= 1.+blot*(1.-dk)*vec3(.025,.075,.08); c *= 1.-cav*.12*vec3(.6,1.,1.);
#if SKQ > 1
      if (uF.y+uF.w > .06) c *= 1.-wrk(vRest)*vec3(.20,.32,.33);
#endif
      /* 면도한 자국: 턱과 코밑이 아주 옅게 푸르스름하다 */ c = mix(c, c*vec3(.76,.80,.84), vH.w*uShv*(1.-dk));
      float bd = 0.; c *= mix(vec3(1.), vec3(.42,.34,.32), mB.b*.8);
      if (uBd.w > .01 && vRest.y < 1.69 && vRest.z > -.01) { float w = brdW(vRest,mA.r)*(1.-dk)*(1.-smoothstep(.2,.6,mB.g)); if (w > .004) {
#if SKQ > 0
        vec2 fu = furB(vRest); vec4 f = texture2D(tFur, fu); float fa = furF(fu); w = furN(w,f.a);
#else
        vec4 f = vec4(.5); float fa = 1.;
#endif
        if (uBd.w < .7) { /* 며칠 안 깎은 수염: 살갗의 작은 점으로만 */ float s = min(uBd.w/.52,1.), d = mix(furX(w,f.b)*smoothstep(.40,.78,f.g), w*.34, fa); c *= 1.-s*(w*vec3(.17,.14,.12)+d*vec3(.42,.41,.39)); bd = s*d*.5; }
        else { float st = mix(furX(w*uBd.w,f.b)*smoothstep((1.-w)*.40+.02,(1.-w)*.40+.36,f.g), w*uBd.w*.7, fa), k = max(w*w*uBd.w*uBd.w*.60, st*.90); c = mix(c, c*vec3(.68,.70,.73), smoothstep(0.,.5,w)*.9); c = mix(c, uBeardC*(.70+.9*f.r)*(1.+.5*(1.-w)), k); bd = k; } } }
      /* 머리카락 뿌리: 숱이 옅어지는 곳에서는 한 가닥씩 남는다 */
      { float w = vH.z;
#if SKQ > 1 && SKM > 0
        w = mix(texture2D(tM, vMapUv, 1.5).b, w, .5);
#elif SKM > 0
        w = mix(mA.b, w, .5);
#endif
        w = hairW(vRest,w)*(1.-smoothstep(.15,.5,mB.g))*uHr.x; if (w > .004 && vRest.y > 1.575) {
#if SKQ > 0
        vec2 fu = furS(vRest); vec4 f = texture2D(tFur, fu); w = furN(w,f.a); float st = mix(furX(w,f.b)*smoothstep((1.-w)*.36+.02,(1.-w)*.36+.34,f.g), w, furF(fu)), k = max(w*w*w*.92, st*.90); c = mix(c, c*vec3(.68,.70,.73), smoothstep(0.,.5,w)*.9*uHp);
#else
        vec4 f = vec4(.5); float k = w*.95;
#endif
        k *= uHp; c = mix(c, uHairC*(.62+.70*f.r), k); bd = max(bd,k); } }
      /* 눈 밑 검은 칠: 손가락으로 문질러 끝이 갈라지고 번진 32×8mm 띠. 기름기가 조금 돈다 */ float bl = 0.; if (uBlk > .5 && vRest.z > .045) { vec4 ey = vRest.x < 0. ? uEye2 : uEye; float x = abs(vRest.x)-abs(ey.x)-.0015, n1 = vns(vec2(vRest.x*160.,vRest.y*1100.)), n2 = vns(vRest.xy*300.+7.); vec2 q = vec2(x, vRest.y-ey.y+.0182-x*.06-5.*x*x); bl = smoothstep(1.16,.70,length(vec2(max(abs(q.x)+(n1-.5)*.0060-.0095,0.)/.0068,q.y/(.0046+.0012*n2))))*(.84+.14*n1); c = mix(c, vec3(.0125,.0120,.0120), bl*.98); }
      diffuseColor.rgb *= c; float md = max(dk,bd); rgS = mix(.5,.66,md); oil *= 1.-md; oil = max(oil*(1.-mA.r),mA.r*.34); rgS -= mA.r*.05; oil = mix(oil,.42,bl); thn = mB.g; dn *= 1.-.6*max(md,bl); }
  }`;
  const NRM = `
  vec3 n0 = normal; if (kind > 1.5 && kind < 2.5) { normal = normalize(eN*uHv); } else { float ta = 1.; nT.xy = nT.xy*normalScale*ta+(kind < .5 ? dn*uDn : vec2(0.)); normal = normalize(tbn*normalize(nT)); if (wet > 0.) normal = normalize(mix(normal,n0,.5)); }`;
  const MATL = `
  SkinM material; material.diffuseColor = diffuseColor.rgb; material.kind = kind; material.thin = 0.; { vec3 dx = max(abs(dFdx(n0)),abs(dFdy(n0))); float gr = min(max(max(dx.x,dx.y),dx.z),.35);
    if (kind < .5) { float ok = clamp(oil*uOilK,0.,1.); material.nr = normalize(mix(normal,n0,.72)); material.ng = normalize(mix(normal,n0,.38)); material.nb = normal; material.w = sqrt(uSoft*uSoft*2.4+pow2(vCv*120.)*vec3(.0040,.0016,.0010)*vec3(.0040,.0016,.0010)+vec3(.020,.004,.002)); material.r1 = min(rgS+.06-.08*ok+gr*.5,1.); material.r2 = min(.34-.05*ok+gr*.6,1.); material.k2 = .10+.42*ok; material.spec = (.72+.62*ok)*(1.-cav*.55); material.f0 = .028; material.f90 = .55; material.roughness = SKQ > 1 ? material.r1 : mix(material.r1,material.r2,material.k2*.8); if (isArm < .5) material.thin = smoothstep(.074,.084,abs(vRest.x))*smoothstep(-.045,-.015,vRest.z)*smoothstep(.045,.02,vRest.z)*step(1.62,vRest.y); if (SKM > 0 && SKQ > 1) material.thin = max(thn,0.); if (wet > 0.) { material.r2 = .16; material.k2 = mix(material.k2,.8,wet); material.spec *= 1.+wet; } }
    else if (kind < 1.5) { material.nr = material.ng = material.nb = normal; material.w = vec3(uSoft*1.18); material.r1 = material.r2 = material.roughness = min(rgS+gr*.5,1.); material.k2 = 0.; material.spec = 1.; material.f0 = .04; material.f90 = .8; }
    else if (kind < 2.5) { material.nr = material.ng = material.nb = normalize(eD*uHv); material.w = vec3(max(uSoft,.12)*1.2)+vec3(.22,.12,.10); material.r1 = .20+.25*eFar; material.r2 = .085+min(gr*.2,.05)+.30*eFar; material.k2 = .8; material.spec = 1.; material.f0 = .030; material.f90 = .9; material.roughness = .07; }
    else { material.nr = material.ng = material.nb = normal; material.w = vec3(.25,.18,.16); material.r1 = .30; material.r2 = .16; material.k2 = .5; material.spec = .9; material.f0 = .035; material.f90 = .7; material.roughness = .28; } }`;
  const AOF = `
  if (isArm < .5) { vec3 hn = uHv*normal; float ao = clamp(vK.z*1.12,0.,1.), hh = max(${NC ? 'mix(1.733,1.716,uHt)' : '1.716'}-vRest.y,0.), cp = uCap*smoothstep(-.03,.06,vRest.z)/(1.+pow2(hh/.036))*(.32+.26*saturate(hn.y+.2)); if (kind > 1.5 && kind < 2.5) { ao = eSh; vec3 rv = uHv*reflect(-normalize(vViewPosition),normal); float up = smoothstep(.10,.62,rv.y)*uCap; reflectedLight.indirectSpecular *= (1.-up)*mix(.35,1.,eSh); reflectedLight.directSpecular *= smoothstep(.30,.75,eSh); reflectedLight.directDiffuse *= mix(.35,1.,eSh); reflectedLight.indirectDiffuse *= pow(vec3(ao),vec3(.8,1.,1.05))*(1.-cp); }
    else { float nk = smoothstep(1.600,1.570,vRest.y)*smoothstep(-.045,.055,vRest.z)*(1.-.65*smoothstep(1.570,1.515,vRest.y)); ao = mix(ao,1.,.30*nk)*(1.-.30*nk); ao = mix(ao,1.,max(.64*gau((vRest.y-uEye.y-.006)/.016)*smoothstep(.064,.046,abs(vRest.x)),.60*lpM)); reflectedLight.indirectDiffuse *= pow(vec3(ao*(1.-cp)),vec3(.70,.90,.98)); reflectedLight.indirectSpecular *= ao*ao*(1.-cp)*(1.-cp); reflectedLight.directDiffuse *= pow(vec3(ao),vec3(.22,.32,.36)); reflectedLight.directSpecular *= mix(1.,ao,.7); } }`;

  const IR = { k: ['#2a1b13', '#251812', '#2f1f17', '#2c1c14'], f: ['#4a3320', '#3b5a74', '#5d6b4a', '#38241a', '#57708a', '#6a5230'] };
  const li = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  const HC = { f5: '#96764c', f12: '#7a4628', f7: '#54402f', f15: '#4a3628' };
  /* 볼의 살색 목표(선형). 얼굴 자료마다 다른 사진 밝기를 이름표의 살색 단계(0 아주 흼 ~ 4 짙음)에 맞춘다. 구장 조명 아래 중계 화면에서 잰 밝기·붉기에 맞춘 값. 머리 자료에 own 이 있으면 손대지 않는다 */
  const SKT = [[.68, .400, .305], [.65, .342, .234], [.565, .280, .183], [.435, .210, .134], [.27, .130, .084]];
  /* 지금 화질. 초상은 기기가 약하면 1 */
  const qual = sc => sc && sc.userData.skq != null ? sc.userData.skq : FC.G3.has && FC.G3.has() ? FC.G3.stage().q : 2;
  G.skinMat = function (H, man) {
    const tx = G.tex, row = (FC.HEADS || []).find(h => h.id === H.id), lab = row && row.lab || {}, kr = row && row.g ? row.g === 'k' : !!H.id && H.id[0] === 'k', m = new T.MeshStandardMaterial({ map: H.c, normalMap: H.n, roughness: .5, metalness: 0 }), old = !(H.o && H.o.meta && H.o.meta.v >= 2), L = man && man.s ? man.s.look : {}, hs = FC.hash(String(man && man.s && (man.s.id || man.s.n) || H.id) + 'sk'), f = k => ((hs >>> k) % 97) / 96;
    const u = m.userData.u = { tArm: U(tx.arm_c), tArmN: U(tx.arm_n), tDt: U(detail()), tM: U(H.m || null), tM2: U(H.m2 || null), uBend: U(new Float32Array(5)), uFat: U(0), uTone: U(new T.Color(1, 1, 1)), uArm: U(new T.Color(1, 1, 1)), uNeck: U(new T.Color(1, 1, 1)), uNrm: U(new T.Color(1, 1, 1)), uHue: U(new T.Color(1, 1, 1)), uHk: U(old ? 0 : .45), uPb: U(0), uSlv: U(new T.Vector4(0, 0, 0, 0)), uSlvR: U(0), uGlv: U(new T.Vector4(0, 0, 0, 0)), uF: U(new T.Vector4(0, 0, 0, 0)), uSq: U(.10 + f(3) * .12), uLid: U(.0040), uSb: U(H.m2 ? -.02 : .0165), uBeard: U(new T.Vector4(0, 0, 0, 0)), uBlk: U(0), uHide: U(0), uHt: U(0), uCap: U(1), uShk: U(.92), uSoft: U(.12), uDs: U(8), uDn: U(.30), uOilK: U(.75 + f(7) * .6), uShv: U(kr ? .07 + f(9) * .18 : .14 + f(9) * .26), uOld: U(old ? 1 : 0), uEye: U(new T.Vector4(.032, 1.686, .095, .0125)), uEye2: U(new T.Vector4(.032, 1.686, .095, .0125)), uNose: U(new T.Vector2(1.655, .142)), uGz: U(new T.Vector2(0, -.02)), uIris: U(new T.Color()), tFur: U(G.furTex()), uBd: U(new T.Vector4(0, 0, 0, 0)), uHr: U(new T.Vector4(1, 1.668, .35, 0)), uHairC: U(new T.Color(.02, .016, .013)), uBeardC: U(new T.Color(.02, .016, .013)), uHp: U(1), uHdr: U(0), uHv: U(new T.Matrix3()), uLh: U(new T.Vector3(0, 1, 0)), uSss: U(1) };
    const hr = L.hair || {}, hm = H.o && H.o.meta || {}; const sc = (v, q) => Array.isArray(q) ? v.setRGB(...q, T.SRGBColorSpace) : v.set(q); sc(u.uHairC.value, hr.c || L.hairc || hm.hairc || HC[H.id] || (kr ? '#2e2927' : '#3a2c22')); /* 머리 길이(L.hs)와 수염 종류(L.bdt) */
    const D = m.userData; D.sq = f(3); const hl = D.hs = L.hs != null ? L.hs : hr.s != null ? [1, 2, 4][hr.s] : f(11) < .30 ? 1 : f(11) < .78 ? 2 : f(11) < .95 ? 3 : 4, bt = D.bdt = L.bdt || (L.beard >= .8 ? 'f' : L.beard >= .5 ? 'g' : L.beard > .01 ? 'u' : 'n'); u.uHr.value.set(hl ? 1 : .40, 1.662 + f(13) * .020, 0, hl === 5 ? 1 : 0); u.uBd.value.set(...({ w: [1, 1, 1, .24], u: [1, 1, 1, .52], s: [1, 1, 1, .90], f: [1, 1, 1, 1], g: [0, .95, 1, .95], m: [0, 1, 0, .95] }[bt] || [0, 0, 0, 0])); u.uBeardC.value.set(L.beardc || '#1b1512');
    const tn = (H.tone || [.8, .62, .52]).map(li), tg = SKT[clamp(Math.round(lab.tone != null ? lab.tone : 1), 0, 4)], nm = (kr || lab.tone != null) && !hm.own ? .85 : 0; u.uNrm.value.setRGB(...tn.map((x, i) => (tg[i] / Math.max(.02, x)) ** nm)); { const l = tn[0] * .3 + tn[1] * .6 + tn[2] * .1; u.uHue.value.setRGB(...tn.map(x => x / l)); /* 얼굴 사진의 수염이 이 선수의 수염과 맞지 않으면 지운다 */ const bc = u.uBeardC.value; if (/[fsgm]/.test(lab.bd || '') && (!/[fs]/.test(bt) || bc.r * .3 + bc.g * .6 + bc.b * .1 > .045)) u.uPb.value = l; }
    for (const v of [u.uHairC.value, u.uBeardC.value]) { const l = v.r * .3 + v.g * .6 + v.b * .1; v.r += (l * 1.18 - v.r) * .22; v.g += (l * .96 - v.g) * .22; v.b += (l * .86 - v.b) * .22; }
    for (const q of [u.uHairC.value, u.uBeardC.value]) { const l = q.r * .3 + q.g * .6 + q.b * .1; if (l < .020) { const k = (.020 - l) / .020; q.r += .0195 * k; q.g += .0140 * k; q.b += .0115 * k; } }
    const ic = L.iris || hm.eyec || (kr || lab.tone >= 3 ? IR.k[(hs >>> 5) % 4] : IR.f[(hs >>> 5) % 6]); sc(u.uIris.value, ic);
    D.q = qual(); m.defines = Object.assign({}, m.defines, { SKQ: D.q, SKM: H.m && H.m2 ? 1 : 0 }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = VDEC + s.vertexShader.replace('#include <shadowmap_vertex>', HEADSH + '#include <shadowmap_vertex>').replace('#include <begin_vertex>', VBEG);
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', PARS + 'uniform float uDn;\n').replace('#include <lights_fragment_begin>', LFB()).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgS;').replace('#include <normal_fragment_maps>', NRM).replace('#include <lights_physical_fragment>', MATL).replace('#include <aomap_fragment>', AOF).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if SKQ > 1 && defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )\nif ( kind < .5 && material.k2 > .12 ) radiance = mix( radiance, getIBLRadiance( geometryViewDir, geometryNormal, material.r2 ), material.k2 );\n#endif').replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (uHdr > .5) gl_FragColor.a = isArm < .5 ? .15 : .7;'); G.cen(s);
    }; m.customProgramCacheKey = () => 'g4skin2'; m.onBeforeRender = (r, sc, cam, g, o) => { u.uHdr.value = r.getRenderTarget() ? 1 : 0; lit(m, sc, cam, g, o, man); }; return m;
  };
  /* 그리기 직전: 화면 → 머리 기준으로 돌리는 행렬, 조명의 넓이, 시선 */
  const M4 = new T.Matrix4(), BM = new T.Matrix4();
  function lit(m, sc, cam, g, o, man) {
    const u = m.userData.u, b = o.skeleton && o.skeleton.boneMatrices, D = g.userData; if (b) BM.fromArray(b, B.HD * 16); else BM.identity(); const e = M4.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld).multiply(BM).elements, s = 1 / (Math.hypot(e[0], e[1], e[2]) || 1); u.uHv.value.set(e[0] * s, e[1] * s, e[2] * s, e[4] * s, e[5] * s, e[6] * s, e[8] * s, e[9] * s, e[10] * s);
    if (D.eye) { u.uEye.value.set(...D.eye); u.uEye2.value.set(...D.eye2); u.uNose.value.set(...D.nose); u.uDs.value = D.uvm / .060; if (D.lid !== m.userData.lid) { m.userData.lid = D.lid; const l = D.lid && D.lid[0], q = m.userData.sq; if (l) { const to = .0040 - q * .0016; u.uSq.value = l[1] > .002 ? clamp((l[0] - to) / l[1], 0, .42) : 0; u.uLid.value = l[0] - l[1] * u.uSq.value; } } } const P = FC.G3.has && FC.G3.has() && FC.G3.stage().park; u.uSoft.value = sc.userData.soft != null ? sc.userData.soft : P ? .05 + P.E.ss * 2.2 : .2; u.uShk.value = clamp(.97 - u.uSoft.value * .9, .70, .92); if (man && man.s) { const h = man.s.hat || 'cap'; u.uCap.value = h === 'none' ? 0 : 1; u.uHt.value = h === 'cap' || h === 'none' ? 0 : 1; const q = m.userData.sq, t = performance.now() / 1000 + q * 977, k = Math.floor(t / 1.7), r1 = FC.hash(k + 'a' + q) % 100 / 100 - .5, r2 = FC.hash(k + 'b' + q) % 100 / 100 - .5, z = man.gz || [0, -.02]; u.uGz.value.set(z[0] + r1 * .10, z[1] + r2 * .05); }
    const q = qual(sc); if (m.defines.SKQ !== q) { m.defines.SKQ = q; m.needsUpdate = true; }
  }
})();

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
    const oil = clamp(.10 + nose * .85 + brow * .75 + cheek * .30 + chin * .42 + lip * .25 + ss(1.58, 1.55, y) * .12, 0, 1), red = clamp(gs(x, .017) * gs(y - 1.655, .013) * ss(.105, .125, z) * .85 + gs(x - .047, .020) * gs(y - 1.650, .017) * fr * .62 + ear * .9 + gs(x, .016) * gs(y - 1.588, .010) * fr * .22, 0, 1);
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
  { let last = null; const hg = G.headGeo; if (hg) G.headGeo = (...a) => last = hg(...a); const sg = G.skinGeo; G.skinGeo = function (H, ...a) { last = null; const g = sg.call(this, H, ...a); if (!g.userData.hn) { g.userData.tv = last && last.V || null; prep(g, H, last || H.o); } return g; }; }

  /* ---------- 셰이더 ---------- */
  const VDEC = 'attribute vec3 aD; attribute vec4 aB; attribute vec3 aM; attribute vec3 aK; attribute vec3 aF0,aF1,aF2,aF3; uniform float uBend[5]; uniform float uFat,uSq,uBv; uniform vec4 uF,uEye,uEye2; uniform vec2 uAs; varying vec3 vK, vRest; varying vec4 vH; varying float vCv;\n';
  const VBEG = `vec3 transformed = position; vRest = position; vK = aK; vCv = aM.y; float arm = step(.005, aK.x); vH = arm > .5 ? vec4(0.) : aB; float bd = arm*clamp(aB.x*uBend[0]+aB.y*uBend[1]+aB.z*uBend[2]+aB.w*(position.x>0.?uBend[3]:uBend[4]),0.,1.);
    /* 힘을 주어 찡그려도 눈은 가늘게 떠 있다: 눈 둘레에서는 찡그림을 절반쯤만 쓴다 */ vec4 ey = position.x < 0. ? uEye2 : uEye; vec2 eq = vec2((abs(position.x)-abs(ey.x))/.021, (position.y-ey.y)/.0135); float ek = (1.-arm)*smoothstep(1.,.35,dot(eq,eq)); /* 좌우가 조금 다르다(uAs): 한쪽 눈꺼풀이 더 내려오고 한쪽 입꼬리가 더 올라간다 */ float sR = smoothstep(-.016,.016,position.x);
    transformed += normal*((1.-arm)*aB.w*uBv) + aD*bd + normal*aM.x*uFat + aF0*(uF.x+(1.-uF.x)*(uSq+uAs.x*(sR*2.-1.)))+aF1*(uF.y+abs(uAs.y)*(uAs.y > 0. ? sR : 1.-sR)*(1.-.6*uF.y))+aF2*uF.z+aF3*uF.w*(1.-.55*ek); if (aK.x > .01 && aK.x < 1.93) transformed += normal*.0022;\n`;
  /* 머리 전체는 머리 앞쪽 한 점의 그림자값을 함께 쓴다(구장 그늘에 들어가면 고르게 어두워진다) */
  const HEADSH = '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\nif (aK.x < .01) { vec3 ld = -normalize(vec3(directionalShadowMatrix[0][0][2], directionalShadowMatrix[0][1][2], directionalShadowMatrix[0][2][2])); worldPosition = vec4((modelMatrix * (getBoneMatrix(skinIndex.x) * vec4(0., 1.70, .03, 1.))).xyz + ld * .9, 1.); }\n#endif\n';
  const LFM = () => C.lights_fragment_maps.replace(/getIBLIrradiance\(\s*geometryNormal\s*\)/g, 'getIBLIrradiance( iN )');
  const LFB = () => C.lights_fragment_begin.replace(/(getHemisphereLightIrradiance\(\s*hemisphereLights\[ i \],\s*)geometryNormal/g, '$1iN').replace(/(directionalLight = directionalLights\[ i \];\s*getDirectionalLightInfo\([^;]*;)/, '$1\n#if SKQ > 1 || UNROLLED_LOOP_INDEX < 2\n\t\tif ( isArm < .5 ) directLight.color *= hdSh( vRest, uHv * directLight.direction );\n#endif');
  /* 모자 아랫단 높이. 장비 파일의 G.capRim 과 같은 선(오차 1.5mm)을 셰이더에서 쓸 수 있게 옮긴 것. 없으면 예전 모자 */
  const NC = !!G.capRim; G.capGL = NC ? 'float capR(float a) { float b = (a-1.08)/.44; return 1.724+.0305*cos(a)-.006*exp(-b*b); }\n' : 'float capR(float a) { return 1.716-max(a-1.2,0.)*.0118; }\n';
  const HDSH = G.skinHD = `
  /* 모자챙·모자·턱·코가 빛을 가리는 만큼을 빛마다 식으로 구한다. 조명이 넓을수록(uSoft) 경계가 부드럽고, 붉은 빛은 그늘 안쪽까지 스민다 */
  vec3 hdSh(vec3 p, vec3 l) {
    vec3 sh = vec3(1.); float ly = max(l.y,.07);
    if (uCap > .01) { vec2 R = mix(vec2(.0885,.1135), vec2(.1005,.1275), uHt); vec4 cv = mix(${NC ? 'vec4(1.724,.0305,.0205,1.9)' : 'vec4(1.7135,.02,.0095,2.58)'}, vec4(1.7135,.02,.0095,2.58), uHt); float t = max(${NC ? 'mix(1.733,1.722,uHt)' : '1.722'}-p.y,0.)/ly; vec2 q = p.xz+l.xz*t;
      float yb = cv.x+cv.y*clamp((q.y-.0205)/.1135,-1.,1.)-(cv.z+cv.w*min(q.x*q.x,.0076))*clamp((q.y-.115)*11.,0.,1.); t = max(yb-p.y,0.)/ly; q = p.xz+l.xz*t; float x = abs(q.x), rx = R.x, fr = .0205+R.y*sqrt(max(0.,1.-x*x/(R.x*R.x)));
      ${NC ? 'if (uHt < .5) { fr = max(fr,.05+.1555*pow(max(0.,1.-pow(x/.0935,2.8)),.283)); rx = mix(R.x,.0935,smoothstep(.03,.06,q.y)); } else ' : ''}fr += mix(.074,.054,uHt)*pow(max(0.,1.-pow(x/(R.x*.904),2.6)),.62);
      float d = max(max(q.y-fr, x-rx), -.0725-q.y); float dy = 1.-smoothstep(.10,.16,uSoft); /* 한낮: 옷과 흙에서 되비친 빛이 챙 그늘의 가장자리를 푼다 */ vec3 w = vec3(.0045+.0020*dy+(.04+uSoft*.7+.055*dy)*t)+vec3(.0040,.0012,.0004); sh = mix(vec3(1.), smoothstep(-w,w,vec3(d)), uCap); }
    { vec3 r = vec3(.064,.082,.086), a = (p-vec3(0.,1.638,.030))/r, b = normalize(l/r); float ab = dot(a,b), e = sqrt(max(0.,dot(a,a)-ab*ab)); sh *= 1.-mix(mix(.70,.55,smoothstep(.10,.16,uSoft)),.86,smoothstep(.28,.42,uSoft)) /* 경기장은 빛이 여러 쪽에서 와서 턱 그늘이 옅다. 초상(넓은 등)은 그대로 */*smoothstep(vec3(1.30,1.25,1.22),vec3(.56,.66,.69),vec3(e))*smoothstep(.10,-.45,ab)*smoothstep(1.612,1.580,p.y)*smoothstep(.100,.066,p.z) /* 턱 앞은 가리지 않는다 */; }
#if SKQ > 1
    if (p.z > .06 && p.y > 1.56) { vec3 a = vec3(0.,1.690,uNose.y-.032), v = vec3(0.,uNose.x,uNose.y-.0125)-a, w = p-a; float b = dot(l,v), c = dot(v,v), d = dot(l,w), e = dot(v,w), s = clamp((e-b*d)/max(c-b*b,1e-7),0.,1.), t = s*b-d; if (t > .004) { float r = mix(.0050,.0112,s), h = length(w+l*t-v*s)-r, k = .0016+(.03+uSoft*.6)*t; sh *= mix(vec3(1.), smoothstep(vec3(-k)-vec3(.0022,.0008,.0003), vec3(k)+vec3(.0022,.0008,.0003), vec3(h)), smoothstep(.006,.018,t)*.72); } }
#endif
    return mix(vec3(1.), sh, uShk);
  }
`;
  /* 털 자리: 살결 재질(뿌리)과 털 겹(g4-hair.js)이 같은 식을 써서 뿌리와 털이 어긋나지 않는다 */
  G.furGL = `uniform sampler2D tFur; uniform vec4 uBd,uHr; uniform float uSb; /* uBd 턱·코밑·턱끝의 숱, 진하기  uHr 숱, 구레나룻 끝 높이, 옆을 짧게 친 정도, 곱슬 */
  vec2 furS(vec3 p) { float a = atan(abs(p.x),p.z-.004); return vec2(a*.092+(p.y-1.69)*.40*smoothstep(2.8,1.9,a),(p.y-1.69)*mix(mix(.27,.86,uHr.z),1.,uHr.w))/.041; }
  vec2 furB(vec3 p) { float a = atan(p.x,p.z-.010); return vec2(a*.084+(p.y-1.60)*.30*clamp(p.x*40.,-1.,1.),(p.y-p.z*.62)*(uBd.w < .7 ? .85 : .42))/(uBd.w < .7 ? .027 : .032); }
  /* 다발: 멀어서 가닥 결이 뭉개져도 남는 굵은 결. furU 같은 그림을 성기게 읽는 자리, furC 다발의 밝기, furV 다발 사이로 살이 비치는 정도 */
  vec2 furU(vec2 u) { return vec2(u.x*.34+.37,u.y*.58+.37); }
  float furC(float r) { return clamp((r-.5)*4.0+.5,0.,1.); }
  float furV(float w, float g) { return smoothstep(-.10,.75,w*1.25-.62+clamp((g-.28)*1.5+.5,0.,1.)); }
  float gau(float x) { return exp(-x*x); }
  /* 수염: 뺨 선은 구레나룻에서 내려오다 입꼬리로 휘고, 뺨과 목에서 2cm 에 걸쳐 성겨진다. 콧수염은 코 밑에서 입꼬리 바깥으로 처진다. lp 흐리게 읽은 입술: 입술 둘레 3mm 는 비운다 */
  float brdW(vec3 p, float lp) {
    float x = abs(p.x), y = p.y, z = p.z, t = clamp((.104-z)/.088,0.,1.), yc = 1.627+.050*t*t, yn = 1.547+clamp((.066-z)*.55,0.,.042);
    float jw = smoothstep(yc+.005,yc-.020,y)*smoothstep(yn-.006,yn+.018,y)*smoothstep(-.004,.024,z);
    float yt = 1.6462-.72*max(x-.011,0.), yb = 1.6250-.62*max(x-.014,0.), ms = smoothstep(yt+.0012,yt-.0078,y)*smoothstep(yb-.0030,yb+.0030,y)*smoothstep(.0395,.0270,x)*smoothstep(.080,.094,z)*(1.-.40*gau(x/.0032)*smoothstep(1.632,1.640,y));
    float cn = smoothstep(1.15,.50,length(vec2(x/.033,(y-1.583)/.028)))*smoothstep(.040,.070,z), cr = smoothstep(.0135,.0020,abs(x-mix(.0255,.0325,smoothstep(1.590,1.618,y))))*smoothstep(1.580,1.592,y)*smoothstep(1.6400,1.6235,y)*smoothstep(.060,.080,z)*min(uBd.y,uBd.z);
    /* 아랫입술 밑은 가운데 털 다발만 짙고 양옆은 성기다 */ float sd = .34*gau((x-.0120)/.0085)*gau((y-1.6020)/.0050)*smoothstep(.085,.098,z), lo = smoothstep(1.614,1.607,y);
    return (1.-(1.-jw*uBd.x)*(1.-ms*uBd.y)*(1.-cn*uBd.z)*(1.-cr))*(1.-smoothstep(mix(.06,.012,lo),.42,lp))*(1.-sd);
  }
  /* 옆머리: 그림이 없는 곳까지 식으로 잇는다. 관자놀이 앞선은 위로 갈수록 앞으로, 귀 옆에서는 귀 쪽으로 좁아지며 귀 가운데 높이에서 끝난다. 귀는 비운다(부위 그림이 없으면 uSb 뒤쪽을 자른다) */
  float sidW(vec3 p) { float y = p.y, zf = .0405+.25*max(0.,y-1.704)-.95*clamp(1.698-y,0.,.030); return smoothstep(zf+.0035,zf-.0060,p.z)*smoothstep(-.007,.001,p.z)*mix(smoothstep(uSb,uSb+.006,p.z),1.,smoothstep(1.698,1.706,y))*smoothstep(uHr.y-.004,uHr.y+.012,y)*step(.055,abs(p.x))*smoothstep(.0842,.0816,abs(p.x)); }
  /* 옆과 뒤를 짧게 친 정도(uHr.z): 귀 바로 위와 목덜미에서만 조금 옅고 3cm 위에서 다 찬다. 실제 야구 선수는 모자 밑으로 옆머리·구레나룻·뒷머리가 짙게 보인다 */
  float hairC(vec3 p) { float a = atan(abs(p.x),p.z-.004), y0 = mix(1.664,1.588,smoothstep(1.50,2.35,a)); return mix(1.,mix(.42,1.,smoothstep(y0-.004,y0+.034,p.y)),uHr.z*smoothstep(.9,1.15,a)); }
  /* 옆머리 자리: 여기서는 사진이 살을 보이더라도 머리카락을 심는다(정면 사진에는 옆머리가 거의 찍히지 않는다) */
  float sidZ(vec3 p) { return smoothstep(.050,.058,abs(p.x))*smoothstep(.068,.057,p.z); }
  /* 귀 바로 위: 머리카락이 귀에 닿는다(부위 그림은 귀에서 몇 mm 떨어져 끝나 허연 테가 남는다). 귀 뒤로 갈수록 올라간다 */
  float earT(vec3 p) { float y0 = mix(1.679,1.692,smoothstep(-.014,-.038,p.z)); return smoothstep(y0,y0+.008,p.y)*smoothstep(-.046,-.034,p.z)*smoothstep(.030,.020,p.z)*step(.055,abs(p.x)); }
  /* 머리숱 w. 구레나룻은 아래로 갈수록 귀 쪽으로 좁아지고 길이는 선수마다 다르다(uHr.y). 부위 그림이 없으면 옆머리 식과 합친다 */
  float hairW(vec3 p, float w) { float s = smoothstep(.02,.028,p.z)*step(.05,abs(p.x)), zf = .0600-.42*max(0.,1.700-p.y); w = smoothstep(.06,.94,w)*mix(1.,smoothstep(uHr.y-.004,uHr.y+.012,p.y),smoothstep(0.,.008,p.z)*step(.05,abs(p.x)))*mix(1.,smoothstep(zf+.0050,zf-.0090,p.z),s*step(p.y,1.706)); return (uSb > 0. ? max(w,sidW(p)) : max(w,earT(p)))*hairC(p); }
  /* 머리카락 자리의 가장자리에서 안쪽으로 얼마나 들어왔나. 부위 그림을 한 점이 4mm 인 크기로 흐리게 읽는다. 0 가장자리 ~ 1 안쪽 1cm */
  float hairE(sampler2D t, vec2 u) { return smoothstep(.40,.96,textureLod(t, u, log2(float(textureSize(t,0).x))-7.).b); }
  /* 숱을 고르지 않게 */
  float furN(float w, float n) { return clamp(w+(n-.5)*.85*smoothstep(0.,.30,w)*smoothstep(1.,.60,w),0.,1.); }
  /* 가닥이 남는 정도: 숱 w 에 못 미치는 번호의 가닥은 사라진다 */
  float furX(float w, float id) { return smoothstep(-.10,.10,w*1.20-.10-id)*(.28+.72*smoothstep(.10,.80,w)); }
  float furF(vec2 u) { vec2 a = dFdx(u), b = dFdy(u); return clamp((.5*log2(max(max(dot(a,a),dot(b,b)),1e-12))+8.-1.1)/1.7,0.,1.); }
`;
  const PARS = `uniform sampler2D tArm,tArmN,tDt,tM,tM2,tP; uniform vec4 uPe; uniform float uPh,uPhe,uDsp,uRe,uPg,uBk,uBs; uniform sampler2D tBd;
  /* 수염 본: 지어낸 얼굴 사진에서 뗀, 털이 살을 덮은 정도. uBk 0 덥수룩 1 짧게 2 며칠 안 깎음 3 턱+콧수염 4 콧수염, uBs 세기 */
  vec2 bdU(vec2 u, float k) { return vec2((u.x+mod(k,2.))*.5, (clamp((u.y-.2285156)/.625,.004,.996)+(k < 1.5 ? 1. : 0.))*.5); }
 /* 사진 층: uPh 살결에서의 세기, uPhe 눈, uDsp 초상(사진 밝기 그대로 화면에), uRe 초상에서 조명을 얹는 세기 */ uniform vec3 uTone,uArm,uNeck,uIris,uNrm,uHue; uniform float uHk,uPb,uBrg,uPl,uSat,uBrm,uRlN,uRlS,uRlA,uRlB; uniform vec4 uBrw; uniform vec4 uSlv,uGlv,uBeard,uEye,uEye2,uF; uniform vec3 uHairC,uBeardC; uniform vec2 uGz,uNose; uniform vec3 uHl; uniform float uLid,uLr,uBlk,uSlvR,uHide,uHt,uCap,uShk,uSoft,uDs,uOilK,uShv,uOld,uHp,uHdr; uniform mat3 uHv; varying vec3 vK, vRest; varying vec4 vH; varying float vCv;
${G.furGL}  float hsh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
  float vns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
  /* 표정 주름: 웃으면 눈꼬리와 코 옆, 힘을 주면 미간까지. 0~1 */
  float wrk(vec3 p) {
    float x = abs(p.x), y = p.y, sm = uF.y, ef = uF.w; vec2 q = vec2(x-.0470,y-1.6850); float l = length(q), a = atan(q.y,q.x), nx = .0195+.0175*smoothstep(1.650,1.614,y);
    float r = min(1.,sm*.9+ef*.8)*smoothstep(.003,.0065,l)*smoothstep(.020,.011,l)*smoothstep(1.0,.5,abs(a+.12))*pow(.5+.5*cos(a*10.+l*120.+.6),6.)*.8;
    r += min(1.,sm*.8+ef*.5)*smoothstep(.0050,.0002,abs(x-nx))*smoothstep(1.604,1.616,y)*smoothstep(1.654,1.646,y);
    r += ef*(smoothstep(.0022,.0004,abs(x-.0060))*smoothstep(1.689,1.694,y)*smoothstep(1.711,1.703,y)); return clamp(r,0.,1.)*smoothstep(.055,.075,p.z);
  }
${HDSH}  struct SkinM { vec3 diffuseColor; float roughness; vec3 nr,ng,nb; vec3 w; float kind,spec,r1,r2,k2,f0,f90,thin; };
  /* 부드러운 경계: 넓은 빛과 살 속 번짐을 합친 폭 w 만큼 흐린 코사인 */
  vec3 soft3(vec3 x, vec3 w) { return .5*(x+sqrt(x*x+.6366*w*w))*(1.-.42*w*w); }
  /* 머리의 둥근 면. 사진에는 눈두덩·코·입술의 음영이 이미 있으므로 빛은 이 면으로 받는다. 턱 밑면은 땅을 보고, 그 뒤의 목(n)은 둥근 기둥으로 받아서 얼굴과 같은 살로 보인다 */
  vec3 rnd(vec3 p) { float y = p.y-1.660, n = smoothstep(1.568,1.546,p.y)*smoothstep(.086,.070,p.z)*(1.-uDsp), e = uF.y+uF.w*.35; vec3 r = normalize(vec3(p.x/.0066, mix(y/(y < 0. ? mix(.074,.052,uDsp) : .052)+min(p.y-1.557,0.)/.0062, .12, n), (p.z-.006)/.0108));
    /* 웃거나 힘을 주면 볼이 솟는다: 솟은 볼의 위쪽은 빛을 더 받고 아래쪽은 그늘진다 */ if (e > .02) { vec2 q = vec2(abs(p.x)-.044,p.y-1.659)/vec2(.0175,.0130); r = normalize(r+vec3((p.x < 0. ? -q.x : q.x)*.30, q.y*(q.y > 0. ? .60 : .20), 0.)*(exp(-dot(q,q))*e*step(.05,p.z))); } return r; }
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
  /* 한 화소가 얼굴에서 차지하는 크기. 이웃 화소와의 차이라서 갈래로 나뉘기 전에 구해 둔다. sz 1 = 얼굴 폭이 45화소쯤으로 작게 보일 때, 0 = 110화소가 넘을 때 */ vec2 rDx = dFdx(vRest.xy), rDy = dFdy(vRest.xy); float pxm = length(fwidth(vRest)), sz = smoothstep(mix(.0019,.0009,uDsp),mix(.0044,.0028,uDsp),pxm);
  float isArm = step(.01, vK.x), kind = 0., hrS = 0., rgS = .5, oil = .12, cav = 0., wet = 0.; vec3 nT = vec3(0.,0.,1.), eN = vec3(0.,0.,1.), eD = vec3(0.,0.,1.); vec2 dn = vec2(0.); float eSh = 1., eGl = 0., thn = -1., lpM = 0., eFar = 0., rl = 0., eK = 0., nGt = smoothstep(.10,.16,uSoft)*(1.-uDsp); /* nGt 밤·저녁·돔  eK 눈두덩: 사진에 찍힌 음영으로 충분하므로 조명이 한 번 더 어둡게 하지 않는다 */ if (uDsp < .5 && vRest.z > .05) { vec4 ey = vRest.x < 0. ? uEye2 : uEye; vec2 eq = vec2((abs(vRest.x)-abs(ey.x))/.027,(vRest.y-ey.y-.004)/.017); eK = smoothstep(1.,.25,dot(eq,eq))*mix(.42,.60,nGt); }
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
    diffuseColor.rgb *= c*uArm*uNrm*vec3(.93,.935,.90)*(1.+blot*vec3(.03,.09,.10)); { vec3 q = diffuseColor.rgb; diffuseColor.rgb = mix(vec3(dot(q,vec3(.3,.6,.1))), q, uSat-.13+.03*uDsp); /* 팔 사진은 얼굴보다 주황이 짙다: 같은 사람의 살로 보이게 빛깔을 조금 뺀다 */ } oil = mix(.10,.16,hnd); rgS = .5;
    if (on > .5 && vK.x < 1.93) { diffuseColor.rgb = uSlv.rgb; kind = 1.; nT = vec3(0.,0.,1.); rgS = .74; } if (uGlv.w > .5 && vK.x > 1.94) { diffuseColor.rgb = uGlv.rgb*(vK.x < 2.04 ? .8 : 1.); kind = 1.; nT.xy *= .5; rgS = .6; }
  } else if (vK.y > .7) {
    /* 눈: 쉬는 자세의 눈알 공 위에서 계산한다 */
    kind = 2.; float sd = vRest.x < 0. ? -1. : 1.; vec4 ey = sd < 0. ? uEye2 : uEye; vec3 q = vRest-vec3(abs(ey.x)*sd,ey.yz), n = normalize(q), g = normalize(vec3(uGz.x+sd*.035,uGz.y,1.)), V = uHv*normalize(vViewPosition), t = n-g*dot(n,g); float r = length(t)*ey.w, ri = .00595, front = step(0.,n.z);
    float k = saturate(1.-r/.0074); vec3 dp = V-g*dot(V,g); vec3 u3 = t*ey.w-dp/max(dot(V,g),.35)*.0021*sqrt(k); float ru = length(u3), a = atan(u3.y,u3.x); float ir = smoothstep(ri+.00045,ri-.00045,mix(r,ru,.7)), fp = pxm; /* 눈이 몇 화소뿐이면 흰자와 눈동자가 번갈아 깜박이지 않게 평균으로 */ ir = mix(ir,.55,smoothstep(.0030,.0085,fp)); eFar = smoothstep(.0012,.0060,fp);
    float fb = vns(vec2(a*9.5,ru*420.))*.55+vns(vec2(a*21.+7.,ru*900.))*.45, pu = .00205; vec3 ic = uIris*(.62+.76*fb)*(1.+.30*smoothstep(.0036,.0022,ru)); ic *= mix(1.,.32,smoothstep(ri*.66,ri*1.02,ru)); ic *= smoothstep(pu-.0003,pu+.0005,ru)*.93+.07;
    float vx = smoothstep(.0055,.012,abs(q.x)), ve = smoothstep(.62,.95,vns(vec2(q.x*900.+vns(q.yx*700.)*3.,q.y*1900.)))*vx; vec3 sc = vec3(.60,.525,.475)*mix(vec3(1.),vec3(1.,.79,.72),vx*.70+ve*.50); /* 안쪽 구석은 붉은 살, 양 끝은 그늘 */ sc *= mix(vec3(1.),vec3(.86,.50,.44),smoothstep(-.0078,-.0118,q.x*sd)*.85)*mix(1.,.50,smoothstep(.0075,.0125,abs(q.x)));
    diffuseColor.rgb = mix(sc, ic, ir); eD = normalize(mix(n, normalize(g*1.2-t*.8), ir)); vec3 cn = normalize(g*sqrt(max(.05,1.-min(r*r/.0000608,.95)))+t/max(length(t),1e-4)*min(r/.0078,.97)); eN = normalize(mix(n, cn, smoothstep(ri+.0011,ri-.0009,r)));
    /* 윗눈꺼풀과 속눈썹이 드리우는 그늘. 눈꺼풀 끝(uLid)은 눈 모양을 따라 양 끝에서 내려온다 */ float lid = mix(uLid,-.0012,uF.x)-26.*q.x*q.x; eSh = smoothstep(lid+.0003,lid-.0040,q.y)*.74+.26; eSh *= mix(.60,1.,smoothstep(.0125,.0080,abs(q.x))); eGl = 1.; rgS = .10;
#if SKP > 0
    { /* 사진 속의 눈: 정면에서 본 그림을 눈알에 그대로 비춘다. 시선은 홍채 둘레만 조금 밀어 옮긴다 */ vec2 e2 = vRest.xy-(sd > 0. ? uPe.xy : uPe.zw), gs = uGz*vec2(.0118,.0080)*(1.-uDsp)*smoothstep(.0135,.0045,length(e2*vec2(.8,1.))), f2 = clamp((e2-gs)/vec2(.0370,.0190)+.5,.012,.988); vec2 pu = vec2(652.+184.*((sd > 0. ? 0. : 1.)+f2.x), 182.*f2.y)/1024.; vec2 gk = vec2(4.857,9.354), gx = rDx*gk, gy = rDy*gk; vec3 pe = textureGrad(tP, pu, gx, gy).rgb; pe = clamp(pe+(pe-textureGrad(tP, pu, gx*4.6, gy*4.6).rgb)*.50, pe*.55, pe*1.40); /* 줄여 그리면 흐려지는 홍채 둘레와 반짝임을 또렷하게 */ { /* 작게 보이면 홍채와 흰자와 반짝임이 한데 섞여 잿빛의 먼 눈이 된다: 홍채 자리는 눈동자 색보다 밝지 않게 하고, 흰자는 까만 틈으로 뭉개지지 않게 조금 밝힌다 */ float im = smoothstep(.0076,.0052,length(e2-gs)); pe = mix(pe, min(pe, max(uIris*.62,vec3(.052,.038,.031))), im*max(sz,.55*(1.-uDsp))); pe *= 1.+mix(.12,.20,nGt)*(1.-im)*sz; } diffuseColor.rgb = mix(diffuseColor.rgb, pe*uPg*dot(uNrm,vec3(.3,.6,.1)), uPhe); eSh = mix(eSh,1.,uPhe); diffuseColor.rgb *= 1.-.10*uCap*(1.-uDsp)*(1.-sz); /* 챙 밑의 눈은 흰자까지 어둡다 */ rl = uPhe*(1.-uDsp); }
#endif
  } else {
    vec3 c = texture2D(map, vMapUv).rgb; nT = texture2D(normalMap, vMapUv).xyz*2.-1.; float ev = step(.3, vK.y); wet = smoothstep(.03,.06,vK.y)*(1.-smoothstep(.10,.30,vK.y));
    if (uOld > .5) { float hk = smoothstep(.22,.5,dot(c,vec3(.3,.6,.1))/max(.004,dot(uNeck,vec3(.3,.6,.1))))*smoothstep(.075,.055,vRest.z); c = mix(c, uNeck*(.95+blot*.16), max(smoothstep(1.566,1.552,vRest.y), hk*smoothstep(1.594,1.572,vRest.y))); nT.xy *= mix(smoothstep(1.535,1.565,vRest.y), smoothstep(1.560,1.590,vRest.y), hk); }
    if (ev > .5) { kind = 3.; rgS = .42; dn = vec2(0.); float op = smoothstep(.05,.34,uF.y+uF.z*.8+uF.w*.55), ax = abs(vRest.x); /* 다문 입: 옆으로 선 잇몸 벽이 입꼬리 살을 뚫고 한 화소 세로줄로 비치는 일이 있다. 어차피 보이지 않는 자리이므로 그리지 않는다 */ if (uF.y+uF.z+uF.w < .03 /* 조금이라도 벌어지면 그린다: 빼면 이 자리로 뒤의 잔디와 관중이 비친다 */ && (ax > .0205 || abs(dot(normalize(vNormal),normalize(vViewPosition))) < .15)) discard; float tw = smoothstep(.10,.34,uF.y+uF.w*.6+max(uF.z-.36,0.)*1.4); /* 웃거나 이를 악물 때만 이가 하얗게 보인다 */ /* 입을 거의 다물거나 숨 쉬느라 조금 벌렸을 때는 이가 흰 줄로 비치지 않는다 */
      if (vK.y > .47) { /* 이: 점마다의 법선으로 빛을 받으면 교정기를 낀 듯 번쩍이는 점이 된다. 이틀(활 모양)의 고른 면으로 빛을 받고, 이 사이의 금은 옅은 그늘로만 넌지시 그린다 */ kind = 4.; rl = 1.-uDsp; eD = normalize(vec3(vRest.x/.00060,.18/.0235,(vRest.z-.098)/.00055)); float up = step(.0410,vMapUv.y), ed = smoothstep(.80,.25,dot(uHv*normalize(vNormal),eD))*smoothstep(.0011,.0004,pxm), y = vRest.y-1.6158;
        diffuseColor.rgb *= vec3(.70,.575,.42)*mix(1.,.66,ed)*mix(1.,.70,smoothstep(.0020,.0105,y)*up) /* 윗입술 그늘 */*mix(.52,1.,up) /* 아랫니는 윗니와 입술 뒤로 물러나 있다 */*mix(1.,.22,smoothstep(.009,.023,ax))*mix(vec3(.12,.08,.07),vec3(1.),op*mix(.08,1.,tw)); }
      else { /* 이 사이로 보이는 잇몸은 분홍빛, 그 안쪽은 어둡다 */ c = mix(c*vec3(.80,.62,.56), vec3(.40,.165,.140), smoothstep(1.6190,1.6235,vRest.y)*smoothstep(.092,.104,vRest.z)); diffuseColor.rgb *= c*mix(vec3(.10,.07,.065),vec3(1.),op*mix(.20,1.,tw))*mix(1.,.30,smoothstep(.008,.024,ax)); } }
    else {
      vec4 mA = vec4(0.), mB = vec4(0.); float lpB = 0.;
#if SKM > 0
      mA = texture2D(tM, vMapUv); mB = texture2D(tM2, vMapUv); lpB = textureLod(tM, vMapUv, 2.6).r;
#endif
      /* 눈썹: 사진의 털 한 올 한 올이 또렷하면 빗살을 붙인 것 같다. 조금 흐린 그림을 섞어 숱으로 보이게 한다. bf 1 = 멀리 작게 보일 때(조금 짙게) */ float bf = 1.;
#if SKM > 0
      { vec2 ts = vec2(textureSize(map,0)), gx = dFdx(vMapUv)*ts, gy = dFdy(vMapUv)*ts; float lo = log2(ts.x)-8., ln = .5*log2(max(max(dot(gx,gx),dot(gy,gy)),1e-6)), q = smoothstep(.02,.35,mA.g)*mix(.72,.30,sz); bf = smoothstep(-.5,1.5,ln-lo); c = mix(c, textureLod(map, vMapUv, max(lo,ln)).rgb, q); }
#endif
      /* 사진 층을 섞는다. cA 빛을 뺀 색(수염·눈썹이 어디인지 가를 때만 쓴다)  Rl 사진에 담긴 빛(수염을 덮은 자리에도 같은 음영을 입힌다)  fr 사진에 실제로 찍힌 앞쪽 */ vec3 cA = c, Rl = vec3(1.); float kp = 0., fr = 0., ph = 0., ps = 1., pe = 0., mo = uPb < 0. && uBd.x+uBd.z < .01 ? 1. : 0., pb = mix(uPb, -uPb, mo); /* mo 콧수염만 기른 사람이 콧수염 사진을 쓸 때: 콧수염은 사진 그대로, 볼과 턱에 찍힌 점은 면도한다  ph 관자놀이에서 사진에 머리카락이 찍힌 자리, ps 그 가닥의 밝기, pe 살로 덮을 자리 */
#if SKP > 0
      { vec3 hn = uHv*normalize(vNormal), hr = rnd(vRest); /* 사진에서 비스듬히 찍힌 볼 옆은 어둡다: 초상에서는 그대로가 얼굴의 둥근 맛이고, 옆에서도 보는 경기에서는 덜 쓴다 */ kp = uPh*mix(.30+.70*smoothstep(.12,.62,mix(hn.z,max(hn.z,hr.z),min(uRlN,1.))),1.,uDsp); fr = smoothstep(mix(.08,-.30,smoothstep(.002,.012,vRest.z)),mix(.40,.02,smoothstep(.002,.012,vRest.z)),hn.z)*smoothstep(1.756,1.742,vRest.y); if (pb > 0.) Rl = mix(vec3(1.), clamp(textureLod(tP, vMapUv, log2(float(textureSize(tP,0).x))-5.).rgb*uPg/max(textureLod(map, vMapUv, log2(float(textureSize(map,0).x))-5.).rgb,.01), .35, 1.5), kp); vec3 pc = texture2D(tP, vMapUv, uDsp*.4-.4).rgb; if (uDsp > .5) pc = clamp(pc+(pc-texture2D(tP, vMapUv, 1.6).rgb)*.40, pc*.7, pc*1.3); /* 초상: 줄여 그리며 흐려진 눈썹·속눈썹·입술을 되살린다 */ /* 사진에 찍힌 볼 옆과 턱 밑의 그늘은 덜어 낸다(lo 바탕색에 견준 사진의 큰 밝기): 경기에서는 구장의 빛이 그늘을 만든다 */ if (uDsp < .5) { /* 정면 사진에서 비스듬히 찍혀 늘어난 볼 옆의 수염은 살에 돋을새김을 한 것처럼 보인다: 사진에서는 큰 밝기만 받고 털은 바탕 그림의 것을 쓴다 */ float ax = abs(vMapUv.x-.5), z = smoothstep(.205,.240,ax)*smoothstep(.360,.335,ax)*smoothstep(.410,.450,vMapUv.y)*smoothstep(.690,.645,vMapUv.y); if (z > .01) pc = mix(pc, textureLod(tP, vMapUv, log2(float(textureSize(tP,0).x))-4.8).rgb*min(c/max(textureLod(map, vMapUv, log2(float(textureSize(map,0).x))-4.8).rgb,vec3(.01)),vec3(1.12)), z*.92); }
      float sd = max(smoothstep(.12,.20,abs(vMapUv.x-.5)), smoothstep(.395,.350,vMapUv.y))*(1.-uDsp), lp = log2(float(textureSize(tP,0).x)), pn = dot(textureLod(tP, vMapUv, lp-6.).rgb,vec3(.3,.6,.1)), lo = pn*uPg/max(dot(textureLod(map, vMapUv, log2(float(textureSize(map,0).x))-6.).rgb,vec3(.3,.6,.1)),.01), gn = .92/max(lo,.01), nk = smoothstep(1.560,1.539,vRest.y)*smoothstep(.0,.03,vRest.z); if (nk > 0.) pc = mix(pc, textureLod(tP, vec2(vMapUv.x, max(vMapUv.y,.240)), log2(float(textureSize(tP,0).x))-4.585).rgb, nk); /* 목 아래: 사진이 끝나는 자리의 띠를 흐려서 지운다 */ if (vMapUv.y < .400) gn = mix(gn, .90*dot(textureLod(tP, vec2(.43,.48), lp-5.).rgb+textureLod(tP, vec2(.57,.48), lp-5.).rgb, vec3(.15,.3,.05))/max(pn,.01), smoothstep(.400,.365,vMapUv.y)); /* 목은 바탕 그림에서 볼보다 밝다: 사진의 볼 밝기에 맞춘다 */ vec3 sk = vec3(0.); { float ax = abs(vMapUv.x-.5), hz = (1.-uDsp)*smoothstep(.765,.795,vMapUv.y)*smoothstep(.272,.305,ax)*(1.-smoothstep(.2,.6,mB.g))*(1.-smoothstep(.02,.2,mA.g)); if (hz > .01) { /* 관자놀이: 사진 속 머리카락을 볼 옆 그늘로 여겨 밝히면 심은 머리 앞에 갈색 띠가 남는다. 관자놀이에서 구레나룻으로 비스듬히 내려오는 선 위는 머리색으로 잇고, 선 앞의 살에 찍힌 것은 바로 앞의 살빛으로 덮는다(볼수염이 이어진 사람은 수염이 시작하는 높이부터 비켜 간다) */ const vec3 L3 = vec3(.3,.6,.1); float sx = sign(vMapUv.x-.5), a0 = dot(pc,L3), a7 = dot(textureLod(tP, vMapUv, lp-7.).rgb,L3), ck = max(dot(textureLod(tP, vec2(.5+sx*.27,.70), lp-5.).rgb,L3),.01); ps = clamp(a0/max(a7,.004),.45,1.9); pe = hz*smoothstep(.0075,-.0055,vRest.y-1.7135-.9*(vRest.z-.0405)+(ps-1.)*.006 /* 가닥마다 끝이 달라 칼로 자른 자국이 나지 않는다 */)*smoothstep(.0360,.0425,vRest.z-step(.5,uBd.x)*step(.95,uBd.w)*max(0.,1.690-vRest.y))*smoothstep(.80,.55,a7/ck); if (uHr.x < .5) pe = hz*smoothstep(.766,.850,vMapUv.y)*max(smoothstep(.90,.66,(a0+a7)*.5/ck),smoothstep(.830,.880,vMapUv.y)); /* 머리를 민 사람: 볼수염은 귀 위로 가며 서서히 옅어진다 */ ph = uHr.x < .5 ? 0. : hz*smoothstep(.46,.28,a7/ck)*(1.-pe); { vec2 us = vec2(.5+sx*min(ax,.335), min(vMapUv.y,.84)-.03); vec3 b = textureLod(map, us, log2(float(textureSize(map,0).x))-6.).rgb, t = textureLod(tP, us, lp-6.).rgb*uPg; float g1 = clamp(.92*dot(b,L3)/max(dot(t,L3),.01),1.,1.8); sk = mix(b, t*g1, kp); if (uHr.x < .5) sk = mix(sk, c, smoothstep(.040,.016,vRest.z)*.85); cA = mix(cA, b, pe); gn = mix(mix(gn, g1, hz) /* 머리카락 바로 앞의 살이 테처럼 밝아지지 않게 */, 1., ph); } } } pc *= mix(1., clamp(gn,1.,1.8), sd); c = mix(mix(c, pc*uPg, kp), sk, pe); rl = kp*(1.-uDsp); if (uDsp < .5 && mA.g > .02) { /* 경기: 눈썹 털 사이로 살빛이 조금 비친다. 그대로 두면 방송 색감에서 새까만 붓자국으로 뭉친다 */ vec3 av = textureLod(tP, vMapUv, log2(float(textureSize(tP,0).x))-5.2).rgb*uPg; c = mix(c, av*vec3(1.,.86,.76), kp*mA.g*.15*(1.-sz)*smoothstep(.60,.15,dot(c,vec3(.3,.6,.1))/max(dot(av,vec3(.3,.6,.1)),.01))); } }
#endif
      /* dk 그려진 머리카락·눈썹. 살은 얼룩진 색기를 고르고, 볼·코·귀에 핏기를 준다. 입술은 살보다 조금 짙게, 눈썹은 또렷하게 */
      const vec3 LW = vec3(.3,.6,.1); float lm = dot(cA,LW);
      /* 수염이 날 수 있는 자리(입술·콧구멍·귀는 빼고) */ float brg = vRest.y < 1.672 ? smoothstep(1.672,1.660,vRest.y)*smoothstep(1.520,1.535,vRest.y)*smoothstep(-.014,.002,vRest.z)*(1.-smoothstep(.10,.5,mA.r))*(1.-smoothstep(.2,.6,mB.g))*(1.-smoothstep(.026,.020,abs(vRest.x))*smoothstep(1.6430,1.6465,vRest.y)*step(.09,vRest.z)) : 0.;
      if (pb > 0. && vRest.y < 1.672) { /* 수염 난 얼굴 사진을 수염 없는 선수가 쓸 때: 짙은 곳을 살색으로 덮는다 */ float l = min(lm, mix(lm, dot(c,LW)/max(dot(Rl,LW),.5), kp))/pb /* 바탕색에는 없고 사진에만 남은 털(목으로 내려온 긴 수염)도 */, k = brg*smoothstep(.92,.62,l)*(1.-mo*smoothstep(1.6085,1.6150,vRest.y+max(0.,.026-abs(vRest.x))*.2)*smoothstep(.0435,.0365,abs(vRest.x))); { vec3 q = uHue*pb*(.91+.10*min(l,1.)); cA = mix(cA, q, k); c = mix(c, q*mix(Rl, max(Rl, vec3(.90)), smoothstep(1.572,1.586,vRest.y)*smoothstep(.055,.085,vRest.z)) /* 흐린 사진에 섞인 수염의 어두움은 빼고 */, k); } /* 윗입술에 걸친 사진 속 콧수염 */ { vec3 q = uHue*pb*vec3(.82,.53,.55); float j = (1.-mo)*mA.r*smoothstep(.52,.24,l)*.7*smoothstep(1.6190,1.6225,vRest.y); /* 다문 입의 금은 남긴다 */ cA = mix(cA, q, j); c = mix(c, q*Rl, j); } nT.xy *= 1.-.85*k; lm = dot(cA,LW); }
      /* 사진의 짙은 눈썹·수염을 선수의 머리색·수염색으로 옮긴다. 가닥마다의 진하고 옅음은 남긴다(검은 머리는 w 가 0 이라 그대로). uPl 1: 금발·빨강 머리 사진을 짙은 머리 선수가 쓸 때. 털이 옅으므로 살보다 조금만 어두워도 털로 본다 */
      if (uBrw.w+uBrg > .01) { float q = mix(smoothstep(.20,.05,lm), smoothstep(.285,.165,lm), uPl), g = uBrg*(1.-mA.g)*mix(mB.r*(1.-mA.r)*(1.-step(1.645,vRest.y)*step(abs(vRest.x),.022)), brg*(1.-smoothstep(.024,.013,abs(vRest.x))*smoothstep(1.6340,1.6400,vRest.y)*step(.09,vRest.z)) /* 콧구멍 밑 그늘은 털이 아니다 */, uPl), cv = 1.; float t = mix(min(.42+13.*lm,1.40), .55+1.5*smoothstep(.03,.26,lm), uPl);
#if SKP > 0
        if (kp > .01) { float r = dot(c,LW)/max(dot(textureLod(tP, vMapUv, log2(float(textureSize(tP,0).x))-5.4).rgb,LW)*uPg,.004); t = mix(t, clamp(r*1.05,.34,2.3), kp*.8); cv = mix(1., .38+.62*smoothstep(1.35,.80,r), kp); } /* 둘레보다 얼마나 짙은 가닥인지. 털 사이로 비치는 살은 덜 칠한다 */
#endif
        c = mix(c, uBrw.rgb*t, q*mA.g*uBrw.w*cv); c = mix(c, uBeardC*t, q*g); }
      if (uDsp < .5 && brg > .01) c.gb = mix(c.gb, min(c.gb, c.r*vec2(.86,.78)), brg); /* 희끗한 수염: 사진을 살빛에 맞추며 흰 털에 비치게 된 푸른 기와 잔디에서 되비친 초록 기를 뺀다(살은 늘 이보다 붉어 그대로다) */
      float dk = max(smoothstep(.075,.030,lm), mA.g*smoothstep(.20,.07,lm)); c = mix(c, uHue*dot(c,LW), (1.-kp)*uHk*(1.-dk)*(1.-mA.r)*smoothstep(.02,.06,lm)); /* 웃거나 입을 벌려 얇게 당겨진 입술은 붉은 기가 빠져 살빛에 가까워진다 */ c = mix(c, uHue*dot(c,LW)*1.05, mA.r*(1.-uDsp)*mix(.08,.62,smoothstep(.12,.65,uF.y+uF.z*.7+uF.w*.3))); c *= uTone*mix(uNrm,mix(vec3(1.),vec3(dot(uNrm,LW)),kp),dk); oil = vH.x; lpM = mA.r;
      c *= mix(vec3(1.), vec3(.88,.80,.80), mA.r*.9*(1.-kp))*mix(vec3(1.), mix(vec3(.94,.92,.91), vec3(.74,.70,.68), bf), mA.g*dk*(1.-.8*uBrw.w)*(1.-kp)); { /* 작게 보일 때(sz): 가는 눈썹이 살색에 묻히지 않게 짙게 한다. 본디 굵고 짙은 눈썹은 더 검어지지 않고, 초상은 사진의 눈썹을 거의 그대로 둔다 */ vec3 q = c*mix(vec3(1.), vec3(.42,.38,.36), sz*(1.-.75*uDsp)*mA.g*(.60+.40*dk)*(1.-.8*uBrw.w)); c = mix(c, max(q, min(c, vec3(.046,.033,.027))), step(.02,mA.g)); }
      if (vRest.z > .05) { /* 속눈썹과 쌍꺼풀 선은 멀리서 한 화소보다 가늘다. 윗눈꺼풀 끝을 따라 그만큼 짙게 남겨야 웃거나 찡그려도 눈이 보인다 */ vec4 ey = vRest.x < 0. ? uEye2 : uEye; float x = abs(vRest.x)-abs(ey.x), y = vRest.y-ey.y, up = y-(uLr-26.*x*x), ls = max(sz,uF.x*.85); if (uF.x > .3 && kp > 0.) { /* 감은 눈꺼풀은 사진의 쌍꺼풀·속눈썹 줄이 늘어난 자리다. 눈 밑의 고른 살빛으로 덮는다 */ vec3 sk = textureLod(tP, vMapUv-vec2(0.,.045), log2(float(textureSize(tP,0).x))-5.2).rgb*uPg*uTone*dot(uNrm,LW); c = mix(c, sk*vec3(.86,.78,.76), kp*.85*smoothstep(.35,.85,uF.x)*smoothstep(1.,.45,dot(vec2(x/.0175,(y-.0015)/.0095),vec2(x/.0175,(y-.0015)/.0095)))); } /* 감은 눈에는 가까이서도 속눈썹 선이 있다 */ c *= 1.-vec3(.47,.50,.52)*ls*(1.-.45*rl)*smoothstep(mix(.0030,.0042,sz),.0008,up)*smoothstep(-.0030,-.0004,up)*smoothstep(.0180,.0125,abs(x)); /* 다 감으면 눈꺼풀 끝을 따라 짙은 속눈썹 선 하나가 남는다 */ if (uF.x > .3) c *= 1.-vec3(.80,.84,.86)*smoothstep(.35,.80,uF.x)*smoothstep(.0015,.0004,up)*smoothstep(-.0030,-.0006,up)*smoothstep(.0170,.0115,abs(x)); } c *= mix(vec3(1.), vec3(1.04,.80,.77), vH.y*.62*(1.-dk)*(1.-kp)); c *= 1.+blot*(1.-dk)*(1.-.7*kp)*vec3(.025,.075,.08); c *= 1.-cav*.12*vec3(.6,1.,1.);
      /* 코 옆에서 입꼬리로 지는 골, 눈꼬리 주름, 밀려 올라온 볼과 눈 사이의 주름 */
      if (uF.y+uF.w > .03) { vec4 ey = vRest.x < 0. ? uEye2 : uEye; float x = abs(vRest.x)-abs(ey.x); c *= (1.-wrk(vRest)*vec3(.36,.48,.50))*(1.-min(1.,uF.y*1.1+uF.w*.6)*vec3(.20,.28,.29)*gau((vRest.y-ey.y+.0128-9.*x*x)/.0019)*smoothstep(.0170,.0090,abs(x))*step(.06,vRest.z)); }
      /* 면도한 자국: 턱과 코밑이 아주 옅게 푸르스름하다 */ c = mix(c, c*vec3(.76,.80,.84), vH.w*uShv*(1.-dk)*(1.-kp));
      float bd = 0.; c *= mix(vec3(1.), vec3(.42,.34,.32), mB.b*.8*(1.-kp)*(1.-pe));
#if SKP > 0
      if (uBs > .01) { float k = uBk > 3.5 ? 0. : uBk, a = texture2D(tBd, bdU(vMapUv,k)).r, b = textureLod(tBd, bdU(vMapUv,k), 3.6).r, m = uBk > 3.5 ? smoothstep(1.6120,1.6185,vRest.y+max(0.,.026-abs(vRest.x))*.2)*smoothstep(.041,.033,abs(vRest.x)) : 1.; m *= uBs*smoothstep(1.692,1.664,vRest.y)*smoothstep(-.012,.004,vRest.z); /* 털 사이로 비치는 살은 조금 어둡고 푸르다 */ float lt = smoothstep(.045,.145,dot(uBeardC,LW)), hi = saturate(.5+(a-b)*1.5);
#if SKQ > 0
        { /* 털이 빽빽한 턱과 콧수염은 본이 한 색이라 가닥 그림으로 결을 넣는다. 콧수염만 기른 사람은 가장자리를 고르지 않게 풀고 살이 조금 비친다 */ vec4 f = texture2D(tFur, furB(vRest)); hi = saturate(hi+(f.r-.5)*.70*b); if (uBk > 3.5) m *= smoothstep(-.10,.42,a-.62*f.a)*(.66+.42*f.r); }
#endif
        c *= mix(vec3(1.), mix(vec3(.70,.72,.76), vec3(.70,.58,.50), lt), b*m*.75); float s = min(saturate(a*m*(1.05+.12*lt)),.93); vec3 hb = mix(uBeardC*mix(.75+.9*(1.-a), .50+1.05*hi, .6), (uBeardC*vec3(.98,1.13,1.14)+dot(uBeardC,LW)*.26)*vec3(1.,.78,.66)*(.20+.95*hi*hi), lt); /* 금발 수염: 뿌리는 어둡고 가닥만 밝다(한 색으로 칠하면 누런 띠를 붙인 것 같다) */ c = mix(c, hb*dot(Rl,LW), s); bd = s; }
      if (false) {
#else
      if (uBd.w > .01 && uPb >= 0. && vRest.y < 1.69 && vRest.z > -.01) {
#endif
 float w = brdW(vRest,lpB)*(1.-dk)*(1.-smoothstep(.2,.6,mB.g)); if (w > .004) {
#if SKQ > 0
        vec2 fu = furB(vRest); vec4 f = texture2D(tFur, fu); float fa = furF(fu); w = furN(w,f.a);
#else
        vec4 f = vec4(.5); float fa = 1.;
#endif
        if (uBd.w < .7) { /* 며칠 안 깎은 수염: 살갗의 작은 점으로만 */ float s = min(uBd.w/.52,1.), d = mix(furX(w,f.b)*smoothstep(.40,.78,f.g), w*.34, fa); c *= 1.-s*w*vec3(.21,.18,.155)*(1.-.6*smoothstep(.03,.15,dot(uBeardC,LW))); c = mix(c, uBeardC*1.4, s*d*.46); bd = s*d*.5; }
        else { float st = mix(furX(w*uBd.w,f.b)*smoothstep((1.-w)*.40+.02,(1.-w)*.40+.36,f.g), w*uBd.w*.7, fa), k = max(w*w*uBd.w*uBd.w*.76, st*.90), cl = 1.;
#if SKQ > 0
        vec4 h = texture2D(tFur, furU(fu)); k *= mix(1., furV(w,h.g), fa); cl = mix(1., .60+.85*furC(h.r), fa);
#endif
        c = mix(c, c*vec3(.68,.70,.73), smoothstep(0.,.5,w)*.9); c = mix(c, uBeardC*(.70+.9*f.r)*(1.+.5*(1.-w))*cl, k); bd = k; } } }
      /* 머리카락 뿌리: 숱이 옅어지는 곳에서는 한 가닥씩 남는다 */
      { float w = vH.z, hp = uHp*(1.-kp*fr*(1.-uBrw.w)*(1.-sidZ(vRest)));
#if SKQ > 1 && SKM > 0
        w = mix(texture2D(tM, vMapUv, 1.5).b, w, .5);
#elif SKM > 0
        w = mix(mA.b, w, .5);
#endif
        w = max(hairW(vRest,w), ph*.92) /* 관자놀이로 나온 사진 속 옆머리도 심은 머리와 같은 가닥으로 */; if (uHr.x < .5) { /* 머리를 민 사람: 가닥이 아니라 살 밑으로 비치는 푸르스름한 뿌리. 0.7 mm 점은 멀어지면 고른 그늘이 된다 */ float k = smoothstep(.05,.95,w)*(.30+.70*smoothstep(.060,.016,vRest.z)) /* 이마 쪽 경계가 줄로 보이지 않게 */*hp*(1.-smoothstep(.42,.80,mB.g)), n = mix(.5, vns(vec2(atan(abs(vRest.x),vRest.z-.004)*.09,vRest.y)*1500.), smoothstep(.0011,.0004,pxm)); c = mix(c, c*vec3(.66,.67,.71)*(.78+.44*n), k*.72); w = 0.; } float cl = 1., er = 1.-smoothstep(.42,.80,mB.g); /* 귀 둘레는 가닥 잡음 없이 매끈하게 */ if (w*er > .004 && vRest.y > 1.575) {
#if SKQ > 0
        vec2 fu = furS(vRest); vec4 f = texture2D(tFur, fu); w = furN(w,f.a); float st = mix(furX(w,f.b)*smoothstep((1.-w)*.36+.02,(1.-w)*.36+.34,f.g), w, furF(fu)), ks = smoothstep(0.,.012,vRest.z)*smoothstep(1.714,1.704,vRest.y) /* 구레나룻 */, k = max(mix(w*w*mix(w,1.,uHr.z)*.92, mix(smoothstep(.08,.70,w)*.95, smoothstep(.10,1.,w)*.84, ks), max(smoothstep(.042,.056,abs(vRest.x)),smoothstep(0.,-.02,vRest.z))) /* 옆과 뒤는 성긴 곳도 살이 허옇게 비치지 않게 */, st*mix(.90,.72,uHr.z*(1.-w))); k *= 1.-.30*smoothstep(0.,.012,vRest.z)*smoothstep(1.700,1.664,vRest.y); /* 구레나룻 끝은 서서히 옅어진다 */
#if SKM > 0
        k *= mix(1., mix(.55,1.,saturate(hairE(tM,vMapUv)+(f.g-.5)*.5)), smoothstep(0.,-.02,vRest.z)); /* 목덜미와 귀 뒤의 가장자리 1cm 는 살이 비치며 풀린다 */
#endif
        cl = mix(.70,1.30,furC(texture2D(tFur, furU(fu)).r)); c = mix(c, c*vec3(.68,.70,.73), smoothstep(0.,.5,w)*.9*hp*er);
#else
        vec4 f = vec4(.5); float k = w*.95;
#endif
        k *= hp*er; c = mix(c, uHairC*uHl*(.55+.80*f.r)*cl /* 다발마다 밝고 어둡다 */, k); bd = max(bd,k); } if (ph > .01) { /* 사진 속 옆머리를 심은 머리와 같은 색으로 잇는다 */ float k = ph*(1.-bd)*.82*min(uHr.x,1.); c = mix(c, uHairC*uHl*.95*ps, k); bd = max(bd,k); } }
      /* 눈 밑의 검은 띠: 셋에 둘은 붙이는 것(모서리가 둥근 검은 띠, 4cm × 1.3cm), 나머지는 손가락으로 안쪽에서 바깥으로 문지른 칠(사람마다·좌우마다 길이·굵기·기울기가 다르고 바깥 끝으로 갈수록 가늘고 옅게 번진다) */
      float bl = 0.; if (uBlk > .5 && vRest.z > .045) { vec4 ey = vRest.x < 0. ? uEye2 : uEye; float sd = fract(uOilK*7.31), sl = vRest.x < 0. ? sd : fract(sd*3.7+.31), s2 = fract(sl*5.3+.17), x = abs(vRest.x)-abs(ey.x)-.0036-(sl-.5)*.0036, yy = vRest.y-ey.y+.0198+(s2-.5)*.0016;
        if (fract(sd*9.7) < .67) { vec2 q = vec2(x, yy-x*(.03+(sl-.5)*.12)-5.5*x*x), b = vec2(.0196,.0063)+vec2(.0020,.0008)*(s2-.5); float d = length(max(abs(q)-b+.0026,0.))-.0026, fw = max(.00045,pxm*.6); bl = smoothstep(fw,-fw,d)*.96; c = mix(c, vec3(.0150,.0158,.0178), bl); }
        else { float n1 = vns(vec2(vRest.x*150.,vRest.y*1000.+sl*31.)), n2 = vns(vRest.xy*230.+7.+sl*19.), n3 = vns(vRest.xy*520.+sl*11.), u = x/mix(.0160,.0200,s2), h = mix(.0050,.0064,sl)*(1.-.42*smoothstep(-.3,1.05,u))+(n2-.5)*.0022; yy -= x*(.02+(sl-.5)*.26)+6.*x*x; bl = min(smoothstep(1.30,.66,length(vec2(max(abs(u)+(n1-.5)*.34-.52,0.)/.50, yy/h)))*mix(.97,.82,smoothstep(-.1,1.1,u))*(.80+.22*n1)*(.90+.16*n3), .97); c = mix(c, vec3(.0135,.0125,.0120), bl); } }
      diffuseColor.rgb *= c; { vec3 q = diffuseColor.rgb; diffuseColor.rgb = max(mix(vec3(dot(q,LW)), q, uSat), 0.); } float md = max(dk,bd); rgS = mix(.5,.66,md); oil *= 1.-md; hrS = md; oil = max(oil*(1.-mA.r),mA.r*.34); rgS -= mA.r*.05; oil = mix(oil,.42,bl); thn = mB.g; dn *= 1.-.6*max(md,bl); }
  }`;
  const NRM = `
  vec3 n0 = normal; if (kind > 1.5 && kind < 2.5) { normal = normalize(eN*uHv); } else { float ta = 1.; nT.xy = nT.xy*normalScale*ta+(kind < .5 ? dn*uDn : vec2(0.)); normal = normalize(tbn*normalize(nT)); if (wet > 0.) normal = normalize(mix(normal,n0,.5)); }`;
  const MATL = `
  vec3 iN = normal; SkinM material; material.diffuseColor = diffuseColor.rgb*(kind < .5 ? (isArm > .5 ? mix(.86,.90,smoothstep(.10,.16,uSoft)) : mix(.82,.92,smoothstep(.10,.16,uSoft))) : 1.); /* 실제 중계의 볼 밝기(선형 .18~.26)에 맞춘 값 */ material.kind = kind; material.thin = 0.; { vec3 dx = max(abs(dFdx(n0)),abs(dFdy(n0))); float gr = min(max(max(dx.x,dx.y),dx.z),.35);
    if (kind < .5) { float ok = clamp(oil*uOilK,0.,1.); material.nr = normalize(mix(normal,n0,.72)); material.ng = normalize(mix(normal,n0,.38)); material.nb = normal; 
#if SKP > 0
      if (rl > .01) { vec3 nE = normalize(rnd(vRest)*uHv); float k = min(rl*mix(uRlN,.95,max(eK,.9*lpM*nGt)),.96)*mix(1.,.70,smoothstep(.15,.50,(uHv*viewMatrix[1].xyz).z)); /* 고개를 젖히면 눈구멍과 코의 굴곡이 다시 드러난다 */ material.nr = normalize(mix(material.nr,nE,k)); material.ng = normalize(mix(material.ng,nE,k*.97)); material.nb = normalize(mix(material.nb,nE,k*.94)); iN = normalize(mix(iN,nE,k)); }
#endif
      material.w = sqrt(uSoft*uSoft*2.4+pow2(vCv*120.)*vec3(.0040,.0016,.0010)*vec3(.0040,.0016,.0010)+vec3(.020,.004,.002)); material.r1 = min(rgS+.06-.08*ok+gr*.5,1.); material.r2 = min(.34-.05*ok+gr*.6,1.); material.k2 = .10+.42*ok; material.spec = (.78+.80*ok)*(1.-cav*.55)*(1.-.85*hrS)*(1.-rl*uRlS); /* 칠한 머리카락은 살처럼 번들거리지 않는다(뒤에서 비스듬히 보면 귀 위가 잿빛으로 떴다) */ material.f0 = .028; material.f90 = .55; material.roughness = SKQ > 1 ? material.r1 : mix(material.r1,material.r2,material.k2*.8); if (isArm < .5) material.thin = smoothstep(.074,.084,abs(vRest.x))*smoothstep(-.045,-.015,vRest.z)*smoothstep(.045,.02,vRest.z)*step(1.62,vRest.y); if (SKM > 0 && SKQ > 1) material.thin = max(thn,0.);
#if SKP > 0
      material.thin *= 1.-.85*max(uPh*.6,uDsp);
#endif
      if (wet > 0.) { material.r2 = .16; material.k2 = mix(material.k2,.8,wet); material.spec *= 1.+wet; } }
    else if (kind < 1.5) { material.nr = material.ng = material.nb = normal; material.w = vec3(uSoft*1.18); material.r1 = material.r2 = material.roughness = min(rgS+gr*.5,1.); material.k2 = 0.; material.spec = 1.; material.f0 = .04; material.f90 = .8; }
    else if (kind < 2.5) { material.nr = material.ng = material.nb = normalize(eD*uHv); material.w = vec3(max(uSoft,.12)*1.2)+vec3(.22,.12,.10); material.r1 = .20+.25*eFar; material.r2 = .085+min(gr*.2,.05)+.30*eFar; material.k2 = .8; material.spec = 1.; material.f0 = .030; material.f90 = .9; material.roughness = .07; }
    else if (kind > 3.5) { iN = normalize((rnd(vRest)+eD*.8)*uHv); material.nr = material.ng = material.nb = iN; material.w = vec3(.40,.32,.28); material.r1 = material.r2 = material.roughness = .46; material.k2 = 0.; material.spec = .35; material.f0 = .04; material.f90 = .3; }
    else { material.nr = material.ng = material.nb = normal; material.w = vec3(.25,.18,.16); material.r1 = .42; material.r2 = .30; material.k2 = .3; material.spec = .4; material.f0 = .035; material.f90 = .5; material.roughness = .42; } }`;
  const AOF = `
  /* 한낮의 얼굴: 흙과 유니폼과 하늘에서 되비친 빛이 많아 그늘진 볼도 밝은 볼의 절반은 된다 */ if (kind < .5) { float dy = (1.-smoothstep(.10,.16,uSoft))*(1.-uDsp); reflectedLight.indirectDiffuse *= 1.+.24*dy; reflectedLight.directDiffuse *= 1.-.07*dy; }
  /* 옷깃이 목에 닿는 그늘: 언더셔츠 깃 선에서 1.5cm 위까지 */ if (isArm < .5 && kind < .5 && vRest.y < 1.60) { float nc = exp(-max(vRest.y-1.521+.108*vRest.z,0.)/.0085); reflectedLight.directDiffuse *= vec3(1.)-vec3(.46,.55,.58)*nc; reflectedLight.indirectDiffuse *= vec3(1.)-vec3(.46,.55,.58)*nc; reflectedLight.indirectSpecular *= 1.-nc; reflectedLight.directSpecular *= 1.-.7*nc; }
  if (isArm < .5) { vec3 hn = uHv*normal; float ao = clamp(vK.z*1.12,0.,1.); ao = mix(ao,1.,rl*mix(uRlA,.90,eK)); float hh = max(${NC ? 'mix(1.733,1.716,uHt)' : '1.716'}-vRest.y,0.), cp = (1.-.5*rl)*uCap*smoothstep(-.03,.06,vRest.z)/(1.+pow2(hh/.036))*${G.brimGL ? '(.13+.11*saturate(hn.y+.2))' : '(.26+.22*saturate(hn.y+.2))'}; if (kind > 1.5 && kind < 2.5) { ao = eSh; vec3 rv = uHv*reflect(-normalize(vViewPosition),normal); float up = smoothstep(.10,.62,rv.y)*uCap; reflectedLight.indirectSpecular *= (1.-up)*mix(.35,1.,eSh)*(1.-.80*uPhe*(1.-uDsp)); /* 사진의 눈에는 비친 빛이 이미 있다: 한낮의 잔디빛이 한 번 더 얹히면 눈동자가 잿빛 녹색으로 뜬다 */ reflectedLight.directSpecular *= smoothstep(.30,.75,eSh)*(1.-.72*uPhe*(1.-uDsp)); /* 반짝이는 점은 하나면 된다: 사진의 눈에 이미 있다 */ reflectedLight.directDiffuse *= mix(.35,1.,eSh); reflectedLight.indirectDiffuse *= pow(vec3(ao),vec3(.8,1.,1.05))*(1.-cp); }
    else { float nk = smoothstep(1.600,1.570,vRest.y)*smoothstep(-.045,.055,vRest.z)*(1.-.65*smoothstep(1.570,1.515,vRest.y)); ao = mix(ao,1.,mix(.55,.30,uDsp)*nk)*(1.-mix(.10,.30,uDsp)*nk); ao = mix(ao,1.,max(.64*gau((vRest.y-uEye.y-.006)/.016)*smoothstep(.064,.046,abs(vRest.x)),mix(.60,.95,nGt)*lpM)); reflectedLight.indirectDiffuse *= pow(vec3(ao*(1.-cp)),vec3(.62,.80,.88)); /* 유니폼에서 되비친 흰 빛이 턱 밑과 목 앞을 채운다: 그늘이 주황빛 갈색으로 죽지 않고 얼굴과 같은 살로 남는다 */ { float nf = (1.-uDsp)*smoothstep(-.02,.045,vRest.z)*smoothstep(.066,.034,abs(vRest.x)), nd = 1.-nf*smoothstep(1.568,1.546,vRest.y)*mix(.24,.16,smoothstep(.10,.16,uSoft)); reflectedLight.indirectDiffuse *= (1.+vec3(.26,.44,.56)*(nf*smoothstep(1.588,1.560,vRest.y)))*nd; reflectedLight.directDiffuse *= nd; /* 머리와 턱이 위에서 오는 빛을 가려 목 앞은 볼보다 어둡다 */ } { /* 목의 옆과 뒤: 높은 조명탑은 머리와 모자가, 낮은 빛은 어깨와 깃이 가린다. 실제 화면의 목은 볼보다 조금 어둡고 붉다(그대로 두면 귀 뒤와 목덜미만 분홍빛으로 떴다). 턱선 아래에서 가장 짙고 어깨로 내려가며 풀린다 */ float jl = 1.634-.80*max(vRest.z,0.)-vRest.y, ns = (1.-uDsp)*smoothstep(-.004,.022,jl)*(1.-.72*smoothstep(.02,.07,vRest.z)*smoothstep(.066,.034,abs(vRest.x)))*mix(.74,1.,smoothstep(1.505,1.560,vRest.y)); reflectedLight.directDiffuse *= vec3(1.)-vec3(.42,.48,.51)*ns; reflectedLight.indirectDiffuse *= vec3(1.)-vec3(.36,.42,.45)*ns; } if (nGt > 0. && vRest.z > .05) { /* 턱 끝은 유니폼과 흙에서 되비친 빛을 받아 볼과 비슷하게 밝다 */ float ck = 1.+.32*nGt*gau((vRest.y-1.589)/.015)*gau(vRest.x/.024); reflectedLight.indirectDiffuse *= ck; reflectedLight.directDiffuse *= ck; } reflectedLight.indirectSpecular *= ao*ao*(1.-cp)*(1.-cp); reflectedLight.directDiffuse *= pow(vec3(ao),vec3(.22,.32,.36)); reflectedLight.directSpecular *= mix(1.,ao,.7); { /* 아래를 보는 윗입술이 검게 죽지 않게 */ float q = 1.+lpM*(.55*saturate(-hn.y*1.6)+.15*nGt); reflectedLight.directDiffuse *= q; reflectedLight.indirectDiffuse *= q; } } }${G.brimGL || ''}`;

  /* 초상: 사진의 색을 화면에 그대로 낸다(톤 곡선을 거치지 않음). 스튜디오 조명은 정면을 보는 살에 닿는 빛을 1 로 놓고, 그보다 밝거나 어두운 만큼만 얹는다(챙 그늘, 깃 그늘, 고개를 돌린 쪽) */
  const DSP = `
#if SKP > 0 && defined( USE_ENVMAP )
  if (uDsp > 0. && (kind < .5 || (kind > 1.5 && kind < 2.5))) {
    const vec3 L3 = vec3(.3,.6,.1); vec3 nf = vec3(0.,.07,.9975), El = getIBLIrradiance(nf);
#if NUM_DIR_LIGHTS > 0
    El += directionalLights[ 0 ].color*max(dot(nf,directionalLights[ 0 ].direction),0.);
#endif
    float q = dot((reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*PI/max(material.diffuseColor,vec3(1e-4)),L3)/dot(El,L3), ex = isArm > .5 ? .78 : kind > 1.5 ? uRe*.75 : uRe;
    vec3 o = diffuseColor.rgb*(isArm > .5 ? .88 : 1.)*pow(vec3(clamp(q,.02,isArm > .5 ? 1.32 : 1.7)), ex*vec3(.88,1.,1.08)); vec3 sp = reflectedLight.directSpecular+reflectedLight.indirectSpecular; /* 사진에는 이미 고른 윤기가 담겨 있다: 그보다 센 반짝임만 더한다(모두 더하면 눈동자와 눈썹이 뿌옇게 뜬다) */ o += isArm > .5 ? sp*.8 : kind > 1.5 ? max(sp-.16,0.)*.22 : max(sp-.045,0.)*.42;
    /* 챙 밑 이마의 그늘: 챙 바로 아래가 가장 짙고 눈썹까지 부드럽게 풀린다. 눈에는 옅게만 */ if (isArm < .5) { float hh = max(mix(1.733,1.716,uHt)-.011-vRest.y,0.); o *= mix(vec3(1.), vec3(.50,.43,.40), uCap*uBrm*smoothstep(.0,.06,vRest.z)*(kind < .5 ? .92 : .50)/(1.+pow2(hh/.0225))); } vec3 k = max(o-.80,0.); o = min(o,.80)+k/(1.+k*2.2);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(o,1.)).rgb, uDsp);
  }
#endif
`;
  const IR = { k: ['#2a1b13', '#251812', '#2f1f17', '#2c1c14'], f: ['#4a3320', '#3b5a74', '#5d6b4a', '#38241a', '#57708a', '#6a5230'] };
  const li = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  /* 얼굴 이름표의 머리색 글자. 얼굴 자료의 머리색이 검정으로만 들어 있을 때 쓴다 */
  const HL = { d: '#33271f', b: '#4b3526', y: '#a5865a', r: '#7c4528', g: '#7d7972' };
  const HC = { f5: '#96764c', f12: '#7a4628', f7: '#54402f', f15: '#4a3628' };
  /* 볼의 살색 목표(선형). 얼굴 자료마다 다른 사진 밝기를 이름표의 살색 단계(0 아주 흼 ~ 4 짙음)에 맞춘다. 구장 조명 아래 중계 화면에서 잰 밝기·붉기에 맞춘 값. 머리 자료에 own 이 있으면 손대지 않는다 */
  const SKT = [[.69, .392, .272], [.663, .329, .199], [.575, .270, .156], [.440, .205, .121], [.272, .127, .077]];
  /* 초상 노출: 사진마다 다른 밝기를 살색 단계의 보통 밝기 쪽으로 절반만 당긴다 */
  const PT = [.49, .45, .375, .285, .100], PX = (pt, tone) => { if (!pt) return 1; const l = li(pt[0]) * .3 + li(pt[1]) * .6 + li(pt[2]) * .1; return Math.sqrt(PT[clamp(Math.round(tone != null ? tone : 1), 0, 4)] / l); };
  /* 지금 화질. 초상은 기기가 약하면 1 */
  const qual = sc => sc && sc.userData.skq != null ? sc.userData.skq : FC.G3.has && FC.G3.has() ? FC.G3.stage().q : 2;
  G.skinMat = function (H, man) {
    const tx = G.tex, row = (FC.HEADS || []).find(h => h.id === H.id), lab = row && row.lab || {}, kr = row && row.g ? row.g === 'k' : !!H.id && H.id[0] === 'k', m = new T.MeshStandardMaterial({ map: H.c, normalMap: H.n, roughness: .5, metalness: 0 }), old = !(H.o && H.o.meta && H.o.meta.v >= 2), L = man && man.s ? man.s.look : {}, hs = FC.hash(String(man && man.s && (man.s.id || man.s.n) || H.id) + 'sk'), f = k => ((hs >>> k) % 97) / 96;
    const u = m.userData.u = { tArm: U(tx.arm_c), tArmN: U(tx.arm_n), tDt: U(detail()), tM: U(H.m || null), tM2: U(H.m2 || null), uBend: U(new Float32Array(5)), uFat: U(0), uTone: U(new T.Color(1, 1, 1)), uArm: U(new T.Color(1, 1, 1)), uNeck: U(new T.Color(1, 1, 1)), uNrm: U(new T.Color(1, 1, 1)), uHue: U(new T.Color(1, 1, 1)), uHk: U(old ? 0 : .45), uPb: U(0), uBrg: U(0), uPl: U(0), uBrw: U(new T.Vector4(0, 0, 0, 0)), uSlv: U(new T.Vector4(0, 0, 0, 0)), uSlvR: U(0), uGlv: U(new T.Vector4(0, 0, 0, 0)), uF: U(new T.Vector4(0, 0, 0, 0)), uSq: U(.10 + f(3) * .12), uAs: U(new T.Vector2()), uLid: U(.0040), uLr: U(.0035), uHl: U(new T.Vector3(1, 1, 1)), uSb: U(H.m2 ? -.02 : .0165), uBeard: U(new T.Vector4(0, 0, 0, 0)), uBlk: U(0), uHide: U(0), uHt: U(0), uMk: U(0), uCap: U(1), uShk: U(.92), uSoft: U(.12), uDs: U(8), uDn: U(.30), uOilK: U(.60 + f(7) * f(7) * 1.1), uShv: U(kr ? .07 + f(9) * .18 : .14 + f(9) * .26), uOld: U(old ? 1 : 0), uEye: U(new T.Vector4(.032, 1.686, .095, .0125)), uEye2: U(new T.Vector4(.032, 1.686, .095, .0125)), uNose: U(new T.Vector2(1.655, .142)), uGz: U(new T.Vector2(0, -.02)), uIris: U(new T.Color()), tFur: U(G.furTex()), uBd: U(new T.Vector4(0, 0, 0, 0)), uHr: U(new T.Vector4(1, 1.668, .35, 0)), uHairC: U(new T.Color(.02, .016, .013)), uBeardC: U(new T.Color(.02, .016, .013)), uHp: U(1), uHdr: U(0), uHv: U(new T.Matrix3()), uLh: U(new T.Vector3(0, 1, 0)), uSss: U(1), tP: U(H.p || null), uPe: U(new T.Vector4(.030, 1.686, -.030, 1.686)), uPh: U(0), uPhe: U(0), uDsp: U(0), uRe: U(.5), uPg: U(H.o && H.o.meta && H.o.meta.pk ? 1 / H.o.meta.pk : 1), tBd: U(H.bm || null), uBk: U(0), uBs: U(0), uBv: U(0), uSat: U(1), uBrm: U(1), uRlN: U(.80), uRlS: U(.26), uRlA: U(.58), uRlB: U(.10) };
    const hr = L.hair || {}, hm = H.o && H.o.meta || {}; const sc = (v, q) => Array.isArray(q) ? v.setRGB(...q, T.SRGBColorSpace) : v.set(q); sc(u.uHairC.value, hr.c || L.hairc || (hm.hairc && hm.hairc[0] < .2 && HL[lab.hc]) || hm.hairc || HC[H.id] || (kr ? '#2e2927' : '#3a2c22')); /* 머리 길이(L.hs)와 수염 종류(L.bdt) */
    const D = m.userData; D.sq = f(3); D.as = [(f(2) < .5 ? -1 : 1) * (.012 + .040 * f(6)), (f(4) < .5 ? -1 : 1) * (.03 + .15 * f(10) * f(10))]; /* 좌우가 다른 정도: 눈꺼풀, 입꼬리 */ const hl = D.hs = L.hs != null ? L.hs : hr.s != null ? [1, 2, 4][hr.s] : f(11) < .30 ? 1 : f(11) < .78 ? 2 : f(11) < .95 ? 3 : 4, bt = D.bdt = L.bdt || (L.beard >= .8 ? 'f' : L.beard >= .5 ? 'g' : L.beard > .01 ? 'u' : 'n'); u.uHr.value.set(hl ? 1 : .40, 1.650 + f(13) * .016, [0, .62, .14 + f(17) * .30, .06, 0, .30][hl] || 0, hl === 5 ? 1 : 0); u.uBd.value.set(...({ w: [1, 1, 1, .24], u: [1, 1, 1, .52], s: [1, 1, 1, .90], f: [1, 1, 1, 1], g: [0, .95, 1, .95], m: [0, 1, 0, .95] }[bt] || [0, 0, 0, 0])); if (L.beardc) u.uBeardC.value.set(L.beardc); else u.uBeardC.value.copy(u.uHairC.value).multiplyScalar(.85);
    const tn = (H.tone || [.8, .62, .52]).map(li), tg = SKT[clamp(Math.round(lab.tone != null ? lab.tone : 1), 0, 4)].slice(), nm = (kr || lab.tone != null) && !hm.own ? .85 : 0;
    /* 국내 선수: 경기 화면의 살색만 누렇게 그을려 초상과 다른 사람처럼 보였다. 밝기는 그대로 두고 초록을 덜고 파랑을 보태 붉은 기가 돌게 하고, 초상 사진의 빛깔을 셋에 하나쯤 섞는다. 같은 얼굴을 쓰는 선수끼리도 밝기 ±6%, 빛깔 ±2.5° 가 다르다(얼굴과 팔이 함께) */ let sp = [1, 1, 1]; if (kr && nm) { const l3 = v => v[0] * .3 + v[1] * .6 + v[2] * .1, l = l3(tg), p = hm.pt && hm.pt.map(li); tg[1] *= .948; tg[2] *= 1.05; let k = l / l3(tg); for (let i = 0; i < 3; i++) tg[i] *= k; if (p) { k = l / l3(p); for (let i = 0; i < 3; i++) tg[i] += (p[i] * k - tg[i]) * .30; } const b = 1 + (f(5) - .5) * .24, h = f(15) * 2 - 1; sp = [b, b * (1 - .024 * h), b * (1 + .030 * h)]; }
    u.uNrm.value.setRGB(...tn.map((x, i) => (tg[i] / Math.max(.02, x)) ** nm * sp[i])); { const l = tn[0] * .3 + tn[1] * .6 + tn[2] * .1; u.uHue.value.setRGB(...tn.map(x => x / l)); /* 얼굴 사진에 수염이 있을 때: 선수의 수염과 종류·밝기가 맞으면 사진을 그대로 두고(-) 그 위에 털만 얹고, 아니면 살색으로 덮고(+) 새로 그린다 */ const pb = lab.bd || '', gp = b => /[fs]/.test(b) ? 1 : b; if (/[fsgm]/.test(pb)) u.uPb.value = pb === 's' && bt === 'f' ? 0 /* 사진보다 덥수룩하면 사진 위에 그대로 심는다 */ : gp(pb) === gp(bt) ? -l : l; else if (/[uw]/.test(pb) && /[uw]/.test(bt)) u.uBd.value.w = pb === 'w' && bt === 'u' ? .30 : 0; /* 며칠 안 깎은 수염은 사진에 이미 있다 */ }
    if (H.p) { /* 구릿빛으로 지어진 사진은 살이 주황에 가깝다: 붉기가 센 만큼 색을 조금 뺀다(아주 짙은 살은 그대로) */ { const t = (hm.pt || [.8, .66, .58]).map(li), l = t[0] * .3 + t[1] * .6 + t[2] * .1; const R = t[0] / l, g = t[1] / l, q = R / g, w = 1.68 + (q - 1.68) * .40, z = q + (w - q) * ss(.10, .26, l); m.userData.sat = q > 1.68 ? clamp((z - 1) / (R - 1 + (1 - g) * z), .6, 1) : q < 1.54 ? clamp(.54 / (R - 1 + (1 - g) * 1.54), 1, 1.22) : 1; /* 잿빛으로 창백한 사진은 핏기를 조금 돌게 */ } const pe = hm.pe; if (pe) u.uPe.value.set(pe[0][0], pe[0][1], pe[1][0], pe[1][1]); m.userData.nm = u.uNrm.value.clone(); m.userData.np = new T.Color(...sp.map(x => 1 + (x - 1) * .5)).multiplyScalar((hm.pk || 1.5) * PX(hm.pt, lab.tone) * (kr && !(lab.tone > 1) ? .95 : 1)); m.userData.kr = kr ? 1 : 0; }
    if (H.p && u.uPb.value >= 0 && u.uBd.value.w > .01) { u.uBk.value = { f: 0, s: 1, u: 2, w: 2, g: 3, m: 4 }[bt] || 0; u.uBs.value = { f: 1, s: 1, u: .80, w: .34, g: 1, m: 1 }[bt] || 0; if (/[uw]/.test(lab.bd || '')) u.uBs.value *= /[uw]/.test(bt) ? .6 : .92; /* 사진에 이미 있는 까칠한 수염만큼 덜 그린다 */ u.uBv.value = bt === 'f' ? .0045 : bt === 's' ? .0012 : 0; }
    for (const v of [u.uHairC.value, u.uBeardC.value]) { const l = v.r * .3 + v.g * .6 + v.b * .1; const k = .22 + .66 * (1 - ss(.030, .085, l)) /* 사진에서 잰 검은 머리는 조금 푸르다: 구장 불빛까지 받으면 남색 칠처럼 보인다 */, d = clamp((k - .22) / .66, 0, 1); v.r += (l * (1.18 + .13 * d) - v.r) * k; v.g += (l * (.96 + .02 * d) - v.g) * k; v.b += (l * (.86 - .07 * d) - v.b) * k; }
    for (const [q, w] of [[u.uHairC.value, 1], [u.uBeardC.value, 1.5]]) { const l = q.r * .3 + q.g * .6 + q.b * .1; if (l < .020) { const k = (.020 - l) / .020 * w; q.r += .0195 * k; q.g += .0140 * k; q.b += .0110 * k; } }
    { /* 눈썹은 머리색보다 조금 짙다. w = 얼굴 사진의 눈썹과 색이 다른 정도 */ const L3 = v => v.r * .3 + v.g * .6 + v.b * .1, h = u.uHairC.value, b = u.uBeardC.value, l = L3(h), k = clamp(1.02 - 2.3 * l, .48, 1), y = clamp((L3(b) - .10) / .14, 0, 1), y1 = clamp((l - .10) / .14, 0, 1), pl = /[yrg]/.test(lab.hc || ''); /* 밝은 수염은 머리보다 짙고 붉다 */ b.setRGB(b.r * (1 - .18 * y), b.g * (1 - .29 * y), b.b * (1 - .30 * y)); u.uBrw.value.set(h.r * k, h.g * k * (1 - .12 * y1), h.b * k * (1 - .06 * y1), pl && l < .10 ? .92 : clamp((l - .070) / .050, 0, 1)); /* 갈색 머리에 사진의 검은 눈썹은 흔한 일이다. 다시 칠하면 털 사이 살까지 메워져 굵은 붓자국이 되므로, 머리가 뚜렷이 밝을 때만 옮긴다 */ u.uPl.value = pl && l < .10 ? 1 : 0; /* 사진의 털이 이미 밝으면 짙은 곳이 없어 거의 바뀌지 않는다 */ u.uBrg.value = (u.uPb.value < 0 || /[uw]/.test(lab.bd || '')) ? u.uPl.value || clamp((L3(u.uBeardC.value) - .055) / .045, 0, 1) : 0; if (L.own) { u.uBrw.value.w = u.uPl.value = u.uBrg.value = 0; } /* 심판·코치: 눈썹과 수염은 사진 그대로(주름을 털로 잘못 보고 검게 칠하지 않는다) */ }
    const ic = L.iris || hm.eyec || (kr || lab.tone >= 3 ? IR.k[(hs >>> 5) % 4] : IR.f[(hs >>> 5) % 6]); sc(u.uIris.value, Array.isArray(ic) && (kr || lab.tone >= 3) ? ic.map(x => x * Math.min(1, .27 / ic[0])) : ic); /* 짙은 살색과 동아시아 얼굴의 눈동자는 짙은 갈색을 넘지 않게 */
    /* 머리는 검은데 수염만 훨씬 밝으면 한 색 펠트를 붙인 것 같다: 수염의 밝기를 머리색 쪽으로 당긴다(금발·갈색 머리는 그대로) */ { const l3 = v => v.r * .3 + v.g * .6 + v.b * .1, h = u.uHairC.value, b = u.uBeardC.value, a = l3(h), c = l3(b), t = Math.max(.036, a * 1.45); if (!L.own && a < .045 && c > t) { b.multiplyScalar(t / c); b.lerp(new T.Color(h.r * 1.3, h.g * 1.3, h.b * 1.3), .30); } }
    { const h = u.uHairC.value; D.hk = 1 - ss(.024, .065, h.r * .3 + h.g * .6 + h.b * .1); } D.q = qual(); m.defines = Object.assign({}, m.defines, { SKQ: D.q, SKM: H.m && H.m2 ? 1 : 0, SKP: H.p ? 1 : 0 }); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u); s.vertexShader = VDEC + s.vertexShader.replace('#include <shadowmap_vertex>', HEADSH + '#include <shadowmap_vertex>').replace('#include <begin_vertex>', VBEG);
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', PARS + 'uniform float uDn; uniform float uMk;\n').replace('#include <lights_fragment_begin>', LFB()).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgS;').replace('#include <normal_fragment_maps>', NRM).replace('#include <lights_physical_fragment>', MATL).replace('#include <aomap_fragment>', AOF).replace('#include <lights_fragment_maps>', LFM() + '\n#if SKQ > 1 && defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )\nif ( kind < .5 && material.k2 > .12 ) radiance = mix( radiance, getIBLRadiance( geometryViewDir, geometryNormal, material.r2 ), material.k2 );\n#endif').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + DSP + 'if (uHdr > .5) gl_FragColor.a = isArm < .5 ? .15 : .7;'); G.cen(s);
    }; m.customProgramCacheKey = () => 'g4skin4'; m.onBeforeRender = (r, sc, cam, g, o) => { u.uHdr.value = r.getRenderTarget() ? 1 : 0; lit(m, sc, cam, g, o, man); }; return m;
  };
  /* 활짝 웃는 입은 사람마다 다르다: 셋에 하나는 입을 다물고 웃고, 나머지는 벌리는 크기와 웃는 정도가 제각각이다. 홈런 뒤에 모두가 똑같은 입을 하고 있지 않게 한다 */
  { const P = G.Man.prototype, c0 = P.commit; P.commit = function (far) {
    c0.call(this, far); const F = this.face, w = ss(.48, .58, F[1]); if (w <= 0) return; const h = this.mh || (this.mh = FC.hash(String(this.s.id || this.s.n || 'x') + 'mo')), a = h % 3, b = (h >>> 4) % 100 / 100, v = this.sm.userData.u.uF.value;
    v.y = F[1] * (1 + w * (a ? b * .30 - .12 : b * .15 - .40)); v.z = F[2] * (1 + w * (a ? b * 1.2 - .65 : -.96));
  }; }
  /* 그리기 직전: 화면 → 머리 기준으로 돌리는 행렬, 조명의 넓이, 시선 */
  const M4 = new T.Matrix4(), BM = new T.Matrix4();
  const uHvz = M => M.elements[8]; /* 머리 앞쪽이 카메라를 보는 정도(1 정면) */
  function lit(m, sc, cam, g, o, man) {
    const u = m.userData.u, b = o.skeleton && o.skeleton.boneMatrices, D = g.userData; if (b) BM.fromArray(b, B.HD * 16); else BM.identity(); const e = M4.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld).multiply(BM).elements, s = 1 / (Math.hypot(e[0], e[1], e[2]) || 1); u.uHv.value.set(e[0] * s, e[1] * s, e[2] * s, e[4] * s, e[5] * s, e[6] * s, e[8] * s, e[9] * s, e[10] * s);
    if (D.eye) { u.uEye.value.set(...D.eye); u.uEye2.value.set(...D.eye2); u.uNose.value.set(...D.nose); u.uDs.value = D.uvm / .060; if (D.lid !== m.userData.lid) { m.userData.lid = D.lid; const l = D.lid && D.lid[0], q = m.userData.sq; if (l) u.uLr.value = l[0]; if (l && m.defines.SKP) { const v = Math.max(-.22, Math.min(sc.userData.dsp ? 0 : .03 + q * .20, (l[0] - (sc.userData.dsp ? .0011 : .0016)) / Math.max(l[1], .003))); u.uSq.value = v; u.uLid.value = l[0] - l[1] * v; } /* 초상은 사진의 눈 뜬 모양 그대로, 경기에서는 조명과 햇빛 아래라 조금 가늘게 뜬다. 본디 가는 눈은 감은 듯 보이지 않게 윗눈꺼풀이 눈동자 가운데보다 1.6mm(초상 1.1mm) 위까지는 열려 있게 한다 */ else if (l) { const to = .0040 - q * .0016; u.uSq.value = l[1] > .002 ? clamp((l[0] - to) / l[1], 0, .42) : 0; u.uLid.value = l[0] - l[1] * u.uSq.value; } } } const P = FC.G3.has && FC.G3.has() && FC.G3.stage().park; u.uSoft.value = sc.userData.soft != null ? sc.userData.soft : P ? .05 + P.E.ss * 2.2 : .2; u.uShk.value = P && P.E.k === 'day' && sc.userData.soft == null ? .40 : clamp(.93 - u.uSoft.value * 1.6, .55, .84); /* 한낮의 챙 그늘: 실제 중계에서는 그늘진 볼도 밝은 볼의 절반쯤은 된다 */ if (man && man.s) { const h = man.s.hat || 'cap'; u.uCap.value = h === 'none' ? 0 : 1; u.uHt.value = h === 'cap' || h === 'none' ? 0 : 1; u.uMk.value = man.eq && (man.eq.mask || man.eq.umask) ? 1 : 0; /* 마스크 속 얼굴은 어둡다(g4-light.js brimGL) */ const q = m.userData.sq, t = performance.now() / 1000 + q * 977, k = Math.floor(t / 1.7), r1 = FC.hash(k + 'a' + q) % 100 / 100 - .5, r2 = FC.hash(k + 'b' + q) % 100 / 100 - .5, z = man.gz || [0, -.02]; u.uGz.value.set(z[0] + r1 * .10, z[1] + r2 * .05); }
    if (m.defines.SKP) { /* 사진 층의 세기: 초상은 전부. 경기에서는 앞에서 볼수록 짙게 섞고(사진에 담긴 부드러운 빛이 옆모습에서는 맞지 않는다), 옆에서는 바탕색으로 돌아간다 */ const ds = sc.userData.dsp || 0, f = Math.max(0, uHvz(u.uHv.value)), k = ss(.15, .80, f); u.uDsp.value = ds; if (ds) u.uAs.value.set(0, 0); else u.uAs.value.set(...m.userData.as); u.uPh.value = 1; u.uPhe.value = ds ? 1 : .70 + .30 * k; u.uSat.value = ds ? m.userData.sat : m.userData.kr ? m.userData.sat * (P && P.E.k === 'day' ? 1.18 : 1.06) : m.userData.sat * 1.07 + .03; u.uNrm.value.copy(ds ? m.userData.np : m.userData.nm); if (ds) { u.uRe.value = sc.userData.re || .5; u.uBrm.value = sc.userData.brim == null ? 1 : sc.userData.brim; } }
    const q = qual(sc), ek = P && P.E.k; { /* 검은 머리도 불빛 아래에서는 새까맣지 않다. 짙은 머리일수록 밝게 들어 올린다. 초상은 조명이 가까워 조금만, 한낮에는 햇빛이 세서 털 겹이 있으면 그대로 둔다. 검은 머리의 밝은 곳은 누렇지 않다 */ const ds = sc.userData.dsp, hk = m.userData.hk, l = 1 + (ds ? .35 : ek === 'day' ? (q ? 0 : 1) : ek === 'dusk' ? .55 : .85) * hk, n = ds ? 0 : hk; u.uHl.value.set(l * (1 - .02 * n), l, l * (1 + .05 * n)); }
    if (m.defines.SKQ !== q) { m.defines.SKQ = q; m.needsUpdate = true; }
  }
})();

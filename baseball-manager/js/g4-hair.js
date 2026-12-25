/* 머리카락과 수염. 그림 파일 없이, 선수의 머리 모양을 재서 그 위에 심는다.
   짧은 털(옆머리·뒷머리·수염): 살 조각을 살짝 띄운 여러 겹. 겹마다 털 지도에서 그 높이까지 자란 가닥만 남기므로 가장자리가 한 올씩 성겨진다. 꼭짓점은 살결 메시의 것을 그대로 쓰고 한 번에 그린다.
   긴 머리(귀를 덮거나 목까지 오는 머리): 모자 밑에서 흘러내리는 가닥 띠를 그 위에 더한다. 가닥 방향을 따라 길게 늘어나는 윤기를 준다.
   가까운 선수(LOD0)만 심고, 멀면 살결 재질이 칠한 뿌리 색만 남는다. 털이 나는 자리는 살결 재질과 같은 식(G.furGL)을 쓴다 */
(function () {
  const FC = window.FC, G = FC && FC.G4, T = window.THREE; if (!T || !G || !G.skinHD) return; const B = G.B, C = T.ShaderChunk, { clamp } = FC, U = v => ({ value: v }), PI = Math.PI;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, rng = s => { s = (s >>> 0) % 2147483646 + 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; };

  /* ---------- 머리카락 자리 ---------- 살결 재질(뿌리)과 털 겹이 함께 쓰는 식(G.furGL) 가운데 옆머리·머리숱은 여기서 정한다: g4-skin.js 의 같은 이름을 아래 식으로 바꿔 끼운다.
     옆머리는 챙 모서리 밑에서 내려와 귀 앞에 20 mm 안팎의 뭉툭한 구레나룻으로 끝난다(전에는 위가 비고 아래가 뾰족한 세모여서 정면에서 관자놀이가 맨살이었다). 가장자리는 다발 결을 따라 몇 mm 씩 들쭉날쭉하고, 앞선(uSd)과 끝나는 높이(uHr.y)는 사람마다 다르다 */
  const SIDW = `uniform float uSd; float hairJ(vec3 p) { return textureLod(tFur, furU(furS(p)), 2.6).a-.5; }
  float sidW(vec3 p) { float y = p.y, j = hairJ(p)*.018, zf = .0612+uSd+.40*max(0.,y-1.704)-.54*clamp(1.702-y,0.,.044)+j; return smoothstep(zf+.0030,zf-.0055,p.z)*smoothstep(0.,.006,p.z-mix(.0105,-.007,smoothstep(1.699,1.707,y))) /* 귀 뒷면에는 나지 않는다 */*mix(smoothstep(uSb,uSb+.006,p.z),1.,smoothstep(1.698,1.706,y))*smoothstep(uHr.y-.003,uHr.y+.009,y+j*.5)*step(.055,abs(p.x))*smoothstep(.0842,.0816,abs(p.x)); }`,
    HAIRW = `float hairW(vec3 p, float w) { float s = smoothstep(.02,.028,p.z)*step(.05,abs(p.x)), zf = .0645+uSd-.36*max(0.,1.700-p.y); w += hairJ(p)*.60*smoothstep(0.,.25,w)*smoothstep(1.,.70,w); w = smoothstep(.06,.94,w)*mix(1.,smoothstep(uHr.y-.004,uHr.y+.012,p.y),smoothstep(0.,.008,p.z)*step(.05,abs(p.x)))*mix(1.,smoothstep(zf+.0050,zf-.0090,p.z),s*smoothstep(1.713,1.705,p.y)); return max(max(w,sidW(p)),uSb > 0. ? 0. : earT(p))*hairC(p); }`;
  const hairGL = s => s.replace(/float sidW\(vec3 p\)[^\n]*/, () => SIDW).replace(/float hairW\(vec3 p, float w\)[^\n]*/, () => HAIRW); G.furGL = hairGL(G.furGL);
  /* ---------- 머리카락의 부피 ---------- 칠한 뿌리와 2~4 mm 털만으로는 정면 윤곽에 머리카락이 보이지 않는다. 모자 테 밑에서 두피를 머리 길이만큼 부풀린다: 테 바로 밑은 눌려 있고 12 mm 아래가 가장 두껍고 목덜미로 갈수록 얇다. 살결과 털 겹이 같은 식이라 멀거나 낮은 화질에서도 윤곽이 같다.
     HSW 머리 길이마다 [관자놀이의 두께 m, 뒤통수에서 더 두꺼운 비율]. 꼭짓점 값 aHr = (부푸는 정도, 귀 속 그늘) */
  const HSW = [[0, 0], [.0027, .8], [.0043, .75], [.0056, .75], [.0062, .75], [.0064, .6]], CAPY = 'float capY(vec3 p, float a) { return capR(a)+(uHt < .5 ? (p.z-.02)*uTilt.x-p.x*uTilt.y+uTilt.z : 0.); }\n';
  const VOL = 'uniform vec2 uHsw; float hairV(vec3 p, float a) { float t = capY(p,a)-p.y, b = smoothstep(1.45,2.2,a); return uHsw.x*(1.+uHsw.y*b)*smoothstep(-.004,.012,t)*(1.-(.50+.20*b)*smoothstep(.018,.075,t)); }\n';
  const volJ = (k, a, y) => { const t = capY(a) - .003 - y, b = ss(1.45, 2.2, a); return k[0] * (1 + k[1] * b) * ss(-.004, .012, t) * (1 - (.50 + .20 * b) * ss(.018, .075, t)); };
  const volume = (g, H) => {
    const A = g.attributes, P = A.position.array, K = A.aK.array, W = A.aB.array, n = g.userData.hn, o = new Uint8Array(A.position.count * 4), E = [[], []];
    for (let i = 0; i < n; i++) { if (K[i * 3 + 1] > .02) continue; const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2], ear = x > .060 ? ss(.016, .010, z) * ss(-.042, -.034, z) * ss(1.624, 1.634, y) * ss(1.712, 1.704, y) : 0, zf = .0612 + .40 * Math.max(0, y - 1.704) - .54 * clamp(1.702 - y, 0, .044), zb = .0105 - .0175 * ss(1.699, 1.707, y);
      o[i * 4] = Math.max(W[i * 4 + 2] / 255, x > .052 ? ss(zf + .006, zf - .006, z) * ss(zb, zb + .006, z) * ss(1.644, 1.662, y) : 0) * (1 - ear) * 255; if (x > .060 && y > 1.612 && y < 1.726 && z > -.056 && z < .036) E[P[i * 3] < 0 ? 1 : 0].push(i); }
    /* 귀: 바깥 테보다 깊이 들어간 자리일수록, 그리고 귀 뒤와 밑의 살은 그늘진다 */
    for (const L of E) for (const i of L) { let m = 0; const y = P[i * 3 + 1], z = P[i * 3 + 2], x = Math.abs(P[i * 3]); for (const j of L) { const d = Math.abs(P[j * 3]) - x; if (d > m) { const q = Math.hypot(P[j * 3 + 1] - y, P[j * 3 + 2] - z); if (q < .014) m = Math.max(m, d * Math.min(1, (.014 - q) / .007)); } } o[i * 4 + 1] = ss(.0008, .0088, m) * ss(.017, .006, z) * 255; }
    A.aHr || g.setAttribute('aHr', new T.BufferAttribute(o, 4, true)); };
  { const g0 = G.skinGeo; G.skinGeo = function (H, ...a) { const g = g0.call(this, H, ...a); if (g.userData.hn && !g.attributes.aHr) volume(g, H); return g; }; }
  /* 살결 재질에 덧대는 것: 머리카락의 부피와 자리, 다발의 짙고 옅음, 귀의 그늘(귓바퀴 안은 검붉고 바깥 테만 밝다) */
  { const s0 = G.skinMat; G.skinMat = function (H, man) {
    const m = s0.apply(this, arguments), D = m.userData, u = D.u, f = m.onBeforeCompile, c = m.customProgramCacheKey, cu = G.capU(man), id = String(man && man.s && (man.s.id || man.s.n) || H.id), r = k => FC.hash(id + 'hl' + k) % 97 / 96, k = HSW[D.hs] || HSW[2];
    Object.assign(u, { uFit: cu.uFit, uTilt: cu.uTilt, uHsw: U(new T.Vector2(k[0] * (.85 + r(1) * .3), k[1])), uSd: U((r(2) - .5) * .008) }); u.uHr.value.y = 1.641 + r(3) * .021;
    m.onBeforeCompile = (s, q) => { f.call(m, s, q);
      s.vertexShader = 'attribute vec4 aHr; varying float vHr; uniform float uHt;\n' + G.fitGL + G.capGL + CAPY + VOL + s.vertexShader.replace('#include <morphtarget_vertex>', 'vHr = 0.; if (aK.x < .005) { vHr = aHr.y; transformed += normal*(aHr.x*hairV(position, atan(abs(position.x),position.z-.004))); }\n#include <morphtarget_vertex>');
      s.fragmentShader = 'varying float vHr;\n' + hairGL(s.fragmentShader).replace('cl = mix(.70,1.30,furC(', 'cl = mix(.52,1.46,furC(').replace('vec3 totalDiffuse =', `{ float ew = smoothstep(.20,.55,thn), ed = vHr*mix(.40,1.,ew)*mix(.55,1.,smoothstep(.06,.24,dot(diffuseColor.rgb,vec3(.3,.6,.1)))), er = 1.-.14*ew; reflectedLight.indirectDiffuse *= mix(vec3(1.),vec3(.34,.26,.24),ed)*er; reflectedLight.directDiffuse *= mix(vec3(1.),vec3(.44,.33,.30),ed)*er; reflectedLight.directSpecular *= 1.-.8*ed; reflectedLight.indirectSpecular *= 1.-.8*ed; }\n  vec3 totalDiffuse =`); };
    m.customProgramCacheKey = () => c.call(m) + 'h'; return m; }; }

  /* ---------- 가닥 그림 ---------- 512², 64칸 너비 띠 8가지(한 칸 0.2mm). R 밝기  G 가닥마다 다른 값  B 뿌리(0)~끝(1)  A 덮임. 작아질수록 가닥이 사라지지 않게 줄인 그림을 직접 만든다 */
  const W = 512, K = 8, CW = W / K; let ST = null;
  const mips = (a, n, gain) => { const o = [{ data: a, width: n, height: n }]; let l = 0; while (n > 1) { const m = n >> 1, b = new Uint8Array(m * m * 4), p = o[o.length - 1].data; l++; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let r = 0, g = 0, c = 0, w = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((y * 2 + j) * n + x * 2 + i) * 4, f = p[k + 3] + 1; r += p[k] * f; g += p[k + 1] * f; c += p[k + 2] * f; w += f; } const k = (y * m + x) * 4; b[k] = r / w; b[k + 1] = g / w; b[k + 2] = c / w; b[k + 3] = Math.min(255, (w - 4) / 4 * (1 + gain / Math.sqrt(l))); } o.push({ data: b, width: m, height: m }); n = m; } return o; };
  const tex = (a, n, gain, an) => { const t = new T.DataTexture(a, n, n); t.mipmaps = mips(a, n, gain); t.generateMipmaps = false; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = an; t.needsUpdate = true; return t; };
  const strands = () => {
    if (ST) return ST; const a = new Uint8Array(W * W * 4), r = rng(977);
    for (let i = 0; i < W * W; i++) { a[i * 4] = 120; a[i * 4 + 1] = 128; a[i * 4 + 2] = 255 * ((i / W | 0) / W); }
    for (let k = 0; k < K; k++) { const n = 74 + (k % 4) * 10; for (let s = 0; s < n; s++) {
      const e = r() * 2 - 1, x0 = CW * (.5 + e * .455), L = W * (.99 - .16 * Math.abs(e) ** 3 - r() ** 1.7 * (.34 + .05 * k)), br = 50 + r() * 120 + r() * r() * 85, id = r() * 255, am = (r() - .5) * 9, ph = r() * 6, w0 = .55 + r() * r() * 1.1, dr = -e * CW * .10 + (r() - .5) * 7;
      for (let y = 0; y < L; y++) { const v = y / L, x = x0 + dr * v * v + am * Math.sin(v * 3 + ph) * v, w = w0 * (1 - .6 * v ** 3); for (let q = Math.floor(x - w - 1); q <= x + w + 1; q++) { if (q < 0 || q >= CW) continue; const c = clamp(w + .5 - Math.abs(q + .5 - x), 0, 1); if (c <= 0) continue; const i = (y * W + k * CW + q) * 4; if (c * 255 >= a[i + 3]) { a[i] = br; a[i + 1] = id; a[i + 3] = c * 255; } } } } }
    return ST = tex(a, W, .34, 4);
  };
  /* ---------- 머리 겉면 재기 ---------- 머리 가운데에서 본 방향마다 겉면까지의 거리. 귀는 빼고 앞뒤를 이어 머리통만 남긴다 */
  const CX = [0, 1.700, .004], NA = 120, NE = 60, E0 = -1.05, E1 = PI / 2, AS = NA / (2 * PI), ES = (NE - 1) / (E1 - E0);
  const capY = a => { const x = Math.abs(a); if (G.capRim) return G.capRim(x) + .003; return x < .8 ? 1.712 : x < 1.2 ? 1.716 : 1.716 - (x - 1.2) * .0118; };
  function skull(g) {
    const P = g.attributes.position.array, A = g.attributes.aK.array, F = g.index.array, n = g.userData.hn, R = new Float32Array(NA * NE), S = new Float32Array(NA * NE);
    const Q0 = new Float32Array(NA * NE); let nx = 0, ny = 0, nz = 0; const put = (x, y, z) => { y -= CX[1]; z -= CX[2]; const r = Math.sqrt(x * x + y * y + z * z), a = Math.atan2(x, z), e = Math.asin(y / r); if (e < E0) return; const X = Math.abs(a), i = Math.round((a + PI) * AS) % NA, j = Math.round((e - E0) * ES), k = j * NA + i; if (X > 1.28 && X < 2.10 && y > -.086 && y < .016) { if ((nx * x + ny * y + nz * z) / r > .35 && (!Q0[k] || r < Q0[k])) Q0[k] = r; return; } if (r > R[k]) R[k] = r; };
    for (let f = 0; f < F.length; f += 3) { const a = F[f], b = F[f + 1], c = F[f + 2]; if (a >= n || A[a * 3 + 1] > .1 || A[b * 3 + 1] > .1) continue; const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3] - ax, by = P[b * 3 + 1] - ay, bz = P[b * 3 + 2] - az, cx = P[c * 3] - ax, cy = P[c * 3 + 1] - ay, cz = P[c * 3 + 2] - az; if (ay < 1.53 && ay + by < 1.53) continue; nx = by * cz - bz * cy; ny = bz * cx - bx * cz; nz = bx * cy - by * cx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; const m = Math.min(24, Math.max(1, Math.ceil(Math.sqrt(Math.max(bx * bx + by * by + bz * bz, cx * cx + cy * cy + cz * cz, (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2)) / .0035))); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m; put(ax + bx * u + cx * v, ay + by * u + cy * v, az + bz * u + cz * v); } }
    /* 빈 칸은 같은 높이의 좌우 값으로 잇는다 */
    for (let j = 0; j < NE; j++) { const o = j * NA; let any = 0; for (let i = 0; i < NA; i++) if (R[o + i]) any = 1; if (!any) { for (let i = 0; i < NA; i++) R[o + i] = j ? R[o - NA + i] : .1; continue; } const Q = R.slice(o, o + NA); for (let i = 0; i < NA; i++) if (!Q[i]) { let a = 1, b = 1; while (!Q[(i - a + NA) % NA]) a++; while (!Q[(i + b) % NA]) b++; R[o + i] = Math.max((Q[(i - a + NA) % NA] * b + Q[(i + b) % NA] * a) / (a + b), Math.min(Q0[o + i], .0935)); } }
    const R1 = R.slice(); for (let q = 0; q < 2; q++) { S.set(R); for (let j = 0; j < NE; j++) for (let i = 0; i < NA; i++) { const l = (i + NA - 1) % NA, r = (i + 1) % NA, u = Math.min(NE - 1, j + 1), d = Math.max(0, j - 1); R[j * NA + i] = (S[j * NA + i] * 2 + S[j * NA + l] + S[j * NA + r] + S[u * NA + i] + S[d * NA + i]) / 6; } }
    for (let i = 0; i < R.length; i++) R[i] = Math.max(R[i], R1[i] - .0005);
    return (a, e) => { let x = (a + PI) * AS, y = clamp((e - E0) * ES, 0, NE - 1.001); x = ((x % NA) + NA) % NA; const i = x | 0, j = y | 0, u = x - i, v = y - j, k = (i + 1) % NA; return (R[j * NA + i] * (1 - u) + R[j * NA + k] * u) * (1 - v) + (R[(j + 1) * NA + i] * (1 - u) + R[(j + 1) * NA + k] * u) * v; };
  }

  /* ---------- 긴 뒷머리 띠 ---------- 모자 끝에서 나와 뒤통수를 따라 내려오다, 목이 들어가는 곳부터는 목에 붙지 않고 떨어진다. 2cm 폭의 다발(CL)로 모이며 다발마다 길이·기울기·물결·뻗침이 다르다. 귀 뒤에서 짧게 시작해 목덜미로 갈수록 길다. 안쪽 겹은 덜 모여 틈으로 목이 비치지 않게 받친다 */
  function grow(g, seed, H, vo, fit) { const vb = (a, y, q) => vo ? volJ(vo, Math.abs(a), y) * (G.hairD ? G.hairD(Math.sin(a) * q, y, Math.cos(a) * q + .004) : 1) : 0, rimC = a => (fit ? G.rimR(a) - G.capPull(fit, a) : G.rimR ? G.rimR(a) * .965 : .1) - .0030;
    /* 겉면 재기는 얼굴마다 한 번이면 된다 */ const rad = H && H.skl || skull(g), r = rng(seed), P = [], N = [], TT = [], UV = [], X = [], I = [], ZC = CX[2]; if (H) H.skl = rad; const hr = (a, y) => { let e = clamp((y - CX[1]) / .1, -1, 1), q = .1; for (let i = 0; i < 4; i++) { q = Math.min(.125, rad(a, e)); e = Math.asin(clamp((y - CX[1]) / q, -.80, .99)); } return q * Math.cos(e); };
    const CW2 = .205, CL = []; for (let i = 0; i < 18; i++) CL.push([(r() - .42) * .20, (r() - .55) * .034, .002 + r() * .013, r() * 6, .018 + r() * .040, (r() - .5) * .07, .84 + r() * .34]);
    for (const sd of [-1, 1]) for (let lay = 0; lay < 3; lay++) for (let a0 = 1.86 + r() * .05; a0 < PI + .04; a0 += (lay < 2 ? .052 : .068) * (.7 + r() * .6)) {
      /* 귀 바로 뒤는 머리에 붙어 내려온다. 떠 있으면 앞에서 볼 때 올올이 삐져나온 것처럼 보인다 */ if (lay > 1 && a0 < 2.06) continue; const ke = .30 + .70 * ss(1.90, 2.45, a0);
      const cy = capY(a0), ci = Math.floor((a0 - 1.80) / CW2), C1 = CL[ci + (sd > 0 ? 0 : 9)], ac = 1.80 + (ci + .5) * CW2 + C1[5], gt = [.22, .55, .74][lay], yE = 1.650 - ss(2.08, 2.60, a0) * .068 + C1[1] * (lay ? 1 : .4) + r() * r() * .044 - r() * r() * .010 + lay * .005 + Math.abs(a0 - ac) * .05, y0 = cy + .009, len = y0 - yE, seg = 9, wd = (lay < 2 ? .0098 : .0074) * (.72 + r() * .56), /* 넓은 띠는 뒤에서 보면 고른 줄무늬 커튼 같다: 가는 띠를 촘촘히, 길이도 제각각 */ wv = (r() - .5) * .07, ph = C1[3] + r() * .7, fp = (C1[2] * (.5 + lay * .3) + r() * .002) * ke * ke, v0 = P.length / 3, k = r() * K | 0, fl = r() < .5, u0 = clamp((a0 - ac) / (CW2 * .5), -1, 1), br = C1[6] * (.90 + r() * .2) * (1 - .34 * u0 * u0) * (lay ? 1 : .72); let R = hr(sd * a0, y0) + .001; const L = [];
      for (let i = 0; i <= seg; i++) { const t = i / seg, y = y0 - len * t, a = sd * Math.min(PI + .10, a0 + (ac - a0) * gt * ss(.10, .95, t) + (wv + C1[0] + .12 * (1 - ss(2.2, 2.7, a0)) /* 옆 가닥은 뒤로 모인다: 앞에서 볼 때 턱 옆으로 삐져나오지 않게 */) * t * t + Math.sin(ph + t * 4.6) * C1[4] * t), s0 = hr(a, y), s = s0 + vb(a, y, s0); R = Math.max(Math.min(s + .0012 + lay * .0016 * ke + (.0040 * ss(0, .35, t) + (1 - u0 * u0) * .0032 * lay * ss(.08, .5, t)) * ke, R + .0042), R - len / seg * .20) + fp * (ss(.55, 1, t) - ss(.55, 1, t - 1 / seg)); L.push([Math.sin(a) * R, y, ZC + Math.cos(a) * R, a]); }
      for (let i = 0; i <= seg; i++) { const t = i / seg, p = L[i], u = L[Math.max(0, i - 1)], w = L[Math.min(seg, i + 1)]; let d = [w[0] - u[0], w[1] - u[1], w[2] - u[2]]; const dl = Math.hypot(...d); d = d.map(x => x / dl); let n = [Math.sin(p[3]), 0, Math.cos(p[3])]; const dn = n[0] * d[0] + n[2] * d[2]; n = [n[0] - d[0] * dn, -d[1] * dn, n[2] - d[2] * dn]; const nl = Math.hypot(...n); n = n.map(x => x / nl); const b = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]], hw = wd * .5 * (1 - .35 * t * t), tl = Math.sign(b[0] * Math.cos(p[3]) - b[2] * Math.sin(p[3])) * sd * .85;
        for (const c of [-1, 1]) { const vx = p[0] + b[0] * hw * c - n[0] * .0012, vy = p[1] + b[1] * hw * c, vz = p[2] + b[2] * hw * c - n[2] * .0012, el = Math.hypot(vx, vz - .0205), rc = rimC(Math.atan2(Math.abs(vx), vz - .0205)), cl = el < rc ? 1 : 1 + (rc / el - 1) * ss(cy - .012, cy - .004, vy); P.push(vx * cl, vy, .0205 + (vz - .0205) * cl); const m = n.map((x, j) => x + b[j] * (c * .34 + tl * u0 * ss(.05, .45, t))), ml = Math.hypot(...m); N.push(...m.map(x => x / ml * 127)); TT.push(...d.map(x => x * 127)); UV.push(((k + (fl ? (1 - c) / 2 : (1 + c) / 2)) / K * .97 + (k + .5) / K * .03) * 65535, t * .985 * 65535); X.push(clamp(br * .5, 0, 1) * 255, clamp((cy - vy) / .05 + .15, 0, 1) * 255, lay / 4 * 255); }
        if (i < seg) { const v = v0 + i * 2; I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
    }
    const q = new T.BufferGeometry(), n = P.length / 3; q.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); q.setAttribute('normal', new T.BufferAttribute(new Int8Array(N), 3, true)); q.setAttribute('aT', new T.BufferAttribute(new Int8Array(TT), 3, true)); q.setAttribute('uv', new T.BufferAttribute(new Uint16Array(UV), 2, true)); q.setAttribute('aX', new T.BufferAttribute(new Uint8Array(X), 3, true)); q.setIndex(new T.BufferAttribute(new Uint16Array(I), 1)); q.boundingSphere = new T.Sphere(new T.Vector3(0, 1.66, 0), .25); q.userData.tri = I.length / 3; return q;
  }

  /* ---------- 털 재질 ---------- 가닥 방향(T)을 따라 늘어나는 윤기 두 겹: 바깥 흰 윤기, 안쪽을 지나온 머리색 윤기 */
  const HP = sh => `uniform vec3 uCol,uHl; uniform float uCap,uHt,uShk,uSoft,uGl,uHdr; uniform vec2 uNose; uniform mat3 uHv; varying vec3 vRest, vT; ${sh}
  struct HairM { vec3 diffuseColor; float roughness; vec3 t; float s, ao, g; };
  void RE_Direct_Hair(const in IncidentLight L, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cN, const in HairM m, inout ReflectedLight o) {
    vec3 l = L.direction, h = normalize(l+V); float nl = dot(N,l), tl = dot(m.t,l), d = saturate((nl+.35)/1.35)*sqrt(max(0.,1.-tl*tl)); o.directDiffuse += L.color*m.diffuseColor*(d*RECIPROCAL_PI*m.ao*1.15);
    vec3 t1 = normalize(m.t+N*(m.s-.10)), t2 = normalize(m.t+N*(m.s+.16)); float a = dot(t1,h), b = dot(t2,h), k = smoothstep(-.12,.35,nl)*m.ao, f = .046+.5*pow(1.-saturate(dot(V,h)),5.);
    o.directSpecular += L.color*(k*uGl*(f*.72*pow(max(1e-4,1.-a*a),38.)*(m.g*vec3(1.,.95,.88))+1.05*pow(max(1e-4,1.-b*b),10.)*(m.diffuseColor+.004)));
  }
  void RE_IndirectDiffuse_Hair(const in vec3 E, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cN, const in HairM m, inout ReflectedLight o) { o.indirectDiffuse += E*RECIPROCAL_PI*m.diffuseColor*m.ao; }
  void RE_IndirectSpecular_Hair(const in vec3 R, const in vec3 E, const in vec3 cR, const in vec3 gp, const in vec3 N, const in vec3 V, const in vec3 cN, const in HairM m, inout ReflectedLight o) { o.indirectDiffuse += E*RECIPROCAL_PI*m.diffuseColor*m.ao; o.indirectSpecular += R*(.017+m.diffuseColor*.35)*(m.ao*m.ao*uGl); }
#define RE_Direct RE_Direct_Hair
#define RE_IndirectDiffuse RE_IndirectDiffuse_Hair
#define RE_IndirectSpecular RE_IndirectSpecular_Hair
`;
  /* 조명 조각은 재질을 처음 만들 때 읽는다(조명 담당 파일이 고친 뒤의 것) */
  const LFB = () => C.lights_fragment_begin.replace(/(directionalLight = directionalLights\[ i \];\s*getDirectionalLightInfo\([^;]*;)/, '$1\n\t\tdirectLight.color *= hdSh( vRest, uHv * directLight.direction );');
  const FACE1 = '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\n{ vec3 ld = -normalize(vec3(directionalShadowMatrix[0][0][2], directionalShadowMatrix[0][1][2], directionalShadowMatrix[0][2][2])); worldPosition.xyz += ld * .9; }\n#endif\n#include <shadowmap_vertex>', OUT = 'if (uHdr < .5) { if (ca < .5) discard; ca = 1.; } gl_FragColor = vec4(outgoingLight, ca);';
  const mat0 = (u, key, side, f) => { const m = new T.MeshStandardMaterial({ roughness: .55, metalness: 0, side, alphaToCoverage: true }); m.userData.u = u; m.defines = Object.assign({}, m.defines, { SKQ: 1 }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); f(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', LFB()).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .5;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal0 = normal;').replace('#include <normal_fragment_maps>', '').replace('#include <aomap_fragment>', '').replace('#include <opaque_fragment>', OUT); s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', FACE1); G.cen(s); }; m.customProgramCacheKey = () => key; m.envMapIntensity = G.envK; return m; };
  /* 긴 머리의 가닥 띠 */
  const lockMat = u => mat0(u, 'g4lock', T.DoubleSide, s => {
    s.vertexShader = 'attribute vec3 aT, aX; varying vec3 vRest, vT, vX; varying vec2 vUv2;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vRest = position; vX = aX; vUv2 = uv; vT = normalize(normalMatrix*aT);');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', 'uniform sampler2D tSt; varying vec2 vUv2; varying vec3 vX;\n' + HP(G.skinHD)).replace('#include <map_fragment>', 'vec4 sd = texture2D(tSt, vUv2); float ca = sd.a; float cw = max(fwidth(ca), .0001); ca = saturate((ca-.42)/cw+.5); if (ca < .06) discard; diffuseColor.a = ca; diffuseColor.rgb = uCol*mix(vec3(1.),uHl,.40)*(.40+.70*sd.r)*(.40+1.10*vX.x);')
      .replace('#include <lights_physical_fragment>', 'HairM material; material.diffuseColor = diffuseColor.rgb; material.roughness = .42; material.t = normalize(vT); material.s = (sd.g-.5)*.34; material.ao = mix(.66,1.,vX.y)*mix(.78,1.,vX.z)*(.80+.20*sd.b); material.g = 1.;');
  });
  /* 짧은 털 겹. kind 0 머리카락 1 수염.  uLn = (길이, 서는 정도, 아래쪽 길이 비율, 눕는 정도) */
  const furMat = (u, kind, mask) => { const m = mat0(u, 'g4fur' + kind + (mask ? 'm' : ''), T.FrontSide, s => {
    s.vertexShader = `attribute vec4 aB, aHr; attribute vec3 aF0,aF1,aF2,aF3; attribute float aL; uniform vec4 uF,uLn; uniform float uSq,uHt; varying vec3 vRest, vT, vW; varying vec2 vUv2;\n` + (kind ? 'uniform sampler2D tFur; uniform vec4 uBd,uHr; uniform float uSb;\n' + G.furGL.replace(/uniform[^\n]*\n/, '\n').replace(/float furF[^\n]*\n/, '\n') : 'uniform float uCap;\n' + G.fitGL + G.capGL + CAPY + VOL) + s.vertexShader.replace('#include <begin_vertex>', `
      vRest = position; vUv2 = uv; float sx = position.x < 0. ? -1. : 1., ax = abs(position.x), a = atan(ax, position.z-.004), L; vec3 n = normal, f; vec3 transformed = position+aF0*(uF.x+(1.-uF.x)*uSq)+aF1*uF.y+aF2*uF.z+aF3*uF.w;
` + (kind ? `      float w0 = brdW(position, 0.), ms = smoothstep(1.618,1.626,position.y)*smoothstep(.045,.03,ax), ch = smoothstep(.040,.015,ax)*smoothstep(1.600,1.585,position.y)*smoothstep(.05,.09,position.z); f = vec3(sx*ms*1.1*smoothstep(.001,.012,ax), -1., .10); L = uLn.x*(.30+.70*w0)*(1.+.45*ch)*(1.-.25*ms); vW = vec3(w0, 0., aL);`
      : `      float cy = capY(position,a); f = vec3(0.,-1.,0.)+vec3(cos(a)*sx,0.,-sin(a))*mix(.50,.04,smoothstep(1.9,2.8,a)); L = uLn.x*mix(uLn.z,1.,smoothstep(cy-.052,cy-.008,position.y))*(.30+.70*aB.z); vW = vec3(aB.z, aB.w, aL);`) + `
      f = normalize(f-n*dot(f,n)); transformed += n*(L*aL*uLn.y)+f*(L*aL*aL*uLn.w); vT = normalize(normalMatrix*mat3(getBoneMatrix(skinIndex.x))*normalize(f+n*.45));` + (kind ? '' : `
      transformed += n*(aHr.x*hairV(position,a)); /* 모자 속과 테 바로 밑의 털은 천 안쪽에 눌린다. 1 cm 아래부터 제 두께로 부푼다 */
      { float q = smoothstep(cy-.010,cy-.003,transformed.y); vec2 r = vec2(transformed.x,transformed.z-.0205); float l = length(r), b = atan(abs(r.x),r.y), R = 1./length(vec2(sin(b)/.0885,cos(b)/.1135))-capPull(b)-.0026; if (uHt < .5 && uCap > .5 && l > R) { float k = mix(1.,R/l,q); transformed.x *= k; transformed.z = .0205+r.y*k; } }`));
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', 'uniform sampler2D tM,tM2,tMap; uniform float uPb,uPl,uPh; uniform vec4 uLn,uBrw; varying vec3 vW; varying vec2 vUv2;\n' + G.furGL + G.capGL + HP(G.skinHD) + G.fitGL + CAPY).replace('#include <map_fragment>', (kind ? `
      float w = brdW(vRest, ${mask ? 'textureLod(tM, vUv2, 2.6).r' : '0.'})*${mask ? '(1.-smoothstep(.2,.6,texture2D(tM2, vUv2).g))' : '1.'}; vec2 fu = furB(vRest); if (uPb < 0.) w *= smoothstep(mix(.62,.88,uPl),mix(.30,.55,uPl),dot(texture2D(tMap,vUv2,1.).rgb,vec3(.3,.6,.1))/-uPb)*(1.-uPh); /* 사진에 찍힌 수염은 사진이 그린다 */` : `
      float cyF = capY(vRest,atan(abs(vRest.x),vRest.z-.004))-vRest.y; if (uCap > .5 && cyF < -.009) discard;
      float w = ${mask ? 'mix(texture2D(tM, vUv2, 1.5).b, vW.x, .5)' : 'vW.x'}; w = hairW(vRest,w)*${mask ? '(1.-smoothstep(.30,.62,texture2D(tM2, vUv2).g))*' : ''}uHr.x; { float fz = smoothstep(.002,.012,vRest.z); w *= 1.-uPh*smoothstep(mix(.08,-.30,fz),mix(.40,.02,fz),(uHv*normalize(vNormal)).z)*smoothstep(1.756,1.742,vRest.y)*(1.-uBrw.w)*(1.-sidZ(vRest)); } /* 이마 쪽은 사진이 그린다. 옆머리는 늘 심는다 */ vec2 fu = furS(vRest); if (uHr.w > .5) { float z = vW.z*7.; fu += vW.z*.055*vec2(sin(z+fu.y*5.),cos(z+fu.x*4.)); }`) + `
      vec4 sd = texture2D(tFur, fu); w = furN(w,sd.a)${kind ? '*uBd.w' : ''}; float h = vW.z, ca = furX(w,sd.b)*saturate((sd.g-(1.-w)*.36-h*(.60+.36*w))*5.+.15)*smoothstep(.02,.42,w); float fa = furF(fu); vec4 lk = texture2D(tFur, furU(fu)); float cl = mix(${kind ? '1.' : '.46+1.08*furC(lk.r)'}, ${kind ? '.60+.85*furC(lk.r)' : '.50+1.02*furC(lk.r)'}, fa);${kind ? '' : ' if (uCap > .5 && uHt < .5) cl *= mix(.45,1.,smoothstep(.0005,.0065,cyF)); /* 테 바로 밑은 모자 그늘 */'}${kind ? ' w *= mix(1., furV(w,lk.g), fa);' : ''} ca = mix(ca, saturate(w*w*1.10)*saturate(1.25-h*1.35), fa);${kind ? '' : ` ca *= 1.-.30*smoothstep(0.,.012,vRest.z)*smoothstep(1.690,1.670,vRest.y);${mask ? ' ca *= mix(1., mix(.35,1.,hairE(tM,vUv2)), smoothstep(0.,-.02,vRest.z));' : ''} /* 구레나룻과 목덜미 가장자리의 털은 짧고 성기다 */`} if (ca < .06) discard; diffuseColor.a = ca; diffuseColor.rgb = (uCol${kind ? '' : '*uHl'}*(.50+1.05*sd.r)*cl*(1.+.5*(1.-w))+vec3(.0080,.0074,.0070)*sd.r*sd.r)*(.55+.62*h)${kind ? '*mix(vec3(1.),vec3(1.50,1.24,1.05),h*h)' : ''};`)
      .replace('#include <lights_physical_fragment>', 'HairM material; material.diffuseColor = diffuseColor.rgb; material.roughness = .42; material.t = normalize(vT); material.s = (sd.r-.4)*.30; material.ao = .55+.45*h; material.g = .10+.80*smoothstep(.52,.95,sd.r); /* 짧은 털은 결이 나란해 햇빛에 한꺼번에 번들거려 귀 위가 잿빛 판처럼 보인다: 몇 가닥만 반짝인다 */');
  }); return m; };

  /* ---------- 짧은 털 겹 ---------- 살결 메시의 꼭짓점을 그대로 쓰고, 털이 나는 조각의 번호와 겹 높이만 새로 둔다 */
  const LA = {}, layer = n => LA[n] || (LA[n] = new T.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (i + .5) / n), 1));
  /* 조각 고르기용: 셰이더의 brdW 보다 조금 넓다 */
  const beardAt = (x, y, z, b) => { x = Math.abs(x); const yc = 1.640 + clamp((.098 - z) * .6, 0, .046), yn = 1.543 + clamp((.066 - z) * .5, 0, .04), jw = y < yc && y > yn && z > -.008 ? 1 : 0, mu = x < .040 && y > 1.619 && y < 1.649 && z > .09 ? 1 : 0, cn = x < .040 && y < 1.616 && y > yn && z > .04 ? 1 : 0; return Math.max(jw * b.x, mu * b.y, cn * b.z); };
  function furGeo(g, wt, nl) {
    const A = g.attributes, P = A.position.array, K0 = A.aK.array, F = g.index.array, n = g.userData.hn, W = new Uint8Array(n), I = []; for (let i = 0; i < n; i++) W[i] = K0[i * 3 + 1] > .02 ? 9 : wt(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0;
    for (let f = 0; f < F.length; f += 3) { const a = F[f], b = F[f + 1], c = F[f + 2]; if (a >= n || b >= n || c >= n) continue; const s = W[a] + W[b] + W[c]; if (s && s < 9) I.push(a, b, c); } if (!I.length) return null;
    const q = new T.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'aF0', 'aF1', 'aF2', 'aF3', 'aB', 'aHr']) q.setAttribute(k, A[k]); q.setAttribute('aL', layer(nl)); q.instanceCount = nl; q.setIndex(new T.BufferAttribute(new Uint16Array(I), 1)); q.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 3); q.userData.tri = I.length / 3 * nl; return q;
  }
  /* 꼭짓점은 살결 메시의 것이라 함께 지우지 않는다 */
  const drop = q => { for (const k of Object.keys(q.attributes)) q.deleteAttribute(k); q.dispose(); };

  /* ---------- 선수에게 붙이기 ---------- */
  const M = G.Man.prototype, b0 = M.build, l0 = M.setLod, c0 = M.commit, d0 = M.dispose;
  M.build = function () { b0.call(this); this.hairOn(true); };
  M.hairSee = function () { const v = this.lod === 0 && this.hrv !== false; if (this.hr) this.hr.visible = v; for (const k of ['fh', 'fb']) if (this[k]) this[k].visible = v && this.hq !== 0; };
  /* 겹 수: 화질 2 는 많이, 1 과 0 은 여섯 겹. 경기 중 화질 0 에서는 짧은 털을 아예 그리지 않고 칠한 색만 쓴다(긴 머리 띠는 남긴다). this.hq 는 경기에서만 정해진다(초상은 비어 있음) */
  const stq = () => FC.G3 && FC.G3.has && FC.G3.has() ? FC.G3.stage().q : 2, nh = (hs, q) => hs ? q > 1 ? hs === 1 ? 8 : hs === 3 ? 16 : 12 : 6 : 3, nb = (t, q) => q > 1 ? t === 's' ? 8 : 12 : 6, lay = (g, n) => { if (g && g.instanceCount !== n) { g.userData.tri *= n / g.instanceCount; g.setAttribute('aL', layer(n)); g.instanceCount = n; delete g._maxInstanceCount; /* three.js 가 처음 그린 겹 수를 기억해 두어, 지우지 않으면 늘어나지 않는다 */ } };
  M.hairQ = function (q) { this.hq = q; this.hairSee(); };
  /* 화면에서 털 길이가 차지하는 화소만큼만 겹을 그린다(겹 사이 0.8화소쯤). px: 화면에서의 키, mm: 털 길이. 투구 화면의 투수(600화소쯤)는 열두 겹이 아니라 세 겹이면 같다. 경계에서 오락가락하지 않게 줄일 때는 15% 여유를 둔다 */
  const NL = [3, 4, 6, 8, 12, 16], need = (mm, px) => { const n = mm * px / 1480; for (const k of NL) if (k >= n) return k; return 16; };
  const fit = (g, max, mm, px) => { if (!g) return; const lo = Math.min(max, need(mm, px)), hi = Math.min(max, need(mm, px * 1.15)), c = g.instanceCount; if (c < lo) lay(g, lo); else if (c > hi) lay(g, hi); };
  M.hairFit = function (px) { const D = this.sm && this.sm.userData; if (!D || !this.hq) return; fit(this.hg, nh(D.hs, this.hq), (HL[D.hs] || HL[2])[0] * 1000, px); fit(this.bg, nb(D.bdt, this.hq), (BL[D.bdt] || .004) * 1000, px); };
  M.setLod = function (l) { l0.call(this, l); this.hairSee(); };
  /* 머리 길이(L.hs): 0 민머리 1 아주 짧게 2 짧게 3 보통 4 길게 5 곱슬 → [길이, 서는 정도, 아래쪽 비율, 눕는 정도] */
  const HL = [[.0009, .8, 1, .5], [.0032, .72, .60, .9], [.0062, .60, .65, 1.2], [.0125, .46, .75, 1.45], [.0110, .50, .7, 1.3], [.0095, .95, .5, .25]], BL = { s: .0030, f: .0062, g: .0042, m: .0046 };
  /* 처음 가까워질 때 한 번 심는다 */
  M.hairOn = function (on) {
    this.hrv = on; if (!this.sm) return; const g = this.sg && this.sg[0]; if (on && !this.hm && g && this.lod === 0 && g.userData.hn) {
      const u = this.sm.userData.u, D = this.sm.userData, L = this.s.look, r = FC.hash(String(this.s.id || this.s.n || 'x') + 'hair'), hs = D.hs, q0 = this.hq != null ? this.hq : stq(), W = g.attributes.aB.array, mask = !!(this.H.m && this.H.m2), bones = this.ms, k = { uCap: u.uCap, uHt: u.uHt, uShk: u.uShk, uSoft: u.uSoft, uNose: u.uNose, uHv: u.uHv, uHdr: u.uHdr, uPh: u.uPh, uBrw: u.uBrw, uHl: u.uHl, uFit: u.uFit, uTilt: u.uTilt, uHsw: u.uHsw, uSd: u.uSd }, ks = Object.assign({ tFur: u.tFur, tM: u.tM, tM2: u.tM2, uBd: u.uBd, uPb: u.uPb, uPl: u.uPl, tMap: U(this.H.c), uHr: u.uHr, uSb: u.uSb, uF: u.uF, uSq: u.uSq }, k);
      const skin = (q, m) => { const o = new T.SkinnedMesh(q, m); o.bindMode = 'detached'; o.skeleton = this.sk; o.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 3); o.frustumCulled = false; o.matrixAutoUpdate = false; o.receiveShadow = true; o.onBeforeRender = bones.onBeforeRender; this.obj.add(o); return o; };
      const ln = HL[hs] || HL[2], fg = furGeo(g, (i, x, y, z) => y < capY(Math.atan2(x, z - .004)) + .020 && y > 1.57 && (W[i * 4 + 2] > 4 || y > 1.636 && z < .076 && z > .004 && Math.abs(x) > .052), nh(hs, q0)); this.hm = furMat(Object.assign({ uCol: u.uHairC, uGl: U(.46), /* 조명을 바로 받는 쪽의 짧은 머리가 흰 윤기로 잿빛이 되지 않게 */ uLn: U(new T.Vector4(ln[0] * (.88 + (r % 23) / 92), ln[1], ln[2], ln[3])) }, ks), 0, mask); if (fg) this.fh = skin(this.hg = fg, this.hm);
      if (hs === 4) { this.lm = lockMat(Object.assign({ tSt: U(strands()), uCol: u.uHairC, uGl: U(.75) }, k)); const o = this.hr = new T.Mesh(this.lg = grow(g, r, this.H, [u.uHsw.value.x, u.uHsw.value.y], G.capFit(this)), this.lm); o.matrixAutoUpdate = false; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; o.onBeforeRender = bones.onBeforeRender; this.obj.add(o); }
      const bl = BL[D.bdt]; if (bl && u.uBd.value.w > .3 && !this.H.p /* 사진 층이 있는 머리의 수염은 살결 재질이 수염 본으로 그린다 */) { const b = u.uBd.value, bg = furGeo(g, (i, x, y, z) => beardAt(x, y, z, b) > .01, nb(D.bdt, q0)); if (bg) { this.bm = furMat(Object.assign({ uCol: u.uBeardC, uGl: U(.75), uLn: U(new T.Vector4(bl * (.85 + (r % 31) / 90), .85, 1, .8)) }, ks), 1, mask); this.fb = skin(this.bg = bg, this.bm); } } this.hset();
    } this.hairSee();
  };
  M.hset = function () { if (this.hr) { this.hr.matrix.fromArray(this.sk.boneMatrices, B.HD * 16); this.hr.matrixWorldNeedsUpdate = true; } };
  M.commit = function (far) { c0.call(this, far); this.hset(); };
  M.dispose = function () { for (const k of ['hg', 'bg']) this[k] && drop(this[k]); for (const k of ['lg', 'hm', 'bm', 'lm']) this[k] && this[k].dispose(); d0.call(this); };
  { const se = G.setEnv; G.setEnv = k => { se(k); for (const m of G.men) for (const x of [m.hm, m.bm, m.lm]) if (x) x.envMapIntensity = k; }; }
  /* 얼굴이 몇십 화소보다 작으면 심은 머리는 쉬고 칠한 머리색만 쓴다 */
  { const P = FC.G3 && FC.G3.Actor && FC.G3.Actor.prototype; if (P) { const z = P.size; P.size = function (px) { z.call(this, px); const m = this.man; if (!this.ok || !m) return; const q = stq(), on = px > (m.hrv === false ? 340 : 300); if (q !== m.hq) m.hairQ(q); if (on !== m.hrv) m.hairOn(on); else if (on && !m.hm && m.lod === 0) m.hairOn(true); if (on) m.hairFit(px); }; } }
  G.hairGrow = grow; G.hairFur = furGeo;
})();

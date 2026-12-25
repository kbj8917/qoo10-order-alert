/* 유니폼: 도면을 재단해 천을 계산한 자료(m3/m-cloth.js)로 자세마다 주름이 바뀐다.
   정점 = 뼈로 옮긴 바탕 + 주성분 × 계수. 계수는 지금 자세와 가까운 표본 여섯 개를 섞어 만들고 뼈 그림(32×16)의 빈칸에 실어 보낸다 */
(function () {
  const FC = window.FC, G = FC.G4, T = window.THREE, st = 2 / 32767, FB = 224; let D = null, RG = null, tC = null, KO = [0, 0, 0, 0], KX = [1, 1, 1, 1], BD = null, DP = null; const geo = {}, TB = {}, ID = ['j0', 'j1', 'p0', 'p1'];
  const lvl = () => G.Q3 || { tex: 2048, aniso: 8 };
  /* --- 자료 --- */
  G.initCloth = async function (body, PARTS) {
    if (D) return; await FC.Bin.load('m-cloth'); const o = FC.Bin.get('m-cloth'), m = o.meta; RG = m.reg; BD = { o: body, PARTS };
    tC = new T.DataTexture(o.t.slice(), m.tex[0], m.tex[1], T.RGBAFormat, T.UnsignedByteType); tC.needsUpdate = true; o.t = null;
    let c = 0; ID.forEach((k, i) => { const r = RG[k]; KO[i] = c; c += r.K; KX[i] = 1 / r.kx; const S = Float32Array.from(o['s' + k]), F = new Float32Array(o['f' + k].length); for (let j = 0; j < F.length; j++) F[j] = o['f' + k][j] * 3 / 32767; for (let j = 0; j < S.length; j++) S[j] /= 127 * 127; TB[k] = { n: r.N, d: r.D, K: r.K, F, C: o['c' + k], S, pr: r.pr }; });
    if (FB + c > 512) throw new Error('cloth'); arms(o, body, PARTS); D = o; const R = G.R, a = G.nrm([R[24] - R[21], R[25] - R[22], R[26] - R[23]]); UL.set(a); UR.set([-a[0], a[1], a[2]]);
  };
  /* 팔: 어깨까지 이어진 근육 있는 팔로 바꾼다. 예전 팔 자리에 이어 붙이고 부품표만 고친다 */
  function arms(o, b, PARTS) {
    const cat = (k, a) => { const n = new b[k].constructor(b[k].length + a.length); n.set(b[k]); n.set(a, b[k].length); b[k] = n; };
    for (const l of [0, 1]) {
      const k = 'a' + l, P = o[k + 'P'], n = P.length / 3, v0 = b.P.length / 3, f0 = b.F.length, F = o[k + 'F'], u = new Uint16Array(n * 2), U = new Float32Array(n * 2), M = new Uint8Array(n * 3), t = new Float32Array(n * 3), s = new Float32Array(n * 3), TT = new Int8Array(n * 4), N = o[k + 'N'];
      for (let i = 0; i < n; i++) { let x = (o[k + 'U'][i * 2] / 65535 - .05) / .9, y = (o[k + 'U'][i * 2 + 1] / 65535 - .05) / .9; if (y > .975) y = 1.95 - y; U[i * 2] = x; U[i * 2 + 1] = y; u[i * 2] = Math.round(x / 1.1 * 65535); u[i * 2 + 1] = Math.round(y / 1.1 * 65535); const q = Math.abs(P[i * 3]) * st, w = Math.min(1, Math.max(0, (.60 - q) / .25)); M[i * 3] = 97 * w * w * (3 - 2 * w); M[i * 3 + 1] = 128; M[i * 3 + 2] = 10; }
      for (let i = 0; i < F.length; i += 3) { const [A, Bb, C] = [F[i], F[i + 1], F[i + 2]], e = [0, 1, 2].map(j => P[Bb * 3 + j] - P[A * 3 + j]), g = [0, 1, 2].map(j => P[C * 3 + j] - P[A * 3 + j]), a1 = U[Bb * 2] - U[A * 2], b1 = U[Bb * 2 + 1] - U[A * 2 + 1], a2 = U[C * 2] - U[A * 2], b2 = U[C * 2 + 1] - U[A * 2 + 1], d = a1 * b2 - a2 * b1, r = Math.abs(d) < 1e-12 ? 0 : Math.sign(d); for (const v of [A, Bb, C]) for (let j = 0; j < 3; j++) { t[v * 3 + j] += (e[j] * b2 - g[j] * b1) * r; s[v * 3 + j] += (g[j] * a1 - e[j] * a2) * r; } }
      for (let i = 0; i < n; i++) { const q = [N[i * 3] / 127, N[i * 3 + 1] / 127, N[i * 3 + 2] / 127], w = [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]], d = q[0] * w[0] + q[1] * w[1] + q[2] * w[2], v = G.nrm([w[0] - q[0] * d, w[1] - q[1] * d, w[2] - q[2] * d]), c = G.cross(q, v); for (let j = 0; j < 3; j++) TT[i * 4 + j] = v[j] * 127; TT[i * 4 + 3] = c[0] * s[i * 3] + c[1] * s[i * 3 + 1] + c[2] * s[i * 3 + 2] < 0 ? -127 : 127; }
      cat('P', P); cat('N', N); cat('T', TT); cat('UV', u); cat('UP', u); cat('I', o[k + 'I']); cat('W', o[k + 'W']); cat('D', new Int8Array(n * 3)); cat('B', new Uint8Array(n * 4)); cat('M', M); cat('F', F); PARTS['arms' + l] = ['arms', l, v0, n, f0, F.length];
    }
  }
  /* 팔 위 자리표(aK)를 소매 규칙에 맞춘다: 소매 안쪽 위팔도 그려서 헐렁한 소매 끝으로 맨살이 이어져 보이게 */
  { const g0 = G.skinGeo; G.skinGeo = function (...a) { const g = g0.apply(this, a), K = g.attributes.aK; if (D && K && !g.userData.clA) { g.userData.clA = 1; for (let i = 0; i < K.count; i++) { const x = K.getX(i); if (x > .01 && x < 1) K.setX(i, .75 + .25 * x); } } return g; }; }
  /* --- 옷 한 벌 --- */
  const ZB = { shoes: .004, cap: .004, helmet: .004, flapL: .005, flapR: .005 }, k0 = G.kitGeo;
  G.kitGeo = function (lod, hat) {
    if (!D) return k0(lod, hat); const own = G.gearOwn || [], key = lod + hat + own.length; if (geo[key]) return geo[key]; const { o: b, PARTS } = BD, L = lod ? 1 : 0;
    let nm = ['shoes', 'socks']; if (hat === 'cap') nm.push('cap'); else if (hat !== 'none') { nm.push('helmet'); if (hat !== 'hR') nm.push('flapL'); if (hat !== 'hL') nm.push('flapR'); } const ps = nm.filter(n => !own.includes(n)).map(n => PARTS[n + L] || PARTS[n + 0]);
    /* 쓰는 정점만 추린다 */
    const use = F => { const mp = new Map(), ix = new Uint16Array(F.length), v = []; F.forEach((q, i) => { let j = mp.get(q); if (j == null) { mp.set(q, j = v.length); v.push(q); } ix[i] = j; }); return { ix, v }; }, J = use(D['jF' + L]), P2 = use(D['pF' + L]); let kF = D['kF' + L]; if (own.includes('belt')) kF = kF.filter((q, i, a) => { const t = D.kM[a[i - i % 3] * 3 + 2]; return !(t === 3); }); const K = use(kF);
    let n = J.v.length + P2.v.length + K.v.length, f = J.ix.length + P2.ix.length + K.ix.length; for (const p of ps) { n += p[3]; f += p[5]; }
    const o = { P: new Float32Array(n * 3), N: new Float32Array(n * 3), U: new Float32Array(n * 2), V: new Float32Array(n * 2), I: new Uint8Array(n * 4), W: new Uint8Array(n * 4), M: new Uint8Array(n * 3), A: new Float32Array(n * 4), E: new Int8Array(n * 2), Z: new Float32Array(n) }, idx = new Uint16Array(f); let v = 0, i = 0; const mir = G.MIRB || (G.MIRB = mirB());
    const row = (d, k, h, s) => { const a = RG[k + 0], c = RG[k + 1], x = D[k + 'R'][h * 2], y = D[k + 'R'][h * 2 + 1]; o.A[d * 4] = x === 65535 ? -1 : a.start + x * a.K * 2; o.A[d * 4 + 1] = y === 65535 ? -1 : c.start + y * c.K * 2; o.A[d * 4 + 2] = s; o.A[d * 4 + 3] = k === 'j' ? 0 : 1; };
    for (const [k, q, tag, rg] of [['j', J, 1, 219], ['p', P2, 2, 219]]) {
      const P = D[k + 'P'], N = D[k + 'N'], H = D[k + 'H'], S = D[k + 'S'], U = D[k + 'U']; q.v.forEach((e, j) => { const d = v + j, h = H[e], s = S[e]; for (let c = 0; c < 3; c++) { o.P[d * 3 + c] = P[h * 3 + c] * st * (c ? 1 : s); o.N[d * 3 + c] = N[h * 3 + c] / 127 * (c ? 1 : s); } for (let c = 0; c < 4; c++) { const x = D[k + 'I'][h * 4 + c]; o.I[d * 4 + c] = s < 0 ? mir[x] : x; o.W[d * 4 + c] = D[k + 'W'][h * 4 + c]; } o.V[d * 2] = U[e * 2] / 65535 * 1.7 / 1.6; o.V[d * 2 + 1] = U[e * 2 + 1] / 65535 * 1.7 / 1.6; o.M[d * 3] = D[k + 'M'][h]; o.M[d * 3 + 1] = rg; o.M[d * 3 + 2] = tag; o.E[d * 2] = D[k + 'E'][h * 2]; o.E[d * 2 + 1] = D[k + 'E'][h * 2 + 1]; row(d, k, h, s); }); q.ix.forEach((e, j) => { idx[i + j] = e + v; }); if (k === 'p') o.Z.fill(-.002, v, v + q.v.length); v += q.v.length; i += q.ix.length;
    }
    K.v.forEach((e, j) => { const d = v + j, h = D.kH[e]; for (let c = 0; c < 3; c++) { o.P[d * 3 + c] = D.kP[e * 3 + c] * st; o.N[d * 3 + c] = D.kN[e * 3 + c] / 127; o.M[d * 3 + c] = D.kM[e * 3 + c]; } for (let c = 0; c < 4; c++) { o.I[d * 4 + c] = D.kI[e * 4 + c]; o.W[d * 4 + c] = D.kW[e * 4 + c]; } o.V[d * 2] = D.kU[e * 2] / 65535 * 1.7 / 1.6; o.V[d * 2 + 1] = D.kU[e * 2 + 1] / 65535 * 1.7 / 1.6; o.Z[d] = D.kZ[e] / 1e4; if (h === 65535) o.A.set([-1, -1, 1, -1], d * 4); else row(d, 'j', h, D.kS[e]); }); K.ix.forEach((e, j) => { idx[i + j] = e + v; }); v += K.v.length; i += K.ix.length;
    for (const p of ps) { const [nm, , a, c, f0, fn] = p; for (let j = 0; j < c; j++) { const s = a + j, d = v + j; for (let q = 0; q < 3; q++) { o.P[d * 3 + q] = b.P[s * 3 + q] * st; o.N[d * 3 + q] = b.N[s * 3 + q] / 127; o.M[d * 3 + q] = b.M[s * 3 + q]; } for (let q = 0; q < 4; q++) { o.I[d * 4 + q] = b.I[s * 4 + q]; o.W[d * 4 + q] = b.W[s * 4 + q]; } for (let q = 0; q < 2; q++) { o.U[d * 2 + q] = b.UV[s * 2 + q] / 65535 * 1.1; o.V[d * 2 + q] = b.UP[s * 2 + q] / 65535 * 1.1; } o.Z[d] = ZB[nm] || 0; o.A.set([-1, -1, 1, -1], d * 4); } for (let j = 0; j < fn; j++) idx[i + j] = b.F[f0 + j] + v; v += c; i += fn; }
    /* 몸집에 따라 부푸는 정도를 목둘레에서 0으로 줄인다. 깃과 상의가 같은 자리에 붙어 있게 */
    for (let j = 0; j < n; j++) { const y = o.P[j * 3 + 1]; if (y < 1.36 || y > 1.56) continue; const r = Math.min(1, Math.max(0, (Math.hypot(o.P[j * 3], o.P[j * 3 + 2]) - .105) / .07)), h = Math.min(1, (y - 1.36) / .06); o.M[j * 3] *= 1 - h * (1 - r * r * (3 - 2 * r)); }
    const g = new T.BufferGeometry(), A = (k, a, c, z) => g.setAttribute(k, new T.BufferAttribute(a, c, !!z)); A('position', o.P, 3); A('normal', o.N, 3); A('uv', o.U, 2); A('uv1', o.V, 2); A('skinIndex', o.I, 4); A('skinWeight', o.W, 4, 1); A('aM', o.M, 3, 1); A('aV', o.A, 4); A('aE', o.E, 2, 1); A('aZ', o.Z, 1); A('aD', new Int8Array(n * 3), 3, 1); A('aB', new Uint8Array(n * 4), 4, 1); g.setIndex(new T.BufferAttribute(idx, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 3); return geo[key] = g;
  };
  const mirB = () => { const m = Uint8Array.from({ length: 56 }, (_, i) => i), sw = (a, b) => { m[a] = b; m[b] = a; }; for (let i = 0; i < 4; i++) { sw(6 + i, 10 + i); sw(14 + i, 18 + i); } for (let i = 0; i < 15; i++) sw(22 + i, 37 + i); sw(52, 53); sw(54, 55); return m; };
  /* --- 자세 → 계수 --- */
  const UL = new Float32Array(3), UR = new Float32Array(3), FA = new Float32Array(24), FM = new Float32Array(24), FL = new Float32Array(24), FR = new Float32Array(24), KN = 6, bd = new Float64Array(KN + 1), bi = new Int32Array(KN + 1), bw = new Float64Array(KN), v3 = new Float64Array(3), vq = new Float64Array(4);
  const rel = (q, a, b) => { a *= 4; b *= 4; const ax = -q[a], ay = -q[a + 1], az = -q[a + 2], aw = q[a + 3], bx = q[b], by = q[b + 1], bz = q[b + 2], w = q[b + 3]; vq[0] = aw * bx + ax * w + ay * bz - az * by; vq[1] = aw * by - ax * bz + ay * w + az * bx; vq[2] = aw * bz + ax * by - ay * bx + az * w; vq[3] = aw * w - ax * bx - ay * by - az * bz; };
  const log = () => { let [x, y, z, w] = vq; if (w < 0) { x = -x; y = -y; z = -z; w = -w; } const s = Math.hypot(x, y, z), k = s < 1e-6 ? 2 : 2 * Math.atan2(s, w) / s; v3[0] = x * k; v3[1] = y * k; v3[2] = z * k; };
  const rotq = (x, y, z) => { const [a, b, c, w] = vq, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); v3[0] = x + w * tx + b * tz - c * ty; v3[1] = y + w * ty + c * tx - a * tz; v3[2] = z + w * tz + a * ty - b * tx; };
  const up = (q, a) => { vq[0] = -q[a * 4]; vq[1] = -q[a * 4 + 1]; vq[2] = -q[a * 4 + 2]; vq[3] = q[a * 4 + 3]; rotq(0, 1, 0); };
  /* f: 벡터(좌우 뒤집기 −++), r: 회전(+−−) */
  const pv = (A, o, M, p, k) => { A[o] = v3[0] * k; A[o + 1] = v3[1] * k; A[o + 2] = v3[2] * k; M[p] = -v3[0] * k; M[p + 1] = v3[1] * k; M[p + 2] = v3[2] * k; }, pr = (A, o, M, p, k) => { A[o] = v3[0] * k; A[o + 1] = v3[1] * k; A[o + 2] = v3[2] * k; M[p] = v3[0] * k; M[p + 1] = -v3[1] * k; M[p + 2] = -v3[2] * k; };
  function featJ(q) {
    up(q, 3); pv(FA, 0, FM, 0, .45); pv(FL, 9, FR, 9, .25); rel(q, 0, 3); log(); pr(FA, 3, FM, 3, .9); FL[12] = v3[1] * .25; FL[13] = v3[2] * .25; FR[12] = -v3[1] * .25; FR[13] = -v3[2] * .25;
    rel(q, 3, 7); rotq(UL[0], UL[1], UL[2]); pv(FA, 6, FM, 9, .75); FL[0] = v3[0]; FL[1] = v3[1]; FL[2] = v3[2]; rel(q, 3, 11); rotq(UR[0], UR[1], UR[2]); pv(FA, 9, FM, 6, .75); FR[0] = -v3[0]; FR[1] = v3[1]; FR[2] = v3[2];
    rel(q, 3, 6); log(); pr(FA, 12, FM, 15, .6); FL[3] = v3[0] * .7; FL[4] = v3[1] * .7; FL[5] = v3[2] * .7; rel(q, 3, 10); log(); pr(FA, 15, FM, 12, .6); FR[3] = v3[0] * .7; FR[4] = -v3[1] * .7; FR[5] = -v3[2] * .7;
    up(q, 52); FL[6] = v3[0] * .5; FL[7] = v3[1] * .5; FL[8] = v3[2] * .5; up(q, 53); FR[6] = -v3[0] * .5; FR[7] = v3[1] * .5; FR[8] = v3[2] * .5;
  }
  function featP(q) {
    up(q, 0); pv(FA, 0, FM, 0, .35); rel(q, 0, 14); log(); pr(FA, 3, FM, 6, .9); FL[0] = v3[0] * .6; FL[1] = v3[1] * .6; FL[2] = v3[2] * .6; rel(q, 0, 18); log(); pr(FA, 6, FM, 3, .9); FR[0] = v3[0] * .6; FR[1] = -v3[1] * .6; FR[2] = -v3[2] * .6;
    rel(q, 14, 15); log(); FA[9] = v3[0] * .2; FM[10] = v3[0] * .2; FL[3] = v3[0] * .9; FL[4] = v3[1] * .9; FL[5] = v3[2] * .9; rel(q, 18, 19); log(); FA[10] = v3[0] * .2; FM[9] = v3[0] * .2; FR[3] = v3[0] * .9; FR[4] = -v3[1] * .9; FR[5] = -v3[2] * .9;
    up(q, 14); FL[6] = v3[0] * .35; FL[7] = v3[1] * .35; FL[8] = v3[2] * .35; up(q, 18); FR[6] = -v3[0] * .35; FR[7] = v3[1] * .35; FR[8] = v3[2] * .35; up(q, 15); FL[9] = v3[0] * .35; FL[10] = v3[1] * .35; FL[11] = v3[2] * .35; up(q, 19); FR[9] = -v3[0] * .35; FR[10] = v3[1] * .35; FR[11] = v3[2] * .35;
  }
  function scan(t, q, off) { const { F, n, d } = t; for (let i = 0, p = 0; i < n; i++, p += d) { let s = 0, w = bd[KN], j = 0; for (; j < d; j++) { const x = F[p + j] - q[j]; s += x * x; if (s >= w) break; } if (j < d) continue; let k = KN; while (k > 0 && bd[k - 1] > s) { bd[k] = bd[k - 1]; bi[k] = bi[k - 1]; k--; } bd[k] = s; bi[k] = i + off; } }
  /* 가까운 표본 여섯 개의 무게. 일곱째 거리에서 0이 되므로 이웃이 바뀔 때 튀지 않는다 */
  function near(t, q, qm) { bd.fill(1e9); bi.fill(0); scan(t, q, 0); if (qm) scan(t, qm, t.n); const dk = Math.sqrt(bd[KN]) + 1e-6; let s = 0; for (let i = 0; i < KN; i++) { const e = 1 - Math.sqrt(bd[i]) / dk; s += bw[i] = e * e / (bd[i] + .0012); } s = s || 1; for (let i = 0; i < KN; i++) bw[i] /= s; }
  function put(M, o, k, q, qm, qr) {
    const t = TB[k], { K, C, S, pr, n } = t; near(t, q, qm);
    if (qm) for (let j = 0; j < K; j++) { let c = 0; const e = pr[j]; for (let i = 0; i < KN; i++) { const a = bi[i], b = a >= n ? a - n : a; c += bw[i] * C[b * K + j] * (a >= n ? e : 1); } const x = c * S[j * 2], y = c * S[j * 2 + 1], d = (FB + o + j) * 4; M[d] = x; M[d + 1] = y; M[d + 2] = x * e; M[d + 3] = y * e; }
    else for (let s = 0; s < 2; s++) { if (s) near(t, qr, null); for (let j = 0; j < K; j++) { let c = 0; for (let i = 0; i < KN; i++) c += bw[i] * C[bi[i] * K + j]; const d = (FB + o + j) * 4 + s * 2; M[d] = c * S[j * 2]; M[d + 1] = c * S[j * 2 + 1]; } }
  }
  G.clothPose = function (man) { if (!D) return; const M = man.sk.boneMatrices, q = man.rig.q; if (M.length < 2048) return; featJ(q); put(M, KO[0], 'j0', FA, FM); put(M, KO[1], 'j1', FL, null, FR); featP(q); put(M, KO[2], 'p0', FA, FM); put(M, KO[3], 'p1', FL, null, FR); };
  /* --- 셰이더 조각 --- */
  const VP = `attribute vec4 aV; uniform highp sampler2D tCl; uniform ivec4 uKo, uKn; uniform vec4 uKx;
  void clS(float b, int co, int n, float sd, inout vec4 a, inout vec4 e) { if (b < 0.) return; int p = int(b + .5); for (int i = 0; i < n; i++) { int q = p + i * 2, h = ${FB} + co + i; ivec2 u = ivec2(q & 2047, q >> 11); vec4 c = texelFetch(boneTexture, ivec2(h & 31, h >> 5), 0); vec2 k = sd > 0. ? c.xy : c.zw; vec4 s = texelFetch(tCl, u, 0) * 255. - 128.; a += vec4(s.xyz * k.x, s.w * k.y);
  #ifdef CL_N
    e += (texelFetch(tCl, u + ivec2(1, 0), 0) * 255. - 128.) * k.y;
  #endif
  } }\n`;
  const VM = `mat4 cM = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW; vec3 cA = normalize(cM[0].xyz), cB = normalize(cM[1].xyz - cA * dot(cA, cM[1].xyz)); mat3 cR = mat3(cA, cB, cross(cA, cB)); vec3 cD = vec3(0.), cN = normal; float cS = length(boneMatX[0].xyz);
  if (aV.w > -.5) { int g = int(aV.w + .5) * 2; vec4 a1 = vec4(0.), e1 = vec4(0.), a2 = vec4(0.), e2 = vec4(0.); clS(aV.x, uKo[g], uKn[g], aV.z, a1, e1); clS(aV.y, uKo[g + 1], uKn[g + 1], aV.z, a2, e2); cD = a1.xyz + a2.xyz; cD.x *= aV.z;
  #ifdef CL_N
    vec3 dn = e1.xyz + e2.xyz; dn.x *= aV.z; cN += dn; vE += vec2(a1.w, e1.w) * uKx[g] + vec2(a2.w, e2.w) * uKx[g + 1];
  #endif
  }\n`;
  const CU = () => ({ tCl: { value: tC }, uKo: { value: new T.Vector4(...KO) }, uKn: { value: new T.Vector4() }, uKx: { value: new T.Vector4(...KX) } });
  const cnt = (v, a) => v.set(...a.map((x, i) => Math.min(x, RG[ID[i]].K)));
  /* 그림자용: 모든 선수가 함께 쓴다 */
  const depth = () => { if (DP) return DP; DP = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); const U = CU(); cnt(U.uKn.value, [28, 16, 20, 20]); DP.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + VP).replace('#include <begin_vertex>', VM + 'vec3 transformed = position;').replace('#include <skinning_vertex>', 'transformed = (cM * vec4(transformed, 1.)).xyz + cR * cD * cS;'); }; DP.customProgramCacheKey = () => 'g4cld'; return DP; };
  const HEM = 'if (uHigh > .5 && vTg > 1.5 && vTg < 2.5) { cD *= smoothstep(.40, .52, position.y); if (position.y < .49) { vec2 hc = vec2(position.x > 0. ? .1075 : -.1075, -.006), hd = position.xz - hc; float hr = max(length(hd), .001); transformed.xz += hd * (clamp(hr, .0735, .0765) / hr - 1.) * smoothstep(.480, .400, position.y); zOff += .008; } }\n';
  const blank = (() => { let t; return () => t || (t = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1), t.needsUpdate = true, t); })();
  /* --- 재질 --- */
  const m0 = G.kitMat;
  G.kitMat = function (kit, num) {
    if (!D) return m0(kit, num); const m = new T.MeshStandardMaterial({ map: kit.t, roughness: .85, metalness: 0, side: T.DoubleSide, shadowSide: T.FrontSide }), N = G.NUMR, U = m.userData.u = Object.assign(CU(), { tN: { value: G.tex.kit_n }, tNum: { value: num || blank() }, uBend: { value: new Float32Array(5) }, uFat: { value: 0 }, uHigh: { value: 0 }, uDirt: { value: 0 }, uWet: { value: 0 }, uNb: { value: new T.Vector4(N.back[0] / 1.6, N.back[1] / 1.6, 1.6 / N.back[2], 1.6 / N.back[3]) }, uNf: { value: new T.Vector4(N.front[0] / 1.6, (N.front[1] + (kit.u.fy || 0)) / 1.6, 1.6 / N.front[2], 1.6 / N.front[3]) }, uFn: { value: kit.u.fn || 0 }, uFo: { value: (.56 - 2 * N.front[0] - N.front[2]) / N.front[2] } });
    m.defines = Object.assign(m.defines || {}, { CL_N: 1 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'attribute vec3 aM; attribute vec2 aE; attribute float aZ; uniform float uFat, uHigh; varying float vRg, vTg; varying vec3 vRest; varying vec2 vE, vU0;\n' + s.vertexShader.replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + VP).replace('#include <skinnormal_vertex>', 'vE = aE; vRg = aM.y; vTg = aM.z * 255.; vRest = position; vU0 = uv; float zOff = aZ;\n' + VM + 'objectNormal = cR * normalize(cN);').replace('#include <begin_vertex>', 'vec3 transformed = position + normal * aM.x * uFat;\n' + HEM).replace('#include <skinning_vertex>', 'transformed = (cM * vec4(transformed, 1.)).xyz + cR * cD * cS;').replace('#include <project_vertex>', G.ZP);
      s.fragmentShader = `varying float vRg, vTg; varying vec3 vRest; varying vec2 vE, vU0; uniform sampler2D tN, tNum; uniform vec4 uNb, uNf; uniform float uHigh, uDirt, uFn, uFo; float hsh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y);}
      mat3 clT(vec3 p, vec3 N, vec2 u) { vec3 a = dFdx(p), b = dFdy(p); vec2 s = dFdx(u), t = dFdy(u); vec3 q = cross(b, N), r = cross(N, a), X = q * s.x + r * t.x, Y = q * s.y + r * t.y; float d = max(dot(X, X), dot(Y, Y)); d = d == 0. ? 0. : inversesqrt(d); return mat3(X * d, Y * d, N); }\n` + s.fragmentShader
        .replace('#include <map_fragment>', `
        if (!gl_FrontFacing && vTg > 1.2) discard; if (uHigh > .5 && (vTg > 1.5 && vTg < 2.1 && vRest.y < .388 || vTg > 5.5 && vTg < 6.5 && vRest.y > .440)) discard; if (uHigh < .5 && vTg > 3.5 && vTg < 6.5 && vTg != 5. && vRest.y > .112 && vRest.y < .6) discard;
        vec4 k0 = vec4(.5, .5, 1., 1.); float kAo = 1.; bool isC = vTg < 3.45; if (!isC) { k0 = texture2D(tN, vU0); kAo = .16 + .84 * k0.b; }
        diffuseColor *= texture2D(map, vMapUv);
        if (vTg < 1.5) { vec2 b = (vMapUv-uNb.xy)*uNb.zw; vec2 f = (vMapUv-uNf.xy)*uNf.zw; vec4 d = vec4(0.); if (b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.) d = texture2D(tNum, vec2(b.x, .2+b.y*.8)); else if (uFn != 0.) { f.x -= uFn < 0. ? uFo : 0.; if (f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.) d = texture2D(tNum, vec2(f.x*.3714, f.y*.2)); } diffuseColor.rgb = diffuseColor.rgb*(1.-d.a)+d.rgb; }
        if (uDirt > .01 && vTg < 2.5) { float n = ns(vRest.xy*14.)*.6+ns(vRest.zy*37.)*.4; float w = vTg>1.5 ? smoothstep(.75,.25,abs(vRest.y-.45)) : smoothstep(.05,.14,vRest.z)*.7; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.17,.09), clamp((n-.62+uDirt*.55)*2.6,0.,1.)*w*uDirt); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vRg, .39);')
        .replace('#include <normal_fragment_maps>', 'if (!isC) { vec3 mN = vec3(k0.rg * 2. - 1., 0.); mN.z = sqrt(max(.05, 1. - dot(mN.xy, mN.xy))); normal = normalize(clT(-vViewPosition, normal, vU0) * mN); } else { kAo *= clamp(1. - max(vE.x, 0.) * 1.1, .35, 1.); if (!gl_FrontFacing) kAo *= .30; }')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= kAo; reflectedLight.directDiffuse *= mix(1., kAo, .45); reflectedLight.indirectSpecular *= kAo * kAo; if (isC) { float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 4.); reflectedLight.indirectDiffuse += diffuseColor.rgb * fr * .10 * kAo; }');
      G.dim(s, 'diffuseColor.rgb * 2.4 + .20'); G.cen(s);
    }; m.customProgramCacheKey = () => 'g4cl'; return m;
  };
  /* --- 선수에 잇기: 자세를 반영할 때 계수를 함께 쓰고, 먼 선수는 적은 성분으로 그린다 --- */
  G.clothK = () => { const q = G.Q3 && G.Q3.q != null ? G.Q3.q : 2; return q > 1 ? [[96, 40, 56, 48], [32, 16, 24, 20]] : q ? [[64, 32, 48, 40], [28, 14, 20, 18]] : [[40, 24, 32, 28], [20, 12, 16, 14]]; };
  const M = G.Man.prototype, c0 = M.commit, s0 = M.setLod; M.commit = function (far) { c0.call(this, far); G.clothPose(this); };
  M.setLod = function (l) { const p = this.lod; s0.call(this, l); if (D && this.mk && (p !== this.lod || !this.mk.customDepthMaterial)) { this.mk.customDepthMaterial = depth(); const u = this.km.userData.u; if (u.uKn) cnt(u.uKn.value, G.clothK()[this.lod ? 1 : 0]); } };
})();

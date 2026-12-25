/* 선수 메시와 재질. 부품은 m-body, 얼굴은 h-*.js */
(function () {
  const FC = window.FC, G = FC.G4, T = window.THREE, B = G.B;
  let D = null, tex = {}, PARTS = {}, geoC = {}, kitC = new Map(), headC = {};
  /* 그림 크기: 화질이 보통 이하이거나 화면이 작거나 기억 장치가 적은 기기는 장비 그림을 반 크기로 쓴다. 첫 사람을 만들 때 한 번 정한다 */
  const lvl = G.q3 = () => { if (G.Q3) return G.Q3; const G3 = FC.G3, o = FC.UI && FC.UI.opt, v = o ? +o.gfx : NaN, n = typeof navigator === 'undefined' ? {} : navigator, lo = v >= 0 ? v < 2 : G3 && G3.small && G3.small() || n.deviceMemory && n.deviceMemory <= 4; return G.Q3 = lo ? { tex: 1024, aniso: 4 } : { tex: 2048, aniso: 8 }; };
  /* --- 자료 풀기 --- */
  /* 한 번에 하나만 돈다. 옷 자료나 그림만 못 받았으면 그 부분부터 다시 하고, 뼈대는 다시 세우지 않는다(천을 입힌 팔이 처음 팔로 돌아가지 않게) */
  let IB = null; G.initBody = () => IB || (IB = body().catch(e => { IB = null; throw e; })); const body = async () => {
    await FC.Bin.load('m-body'); const o = FC.Bin.get('m-body'); if (!D) { G.initRig(o); D = o; for (const p of o.meta.parts) PARTS[p[0] + p[1]] = p; }
    const f = (k, sr) => FC.Bin.img('m-body', k).then(b => { const t = new T.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = lvl().aniso; t.colorSpace = sr ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; tex[k] = t; });
    if (G.initCloth) await G.initCloth(D, PARTS); /* 천을 계산한 유니폼: js/g4-cloth.js */
    await Promise.all([f('kit_n'), f('kit_b'), f('arm_c', 1), f('arm_n'), FC.Bin.img('m-body', 'shoe').then(async b => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d'); g.translate(0, c.height); g.scale(1, -1); g.drawImage(b, 0, 0); tex.shoe = c; })]);
  };
  const st = 2 / 32767;
  function fill(out, p, o, v0, extra) {
    const [, , a, n, f0, fn] = p, S = o;
    for (let i = 0; i < n; i++) { const s = a + i, d = v0 + i; for (let k = 0; k < 3; k++) { out.P[d * 3 + k] = S.P[s * 3 + k] * st; out.N[d * 3 + k] = S.N[s * 3 + k] / 127; out.D[d * 3 + k] = S.D[s * 3 + k] / 127 * .05; } for (let k = 0; k < 4; k++) { out.T[d * 4 + k] = S.T[s * 4 + k] / 127; out.I[d * 4 + k] = S.I[s * 4 + k]; out.W[d * 4 + k] = S.W[s * 4 + k]; out.B[d * 4 + k] = S.B[s * 4 + k]; } out.U[d * 2] = S.UV[s * 2] / 65535 * 1.1; out.U[d * 2 + 1] = S.UV[s * 2 + 1] / 65535 * 1.1; if (out.V) { out.V[d * 2] = S.UP[s * 2] / 65535 * 1.1; out.V[d * 2 + 1] = S.UP[s * 2 + 1] / 65535 * 1.1; } out.M[d * 3] = S.M[s * 3]; out.M[d * 3 + 1] = S.M[s * 3 + 1]; out.M[d * 3 + 2] = S.M[s * 3 + 2]; }
    if (extra) extra(out, v0, n); return S.F.subarray(f0, f0 + fn);
  }
  const blank = n => ({ P: new Float32Array(n * 3), N: new Float32Array(n * 3), D: new Float32Array(n * 3), T: new Float32Array(n * 4), I: new Uint8Array(n * 4), W: new Uint8Array(n * 4), B: new Uint8Array(n * 4), U: new Float32Array(n * 2), M: new Uint8Array(n * 3) });
  function toGeo(o, idx) {
    const g = new T.BufferGeometry(), A = (k, a, n, nz) => g.setAttribute(k, new T.BufferAttribute(a, n, !!nz)); A('position', o.P, 3); A('normal', o.N, 3); A('tangent', o.T, 4); A('uv', o.U, 2); if (o.V) A('uv1', o.V, 2); A('skinIndex', o.I, 4); A('skinWeight', o.W, 4, true); A('aD', o.D, 3); A('aB', o.B, 4, true); A('aM', o.M, 3, true); if (o.cl) A('aF', unfold(o, idx), 1); g.setIndex(new T.BufferAttribute(idx, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 3); return g;
  }
  /* 접힌 옷감에서 방향이 틀어진 꼭짓점을 바로잡는다: 둘레 면의 방향으로 바꾸고 그 자리의 주름 그림은 약하게 쓴다 */
  function unfold(o, F) {
    const P = o.P, N = o.N, n = P.length / 3, fx = new Float32Array(n), A = new Float32Array(P.length), W = new Map(), id = new Int32Array(n); let c = 0; for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 4000) + ',' + Math.round(P[i * 3 + 1] * 4000) + ',' + Math.round(P[i * 3 + 2] * 4000) + ',' + o.M[i * 3 + 2]; let q = W.get(k); if (q == null) W.set(k, q = c++); id[i] = q; } const S = new Float32Array(c * 3), dirty = new Set();
    /* 소매에서 팔 안쪽으로 꺼진 점은 둘레 점들의 높이로 끌어낸다 */
    { const nb = new Map(), one = new Int32Array(c).fill(-1); for (let i = 0; i < n; i++) if (one[id[i]] < 0) one[id[i]] = i; const sl = q => o.M[one[q] * 3 + 2] === 1 && Math.abs(P[one[q] * 3]) > .21, add = (a, b) => { if (sl(a)) (nb.get(a) || nb.set(a, new Set()).get(a)).add(b); }; for (let i = 0; i < F.length; i += 3) for (let k = 0; k < 3; k++) { const a = id[F[i + k]], b = id[F[i + (k + 1) % 3]]; add(a, b); add(b, a); }
      const ax = q => { const i = one[q] * 3, g = P[i] < 0 ? -1 : 1, ux = .206 * g, uy = -.198, uz = .006, x = P[i] - .21 * g, y = P[i + 1] - 1.428, z = P[i + 2] + .025, t = (x * ux + y * uy + z * uz) / (ux * ux + uy * uy + uz * uz); return [x - ux * t, y - uy * t, z - uz * t]; }, R = q => Math.hypot(...ax(q)), bad = new Set(); for (const [q, L] of nb) { let m = 0; for (const j of L) m += R(j); if (R(q) < m / L.size * .84) bad.add(q); }
      const mv = []; for (const q of bad) { const L = [...nb.get(q)].filter(j => !bad.has(j)); if (L.length < 2) continue; const p = [0, 0, 0]; let m = 0; for (const j of L) { for (let k = 0; k < 3; k++) p[k] += P[one[j] * 3 + k] / L.length; m += R(j) / L.length; } mv.push([q, p, m]); dirty.add(q); L.forEach(j => dirty.add(j)); }
      for (const [q, p, m] of mv) { P.set(p, one[q] * 3); const v = ax(q), l = Math.hypot(...v) || 1; for (let k = 0; k < 3; k++) p[k] += v[k] / l * Math.max(0, m - l); for (let i = 0; i < n; i++) if (id[i] === q) P.set(p, i * 3); } }
    for (let i = 0; i < F.length; i += 3) { const a = F[i] * 3, b = F[i + 1] * 3, d = F[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const q = id[F[i + k]] * 3; S[q] += x; S[q + 1] += y; S[q + 2] += z; } }
    for (let i = 0; i < n; i++) { if (o.M[i * 3 + 2] > 2) continue; const q = id[i] * 3, l = Math.hypot(S[q], S[q + 1], S[q + 2]) || 1, x = S[q] / l, y = S[q + 1] / l, z = S[q + 2] / l, d = x * N[i * 3] + y * N[i * 3 + 1] + z * N[i * 3 + 2], w = dirty.has(id[i]) ? 1 : Math.min(1, Math.max(0, (.86 - d) / .3)); if (w <= 0) continue; fx[i] = w; const a = N[i * 3] * (1 - w) + x * w, b = N[i * 3 + 1] * (1 - w) + y * w, e = N[i * 3 + 2] * (1 - w) + z * w, m = Math.hypot(a, b, e) || 1; N[i * 3] = a / m; N[i * 3 + 1] = b / m; N[i * 3 + 2] = e / m; }
    return fx;
  }
  /* 반팔 소매는 위팔만 따라간다. 팔꿈치를 굽혀도 접히거나 말려 올라가지 않게 한다 */
  const cuff = (o, v0, n) => { for (let i = v0; i < v0 + n; i++) { const x = o.P[i * 3], a = Math.abs(x); if (a < .19) continue; for (let k = i * 4; k < i * 4 + 4; k++) { const j = o.I[k]; if (j === 8 || j === 54) o.I[k] = 7; else if (j === 12 || j === 55) o.I[k] = 11; } const t = Math.min(1, (a - .19) / .08); for (let k = 0; k < 3; k++) o.D[i * 3 + k] *= 1 - .72 * t; } };
  /* 겹쳐 입은 것의 앞뒤(m): 깃과 허리띠가 옷에 파묻혀 점점이 비치지 않게 카메라 쪽으로 조금 당겨 비교한다 */
  const ZB = { collar: .004, belt: .010, shoes: .004, cap: .004, helmet: .004, flapL: .005, flapR: .005, pants: -.002, under: .002 };
  G.ZP = '#include <project_vertex>\n{ vec4 zq = mvPosition; zq.z += zOff; vec4 zc = projectionMatrix * zq; gl_Position.z = zc.z / zc.w * gl_Position.w; }';
  /* 옷 한 벌: hat = cap | hL(왼귀) | hR | hB | none */
  G.kitGeo = function (lod, hat) {
    const key = lod + hat; if (geoC[key]) return geoC[key]; const L = lod; let names = ['jersey', 'pants', 'under', 'collar', 'belt', 'shoes', 'socks']; if (hat === 'cap') names.push('cap'); else if (hat !== 'none') { names.push('helmet'); if (hat !== 'hR') names.push('flapL'); if (hat !== 'hL') names.push('flapR'); }
    if (G.gearOwn) names = names.filter(n => !G.gearOwn.includes(n)); /* 장비 쪽에서 그리는 부품 */
    const ps = names.map(n => PARTS[n + L] || PARTS[n + 0]); let n = 0, f = 0; for (const p of ps) { n += p[3]; f += p[5]; } const o = blank(n), idx = new Uint16Array(f), Z = new Float32Array(n); o.cl = 1; o.V = new Float32Array(n * 2); let v = 0, i = 0; for (const p of ps) { Z.fill(ZB[p[0]] || 0, v, v + p[3]); const F = fill(o, p, D, v, p[0] === 'jersey' ? cuff : null); for (let k = 0; k < F.length; k++) idx[i + k] = F[k] + v; i += F.length; v += p[3]; } const g = toGeo(o, idx); g.setAttribute('aZ', new T.BufferAttribute(Z, 1)); return geoC[key] = g;
  };
  /* --- 얼굴 --- */
  const seq = (c, n) => Array.from({ length: n }, (_, i) => c + (i + 1)); G.HEADS = { k: seq('k', 12), f: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f11', 'f12', 'f13', 'f14', 'f15'], u: ['u1'] };
  G.loadHead = id => headC[id] || (headC[id] = (async () => {
    await FC.Bin.load('h-' + id); const o = FC.Bin.get('h-' + id), mk = (k, sr) => FC.Bin.img('h-' + id, k).then(b => { const t = new T.Texture(b); t.flipY = false; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = lvl().aniso; t.colorSpace = sr ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; return t; }); const [c, n] = await Promise.all([mk('c', 1), mk('n')]); return { id, o, c, n, tone: o.meta.tone, nt: o.meta.nt || o.meta.tone };
  })());
  /* 얼굴형 변화: 광대·턱·코·볼살 등을 선수마다 조금씩 */
  const bump = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz; return Math.exp(-(a * a + b * b + c * c)); };
  function morphFace(P, n, v0, f) {
    if (!f) return; const [jaw, chin, cheek, nose, noseW, brow, fatc, long] = f;
    for (let i = v0; i < v0 + n; i++) {
      let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y < 1.52) continue; const s = x < 0 ? -1 : 1; let dx = 0, dy = 0, dz = 0, b;
      b = bump(x, y, z, .055 * s, 1.612, .05, .03, .03, .05); dx += s * b * .008 * jaw; b = bump(x, y, z, 0, 1.578, .115, .03, .022, .04); dy -= b * .008 * chin; dz += b * .004 * chin;
      b = bump(x, y, z, .056 * s, 1.655, .09, .022, .02, .035); dx += s * b * .006 * cheek; dz += b * .003 * cheek; b = bump(x, y, z, 0, 1.655, .145, .014, .02, .03); dz += b * .007 * nose; dy -= b * .002 * nose; b = bump(x, y, z, .012 * s, 1.648, .135, .01, .012, .02); dx += s * b * .004 * noseW;
      b = bump(x, y, z, 0, 1.702, .12, .05, .013, .03); dz += b * .004 * brow; dy -= b * .0015 * brow; b = bump(x, y, z, .05 * s, 1.625, .075, .03, .035, .05); dx += s * b * .009 * fatc; dz += b * .004 * fatc; if (y < 1.66) dy -= (1.66 - y) * .06 * long * Math.min(1, (y - 1.52) / .05);
      P[i * 3] = x + dx; P[i * 3 + 1] = y + dy; P[i * 3 + 2] = z + dz;
    }
  }
  G.skinGeo = function (H, lod, face) {
    if (H.v2) { H = { o: G.headGeo(H, lod, face) }; face = null; } /* 새 머리: js/g4-head.js */
    const o = H.o, hn = o.P.length / 3, ap = PARTS['arms' + (lod ? 1 : 0)], n = hn + ap[3], g = blank(n), M = [0, 1, 2, 3].map(() => new Float32Array(n * 3)), K = new Float32Array(n * 3).fill(1), idx = new Uint16Array(o.F.length + ap[5]);
    for (let i = 0; i < hn; i++) {
      for (let k = 0; k < 3; k++) { g.P[i * 3 + k] = o.P[i * 3 + k] * st; g.N[i * 3 + k] = o.N[i * 3 + k] / 127; for (let m = 0; m < 4; m++) M[m][i * 3 + k] = o['M' + m][i * 3 + k] / 127 * o.meta.ms[m]; } for (let k = 0; k < 4; k++) g.T[i * 4 + k] = o.T[i * 4 + k] / 127; g.U[i * 2] = o.UV[i * 2] / 65535 * 1.1; g.U[i * 2 + 1] = o.UV[i * 2 + 1] / 65535 * 1.1;
      g.I[i * 4] = B.HD; g.I[i * 4 + 1] = B.NK; g.I[i * 4 + 2] = B.SP2; const a = o.X[i * 3 + 1], b = o.X[i * 3 + 2]; g.W[i * 4] = 255 - a - b < 0 ? 0 : 255 - a - b; g.W[i * 4 + 1] = a; g.W[i * 4 + 2] = b; K[i * 3] = 0; K[i * 3 + 1] = o.E[i] / 255; K[i * 3 + 2] = o.O ? o.O[i] / 255 : 1;
    }
    morphFace(g.P, hn, 0, face); idx.set(o.F);
    const F = fill(g, ap, D, hn, (q, v0, m) => { // 팔 위 위치: 1=팔꿈치 2=손목
      const r = G.R, e = 8, h = 9; const E = [r[e * 3], r[e * 3 + 1], r[e * 3 + 2]], H1 = [r[h * 3], r[h * 3 + 1], r[h * 3 + 2]], U0 = [r[21], r[22], r[23]], fx = [H1[0] - E[0], H1[1] - E[1], H1[2] - E[2]], fl = fx[0] ** 2 + fx[1] ** 2 + fx[2] ** 2, ux = [E[0] - U0[0], E[1] - U0[1], E[2] - U0[2]], ul = ux[0] ** 2 + ux[1] ** 2 + ux[2] ** 2;
      for (let i = v0; i < v0 + m; i++) { const x = Math.abs(q.P[i * 3]), y = q.P[i * 3 + 1], z = q.P[i * 3 + 2], a = ((x - E[0]) * fx[0] + (y - E[1]) * fx[1] + (z - E[2]) * fx[2]) / fl, b = ((x - U0[0]) * ux[0] + (y - U0[1]) * ux[1] + (z - U0[2]) * ux[2]) / ul; K[i * 3] = a > 0 ? 1 + a : Math.min(1, Math.max(.05, b)); K[i * 3 + 1] = 0; }
    }); for (let k = 0; k < F.length; k++) idx[o.F.length + k] = F[k] + hn;
    const G2 = toGeo(g, idx); G2.setAttribute('aK', new T.BufferAttribute(K, 3)); M.forEach((m, i) => G2.setAttribute('aF' + i, new T.BufferAttribute(m, 3))); return G2;
  };
  /* --- 재질 --- */
  const VDEC = 'attribute vec3 aD; attribute vec4 aB; attribute vec3 aM; uniform float uBend[5]; uniform float uFat; varying float vBd; varying float vRg; varying float vTg; varying vec3 vRest;\n';
  const VBEG = 'vec3 transformed = position; float bd = clamp(aB.x*uBend[0]+aB.y*uBend[1]+aB.z*uBend[2]+aB.w*(position.x>0.?uBend[3]:uBend[4]),0.,1.); vBd = bd; vRg = aM.y; vTg = aM.z*255.; vRest = position; transformed += aD*bd; transformed += normal*aM.x*uFat;\n';
  const BLANK = (() => { let t; return () => t || (t = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1), t.needsUpdate = true, t); })();
  G.kitTex = function (team, home) {
    const px = G.kitPx ? G.kitPx(team) : lvl().tex, key = team + (home ? 'h' : 'a') + px; let e = kitC.get(key); if (e) return e; if (kitC.size > 7) { const on = new Set([...G.men || []].map(m => m.km && m.km.map)); for (const [k, x] of kitC) if (!on.has(x.t)) { x.t.dispose(); kitC.delete(k); } } const cv = document.createElement('canvas'), u = Object.assign({}, G.uni(team, home), { id: team }); G.paintKit(cv, px, u, tex.shoe, null, team === 'UM'); const t = new T.CanvasTexture(cv); t.channel = 1; t.colorSpace = T.SRGBColorSpace; t.anisotropy = lvl().aniso; e = { t, u, cv }; kitC.set(key, e); fontWait(); return e;
  };
  /* 글꼴이 늦게 도착하면 다시 그린다(소매·모자의 작은 한글 글자). 처음 칠할 때 이미 와 있으면 아무 일도 하지 않는다 */
  let fw = 0; const fontWait = () => { const D = document.fonts; if (fw || !D || !D.load || !D.check) return; fw = 1; const F = [['20px "Black Han Sans"', (FC.G3 && FC.G3.ADS || []).map(x => x && (x.n || x[0]) || '').join('') + '든든보험새벽우유백두타이어한아름마트바른정형외과솔숲생수달려라 택배고래전자별빛은행푸른바다 리조트한입치킨남도김치'], ['italic 800 20px "Pretendard"', 'BARAM'], ['700 20px "Barlow Condensed"', 'BARAM']], ok = () => F.map(([f, t]) => { try { return D.check(f, t); } catch (e) { return true; } }).join(), k0 = ok(); if (!/false/.test(k0)) return; Promise.all(F.map(([f, t]) => D.load(f, t).catch(() => 0))).then(() => { if (ok() !== k0) G.repaint(); }); };
  G.repaint = () => { for (const [k, e] of kitC) { G.paintKit(e.cv, e.cv.width, e.u, tex.shoe, null, k.startsWith('UM')); e.t.needsUpdate = true; } for (const m of G.men || []) m.renum && m.renum(); };
  /* 양말을 올려 신은 바지: 무릎 아래에서 다리에 감기게 오므린다. 밑단이 뜨거나 뒤쪽에 틈이 생기지 않는다 */
  const HEM = 'if (uHigh > .5 && vTg > 1.5 && vTg < 2.5 && position.y < .49) { vec2 hc = vec2(position.x > 0. ? .1075 : -.1075, -.006), hd = position.xz - hc; float hr = max(length(hd), .001); transformed.xz += hd * (clamp(hr, .0735, .0765) / hr - 1.) * smoothstep(.480, .400, position.y); zOff += .008; }\n';
  function kitMat(kit, num) {
    const m = new T.MeshStandardMaterial({ map: kit.t, normalMap: tex.kit_n, roughness: .85, metalness: 0, side: T.DoubleSide, shadowSide: T.FrontSide }), U = m.userData.u = { tB: { value: tex.kit_b }, tNum: { value: num || BLANK() }, uBend: { value: new Float32Array(5) }, uFat: { value: 0 }, uHigh: { value: 0 }, uDirt: { value: 0 }, uWet: { value: 0 } }; const N = G.NUMR; U.uNb = { value: new T.Vector4(N.back[0] / 1.6, N.back[1] / 1.6, 1.6 / N.back[2], 1.6 / N.back[3]) }; U.uNf = { value: new T.Vector4(N.front[0] / 1.6, (N.front[1] + (kit.u.fy || 0)) / 1.6, 1.6 / N.front[2], 1.6 / N.front[3]) }; U.uFn = { value: kit.u.fn || 0 }; U.uFo = { value: (.56 - 2 * N.front[0] - N.front[2]) / N.front[2] };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = VDEC + 'attribute float aF; attribute float aZ; varying float vFx; uniform float uHigh;\n' + s.vertexShader.replace('#include <begin_vertex>', VBEG + 'vFx = aF; float zOff = aZ;\n' + HEM).replace('#include <project_vertex>', G.ZP);
      s.fragmentShader = 'varying float vFx; uniform sampler2D tB,tNum; uniform vec4 uNb,uNf; uniform float uHigh,uDirt,uFn,uFo; varying float vBd,vRg,vTg; varying vec3 vRest; float hsh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y);}\n' + s.fragmentShader
        .replace('#include <map_fragment>', `
        if (!gl_FrontFacing && vTg > 1.2) discard; if (uHigh > .5 && (vTg > 1.5 && vTg < 2.5 && vRest.y < .388 || vTg > 5.5 && vTg < 6.5 && vRest.y > .440)) discard; if (uHigh < .5 && vTg > 3.5 && vTg < 6.5 && vTg != 5. && vRest.y > .112 && vRest.y < .6) discard;
        vec4 k0 = texture2D(normalMap, vNormalMapUv), k1 = texture2D(tB, vNormalMapUv); float bw = vBd; if (vTg < 1.5) bw *= .42; else if (vTg < 2.5) bw = mix(bw, bw*bw*.42, smoothstep(.62,.78,vRest.y)); vec3 kk = mix(k0.rgb, k1.rgb, bw); float kAo = mix(k0.b, .42+.58*k1.b, bw); kAo = .16+.84*kAo;
        diffuseColor *= texture2D(map, vMapUv);
        if (vTg < 1.5) { vec2 b = (vMapUv-uNb.xy)*uNb.zw; vec2 f = (vMapUv-uNf.xy)*uNf.zw; vec4 d = vec4(0.); if (b.x>0.&&b.x<1.&&b.y>0.&&b.y<1.) d = texture2D(tNum, vec2(b.x, .2+b.y*.8)); else if (uFn != 0.) { f.x -= uFn < 0. ? uFo : 0.; if (f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.) d = texture2D(tNum, vec2(f.x*.3714, f.y*.2)); } diffuseColor.rgb = diffuseColor.rgb*(1.-d.a)+d.rgb; }
        if (uDirt > .01 && vTg < 2.5) { float n = ns(vRest.xy*14.)*.6+ns(vRest.zy*37.)*.4; float w = vTg>1.5 ? smoothstep(.75,.25,abs(vRest.y-.45)) : smoothstep(.05,.14,vRest.z)*.7; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.17,.09), clamp((n-.62+uDirt*.55)*2.6,0.,1.)*w*uDirt); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vRg, .39);')
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(kk.rg*2.-1., 0.); { float nl = length(mapN.xy); mapN.xy *= normalScale * (1. - vFx) * min(1., .58/max(nl,.001)) * (vTg < 2.5 ? 1. - smoothstep(.72,.93,nl) : 1.); } mapN.z = sqrt(max(.05,1.-dot(mapN.xy,mapN.xy))); normal = normalize(tbn*mapN);')
        .replace('#include <aomap_fragment>', 'if (vTg < 1.5) { vec3 ap = (vec3(abs(vRest.x), vRest.yz) - vec3(.180,1.252,-.030)) * vec3(1.,.72,.62); float ak = smoothstep(.034,.100,length(ap)); reflectedLight.directDiffuse *= mix(.10, 1., ak); reflectedLight.directSpecular *= ak; reflectedLight.indirectDiffuse *= mix(.62, 1., ak); } reflectedLight.indirectDiffuse *= kAo; reflectedLight.directDiffuse *= mix(1., kAo, .45); reflectedLight.indirectSpecular *= kAo*kAo; if (vTg < 7.5 && vTg > .5) { float fr = pow(1.-saturate(dot(normal, normalize(vViewPosition))), 4.); reflectedLight.indirectDiffuse += diffuseColor.rgb*fr*.10*kAo; }');
      G.dim(s, 'diffuseColor.rgb * 2.4 + .20'); G.cen(s);
    }; m.customProgramCacheKey = () => 'g4kit'; return m;
  }
  /* 살결: 붉은 기가 도는 부드러운 음영 */
  const WRAP = T.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;', 'float nl0 = dot( geometryNormal, directLight.direction ); float dotNL = saturate(nl0);\n\tvec3 irradiance = mix(vec3(dotNL), saturate((nl0+vec3(.34,.13,.07))/vec3(1.34,1.13,1.07)), uSss) * directLight.color;').replace('reflectedLight.directSpecular += irradiance * BRDF_GGX', 'reflectedLight.directSpecular += dotNL * directLight.color * BRDF_GGX');
  /* 머리 전체는 머리 앞쪽 한 점의 그림자값을 함께 쓴다(구장 그늘에 들어가면 고르게 어두워진다) */
  const HEADSH = '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\nif (aK.x < .01) { vec3 ld = -normalize(vec3(directionalShadowMatrix[0][0][2], directionalShadowMatrix[0][1][2], directionalShadowMatrix[0][2][2])); worldPosition = vec4((modelMatrix * (getBoneMatrix(skinIndex.x) * vec4(0., 1.70, .03, 1.))).xyz + ld * .9, 1.); }\n#endif\n';
  const LFB = T.ShaderChunk.lights_fragment_begin.replace(/(directionalLight = directionalLights\[ i \];\s*getDirectionalLightInfo\([^;]*;)/, '$1\n\t\tif ( UNROLLED_LOOP_INDEX == 0 && isArm < .5 ) directLight.color *= hdSh( vRest, uLh );'); G.lfbOk = LFB.includes('hdSh');
  G.wrapOk = WRAP.includes('uSss') && WRAP.includes('dotNL * directLight.color * BRDF_GGX');
  /* 얼굴의 그림자는 그림자 지도 대신 식으로 구한다. 모자챙·모자·턱이 햇빛을 가리는 만큼을 부드럽게 계산해서 얼굴에 각진 경계가 생기지 않는다 */
  const FACESH = `uniform vec3 uLh; uniform float uHt, uShk;
  float hdSh(vec3 p, vec3 l) {
    vec2 R = mix(vec2(.0885,.1135), vec2(.1005,.1275), uHt); float L = mix(.074,.054,uHt), ly = max(l.y,.07), t = max(1.722-p.y,0.)/ly; vec2 q = p.xz+l.xz*t;
    float yb = 1.7135+.02*clamp((q.y-.0205)/.1135,-1.,1.)-(.0095+2.58*min(q.x*q.x,.0076))*clamp((q.y-.115)*11.,0.,1.); t = max(yb-p.y,0.)/ly; q = p.xz+l.xz*t; float x = abs(q.x), xn = x/(R.x*.904), fr = .0205+R.y*sqrt(max(0.,1.-x*x/(R.x*R.x)))+L*pow(max(0.,1.-pow(xn,2.6)),.62);
    float d = max(max(q.y-fr, x-R.x), -.0725-q.y), w = .0045+.10*t, s = 1.-smoothstep(w,-w,d);
    vec3 r = vec3(.064,.082,.086), a = (p-vec3(0.,1.638,.030))/r, b = normalize(l/r); float ab = dot(a,b), o = smoothstep(1.22,.72,sqrt(max(0.,dot(a,a)-ab*ab)))*smoothstep(.05,-.35,ab)*smoothstep(1.612,1.585,p.y); return mix(1., s*(1.-o), uShk);
  }\n`;
  function skinMat(H) {
    const m = new T.MeshStandardMaterial({ map: H.c, normalMap: H.n, roughness: .5, metalness: 0 }), U = m.userData.u = { tArm: { value: tex.arm_c }, tArmN: { value: tex.arm_n }, uBend: { value: new Float32Array(5) }, uFat: { value: 0 }, uTone: { value: new T.Color(1, 1, 1) }, uArm: { value: new T.Color(1, 1, 1) }, uSlv: { value: new T.Vector4(0, 0, 0, 0) }, uGlv: { value: new T.Vector4(0, 0, 0, 0) }, uF: { value: new T.Vector4(0, 0, 0, 0) }, uBeard: { value: new T.Vector4(0, 0, 0, 0) }, uBlk: { value: 0 }, uSss: { value: 1 }, uSlvR: { value: 0 }, uHide: { value: 0 }, uLh: { value: new T.Vector3(-.4, .5, .75) }, uHt: { value: 0 }, uShk: { value: .9 }, uNeck: { value: new T.Color(1, 1, 1) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = VDEC + 'attribute vec3 aK; attribute vec3 aF0,aF1,aF2,aF3; uniform vec4 uF; varying vec3 vK;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', HEADSH + '#include <shadowmap_vertex>').replace('#include <begin_vertex>', VBEG + 'vK = aK; transformed += aF0*uF.x+aF1*uF.y+aF2*uF.z+aF3*uF.w; if (aK.x > .01 && aK.x < 1.93) transformed += normal*.0022;');
      s.fragmentShader = FACESH + 'uniform sampler2D tArm,tArmN; uniform vec3 uTone,uArm,uNeck; uniform vec4 uSlv,uGlv,uBeard; uniform float uBlk,uSss,uSlvR,uHide; varying vec3 vK; varying vec3 vRest; float hsh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}\n' + s.fragmentShader
        .replace('#include <lights_physical_pars_fragment>', WRAP).replace('#include <lights_fragment_begin>', LFB)
        .replace('#include <aomap_fragment>', 'if (isArm < .5) { float ao = clamp(vK.z*1.12, 0., 1.); reflectedLight.indirectDiffuse *= pow(vec3(ao), vec3(.70,.88,.96)); reflectedLight.indirectSpecular *= ao*ao; reflectedLight.directDiffuse *= mix(1., ao, .30); reflectedLight.directSpecular *= mix(1., ao, .6); }')
        .replace('#include <map_fragment>', `
        if (uHide > .5 && vK.x > 1.985 && (vRest.x > 0.) == (uHide < 1.5)) discard; if (vK.x > .01 && vK.x < .74) discard; float isArm = step(.01, vK.x), cloth = 0.; vec3 nT; float rgS = .52;
        if (isArm > .5) { diffuseColor.rgb *= texture2D(tArm, vMapUv).rgb*uArm; nT = texture2D(tArmN, vMapUv).xyz*2.-1.; bool rt = vRest.x < 0.; float on = (uSlvR < .5 || (uSlvR < 1.5) == rt) ? uSlv.w : 0.;
          if (on > .5 && vK.x < 1.93) { diffuseColor.rgb = uSlv.rgb; cloth = 1.; nT = vec3(0.,0.,1.); rgS = .74; } if (uGlv.w > .5 && vK.x > 1.94) { diffuseColor.rgb = uGlv.rgb*(vK.x < 2.04 ? .8 : 1.); cloth = 1.; nT.xy *= .5; rgS = .6; } }
        else { vec3 c = texture2D(map, vMapUv).rgb; float hk = smoothstep(.22,.5,dot(c,vec3(.3,.6,.1))/max(.004,dot(uNeck,vec3(.3,.6,.1))))*smoothstep(.075,.055,vRest.z); c = mix(c, uNeck*(.97+.06*hsh(floor(vRest.xz*900.)+floor(vRest.y*900.))), max(smoothstep(1.566,1.552,vRest.y), hk*smoothstep(1.594,1.572,vRest.y))); float ev = step(.3, vK.y); /* 눈과 입안은 살색을 입히지 않는다 */ diffuseColor.rgb *= c*mix(uTone, vec3(1.), ev); nT = texture2D(normalMap, vMapUv).xyz*2.-1.; nT.xy *= mix(smoothstep(1.535,1.565,vRest.y), smoothstep(1.560,1.590,vRest.y), hk); rgS = mix(.50, .07, step(.6, vK.y)); float lm = dot(c, vec3(.3,.6,.1)); if (lm < .05) rgS = max(rgS, .62);
          if (uBeard.w > .01) { float y = vRest.y, z = vRest.z, x = abs(vRest.x); float jawl = smoothstep(1.640,1.612,y + max(0.,.075-z)*.35)*smoothstep(1.535,1.560,y)*smoothstep(.005,.045,z); float lip = smoothstep(.026,.016,x)*smoothstep(.0065,.0025,abs(y-1.6165)); float mus = smoothstep(.030,.022,x)*smoothstep(1.625,1.629,y)*smoothstep(1.641,1.636,y)*step(.1,z); float gt = smoothstep(.030,.020,x)*smoothstep(1.612,1.604,y)*smoothstep(1.560,1.572,y)*step(.08,z); float a = uBeard.w < .5 ? jawl*(1.-lip) + mus : uBeard.w < .8 ? max(mus, gt) : max(jawl*(1.-lip), mus); a = clamp(a,0.,1.)*(uBeard.w < .5 ? .42 : .82)*(.72+.28*hsh(floor(vRest.xy*1400.)+floor(vRest.z*900.))); diffuseColor.rgb = mix(diffuseColor.rgb, uBeard.rgb, a*(1.-ev)); rgS = mix(rgS, .75, a); }
          if (uBlk > .5) { float x = abs(vRest.x); float b = smoothstep(.0215,.0235,x)*smoothstep(.0455,.0435,x)*smoothstep(1.6545,1.6565,vRest.y)*smoothstep(1.6665,1.6645,vRest.y)*step(.05,vRest.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), b*.95); rgS = mix(rgS,.8,b); } }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgS;')
        .replace('#include <normal_fragment_maps>', 'nT.xy *= normalScale; normal = normalize(tbn*normalize(nT));');
      G.cen(s);
    }; m.customProgramCacheKey = () => 'g4skin'; return m;
  }
  /* 삼각형 가장자리에서 값이 바깥으로 튀어 흰 점이 생기지 않게, 화소에 실제로 덮인 곳에서 값을 읽는다 */
  /* 아주 작은 삼각형에서 반사광이 튀는 점을 누른다 */
  G.dim = (s, e) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = min(outgoingLight, ${e}); if (!(outgoingLight.r >= 0.)) outgoingLight = diffuseColor.rgb * .3;\n#include <opaque_fragment>`); };
  G.cen = s => { for (const k of ['vertexShader', 'fragmentShader']) s[k] = s[k].replace(/#include <(\w+)>/g, (m, n) => /varying /.test(T.ShaderChunk[n] || '') ? T.ShaderChunk[n] : m).replace(/(^|[\n;{}\t ])varying /g, '$1centroid varying '); };
  G.kitMat = kitMat; G.skinMat = skinMat; G.tex = tex;
  /* 주변 빛의 세기(시간대마다 다르다) */
  G.envK = 1; G.setEnv = k => { G.envK = k; for (const m of G.men) for (const x of [m.km, m.sm]) if (x) x.envMapIntensity = k; for (const m of G.gearMats ? G.gearMats() : []) m.envMapIntensity = k; };
  /* --- 선수 한 명 --- */
  const DUM = [];
  function skel() { const s = new T.Skeleton([]); s.bones = DUM; const n = G.NB; s.boneMatrices = new Float32Array(32 * 16 * 4); s.boneTexture = new T.DataTexture(s.boneMatrices, 32, 16, T.RGBAFormat, T.FloatType); s.boneTexture.needsUpdate = true; s.update = () => { }; s.dispose = () => s.boneTexture.dispose(); return s; }
  G.men = new Set(); G.sunDir = new T.Vector3(-.4, .5, .75).normalize();
  class Man {
    /* s: {n,no,team,home,look,hat} */
    constructor(s) { this.s = s; this.rig = new G.Rig(); this.pose = new G.Pose(); this.obj = new T.Group(); this.sk = skel(); this.face = [0, 0, 0, 0]; this.lod = -1; this.k = s.look.h || 1; G.men.add(this); }
    async load() { const H = this.H = await G.loadHead(this.s.look.head); await G.initBody(); this.build(); return this; }
    build() {
      const s = this.s, L = s.look, kit = G.kitTex(s.team, s.home), H = this.H; let nt = null; if (s.no != null || s.n) { this.ncv = document.createElement('canvas'); this.renum0(); nt = this.nt = new T.CanvasTexture(this.ncv); nt.colorSpace = T.SRGBColorSpace; nt.anisotropy = lvl().aniso; nt.premultiplyAlpha = true; }
      this.km = G.kitMat(kit, nt); this.sm = G.skinMat(H, this); const ku = this.km.userData.u, su = this.sm.userData.u; ku.uFat.value = su.uFat.value = (L.fat || 0) * .045; ku.uHigh.value = L.high ? 1 : 0;
      const tn = L.tone || [1, 1, 1]; su.uTone.value.setRGB(...tn); const li = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4, c = i => li(H.tone[i]); su.uNeck.value.setRGB(...H.nt.map(li)); su.uArm.value.setRGB(c(0) / .533 * tn[0], c(1) / .296 * tn[1], c(2) / .209 * tn[2]);
      const col = (h, w) => { const q = new T.Color(h); return new T.Vector4(q.r, q.g, q.b, w); }; if (L.slv) su.uSlv.value = col(kit.u.u, 1); su.uSlvR.value = L.slv === 2 ? 1 : L.slv === 3 ? 2 : 0; if (s.bg) su.uGlv.value = col(s.bg, 1); if (L.beard) su.uBeard.value = col(L.beardc || '#1b1512', L.beard); su.uBlk.value = L.blk ? 1 : 0;
      this.km.envMapIntensity = this.sm.envMapIntensity = G.envK; this.setLod(0);
    }
    renum0() { G.paintNum(this.ncv, G.numPx ? G.numPx() : lvl().tex >= 2048 ? 512 : 256, G.uni(this.s.team, this.s.home), this.s.no, this.s.n); }
    renum() { if (this.ncv) { this.renum0(); this.nt.needsUpdate = true; } }
    setLod(l) {
      if (l === this.lod || !this.km) return; this.lod = l; const g1 = G.kitGeo(l, this.s.hat || 'cap'), key = this.H.id + l + (this.s.look.face ? this.s.look.face.map(x => x.toFixed(1)) : ''); const g2 = (this.sg = this.sg || {})[l] || (this.sg[l] = G.skinGeo(this.H, l, this.s.look.face));
      if (!this.mk) { const mk = (g, m) => { const o = new T.SkinnedMesh(g, m); o.bindMode = 'detached'; o.skeleton = this.sk; o.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 3); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; this.obj.add(o); return o; }; this.mk = mk(g1, this.km); this.ms = mk(g2, this.sm); this.ms.onBeforeRender = () => this.lit(); this.sm.userData.u.uHt.value = (this.s.hat || 'cap') === 'cap' ? 0 : 1; } else { this.mk.geometry = g1; this.ms.geometry = g2; }
    }
    /* 해의 방향을 머리 기준으로 바꿔 얼굴 재질에 넘긴다 */
    lit() { const l = G.sunDir, m = this.ms.matrixWorld.elements, b = this.sk.boneMatrices, o = B.HD * 16, x = l.x * m[0] + l.y * m[1] + l.z * m[2], y = l.x * m[4] + l.y * m[5] + l.z * m[6], z = l.x * m[8] + l.y * m[9] + l.z * m[10]; this.sm.userData.u.uLh.value.set(x * b[o] + y * b[o + 1] + z * b[o + 2], x * b[o + 4] + y * b[o + 5] + z * b[o + 6], x * b[o + 8] + y * b[o + 9] + z * b[o + 10]).normalize(); this.sm.uniformsNeedUpdate = true; }
    /* 자세를 화면에 반영 */
    commit(far) { const r = this.rig; r.finish(far); this.sk.boneMatrices.set(r.m); this.sk.boneTexture.needsUpdate = true; r.bends(this.km.userData.u.uBend.value); this.sm.userData.u.uF.value.set(...this.face); }
    dispose() { G.men.delete(this); this.km && this.km.dispose(); this.sm && this.sm.dispose(); this.nt && this.nt.dispose(); this.sk.dispose(); for (const k in this.sg || {}) this.sg[k].dispose(); this.obj.removeFromParent(); }
  }
  G.Man = Man;
  G.clips = {}; G.loadClips = async () => { if (G.clips.ok) return G.clips; await FC.Bin.load('m-mot'); const o = FC.Bin.get('m-mot'); for (const k in o.meta.c) { const e = o.meta.c[k], s = e.o / 2, n = e.n; G.clips[k] = new G.Clip(k, Object.assign({}, e), o.raw.subarray(s, s + n * 88), o.raw.subarray(s + n * 88, s + n * 91), e.b ? o.raw.subarray(s + n * 91, s + n * 98) : null); } G.clips.ok = 1; return G.clips; };
})();

/* 새 머리: 뼈대·표정·가중치는 모두가 함께 쓰는 m-head 하나에 있고, 사람마다 다른 것은 h-*.js(점 위치·살색 그림)에 있다.
   G.loadHead(id) → {id,c,n,m,m2,o,tone,nt}   G.headGeo(H,lod,face) → 그 단계의 점과 삼각형   G.headId(옛 이름, 선수) → 새 이름 */
(function () {
  const FC = window.FC, G = FC && FC.G4, T = window.THREE; if (!G || !T) return;
  const ST = 32767 / 2, HC = {}; let S = null, SW = null;
  /* ---------- 공용 자료 ---------- */
  const prep = async () => {
    await FC.Bin.load('m-head'); const o = FC.Bin.get('m-head'), M = o.meta, n = M.n, L = ['F0', 'F1', 'F2'].map(k => { const F = o[k], id = new Int32Array(n).fill(-1), u = []; const f = new Uint16Array(F.length); for (let i = 0; i < F.length; i++) { const v = F[i]; if (id[v] < 0) { id[v] = u.length; u.push(v); } f[i] = id[v]; } return { u: Uint16Array.from(u), f }; });
    const mk = k => FC.Bin.img('m-head', k).then(b => { const t = new T.Texture(b); t.flipY = false; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t; }); const [m, m2, b] = await Promise.all([mk('m'), mk('m2'), M.m && M.m.b || o.b ? mk('b') : null]); if (b) b.format = T.RedFormat; /* 수염 본(네 칸) */ return S = { o, n, ns: M.ns, ms: M.ms, uk: M.uk, L, m, m2, b };
  };
  const shared = () => SW || (SW = prep().catch(e => { SW = null; throw e; }));
  /* ---------- 그림: 멀리 있을 때는 작은 것, 크게 잡힐 때만 큰 것 ---------- */
  const qual = () => { const G3 = FC.G3, o = FC.UI && FC.UI.opt, v = o ? +o.gfx : 1; return G3 && G3.has && G3.has() ? G3.stage().q : v >= 0 ? v : G3 && G3.small && G3.small() ? 1 : 2; };
  /* [작은 색, 작은 결, 큰 색, 큰 결, 작은 사진, 큰 사진]. 얼굴 1m 에 그림 한 변의 약 4.2배 칸이 들어가므로 256 은 키 1050화소까지, 512 는 2100화소까지 또렷하다. 앞에서 보이는 것은 사진(p)이고 색(c)은 옆·뒤와 수염·눈썹 가르기에 쓴다 */
  const SZ = () => qual() >= 2 ? [256, 256, 640, 512, 512, 768] : [256, 128, 256, 256, 256, 512];
  const pic = async (id, k, w) => { const b = FC.Bin.get('h-' + id)[k]; if (window.createImageBitmap) { try { return await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: w, resizeHeight: w, resizeQuality: 'medium' /* 'high' 는 줄일 때 화소를 건너뛰어 눈썹이 빗살이 된다 */ }); } catch (e) { /* 아래 방법으로 */ } } return FC.Bin.img('h-' + id, k); };
  const swap = (t, im) => { const old = t.image; t.dispose(); t.image = im; t.needsUpdate = true; if (old && old !== im && old.close) setTimeout(() => old.close(), 1500); };
  /* H 의 그림을 큰 것(1)이나 작은 것(0)으로. 여러 사람이 같은 얼굴을 쓰면 한 사람이라도 크게 잡힐 때 크게 */
  G.headHi = async (H, on) => { if (!H || !H.v2) return; H.want = on ? 1 : 0; if (H.busy || H.hi === H.want) return; H.busy = 1; try { while (H.hi !== H.want) { const w = H.want, z = SZ(), [c, n, p] = await Promise.all([pic(H.id, 'c', z[w ? 2 : 0]), pic(H.id, 'n', z[w ? 3 : 1]), H.p ? pic(H.id, 'p', z[w ? 5 : 4]) : null]); swap(H.c, c); swap(H.n, n); if (p) swap(H.p, p); H.hi = w; } } catch (e) { H.hi = H.want; } H.busy = 0; };
  /* 그래픽 메모리에서만 내린다(다시 그리면 저절로 올라간다) */
  G.headFree = H => { for (const k of ['c', 'n', 'p']) if (H && H[k] && H[k].dispose) H[k].dispose(); };
  /* 여러 구단의 명단을 돌아보면 얼굴이 수십 개씩 쌓인다. 많아지면 경기장에 서 있지 않은 얼굴은 아주 놓아 준다(다시 볼 때 새로 만든다) */
  G.headDrop = H => { if (H && H.v2 && Object.keys(HC).length > (FC.G3 && FC.G3.small && FC.G3.small() ? 30 : 80) && !(performance.now() - H.seen < 4000)) delete HC[H.id]; };
  /* ---------- 머리 하나 ---------- */
  const norm3 = (N, i) => { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; };
  function tang(P, N, UV, F, n) {
    const A = new Float32Array(n * 3), C = new Float32Array(n * 3), out = new Int8Array(n * 4);
    for (let i = 0; i < F.length; i += 3) { const a = F[i], b = F[i + 1], c = F[i + 2], a3 = a * 3, b3 = b * 3, c3 = c * 3, x1 = P[b3] - P[a3], y1 = P[b3 + 1] - P[a3 + 1], z1 = P[b3 + 2] - P[a3 + 2], x2 = P[c3] - P[a3], y2 = P[c3 + 1] - P[a3 + 1], z2 = P[c3 + 2] - P[a3 + 2], s1 = UV[b * 2] - UV[a * 2], t1 = UV[b * 2 + 1] - UV[a * 2 + 1], s2 = UV[c * 2] - UV[a * 2], t2 = UV[c * 2 + 1] - UV[a * 2 + 1], r = s1 * t2 - s2 * t1; if (Math.abs(r) < 1e-3) continue; const k = r > 0 ? 1 : -1; for (const v of [a3, b3, c3]) { A[v] += (x1 * t2 - x2 * t1) * k; A[v + 1] += (y1 * t2 - y2 * t1) * k; A[v + 2] += (z1 * t2 - z2 * t1) * k; C[v] += (x2 * s1 - x1 * s2) * k; C[v + 1] += (y2 * s1 - y1 * s2) * k; C[v + 2] += (z2 * s1 - z1 * s2) * k; } }
    for (let i = 0; i < n; i++) { const j = i * 3, nl = Math.hypot(N[j], N[j + 1], N[j + 2]) || 1, nx = N[j] / nl, ny = N[j + 1] / nl, nz = N[j + 2] / nl; let x = A[j], y = A[j + 1], z = A[j + 2], d = x * nx + y * ny + z * nz; x -= nx * d; y -= ny * d; z -= nz * d; let l = Math.hypot(x, y, z); if (l < 1e-6) { x = 1 - nx * nx; y = -nx * ny; z = -nx * nz; l = Math.hypot(x, y, z) || 1; } x /= l; y /= l; z /= l; const w = (ny * z - nz * y) * C[j] + (nz * x - nx * z) * C[j + 1] + (nx * y - ny * x) * C[j + 2]; out[i * 4] = Math.round(x * 127); out[i * 4 + 1] = Math.round(y * 127); out[i * 4 + 2] = Math.round(z * 127); out[i * 4 + 3] = w < 0 ? -127 : 127; }
    return out;
  }
  const make = async id => {
    const [s] = await Promise.all([shared(), FC.Bin.load('h-' + id)]), q = FC.Bin.get('h-' + id), M = q.meta, { n, ns } = s, so = s.o, P = new Int16Array(n * 3), N = new Int8Array(n * 3), M0 = new Int8Array(so.M0); P.set(q.P); N.set(q.N);
    const E = M.eye, ed = so.ED; for (let i = ns; i < n; i++) { const e = (i - ns) * 4, sd = ed[e + 3] < 0 ? -1 : 1, R = sd < 0 && M.eyer || E, x = ed[e] / 127, y = ed[e + 1] / 127, z = ed[e + 2] / 127, l = Math.hypot(x, y, z) || 1; P[i * 3] = Math.round(((M.eyer && sd < 0 ? R[0] : R[0] * sd) + x / l * R[3]) * ST); P[i * 3 + 1] = Math.round((R[1] + y / l * R[3]) * ST); P[i * 3 + 2] = Math.round((R[2] + z / l * R[3]) * ST); N[i * 3] = Math.round(x / l * 127); N[i * 3 + 1] = Math.round(y / l * 127); N[i * 3 + 2] = Math.round(z / l * 127); }
    const ms = s.ms.slice(); ms[0] = M.bs; M0.fill(0); so.EV.forEach((v, i) => { for (let k = 0; k < 3; k++) M0[v * 3 + k] = q.B[i * 3 + k]; });
    const o = { P, N, UV: so.UV, X: so.X, E: so.E, O: so.O, H: so.H, M0, M1: so.M1, M2: so.M2, M3: so.M3, F: so.F0, F1: so.F1, F2: so.F2, W: so.W, meta: Object.assign({}, M, { ms, iris: .0059, eyec: M.iris || [.27, .17, .11] }) }; o.T = tang(P, N, so.UV, so.F0, n);
    const z = SZ(), mk = async (k, w, sr) => { const t = new T.Texture(await pic(id, k, w)); t.flipY = false; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.colorSpace = sr ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; return t; }, [c, nn, p] = await Promise.all([mk('c', q.p ? z[0] : z[4], 1), mk('n', z[1]), q.p ? mk('p', z[4], 1) : null]);
    return { id, v2: 1, o, c, n: nn, p, m: s.m, m2: s.m2, bm: s.b, hi: 0, want: 0, tone: M.tone, nt: M.nt || M.tone };
  };
  const HI = new Set(); let hiT = 0; G.headPx = (H, px) => { if (!H || !H.v2) return; const t = H.seen = performance.now(); if (px >= (H.pm || 0)) { H.pm = px; H.pt = t; } else if (t - H.pt > 1500) { H.pm = px; H.pt = t; } const on = H.pm > (H.hi ? .8 : 1) * (qual() >= 2 ? 2100 : 1050); G.headHi(H, on); /* 화면에서 사라진 사람의 큰 그림은 내린다 */ if (on) HI.add(H); if (t - hiT > 1000) { hiT = t; for (const o of HI) if (t - o.seen > 2500) { HI.delete(o); G.headHi(o, 0); } else if (!o.want) HI.delete(o); } };
  const old = G.loadHead; G.loadHead = id => { id = G.headId(id); return HC[id] || (HC[id] = make(id).catch(e => { delete HC[id]; throw e; })); };
  /* ---------- 얼굴형 변화 ---------- */
  const bump = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, q = a * a + b * b + c * c; return q > 9 ? 0 : Math.exp(-q); }, sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function morph(P, n, f, E) {
    const [jaw, chin, cheek, nose, noseW, brow, fatc, long] = f, fc = Math.max(0, fatc), ex = E[0], ey = E[1], ez = E[2];
    for (let i = 0; i < n; i++) {
      const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2]; if (y < 1.49 || y > 1.735) continue; const s = x < 0 ? -1 : 1; let dx = 0, dy = 0, dz = 0, b;
      b = bump(x, y, z, .055 * s, 1.612, .05, .03, .03, .05); dx += s * b * .007 * jaw; b = bump(x, y, z, 0, 1.578, .108, .03, .022, .04); dy -= b * .007 * chin; dz += b * .004 * chin;
      b = bump(x, y, z, .056 * s, 1.655, .085, .022, .02, .035); dx += s * b * .005 * cheek; dz += b * .003 * cheek; b = bump(x, y, z, 0, 1.652, .135, .014, .022, .03); dz += b * .005 * nose; dy -= b * .0015 * nose; b = bump(x, y, z, .013 * s, 1.647, .124, .010, .011, .02); dx += s * b * .003 * noseW;
      b = bump(x, y, z, 0, 1.704, .11, .05, .012, .03); dz += b * .003 * brow; dy -= b * .001 * brow; b = bump(x, y, z, .05 * s, 1.625, .07, .03, .034, .05); dx += s * b * .008 * fatc; dz += b * .0035 * fatc;
      if (fc) { b = bump(x, y, z, 0, 1.566, .058, .045, .020, .035); dy -= b * .004 * fc; dz += b * .003 * fc; dx += x * .055 * fc * sst(1.50, 1.545, y) * sst(1.615, 1.575, y); }
      if (y < 1.66) dy -= (1.66 - y) * .055 * long * sst(1.52, 1.57, y);
      const g = 1 - .95 * bump(x, y, z, ex * s, ey, ez, .021, .015, .04); P[j] = x + dx * g; P[j + 1] = y + dy * g; P[j + 2] = z + dz * g;
    }
  }
  /* 목: 뼈대 모형의 목은 얼굴 너비의 0.8배를 넘어 통나무처럼 보였다. 턱 밑에서 옷깃까지 옆으로만 좁힌다(중계 화면에서 잰 비율 0.72~0.78). 언더셔츠 깃(g4-cloth.js)과 목걸이(g4-hat.js)도 같은 식으로 따라 좁아진다 */
  G.neckS = (y, z = -1) => 1 - .095 * sst(1.497, 1.540, y) * sst(1.622, 1.592, y) * (y > 1.572 ? 1 - sst(1.572, 1.580, y) * sst(.022, .060, z) : 1);
  const slim = (P, n) => { for (let i = 0; i < n; i++) { const j = i * 3, y = P[j + 1]; if (y > 1.497 && y < 1.622) P[j] *= G.neckS(y, P[j + 2]); } };
  const fnorm = (P, F, W, n) => { const A = new Float32Array(n * 3); for (let i = 0; i < F.length; i += 3) { const a = W[F[i]] * 3, b = W[F[i + 1]] * 3, c = W[F[i + 2]] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [a, b, c]) { A[v] += x; A[v + 1] += y; A[v + 2] += z; } } for (let i = 0; i < n; i++) norm3(A, i * 3); return A; };
  /* 그 단계에서 쓰는 점만 추려 돌려준다. 값의 단위는 옛 얼굴 파일과 같다(P 는 2/32767 m, N·M 은 127) */
  G.headGeo = (H, lod, face) => {
    const o = H.o, L = S.L[Math.min(2, lod)], u = L.u, m = u.length, n = S.n, P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { P[i] = o.P[i] / ST; N[i] = o.N[i] / 127; }
    { const A = fnorm(P, o.F, o.W, n); if (face && face.some(v => v)) morph(P, S.ns, face, o.meta.eye); slim(P, S.ns); const C = fnorm(P, o.F, o.W, n); for (let i = 0; i < S.ns; i++) { const w = o.W[i] * 3, j = i * 3; for (let k = 0; k < 3; k++) N[j + k] += C[w + k] - A[w + k]; norm3(N, j); } }
    const R = { P: new Float32Array(m * 3), N: new Float32Array(m * 3), T: new Int8Array(m * 4), UV: new Uint16Array(m * 2), X: new Uint8Array(m * 3), E: new Uint8Array(m), O: new Uint8Array(m), H: new Uint8Array(m), F: L.f, V: u /* 이 단계의 점마다 머리 본의 점 번호 */, meta: o.meta }; for (let k = 0; k < 4; k++) R['M' + k] = new Int8Array(m * 3);
    for (let i = 0; i < m; i++) { const v = u[i]; for (let k = 0; k < 3; k++) { R.P[i * 3 + k] = P[v * 3 + k] * ST; R.N[i * 3 + k] = N[v * 3 + k] * 127; R.X[i * 3 + k] = o.X[v * 3 + k]; for (let q = 0; q < 4; q++) R['M' + q][i * 3 + k] = o['M' + q][v * 3 + k]; } for (let k = 0; k < 4; k++) R.T[i * 4 + k] = o.T[v * 4 + k]; R.UV[i * 2] = o.UV[v * 2]; R.UV[i * 2 + 1] = o.UV[v * 2 + 1]; R.E[i] = o.E[v]; R.O[i] = o.O[v]; R.H[i] = o.H[v]; }
    return R;
  };
  /* ---------- 이름: 예전 이름(k1, f3, u1 …)으로 저장된 얼굴도 새 얼굴로 이어진다 ---------- */
  const TB = FC.HEADS || [], ID = new Map(TB.map(h => [h.id, h])), OT = { f1: 2, f2: 4, f3: 2, f9: 2, f11: 4, f13: 2, f14: 3 }, OA = { k2: 23, k4: 24, k6: 25, k9: 23, k12: 26, k11: 24, k1: 31, k3: 35, k5: 36, k8: 35, k10: 33, k7: 30 }, HM = {};
  /* 같은 무리(동아시아·그 밖·심판)에서 피부 톤과 나이가 가까운 얼굴. 선수마다 늘 같고, 선수끼리는 고르게 흩어진다 */
  G.headId = (id, p, o) => {
    if (ID.has(id) || !TB.length) return id; if (FC.HEADX && ID.has(FC.HEADX[id])) return FC.HEADX[id]; /* 빠진 얼굴은 가장 닮은 얼굴로 이어진다 */ id = String(id || 'k1'); const lk = o && o.lk, key = id + '/' + (lk ? 'v' + (lk.fv || 0) : p ? p.id || p.n || '' : ''); if (HM[key]) return HM[key];
    const g = id[0] === 'u' ? 'u' : id[0] === 'f' ? 'f' : 'k', of = a => TB.filter(h => h.g === a), L = of(g).length ? of(g) : TB.filter(h => h.g !== 'u' || g === 'u'), t = g === 'f' ? OT[id] || 1 : null, age = lk ? OA[id] : o && o.age || OA[id]; let b = L[0] || TB[0], m = 1e9;
    for (const h of L) { const q = h.lab || {}, d = (t != null && q.tone != null ? Math.abs(q.tone - t) * 4 : 0) + (age && q.age ? Math.abs(q.age - age) / 6 : 0) + FC.hash(key + h.id) % 997 / 997 * 2.4; if (d < m) { m = d; b = h; } } return HM[key] = b.id;
  };
  G.headInfo = id => ID.get(G.headId(id)) || null;
  /* 이번 경기에 나올 얼굴 이름들. 나머지는 나올 때 불러온다. 지난 경기에서 쓰던 얼굴은 내려놓는다 */
  G.headNeed = g => {
    if (!TB.length) return null; const m = FC.UI && FC.UI.G, S = new Set(); g = g || m && m.g; G.mlbG = g && g.h ? !!(FC.MID && FC.MID.includes(g.h.id)) : null; try { if (g && g.a && g.h) for (const s of [g.a, g.h]) for (const id of [...s.order.map(x => x.id), s.P]) { const p = s.pl[id]; if (p) S.add(G.headId(G.look(Object.assign({}, p, { team: s.id, role: p.k === 'P' ? 'pit' : 'bat' })).head, p)); } } catch (e) { /* 명단을 모르면 나올 때 불러온다 */ }
    if (S.size) for (const id in HC) if (!S.has(id)) HC[id].then(H => { if (H.v2 && HC[id] && !(performance.now() - H.seen < 4000)) { delete HC[id]; G.headFree(H); } }, () => { }); return [...S];
  };
  if (!TB.length) { G.loadHead = old; }
})();

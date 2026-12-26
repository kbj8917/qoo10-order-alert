/* 초상판: 3D 를 쓸 수 없는 기기와 3D 자료가 아직 오지 않은 때의 선수 초상.
   같은 3D 엔진으로 미리 그려 둔 그림(m3/p-*.js, tools/plates.cjs 가 만든다)을 2D 화면에서 합친다. 그래서 3D 초상과 같은 얼굴이다.
     얼굴: 모자와 옷을 뺀 살과 머리카락 그림(얼굴마다 한 장). 선수의 살색만 덧입힌다. 머리색·수염·머리 모양이 그 그림과 눈에 띄게 다른 선수의 것은 따로 그려 두었다
     몸과 모자: 화소마다 '무엇인지, 옷 그림의 어디인지, 얼마나 밝은지'만 적혀 있다. 구단의 옷과 모자 그림(g4-kit.js, g4-hat.js)을 그 자리에 입힌다
   그리는 순서: 목 뒤의 깃 → 얼굴 → 옷과 모자 → 가슴 번호 */
(function (root) {
  'use strict';
  const FC = root.FC, G = FC && FC.G4, F = FC && FC.Face; if (!F || !F.KIND || !F.init || !FC.Bin || !G || !G.paintKit || !root.document) return;
  const B = FC.Bin, P = F.plate = {}, SM = !!(FC.G3 && FC.G3.small && FC.G3.small()), canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, ctx = c => c.getContext('2d', { willReadFrequently: true }), drop = c => { c.width = c.height = 1; };
  /* 되풀이해 쓰는 임시 그림칸: 휴대폰 브라우저는 버린 그림칸의 메모리를 바로 돌려주지 않는다 */
  const TMP = {}, tmp = (k, w, h) => { const c = TMP[k] || (TMP[k] = canvas(1, 1)); if (w) { c.width = w; c.height = h; } return c; }, paper = I => { const c = tmp('p', I.width, I.height); c.getContext('2d').putImageData(I, 0, 0); return c; };

  /* ---------- 밝기 곡선: 3D 초상과 같다(g4-post.js 의 fcTone·fcChr, 노출 .86) ---------- */
  let EXP = .86 /* 판을 만들 때의 노출(p-b 의 exp) */; const LI = new Float32Array(256), EN = new Uint8Array(4097), T1 = new Float32Array(8193), sm = (a, b, x) => { x = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return x * x * (3 - 2 * x); };
  for (let i = 0; i < 256; i++) { const x = i / 255; LI[i] = x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }
  for (let i = 0; i < 4097; i++) { const x = i / 4096; EN[i] = Math.round(255 * (x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055)); }
  for (let i = 0; i < 8193; i++) { const x = i / 4096, a = .18 * (x / .18 + 1e-6) ** 1.36; T1[i] = x > .6 ? 1 - .4 * Math.exp((.6 - x) / .4) : a + (x - a) * sm(.03, .22, x); }
  const at1 = x => T1[x >= 2 ? 8192 : x <= 0 ? 0 : x * 4096 | 0], en = x => EN[x >= 1 ? 4096 : x <= 0 ? 0 : x * 4096 | 0]; let o0 = 0, o1 = 0, o2 = 0;
  const tone = (r, g, b) => {
    r *= EXP; g *= EXP; b *= EXP; const l = Math.max(r * .2126 + g * .7152 + b * .0722, 1e-5), t = at1(l) / l; r = at1(r) * .7 + Math.min(r * t, 1) * .3; g = at1(g) * .7 + Math.min(g * t, 1) * .3; b = at1(b) * .7 + Math.min(b * t, 1) * .3;
    const m = r * .2126 + g * .7152 + b * .0722; if (m > b) b += .18 * (m - b) * sm(.02, .16, b / Math.max(m, 1e-4)); o0 = en(r); o1 = en(g); o2 = en(b);
  };

  /* ---------- 자료 풀기 ---------- */
  const bitmap = b => { const old = () => new Promise((ok, no) => { const im = new Image(), u = URL.createObjectURL(b); im.onload = () => { ok(im); setTimeout(() => URL.revokeObjectURL(u), 1e3); }; im.onerror = no; im.src = u; }); return root.createImageBitmap ? createImageBitmap(b).catch(old) : old(); };
  const pixels = async b => { const im = await bitmap(b), c = canvas(im.width, im.height), g = ctx(c); g.drawImage(im, 0, 0); im.close && im.close(); const I = g.getImageData(0, 0, c.width, c.height); drop(c); return I; };
  /* M: 몸판. lab 라벨(1 옷 겉, 2 옷 안쪽, 3·5 팔, 10+ 장비 자리, 128 을 더하면 얼굴보다 앞), U·V 좌표(1/32768, 8192 더함), sh 음영 세 겹, ed 가장자리 */
  let M = null, MP = null, last = 0;
  const base = () => M ? Promise.resolve(M) : MP || (MP = B.load('p-b').then(async () => {
    const o = B.get('p-b'), m = o.meta, N = m.w * m.h, lab = new Uint8Array(N), U = new Uint16Array(N), V = new Uint16Array(N), s = o.seg, im = (await pixels(o.sh)).data, sh = new Uint8Array(N * 3); for (let i = 0, j = 0; i < N; i++) { sh[j++] = im[i * 4 + 2]; sh[j++] = im[i * 4]; sh[j++] = im[i * 4 + 1]; }
    for (let k = 0, i = 0; k < s.length && i < N;) { const n = s[k], l = s[k + 1]; k += 2; if (l) { const u0 = s[k] | s[k + 1] << 8, v0 = s[k + 2] | s[k + 3] << 8, u1 = s[k + 4] | s[k + 5] << 8, v1 = s[k + 6] | s[k + 7] << 8, q = n > 1 ? 1 / (n - 1) : 0; k += 8; for (let j = 0; j < n; j++) { lab[i + j] = l; U[i + j] = u0 + (u1 - u0) * j * q + .5; V[i + j] = v0 + (v1 - v0) * j * q + .5; } } i += n; }
    MP = null; return M = Object.assign({}, m, { lab, U, V, sh, ed: o.edge });
  }).catch(e => { MP = null; throw e; }));
  /* 최근에 쓴 것만 남기는 상자 */
  const box = n => { const m = new Map(); return { get(k) { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; }, set(k, v) { m.set(k, v); while (m.size > n) m.delete(m.keys().next().value); return v; }, clear() { m.clear(); } }; };
  const heads = box(SM ? 12 : 30), kits = { h: box(SM ? 6 : 14), b: box(SM ? 2 : 5), f: box(1) } /* 구단 옷: 작은 네모 얼굴은 모자와 깃만 칠하므로 가볍다 */;
  /* 얼굴 한 장: { px 화소, at [가로, 세로, 살색 셋] }. 판이 없는 얼굴(나중에 생기거나 없어진 얼굴)은 같은 무리의 다른 얼굴로 */
  const pick = (id, p) => { const H = M.heads; if (H[id] != null) return id; const x = FC.HEADX && FC.HEADX[id]; if (x && H[x] != null) return x; const a = Object.keys(H), b = a.filter(k => k.slice(0, 2) === String(id || 'nk').slice(0, 2)), l = b.length ? b : a; return l[FC.hash(String(p.id)) % l.length]; };
  const load = async n => { await B.load(n); return B.get(n); }, late = {} /* 제때 오지 않은 파일과 그때 */;
  /* 따로 그린 그림(own 이 아닌 것)은 7초만 기다리고, 오지 않으면 얼굴 그림 그대로 그린다. 한 번 늦은 파일은 1분 동안 기다리지 않는다.
     그 파일이 나중에 오면 그대로 그려 둔 선수들(plain)을 다시 그린다: 한 화면에 같은 선수가 다른 수염으로 서지 않게 */
  const soon = async n => { if (B.has(n)) return B.get(n); if (Date.now() - (late[n] || 0) < 6e4) return null; const f = load(n), o = await Promise.race([f, new Promise(r => setTimeout(r, 7e3))]).catch(() => null); if (!o) { late[n] = Date.now(); f.then(() => { const w = plain[n]; delete plain[n]; if (w && !FC.G3.ok()) w.forEach(i => F.redo(i)); }, () => 0); } return o; }, plain = {};
  const head = async id => { const h = heads.get(id); if (h) return h; const own = M.heads[id] != null, o = await (own ? load('p-' + M.heads[id]) : soon('p-' + M.alt[id])); if (!own && !(o && o[id])) return head(id.split(':')[0]); const k = o[id] ? id : Object.keys(o.meta.heads)[0]; /* 저장해 둔 옛 파일과 새 파일이 섞인 때 */ return heads.set(id, { px: await pixels(o[k]), at: o.meta.heads[k] }); };
  /* 머리색, 수염 색·종류·짙기, 머리 모양. 이것까지 맞는 그림이 있으면(p-b 의 alt: '얼굴:표시' → 파일 번호) 그것을 쓴다 */
  P.sig = L => { const n = L.bdt === 'n'; return [L.own ? '' : L.hairc, n || !L.beardc || L.beardc === L.hairc ? '' : L.beardc, L.bdt, n ? 0 : Math.round((L.beard || 0) * 5), L.hs].join(); };

  /* ---------- 옷과 모자 입히기 ---------- */
  let a0 = 0, a1 = 0, a2 = 0;
  const srgb = c => { const q = G.rgb(c); return [LI[q[0] | 0], LI[q[1] | 0], LI[q[2] | 0]]; };
  /* 옷 그림에서 색을 읽는다(네 화소를 섞는다) */
  const kitAt = (K, u, v) => { const S = K.S, d = K.d; let x = u * S - .5, y = (1 - v) * S - .5; x = x < 0 ? 0 : x > S - 1.01 ? S - 1.01 : x; y = y < 0 ? 0 : y > S - 1.01 ? S - 1.01 : y; const X = x | 0, Y = y | 0, p = x - X, q = y - Y, i = (Y * S + X) * 4, j = i + S * 4, w0 = (1 - p) * (1 - q), w1 = p * (1 - q), w2 = (1 - p) * q, w3 = p * q; a0 = LI[d[i] * w0 + d[i + 4] * w1 + d[j] * w2 + d[j + 4] * w3 + .5 | 0]; a1 = LI[d[i + 1] * w0 + d[i + 5] * w1 + d[j + 1] * w2 + d[j + 5] * w3 + .5 | 0]; a2 = LI[d[i + 2] * w0 + d[i + 6] * w1 + d[j + 2] * w2 + d[j + 6] * w3 + .5 | 0]; };
  /* 비치는 그림(모자 글자, 번호)을 지금 색 위에 얹는다 */
  const over = (D, u, v, k) => { const W = D.w, H = D.h, d = D.d; const x = u * W - .5, y = v * H - .5; if (x < 0 || y < 0 || x > W - 1.01 || y > H - 1.01) return 0; const X = x | 0, Y = y | 0, p = x - X, q = y - Y, i = (Y * W + X) * 4, j = i + W * 4, w0 = (1 - p) * (1 - q) * d[i + 3], w1 = p * (1 - q) * d[i + 7], w2 = (1 - p) * q * d[j + 3], w3 = p * q * d[j + 7], a = w0 + w1 + w2 + w3; if (a < 2) return 0; const z = 1 / a, s = a / 255, r = 1 - s; a0 = a0 * r + LI[(d[i] * w0 + d[i + 4] * w1 + d[j] * w2 + d[j + 4] * w3) * z + .5 | 0] * s * k; a1 = a1 * r + LI[(d[i + 1] * w0 + d[i + 5] * w1 + d[j + 1] * w2 + d[j + 5] * w3) * z + .5 | 0] * s * k; a2 = a2 * r + LI[(d[i + 2] * w0 + d[i + 6] * w1 + d[j + 2] * w2 + d[j + 6] * w3) * z + .5 | 0] * s * k; return s; };
  /* 라벨이 가리키는 바탕색 → a0 a1 a2 */
  const E = 1 / 32768, albedo = (K, l, u, v, i) => {
    l &= 127; if (l === 1) { kitAt(K, u, v); return 0; }
    if (l === 2) { const x = i % M.w - M.w / 2, c = x * x < 14400 && i < M.w * 430 ? K.in0 : K.in1; a0 = c[0]; a1 = c[1]; a2 = c[2]; return 0; }
    const c = K.gc[l - 10] || K.gc[0]; a0 = c[0]; a1 = c[1]; a2 = c[2]; if (u < .998) over(K.dec, u, 1 - v, .8); return 1;
  };
  /* 바탕색에 그 화소의 빛을 입힌다. 어두운 천과 흰 천은 빛을 받는 모양이 달라 둘 사이를 섞는다 */
  const shade = (i, g) => { const m = M, s = m.sh, j = i * 3, S = s[j] * s[j] * m.kS, d1 = s[j + 1] * s[j + 1] * m.kD, d2 = s[j + 2] * s[j + 2] * m.kD, A = m.A, Y = a0 * .2126 + a1 * .7152 + a2 * .0722; let t = (Y - A[0]) / (A[1] - A[0]); t = t < 0 ? 0 : t > 1 ? 1 : t; const D = d1 + (d2 - d1) * t, q = g ? m.ti.g : m.ti.k, x = q[0], y = q[1], z = q[2], r = a0 * D * (y[0] + (z[0] - y[0]) * t) + S * x[0], e = a1 * D * (y[1] + (z[1] - y[1]) * t) + S * x[1], b = a2 * D * (y[2] + (z[2] - y[2]) * t) + S * x[2]; tone(r, e, b); }, arm = l => (l &= 127) === 3 || l === 5;
  /* 큰 그림을 반씩 줄여 가늘고 고르게 */
  const less = (c, w, h) => { const c0 = c, half = (W, H, g) => { const q = canvas(W, H); g = ctx(q); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H); if (c !== c0) drop(c); c = q; return g; }; while (c.width > w * 2) half(c.width >> 1, c.height >> 1); const d = half(w, h).getImageData(0, 0, w, h).data; drop(c); return { w, h, d }; };
  /* 구단 옷 한 벌: 구단·홈 원정·넓은 그림인지마다 한 번 칠해 둔다. back 얼굴 뒤, front 얼굴 앞 */
  const colors = (team, home) => {
    const u = Object.assign({}, G.uni(team, home), { id: team }), x = G.mix, lum = G.lum, T = {}, set = (n, c) => { if (G.GS[n] != null) T[G.GS[n]] = srgb(c).map(v => Math.max(.012, v)); };
    /* 모자의 다섯 자리는 g4-gear.js 의 paint 와 같은 식 */
    for (let i = 0; i < 64; i++) T[i] = [.02, .02, .02]; set('capC', u.c); set('capV', u.v); set('capU', x(u.v, '#26282c', .35)); set('capB', u.ve || x(u.c, lum(u.c) < .3 ? '#ffffff' : '#000000', .10)); set('sweat', x(u.c, '#17181b', .6)); set('belt', u.bl || '#17181b'); set('buck', '#b9bcc2'); return [u, T];
  };
  const spot = K => { const u = K.u, m = M, W = m.w, N = G.NUMR.front, x0 = N[0] / 1.6 + (u.fn < 0 ? (.56 - 2 * N[0] - N[2]) / 1.6 : 0), y0 = (N[1] + (u.fy || 0)) / 1.6, fx = 1.6 / N[2], fy = 1.6 / N[3], L = []; for (let y = 300; y < K.Y1; y++) for (let x = 0, i = y * W; x < W; x++, i++) { if (m.lab[i] !== 129) continue; const U = (m.U[i] - 8192) * E, V = (m.V[i] - 8192) * E, u1 = (U - x0) * fx, v1 = (V - y0) * fy; if (u1 <= 0 || u1 >= 1 || v1 <= 0 || v1 >= 1) continue; kitAt(K, U, V); L.push(i, u1, 1 - v1, a0, a1, a2); } return new Float32Array(L); };
  const layer = (team, home, k) => {
    const key = team + (home ? 1 : 0), hit = kits[k].get(key); if (hit) return hit; const m = M, W = m.w, [u, gc] = colors(team, home), S = k === 'h' ? 800 : SM ? 1024 : 1360, kc = tmp('k'); G.paintKit(kc, S, u, null, null, team === 'UM');
    const K = { u, gc, S, d: ctx(kc).getImageData(0, 0, S, S).data, dec: less(G.decTex(team, home).image, 384, 192) }; drop(kc); kitAt(K, .80, .03); K.in0 = [a0 * 1.6, a1 * 1.6, a2 * 1.6]; kitAt(K, .922, .905); K.in1 = [a0, a1, a2];
    /* 그 그림에 나오는 만큼만(키에 따라 줄여도 빈틈이 없게 조금 넓게) */
    const full = k === 'f', X0 = full ? 0 : m.ox - 40, X1 = full ? W : W - m.ox + 40, Y1 = full ? m.h : k === 'h' ? Math.min(m.h, Math.ceil(m.hb[1] + m.hb[3]) + 24) : Math.min(m.h, 596), w = X1 - X0, fr = new Uint8ClampedArray(w * Y1 * 4), bk = new Uint8ClampedArray(w * Y1 * 4); let by0 = 1e9, by1 = 0, bx0 = 1e9, bx1 = 0;
    const lay = (A, j, a) => { A[j] = o0; A[j + 1] = o1; A[j + 2] = o2; A[j + 3] = a; }, seen = (x, y) => { if (y < by0) by0 = y; if (y > by1) by1 = y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; };
    for (let y = 0; y < Y1; y++) for (let x = X0, i = y * W + X0, j = y * w * 4; x < X1; x++, i++, j += 4) { const l = m.lab[i]; if (!l || arm(l)) continue; shade(i, albedo(K, l, (m.U[i] - 8192) * E, (m.V[i] - 8192) * E, i)); if (l & 128) lay(fr, j, 255); else { lay(bk, j, 255); seen(x - X0, y); } }
    /* 가장자리 화소: 두 가지가 섞이거나 바탕이 비친다 */
    for (let k = 0, i = 0, s = m.ed; k < s.length;) {
      while (s[k] === 255) { i += 255; k++; } i += s[k]; const w1 = s[k + 1], w2 = s[k + 2], l2 = s[k + 3]; k += 4; let u2 = 0, v2 = 0; if (l2) { u2 = ((s[k] | s[k + 1] << 8) - 8192) * E; v2 = ((s[k + 2] | s[k + 3] << 8) - 8192) * E; k += 4; }
      const x = i % W, y = i / W | 0; if (y >= Y1) break; if (x < X0 || x >= X1) continue; const j = (y * w + x - X0) * 4, f1 = m.lab[i] & 128, A = f1 ? fr : bk; if (arm(m.lab[i])) { if (l2 && !arm(l2)) { shade(i, albedo(K, l2, u2, v2, i)); if (l2 & 128) lay(fr, j, w2); else { lay(bk, j, w2); seen(x - X0, y); } } continue; } if (!l2 || arm(l2)) { A[j + 3] = w1; continue; }
      const r = A[j], g = A[j + 1], b = A[j + 2]; shade(i, albedo(K, l2, u2, v2, i)); if ((l2 & 128) === f1) { const n = w1 + w2; o0 = (r * w1 + o0 * w2) / n; o1 = (g * w1 + o1 * w2) / n; o2 = (b * w1 + o2 * w2) / n; lay(A, j, n); } else if (f1) { fr[j + 3] = w1; lay(bk, j, Math.min(255, w2 * 255 / (256 - w1))); seen(x - X0, y); } else { bk[j + 3] = Math.min(255, w1 * 255 / (256 - w2)); lay(fr, j, w2); }
    }
    /* 앞뒤 두 겹이 맞닿은 줄이 비쳐 보이지 않게, 앞쪽의 색을 뒤쪽 겹에도 세 화소쯤 이어 칠한다(앞쪽이 그 위를 덮는다) */
    for (let n = 0; n < 3; n++) { const L = []; for (let y = 1; y < Y1 - 1; y++) for (let x = 1, j = (y * w + 1) * 4; x < w - 1; x++, j += 4) if (bk[j + 3] < 250 && fr[j + 3] > 250 && (bk[j - 1] > 250 || bk[j + 7] > 250 || bk[j + 3 - w * 4] > 250 || bk[j + 3 + w * 4] > 250)) L.push(j); for (const j of L) { bk[j] = fr[j]; bk[j + 1] = fr[j + 1]; bk[j + 2] = fr[j + 2]; bk[j + 3] = 255; const x = j / 4 % w, y = j / 4 / w | 0; seen(x, y); } }
    K.x = X0 - m.ox; K.w = w; K.Y1 = Y1; K.front = fr; if (bx1 >= bx0) { const n = bx1 - bx0 + 1, I = new ImageData(n, by1 - by0 + 1); for (let y = by0; y <= by1; y++) I.data.set(bk.subarray((y * w + bx0) * 4, (y * w + bx0 + n) * 4), (y - by0) * n * 4); K.back = I; K.bx = K.x + bx0; K.by = by0; } K.no = k !== 'h' && u.fn && G.NUMR ? spot(K) : null; K.d = null; return kits[k].set(key, K);
  };
  /* 가슴 번호: 선수마다 다르므로 그 자리의 화소만 다시 칠한다. K.no = [화소, 번호 그림의 가로·세로 자리, 바탕색 셋 …] */
  const number = (K, no, A) => {
    if (!K.no || no == null || no === '') return; const W = M.w, S = 296, c = tmp('n'), q = K.no; G.paintNum(c, S, K.u, no, ''); const h0 = Math.round(c.height * .2), D = { w: Math.round(S * .3714), h: h0 }; D.d = ctx(c).getImageData(0, c.height - h0, D.w, h0).data;
    for (let n = 0; n < q.length; n += 6) { const i = q[n]; a0 = q[n + 3]; a1 = q[n + 4]; a2 = q[n + 5]; if (!over(D, q[n + 1], q[n + 2], 1)) continue; shade(i, 0); const j = ((i / W | 0) * K.w + i % W - K.x - M.ox) * 4; A[j] = o0; A[j + 1] = o1; A[j + 2] = o2; }
  };
  /* 맨팔: 선수의 살색(긴 소매를 받쳐 입은 팔은 그 색)으로 따로 칠해 소매 뒤에 놓는다. 화소의 자리와 빛은 모두에게 같다 */
  const limbs = m => {
    if (m.ar) return m.ar; const N = m.w * m.h, al = new Uint8Array(N), sd = new Uint8Array(N), s = m.ed; for (let i = 0; i < N; i++) if (arm(m.lab[i])) { al[i] = 255; sd[i] = m.lab[i] & 127; }
    for (let k = 0, i = 0; k < s.length;) { while (s[k] === 255) { i += 255; k++; } i += s[k]; const w1 = s[k + 1], w2 = s[k + 2], l2 = s[k + 3]; k += l2 ? 8 : 4; if (arm(m.lab[i])) al[i] = !l2 ? w1 : arm(l2) ? Math.min(255, w1 + w2) : Math.min(255, w1 * 255 / (256 - w2)); else if (l2 && arm(l2)) { al[i] = Math.min(255, w2 * 255 / (256 - w1)); sd[i] = l2 & 127; } }
    let n = 0, y0 = m.h, y1 = 0; for (let i = 0; i < N; i++) if (al[i]) { n++; const y = i / m.w | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } const at = new Int32Array(n); n = 0; for (let i = 0; i < N; i++) if (al[i]) at[n++] = i;
    /* sm: 살결을 지운 고른 빛(소매를 받쳐 입은 팔에 쓴다) */ let sm = new Float32Array(N); for (const i of at) sm[i] = (m.sh[i * 3 + 1] ** 2 + m.sh[i * 3 + 2] ** 2) * m.kD / 2; for (const st of [1, m.w, 1, m.w]) { const o = new Float32Array(N); for (const i of at) { let t = 0, c = 0; for (let k = -5; k <= 5; k++) { const j = i + k * st; if (j >= 0 && j < N && sd[j] === sd[i]) { t += sm[j]; c++; } } o[i] = t / c; } sm = o; }
    return m.ar = { at, al, sd, sm, y0, y1 };
  };
  const bare = (L, tn, Y1, under) => {
    const m = M, R = limbs(m), y1 = Math.min(Y1, R.y1 + 1); if (!R.at.length || y1 <= R.y0) return null; const W = m.w, I = new ImageData(W, y1 - R.y0), d = I.data, o = R.y0 * W, sk = tn.map((x, c) => LI[Math.round(x * 255)] * (L.tone ? L.tone[c] : 1)), gy = sk[0] * .3 + sk[1] * .6 + sk[2] * .1, cl = L.slv && under ? srgb(under) : null /* 3D 와 같이 소매는 구단의 언더셔츠 색 */, A = m.A, q = m.ti.a || m.ti.k; for (let c = 0; c < 3; c++) sk[c] = gy + (sk[c] - gy) * .9;
    for (const i of R.at) { if (i >= y1 * W) break; const on = cl && (L.slv === 1 || L.slv === (R.sd[i] === 3 ? 2 : 3)), p = (i - o) * 4, j = i * 3; d[p + 3] = R.al[i]; if (on) { const D = R.sm[i] * 1.35, S = m.sh[j] * m.sh[j] * m.kS * .4; tone(cl[0] * D + S, cl[1] * D + S, cl[2] * D + S); d[p] = o0; d[p + 1] = o1; d[p + 2] = o2; continue; } const c = sk, S = m.sh[j] * m.sh[j] * m.kS, d1 = m.sh[j + 1] * m.sh[j + 1] * m.kD, d2 = m.sh[j + 2] * m.sh[j + 2] * m.kD, Y = c[0] * .2126 + c[1] * .7152 + c[2] * .0722, t = Math.min(1, Math.max(0, (Y - A[0]) / (A[1] - A[0]))), D = d1 + (d2 - d1) * t; for (let k = 0; k < 3; k++) d[p + k] = en(c[k] * D * (q[1][k] + (q[2][k] - q[1][k]) * t) + S * q[0][k]); }
    return { I, x: -m.ox, y: R.y0 };
  };
  /* 얼굴 그림에 선수의 살색을 입히고, 얼굴형(L.face)만큼 옮긴다. g4-head.js 의 morph 를 정면에서 본 윤곽만 따라 한다: 턱 너비 f[0], 볼살 f[6], 얼굴 길이 f[7]. 모자에 가린 이마와 옷깃 언저리의 목은 그대로 둔다 */
  const face = (H, h, L) => {
    const w = H.width, hh = H.height, I = new ImageData(w + 16, hh), s = H.data, d = I.data, t = L.tone || [1, 1, 1], f = L.face || [0, 0, 0, 0, 0, 0, 0, 0], fc = Math.max(0, f[6]), T = t.map(k => { const a = new Uint8Array(256); for (let i = 0; i < 256; i++) a[i] = en(k > 1 ? 1 - (1 - LI[i]) ** k : LI[i] * k); return a; });
    const [[ax, ay], [bx, by]] = M.fp, m = .15 / (by - ay), e = (y, c, r) => Math.exp(-(((y - c) / r) ** 2)), wide = y => (.0056 * f[0] * e(y, 1.612, .031) + .0044 * f[6] * e(y, 1.625, .035)) / .066 + .055 * fc * sm(1.50, 1.545, y) * (1 - sm(1.575, 1.615, y)), low = y => y < 1.66 ? (1.66 - y) * .055 * f[7] * sm(1.52, 1.57, y) : 0;
    for (let Y = 0; Y < hh; Y++) {
      const yo = 1.70 - (Y + h[1] - ay) * m; let ys = yo; for (let k = 0; k < 3; k++) ys = yo + low(ys); const sy = Math.min(hh - 1, Math.max(0, ay + (1.70 - ys) / m - h[1])), y0 = sy | 0, y1 = Math.min(hh - 1, y0 + 1), q = sy - y0, k = 1 / (1 + wide(ys)), cx = ax + (bx - ax) * (Y + h[1] - ay) / (by - ay) - h[0];
      for (let X = 0; X < w + 16; X++) {
        const sx = cx + (X - 8 - cx) * k; if (sx <= -1 || sx >= w) continue; const x0 = Math.floor(sx), p = sx - x0; let A = 0, r = 0, gg = 0, b = 0;
        for (let n = 0; n < 4; n++) { const xx = x0 + (n & 1), yy = n > 1 ? y1 : y0; if (xx < 0 || xx >= w) continue; const j = (yy * w + xx) * 4, a = s[j + 3] * (n & 1 ? p : 1 - p) * (n > 1 ? q : 1 - q); A += a; r += s[j] * a; gg += s[j + 1] * a; b += s[j + 2] * a; }
        if (A < 1) continue; const j = (Y * (w + 16) + X) * 4; d[j] = T[0][r / A + .5 | 0]; d[j + 1] = T[1][gg / A + .5 | 0]; d[j + 2] = T[2][b / A + .5 | 0]; d[j + 3] = A;
      }
    }
    return I;
  };
  /* 목걸이와 안경: 회색으로 그려 둔 것에 색을 입힌다 */
  const EX = {}, extra = async (k, col, base) => { if (!M.ex || !M.ex[k]) return null; const o = B.get('p-b'), I = EX[k] || (EX[k] = await pixels(o['x' + k])), q = G.rgb(col), J = new ImageData(new Uint8ClampedArray(I.data), I.width, I.height), d = J.data; for (let i = 0; i < d.length; i += 4) for (let n = 0; n < 3; n++) d[i + n] = d[i + n] * q[n] / base[n]; return { I: J, x: M.ex[k][0], y: M.ex[k][1] }; };
  const wide = (I, d) => { const w = I.width + d * 2, o = new ImageData(w, I.height); if (!d) o.data.set(I.data); else for (let y = 0; y < I.height; y++) o.data.set(I.data.subarray(y * I.width * 4, (y + 1) * I.width * 4), (y * w + d) * 4); return o; };
  /* 몸집: 가슴 아래를 옆으로만 늘이고 줄인다. 목둘레와 모자는 그대로. (x, y) 는 그림 왼쪽 위의 자리 */
  const girth = (I, x, y, kx) => {
    const A = I.data, w = I.width, [[ax, ay], [, by]] = M.fp, m = (by - ay) / .15, y0 = ay + (1.70 - 1.505) * m, y1 = ay + (1.70 - 1.40) * m, cx = ax - x, row = new Uint8ClampedArray(w * 4);
    for (let Y = Math.max(0, Math.ceil(y0 - y)); Y < I.height; Y++) {
      const k = 1 / (1 + (kx - 1) * sm(y0, y1, Y + y)), o = Y * w * 4;
      for (let X = 0, j = 0; X < w; X++, j += 4) { const s = cx + (X + .5 - cx) * k - .5, a = Math.floor(s), q = s - a, i = o + a * 4, p = a < 0 || a >= w ? 0 : A[i + 3] * (1 - q), r = a < -1 || a >= w - 1 ? 0 : A[i + 7] * q, t = p + r; if (t < 1) { row[j + 3] = 0; continue; } for (let c = 0; c < 3; c++) row[j + c] = ((p ? A[i + c] * p : 0) + (r ? A[i + 4 + c] * r : 0)) / t; row[j + 3] = t; }
      A.set(row, o);
    }
  };

  /* ---------- 글꼴: 가슴과 모자의 작은 글자. 조금만 기다리고, 늦게 오면 옷을 다시 칠한다 ---------- */
  let fw = null; const fonts = () => fw || (fw = !(document.fonts && document.fonts.load) ? Promise.resolve() : Promise.race([Promise.all([['700 20px "Pretendard Variable"', 'KIA'], ['20px "Black Han Sans"', '든든보험'], ['20px Graduate', 'KBO']].map(([f, t]) => document.fonts.load(f, t).catch(() => 0))), new Promise(r => setTimeout(r, 900))]).then(() => { if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { for (const k in kits) kits[k].clear(); }); }));

  /* ---------- 한 장 그리기. 돌려주는 그림의 크기는 3D 초상(shot)과 같다 ---------- */
  /* el: 그려 넣을 그림칸. 카드 뒤에 허리까지만 크게 비치는 칸(vsx-f)에서는 3D 전신과 같은 크기로, 나머지에서는 허벅지까지 크게 그린다 */
  let run = 0; P.draw = async (...a) => { run++; try { return await one(...a); } finally { run--; } };
  const one = async (p, k, team, home, el) => {
    const kd = F.KIND[k], full = k === 'f'; await Promise.all([base(), fonts()]); const m = M || await base(); if (!m.kS) { m.kS = m.ms / 65025; m.kD = m.md / 65025; EXP = m.exp || EXP; }
    const L = G.look(Object.assign({}, p, { team, role: 'fld' })), id = pick(L.head, p), alt = id + ':' + P.sig(L), sep = m.alt && m.alt[alt] != null ? 'p-' + m.alt[alt] : '' /* 따로 그린 그림이 든 파일 */, H0 = await head(sep ? alt : id), come = () => sep && !heads.get(alt) && B.has(sep) && B.get(sep)[alt], H = come() ? await head(alt) : H0, K = layer(team, home, k), h = H.at, c = canvas(kd.w, kd.h), g = c.getContext('2d'); last = Date.now(); g.imageSmoothingQuality = 'high';
    /* 상반신 화면의 화소 → 이 그림의 화소. 키만큼은 머리를 붙박이로 늘이고 줄인다 */
    const hero = full && m.ff && el && el.classList.contains('vsx-f'), q = hero ? 1 : 1.22 /* 3D 전신보다 조금만 크게: 머리 자리는 같다 */, s = full ? q * m.ff[0] * kd.w : k === 'h' ? kd.w / m.hb[2] : kd.w / (m.w - 2 * m.ox), z = 1 + m.zk * ((L.h || 1) - 1), dx = full ? m.ff[1] * kd.w + s * (1 / q - 1) * (m.hb[0] + m.hb[2] / 2) : k === 'h' ? -s * m.hb[0] : 0, dy = full ? m.ff[2] * kd.h + s * (1 / q - 1) * m.hb[1] : k === 'h' ? -s * m.hb[1] : 0; g.setTransform(s * z, 0, 0, s * z, s * m.pv[0] * (1 - z) + dx, s * m.pv[1] * (1 - z) + dy);
    /* 옷 위에 번호를 얹고, 몸집만큼 옆으로 늘인다 */
    const kx = Math.min(1.2, Math.max(.85, 1 + ((L.fat || 0) - m.fat) * m.kf)), fit = k !== 'h' && Math.abs(kx - 1) > .012, pad = fit && kx > 1 ? Math.ceil(m.w * (kx - 1) * .5) + 2 : 0 /* 옆으로 늘어날 자리. 없으면 소매와 팔이 곧게 잘린다 */, arms = k === 'h' ? null : bare(L, h.slice(2, 5), K.Y1, K.u.u); let front = new ImageData(new Uint8ClampedArray(K.front), K.w, K.Y1), back = K.back; if (k !== 'h') number(K, p.no, front.data); if (fit) { front = wide(front, pad); girth(front, K.x - pad, 0, kx); if (back) { back = wide(back, pad); girth(back, K.bx - pad, K.by, kx); } if (arms) { arms.I = wide(arms.I, pad); arms.x -= pad; girth(arms.I, arms.x, arms.y, kx); } }
    const gl = G.gearLook({ n: G.backN({ id: p.id, n: p.n, no: p.no, team }), no: p.no, team, home, look: L }, {}) /* 3D 선수(G.Man)에게 주는 것과 같은 값이어야 목걸이·안경테가 같게 뽑힌다 */, cord = gl.chain && !/^#(d9b44a|c9ccd2)$/.test(gl.chain), lay = (I, x, y) => { if (I) g.drawImage(paper(I), x, y); }, own = gl.gls === 'c' && await extra('g', gl.frm || '#17181b', [138, 138, 138]), neck = gl.chain && await extra(cord ? 'c' : 'm', gl.chain, cord ? [138, 138, 138] : [201, 204, 210]);
    lay(back, K.bx - pad, K.by); if (arms) lay(arms.I, arms.x, arms.y); lay(face(H.px, h, L), h[0] - 8, h[1]); if (own) lay(own.I, own.x, own.y); lay(front, K.x - pad, 0); if (neck) lay(neck.I, neck.x, neck.y);
    /* 몸 전체 자리에는 허리까지의 그림: 아래는 부드럽게 사라진다 */
    if (full) { const y = s * (m.pv[1] * (1 - z) + m.h * z) + dy; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, y - kd.h * (hero ? .10 : .16), 0, y - 2); q.addColorStop(0, '#000'); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.fillRect(0, 0, kd.w, kd.h); }
    /* 기다리던 그림이 늦었으면 적어 두고, 그리는 사이에 왔으면 그것으로 다시 그린다 */
    if (sep && H === heads.get(id)) { if (come()) return one(p, k, team, home, el); (plain[sep] = plain[sep] || new Set()).add(p.id); }
    return c;
  };
  /* 3D 가 되살아나 더는 쓰지 않으면 풀어 둔 자료를 비운다 */
  P.free = () => { M = null; heads.clear(); for (const k in kits) kits[k].clear(); for (const k in EX) delete EX[k]; for (const k in TMP) drop(TMP[k]); };
  P.meta = () => M; P.idle = () => last && !run /* 아직 받고 있는 그림이 있으면 비우지 않는다 */ ? Date.now() - last : 0; P.size = () => M ? Object.keys(M.heads).length : 0;
})(typeof window !== 'undefined' ? window : globalThis);

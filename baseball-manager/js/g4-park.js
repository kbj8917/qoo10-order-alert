/* 3D 야구장: 잔디·흙 바닥, 담장, 계단식 관중석과 관중, 그물, 더그아웃, 조명탑, 전광판, 하늘과 도시.
   경기 좌표 (x 1루 쪽, y 외야 쪽, z 높이) → 3D (x, z, -y) */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3, G4 = FC.G4;
  if (!T || !G3) return;
  const { clamp, lerp } = FC, RT = Math.SQRT1_2, { mix, dk, lt, lum } = G3;
  const NF = '"Graduate",Georgia,serif', KF = '"Black Han Sans","Pretendard",sans-serif', BF = '"Pretendard Variable","Pretendard",system-ui,sans-serif';

  /* ---------- 구장별 모양 ----------
     seat 의자색 up 내야 상단 높이 배수 of 외야석(deck 단층, two 2층, berm 잔디 언덕, low 낮음, bowl 대형) roof 지붕 bg 배경 pat 잔디 무늬 bd 전광판 [각도, 폭, 높이] hs 홈 응원석(1 1루, -1 3루) */
  const PK = G3.PK = {
    GWJ: { seat: '#B4232F', up: 1, of: 'berm', roof: .8, bg: 'mt', pat: 1, bd: [-14, 34, 13], hs: -1 },
    DGU: { seat: '#2F6FB5', up: 1.05, of: 'deck', roof: .9, bg: 'mt2', pat: 2, bd: [0, 38, 14], hs: -1, oct: 1 },
    JAM: { seat: '#3E6A94', up: 1.35, of: 'bowl', roof: 0, bg: 'city', pat: 0, bd: [0, 40, 15], hs: 1 },
    SUW: { seat: '#8C1D28', up: 1.12, of: 'two', roof: .7, bg: 'apt', pat: 3, bd: [12, 32, 13, 20.5], hs: 1 },
    INC: { seat: '#A8322F', up: 1.2, of: 'berm', roof: .85, bg: 'apt', pat: 2, bd: [0, 52, 16], hs: 1 },
    BUS: { seat: '#C4632E', up: 1.18, of: 'deck', roof: 0, bg: 'mt', pat: 0, bd: [0, 36, 14], hs: 1 },
    CHW: { seat: '#27476B', up: .9, of: 'low', roof: 1, bg: 'mt2', pat: 1, bd: [-10, 36, 14], hs: 1 },
    DAJ: { seat: '#C9561C', up: 1, of: 'two', roof: .9, bg: 'mt', pat: 3, bd: [-16, 36, 14, 20.5], hs: 1 },
    GOC: { seat: '#5A2438', up: 1.1, of: 'deck', roof: 0, bg: 'dome', pat: 0, bd: [0, 34, 11], hs: 1 }
  };
  const park3 = id => PK[id] || PK.GWJ;

  /* ---------- 시간대 ----------
     si 해·조명 세기, hi 하늘빛, ri 뒤쪽 보조광, env 반사, cr 관중 밝기, st 시설 밝기, led 전광 밝기, lamp 조명 밝기, bl 번짐, gr [채도, 대비, 들림, 테두리] */
  const ENV = G3.ENV = {
    day: { top: '#2F78C8', hor: '#BFDDF0', gnd: '#7F9266', sun: '#FFF8ED', ss: .020, si: 7.6, sd: [46, 70, 38], hs: '#CFE4FF', hg: '#8E9A62', hi: 2.0, ri: .30, rc: '#CFE0FF', env: 1, ex: 1.0, fog: '#C9DDEB', cr: 1.05, st: .3, led: .95, lamp: .5, clouds: 1, win: 0, bl: .05, gr: [1, 1, .0008, .05], ch: .10, ti: '#FFFFFF' },
    dusk: { top: '#26406F', hor: '#F2A168', gnd: '#5E5E4C', sun: '#FFEEDA', ss: .055, si: 2.15, sd: [-62, 60, 26], hs: '#A9BCE6', hg: '#75784F', hi: 1.3, ri: .95, rd: [105, 80, -57], rc: '#FFEFDC', env: .73, gt: 4.6, ex: 1.0, fog: '#B98F7E', cr: .46, st: .5, led: 1.3, lamp: 9, clouds: .9, win: .6, bl: .06, gr: [.96, 1, .0010, .07], ch: .19, ti: '#FFFDFA' },
    night: { top: '#04070F', hor: '#1B2A47', gnd: '#141B19', sun: '#F5F8FF', ss: .055, si: 2.25, sd: [-62, 60, 26], hs: '#E2E5F2', hg: '#6D7F4A', hi: .45, ri: 1.0, rd: [105, 80, -57], rc: '#F1F4FF', env: .73, gt: 4.55, ex: 1.0, fog: '#17233B', cr: .28, st: .34, led: 1.15, lamp: 15, clouds: 0, win: 1, bl: .06, gr: [.96, 1, .0010, .07], ch: .20, ti: '#FBFCFF' },
    dome: { top: '#2B3038', hor: '#474E57', gnd: '#2B3038', sun: '#FFFFFF', ss: .07, si: 2.2, sd: [-52, 54, 26], hs: '#E3EAF4', hg: '#73804E', hi: .6, ri: 1.0, rd: [56, 54, -40], rc: '#F4F7FF', env: .73, gt: 4.55, ex: 1.0, fog: '#343A43', cr: .30, st: .34, led: 1.2, lamp: 8, clouds: 0, win: 0, bl: .05, gr: [.96, 1, .0010, .06], ch: .20, ti: '#FFFFFF' }
  };

  /* 구장 시설은 사방의 조명탑과 하늘빛을 받는다. 해를 등진 면이 새까맣게 되지 않게 바탕 밝기를 더한다 */
  const FILL = { day: .10, dusk: .20, night: .17, dome: .15 };
  const fillMat = G3.fillMat = (m, k) => { if (!m.isMeshLambertMaterial || m.userData.fk != null) return m; const u = { value: FILL[k] || .15 }; m.userData.fk = u; m.onBeforeCompile = s => { s.uniforms.uFill = u; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFill;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFill;'); }; m.customProgramCacheKey = () => 'g4fill'; return m; };

  /* ---------- 작은 메시 도구 ---------- */
  class MB {
    constructor() { this.p = []; this.u = []; this.c = []; this.i = []; }
    /* rows[행][열] = [x,y,z(높이)], uv(행,열), 색 */
    grid(rows, uv, col, flip) { const b = this.p.length / 3, R = rows.length, C = rows[0].length; for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const q = rows[i][j], w = uv(i, j), c = typeof col === 'function' ? col(i, j) : col || W1; this.p.push(q[0], q[2], -q[1]); this.u.push(w[0], w[1]); this.c.push(c[0], c[1], c[2]); } for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { const a = b + i * C + j, d = a + C; if (flip) this.i.push(a, a + 1, d, d, a + 1, d + 1); else this.i.push(a, d, a + 1, d, d + 1, a + 1); } return this; }
    box(x, y, z, w, d, h, col, ry = 0, uv) { const c = Math.cos(ry), s = Math.sin(ry), P = (a, b, e) => { const u = a * w / 2, v = b * d / 2; return [x + u * c - v * s, y + u * s + v * c, z + e * h]; }; const f = (a, b, cc, dd) => this.grid([[a, b], [cc, dd]], uv ? (i, j) => [j * uv[0], i * uv[1]] : (i, j) => [j, i], col); f(P(-1, -1, 0), P(1, -1, 0), P(-1, -1, 1), P(1, -1, 1)); f(P(1, 1, 0), P(-1, 1, 0), P(1, 1, 1), P(-1, 1, 1)); f(P(1, -1, 0), P(1, 1, 0), P(1, -1, 1), P(1, 1, 1)); f(P(-1, 1, 0), P(-1, -1, 0), P(-1, 1, 1), P(-1, -1, 1)); f(P(-1, -1, 1), P(1, -1, 1), P(-1, 1, 1), P(1, 1, 1)); return this; }
    geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
  }
  const W1 = [1, 1, 1], UV0 = () => [0, 0]; G3.MB = MB;
  const rgb = c => { const n = new T.Color(c); return [n.r, n.g, n.b]; };
  const tex = (cv, o = {}) => { const t = new T.CanvasTexture(cv); t.colorSpace = o.raw ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = o.rep ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.wrapT = o.repT ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = o.an || 4; if (o.no) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } return t; };
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

  /* 무늬 없는 잡음(타일) */
  let NZ = null; const noise = () => { if (NZ) return NZ; const n = 256, R = new FC.Rng(5), a = new Float32Array(n * n); for (const [k, w] of [[8, .30], [16, .25], [32, .2], [64, .15], [128, .10]]) { const g = Array.from({ length: k * k }, () => R.next()); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * k, v = y / n * k, i = Math.floor(u), j = Math.floor(v), s = t => t * t * (3 - 2 * t), fx = s(u - i), fy = s(v - j), q = (p, r) => g[(r % k) * k + p % k]; a[y * n + x] += w * lerp(lerp(q(i, j), q(i + 1, j), fx), lerp(q(i, j + 1), q(i + 1, j + 1), fx), fy); } } const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const v = clamp((a[i] - .5) * 1.9 + .5, 0, 1) * 255; d[i * 4] = v; d[i * 4 + 1] = R.next() * 255; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } NZ = new T.DataTexture(d, n, n, T.RGBAFormat); NZ.wrapS = NZ.wrapT = T.RepeatWrapping; NZ.minFilter = T.LinearMipmapLinearFilter; NZ.magFilter = T.LinearFilter; NZ.generateMipmaps = true; NZ.anisotropy = 4; NZ.needsUpdate = true; return NZ; };

  G3.loadPark = () => Promise.resolve(); /* 바닥(g4-ground.js)과 관중(g4-crowd.js)이 자기 자료를 여기에 덧붙인다. 다 오면 G3.parkOk */

  /* ---------- 경계선: 외야 담장 → 파울 지역 → 포수 뒤 ---------- */
  const fence = G3.fence = FC.fence;
  const FO = s => s < 24 ? lerp(16.2, 17.2, s / 24) : lerp(17.2, 7.2, clamp((s - 24) / 72, 0, 1)), RB = 16.2;
  const wallH = FC.wallH, lineL = (p, k) => k > 0 && p.r ? p.r : p.l;
  const loopOf = p => {
    const P = [], Lr = lineL(p, 1), Ll = p.l; for (let a = -45; a <= 45.01; a += 2.5) { const r = fence(p, a), q = a * Math.PI / 180; P.push({ x: Math.sin(q) * r, y: Math.cos(q) * r, z: 'o', a }); }
    const side = (s, k) => ({ x: k * (RT * s + RT * FO(s)), y: RT * s - RT * FO(s), z: 'f', k, s });
    P.push(side(Lr - 1, 1)); for (let s = Lr - 6; s > 2; s -= 4) P.push(side(s, 1)); for (let a = 135; a <= 225.01; a += 6) { const q = a * Math.PI / 180; P.push({ x: Math.sin(q) * RB, y: Math.cos(q) * RB, z: 'b' }); } const rt = []; for (let s = Ll - 6; s > 2; s -= 4) rt.push(side(s, -1)); P.push(...rt.reverse()); P.push(side(Ll - 1, -1));
    const n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); P[i].nx = -dy / l; P[i].ny = dx / l; }
    for (let k = 0; k < 3; k++) { const c = P.map(q => [q.nx, q.ny]); for (let i = 0; i < n; i++) { const a = c[(i + n - 1) % n], b = c[(i + 1) % n]; let x = c[i][0] * 2 + a[0] + b[0], y = c[i][1] * 2 + a[1] + b[1]; const l = Math.hypot(x, y); P[i].nx = x / l; P[i].ny = y / l; } }
    if (P[18].ny < 0) P.forEach(q => { q.nx *= -1; q.ny *= -1; }); let s = 0; P.forEach((q, i) => { if (i) s += Math.hypot(q.x - P[i - 1].x, q.y - P[i - 1].y); q.d = s; }); P.len = s + Math.hypot(P[0].x - P[n - 1].x, P[0].y - P[n - 1].y); return P;
  };
  const DG = [12.6, 30.6]; /* 더그아웃 구간(파울 라인을 따라 잰 거리) */

  /* ---------- 담장 광고(모두 지어낸 이름) ---------- */
  const ADS = [['한입치킨', '#F2B71B', '#3A1B05'], ['별빛은행', '#0E3E7A', '#FFFFFF'], ['솔숲생수', '#E9F6F2', '#0B6A54'], ['달려라 택배', '#E8501E', '#FFFFFF'], ['바른정형외과', '#FFFFFF', '#1D5FA8'], ['남도김치', '#B3202B', '#FFF3DC'], ['푸른바다 리조트', '#0C7CA8', '#FFFFFF'], ['든든보험', '#1E7A3C', '#FFFFFF'], ['고래전자', '#17181C', '#FFFFFF'], ['새벽우유', '#EAF1FA', '#1D3C8A'], ['백두타이어', '#20242A', '#F6D21F'], ['한아름마트', '#D9202E', '#FFFFFF']];
  /* 담장: 두툼한 매트를 이어 붙인 모양 */
  const wallTex = (p, len, col, seed, gaps, k, sk) => { const W = 4096, H = 160, [c, g] = cvs(W, H), R = new FC.Rng(seed), pad = k.wc || (lum(col) > .7 ? dk(col, .5) : dk(col, .22)); g.fillStyle = pad; g.fillRect(0, 0, W, H); const L = R.shuffle((k.ft ? G3.ADSE : ADS).slice()); let i = 0; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let x = k.ads === 0 ? W : 90; x < W - 330;) { const [t, b, f] = L[i++ % L.length], w = k.ft ? 150 + t.length * 24 : 190 + t.length * 26, hit = gaps.find(q => x < q + 70 && x + w > q - 70); if (hit != null) { x = hit + 78; continue; } if (sk && x < sk[1] && x + w > sk[0]) { x = sk[1] + 40; continue; } if (x + w > W - 60) break; g.fillStyle = b; g.fillRect(x, 26, w, 106); g.fillStyle = f; g.font = `74px ${KF}`; g.fillText(t, x + w / 2, 82, w - 24); x += w + R.i(70, 170) * (k.ads || 1); }
    if (k.wall) G3.WALLS[k.wall](g, W, H, R);
    const n = k.wall ? 1 : Math.round(len / 2.4), pw = W / n; for (let k = 0; k < n; k++) { const x = k * pw, q = g.createLinearGradient(x, 0, x + pw, 0); q.addColorStop(0, 'rgba(0,0,0,.34)'); q.addColorStop(.035, 'rgba(0,0,0,.10)'); q.addColorStop(.10, 'rgba(255,255,255,.055)'); q.addColorStop(.5, 'rgba(255,255,255,0)'); q.addColorStop(.92, 'rgba(0,0,0,.07)'); q.addColorStop(1, 'rgba(0,0,0,.30)'); g.fillStyle = q; g.fillRect(x, 0, pw, H); } const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(255,255,255,.12)'); v.addColorStop(.06, 'rgba(255,255,255,0)'); v.addColorStop(.72, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = v; g.fillRect(0, 0, W, H); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${R.p(.5) ? '20,14,8' : '255,255,255'},${R.f(.01, .05)})`; g.fillRect(R.f(0, W), R.f(0, H), R.f(2, 30), R.f(1, 5)); } return tex(c, { an: 8 }); };
  const numTex = n => { const [c, g] = cvs(256, 96); g.fillStyle = '#fff'; g.font = `72px ${NF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 52, 240); return tex(c); };
  /* ---------- 하늘과 배경 ---------- */
  const skyMat = E => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uTop: { value: new T.Color(E.top) }, uHor: { value: new T.Color(E.hor) }, uNz: { value: noise() }, uCl: { value: E.clouds }, uT: { value: 0 }, uSt: { value: E.k === 'night' ? 1 : 0 }, uSun: { value: new T.Vector3(...E.sd).normalize() }, uSC: { value: new T.Color(E.sun) } }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `
uniform vec3 uTop; uniform vec3 uHor; uniform sampler2D uNz; uniform float uCl; uniform float uT; uniform float uSt; uniform vec3 uSun; uniform vec3 uSC; varying vec3 vP;
float cl(vec2 q){ float t = uT * .0008; return texture2D(uNz, q * .055 + t).r * .52 + texture2D(uNz, q * .137 - t * 1.4).r * .28 + texture2D(uNz, q * .33 + t * 2.).r * .14 + texture2D(uNz, q * .81).r * .06; }
void main(){ vec3 d = normalize(vP), sn = normalize(uSun); float h = clamp(d.y, 0., 1.), s = max(dot(d, sn), 0.); vec3 c = mix(uHor, uTop, pow(h, .46)); c = mix(c, uHor * 1.12, exp(-h * 9.) * .5);
 if (uCl > 0.) { vec2 q = d.xz / (d.y + .13); float n = cl(q), n2 = cl(q + sn.xz * .35), k = smoothstep(.50, .70, n) * smoothstep(.015, .17, d.y) * uCl; float lit = clamp((n - n2) * 3.2 + .62, 0., 1.); vec3 cc = mix(mix(uTop, uHor, .55) * .72, vec3(1.02) * mix(uSC, vec3(1.), .5), lit); cc = mix(cc, uHor, .22); c = mix(c, cc, k * .90); }
 if (uSt < .5) c += uSC * (pow(s, 900.) * 14. + pow(s, 24.) * .16 + pow(s, 5.) * .06); else { float t = texture2D(uNz, d.xz / (d.y + .3) * 1.7).g; c += vec3(.8, .86, 1.) * smoothstep(.990, 1., t) * smoothstep(.16, .55, d.y) * .5; float n = cl(d.xz / (d.y + .2)); c += vec3(.030, .036, .050) * smoothstep(.45, .75, n) * (1. - h) * smoothstep(.02, .2, d.y); } gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  /* 산, 아파트, 도심: 원통에 두르는 그림 */
  const cityTex = (k, E, seed) => {
    const W = 4096, H = 512, [c, g] = cvs(W, H), R = new FC.Rng(seed), N = E.k === 'night', D = E.k === 'dusk', hz = E.fog;
    const ridge = (base, amp, a0, a1, f, rough = 1) => { const q = g.createLinearGradient(0, H - base - amp, 0, H); q.addColorStop(0, a0); q.addColorStop(1, a1); g.fillStyle = q; g.beginPath(); g.moveTo(0, H); const p = Array.from({ length: 6 }, () => R.f(0, 6.283)); for (let x = 0; x <= W; x += 4) { const t = x / W * Math.PI * 2; let y = 0, w = 0; for (let o = 0; o < 6; o++) { const am = Math.pow(.52, o) * (o > 2 ? rough : 1); y += am * (.5 + .5 * Math.sin(t * Math.round(f * Math.pow(2.1, o)) + p[o])); w += am; } g.lineTo(x, H - base - amp * y / w); } g.lineTo(W, H); g.closePath(); g.fill(); };
    const far = N ? ['#101a2e', '#1b2944'] : D ? ['#6E5F78', '#B08A86'] : ['#7F9FB8', '#A9C3D2'], mid = N ? ['#0b1322', '#14203a'] : D ? ['#4A4660', '#85696F'] : ['#5F8478', '#8DAA98'], ner = N ? ['#070d16', '#0d1626'] : D ? ['#2F3346', '#5A4B54'] : ['#3F6A44', '#6D8F68'];
    if (k === 'mt' || k === 'mt2') { ridge(110, k === 'mt' ? 190 : 120, ...far, 2, 1.2); ridge(66, k === 'mt' ? 130 : 96, ...mid, 3, 1.3); } else ridge(70, 66, ...far, 3, 1.1);
    const apt = (x, h, w, dim) => { const base = N ? R.pick(['#1a2436', '#1d283b', '#172133']) : D ? R.pick(['#8E7E84', '#857A86', '#7A7280']) : R.pick(['#D9DAD6', '#CDD3D6', '#DDD7CC', '#C2CDD4']), col = mix(base, hz, dim); const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, lt(col, N ? .03 : .10)); q.addColorStop(.7, col); q.addColorStop(.72, dk(col, .16)); q.addColorStop(1, dk(col, .22)); g.fillStyle = q; g.fillRect(x, H - h, w, h); const nx = Math.max(3, Math.round(w / 6)), ny = Math.max(6, Math.round(h / 6.4)), sx = w * .70 / nx, sy = (h - 5) / ny; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const on = R.p(N ? .34 : D ? .22 : 0); if (on) { g.fillStyle = R.pick(['#FFDFA0', '#FFF0CF', '#D9E8FF', '#FFD488']); g.globalAlpha = N ? R.f(.45, .95) : .7; } else { g.fillStyle = N ? '#0b111c' : D ? '#5f5868' : '#8ba1b2'; g.globalAlpha = N ? .7 : .55; } g.fillRect(x + 1.5 + i * sx, H - h + 4 + j * sy, sx * .68, sy * .52); } g.globalAlpha = 1; if (N && R.p(.35)) { g.fillStyle = '#FF4B3C'; g.fillRect(x + w * .4, H - h - 3, 2.4, 2.4); } };
    const dens = { apt: 1, city: 1, mt: .34, mt2: .46 }[k] || .5; for (const [dim, ht] of [[.5, 1.12], [.24, 1]]) for (let x = R.f(0, 40); x < W - 50;) { if (R.p(dens)) { const n = R.i(2, 7), h = (k === 'city' ? R.f(90, 230) : R.f(70, 150)) * ht; for (let i = 0; i < n && x < W - 40; i++) { const w = k === 'city' ? R.f(24, 58) : R.f(30, 46); apt(x, h * (k === 'city' ? R.f(.6, 1.2) : R.f(.94, 1.04)), w, dim); x += w + R.f(3, 14); } x += R.f(6, 60); } else x += R.f(60, 200); }
    ridge(24, 24, ...ner, 11, 1.6); for (let x = 0; x < W; x += R.f(3, 9)) { const r = R.f(4, 13); g.fillStyle = N ? R.pick(['#070d0c', '#0a120f', '#060a0a']) : D ? R.pick(['#2B3128', '#343A30', '#242B24']) : R.pick(['#3F6B36', '#4B7840', '#355D30', '#577F44']); g.beginPath(); g.arc(x, H - 24 - R.f(0, 20), r, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-atop'; const n = new T.Color(hz), s = [n.r, n.g, n.b].map(v => Math.round(Math.pow(v, .4545) * 255)).join(','), v = g.createLinearGradient(0, H * .3, 0, H); v.addColorStop(0, `rgba(${s},.30)`); v.addColorStop(1, `rgba(${s},${N ? .26 : .22})`); g.fillStyle = v; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; return tex(c, { rep: 1, an: 4 });
  };
  const glowTex = () => { const [c, g] = cvs(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 24; i++) { const q = i / 24, v = Math.exp(-q * 5.2) * Math.pow(1 - q, 1.6); r.addColorStop(q, `rgba(${Math.round(255 - 18 * q)},${Math.round(253 - 11 * q)},${Math.round(244 + 11 * q)},${v.toFixed(4)})`); } g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c); };
  const latTex = () => { const [c, g] = cvs(64, 128); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(2, -10, 60, 150); g.lineWidth = 5; g.beginPath(); g.moveTo(2, 0); g.lineTo(62, 64); g.lineTo(2, 128); g.moveTo(62, 0); g.lineTo(2, 64); g.lineTo(62, 128); g.moveTo(0, 64); g.lineTo(64, 64); g.moveTo(0, 1); g.lineTo(64, 1); g.stroke(); return tex(c, { rep: 1, repT: 1 }); };
  const netTex = () => { const [c, g] = cvs(64, 64); g.strokeStyle = '#fff'; g.lineWidth = 3.2; g.beginPath(); for (const v of [0, 32, 64]) { g.moveTo(v, 0); g.lineTo(v, 64); g.moveTo(0, v); g.lineTo(64, v); } g.stroke(); const t = tex(c, { rep: 1, repT: 1, an: 8 }); return t; };

  /* ================= 구장 ================= */
  class Park {
    /* o: {park(FC.PARKS 항목), home, away, time:'day|dusk|night', crowd 0~1, q 품질 0~2} */
    constructor(o) {
      const p = this.p = o.park, k = this.k = park3(p.id), ek = p.dome ? 'dome' : o.time || 'night', E = this.E = Object.assign({ k: ek }, ENV[ek]); this.o = o; this.q = o.q == null ? 2 : o.q; this.g = new T.Group(); this.home = FC.TEAMS[o.home] || FC.TEAMS.HT; this.away = FC.TEAMS[o.away] || FC.TEAMS.SS; E.home = this.home.c; this.cheer = [0, 0]; this.ct = [0, 0]; this.t = 0; this.tx = []; this.box = [];
      const L = this.L = loopOf(p); this.seed = FC.hash(p.id); this.ground(); this.walls(L); this.stands(L); this.sky(); if (p.dome) this.dome(L); else this.lights(); this.board3(); this.flags && this.flags(); this.props(); this.crowd3(L);
    }
    add(geo, mat, o = {}) { if (mat !== this.gm) fillMat(mat, this.E.k); const m = new T.Mesh(geo, mat); m.receiveShadow = !!o.rs; m.castShadow = false; m.matrixAutoUpdate = false; if (o.ro != null) m.renderOrder = o.ro; m.updateMatrix(); this.g.add(m); return m; }
    dispose() { this.g.traverse(m => { if (m.isMesh || m.isSprite || m.isPoints) { if (m.geometry && !m.isSprite) m.geometry.dispose(); for (const x of [].concat(m.material)) x.dispose(); } }); this.tx.forEach(t => t.dispose()); if (this.g.parent) this.g.parent.remove(this.g); }
    keep(t) { this.tx.push(t); return t; }
    /* 이 경기의 씨앗: 관중 자리, 땅의 닳은 자국, 하늘이 경기마다 다르게 */
    gsd() { if (this.gs == null) { const k = [this.p.id, this.o.home, this.o.away].join(), m = G3.gsm; this.gsr = !!m && m.k === k; /* 경기 도중 저녁이 밤으로 바뀌어 다시 지은 구장은 같은 사람들이 그대로 앉아 있다 */ this.gs = this.o.seed != null ? this.o.seed : G3.gseed != null ? G3.gseed : this.gsr ? m.s : Math.random() * 1e9 | 0; G3.gsm = { k, s: this.gs }; } return this.gs; }

    /* 바닥은 g4-ground.js 가 그린다. 이것은 자료를 읽을 수 없는 곳에서 쓰는 단색 바닥 */
    ground() { const g = new T.PlaneGeometry(330, 330); g.rotateX(-Math.PI / 2); g.translate(0, 0, -50); this.add(g, this.gm = new T.MeshLambertMaterial({ color: '#4E7330' }), { rs: 1 }); }
    /* 스카이박스: 불 켜진 방의 천장등과 벽, 텔레비전, 유리 너머로 어둑하게 보이는 사람들 */
    /* 유리 관람실 안의 손님 한 명: 뒤에서 빛을 받아 어둡게 보인다. d 가 클수록 방 안쪽 */
    guest(g, R, u, y, s, d) {
      const f = R.p(.42), w = (f ? 9 : 11) * s, t = R.f(-1.5, 1.5) * s, hr = R.pick(['#0d0a09', '#15100d', '#20160f', '#33271f']), sk = R.pick(['#5E4030', '#6B4937', '#4E3427', '#755340']), cl = R.pick(['#1B1D22', '#222B38', '#2E2724', '#4A463F', '#17181B', '#36404C', '#3B2226']), el = (c, x, q, a, b) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, q, a, b, 0, 0, 7); g.fill(); }, b = g.createLinearGradient(0, y + 6, 0, 122); s *= 1 - d * .1; b.addColorStop(0, cl); b.addColorStop(.75, '#0c0b0d'); g.globalAlpha = 1 - d * .4;
      if (f) el(hr, u, y + 6 * s, 5.4 * s, 8 * s); g.fillStyle = b; g.beginPath(); g.moveTo(u - w * .84, 124); g.lineTo(u - w, y + 24 * s); g.bezierCurveTo(u - w * 1.03, y + 12 * s, u - w * .74, y + 10.6 * s, u - 3 * s, y + 8 * s); g.lineTo(u + 3 * s, y + 8 * s); g.bezierCurveTo(u + w * .74, y + 10.6 * s, u + w * 1.03, y + 12 * s, u + w, y + 24 * s); g.lineTo(u + w * .84, 124); g.fill();
      g.strokeStyle = 'rgba(255,220,168,.26)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(u - w * .95, y + 15 * s); g.bezierCurveTo(u - w * .9, y + 11.4 * s, u - w * .6, y + 10.8 * s, u - 3.4 * s, y + 8.8 * s); g.moveTo(u + 3.4 * s, y + 8.8 * s); g.bezierCurveTo(u + w * .6, y + 10.8 * s, u + w * .9, y + 11.4 * s, u + w * .95, y + 15 * s); g.stroke();
      el(hr, u, y - .5 * s, 4.7 * s, 6.1 * s); g.fillStyle = sk; g.fillRect(u - 1.8 * s, y + 3 * s, 3.6 * s, 6 * s); el(sk, u + t, y + 1.4 * s, 3.2 * s, 4.4 * s);
      if (R.p(.4)) { const k = R.p(.5) ? 1 : -1, hx = u + k * 4.5 * s, hy = y + 21 * s; g.strokeStyle = cl; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(u + k * w * .82, y + 30 * s); g.lineTo(hx, hy); g.stroke(); el(sk, hx, hy, 1.9 * s, 1.9 * s); g.fillStyle = 'rgba(255,226,160,.8)'; g.fillRect(hx - 1.3 * s, hy - 6 * s, 2.6 * s, 5 * s); } g.globalAlpha = 1;
    }
    suite(P, r, z0, z1) {
      const { E } = this, [c, g] = cvs(2048, 128), R = new FC.Rng(4), lit = E.k !== 'day'; g.fillStyle = lit ? '#0b0e12' : '#2C3D4A'; g.fillRect(0, 0, 2048, 128);
      for (let i = 0; i < 16; i++) {
        const x = i * 128 + 5, w = 118, on = lit && R.p(.76), q = g.createLinearGradient(0, 6, 0, 122), a = on ? R.pick([['#C2935C', '#87613B', '#33241A'], ['#B89C78', '#7A644B', '#2E2620'], ['#A79C89', '#6B6458', '#292826']]) : lit ? ['#171e26', '#121820', '#0d1217'] : ['#6E93AB', '#53758A', '#3A5566']; a.forEach((h, j) => q.addColorStop(j * .5, h)); g.fillStyle = q; g.fillRect(x, 6, w, 116);
        if (on) {
          for (let j = 0; j < 3; j++) { const u = x + 20 + j * 39, e = g.createRadialGradient(u, 9, 0, u, 9, 17); e.addColorStop(0, 'rgba(255,242,212,.95)'); e.addColorStop(.22, 'rgba(255,228,176,.40)'); e.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = e; g.fillRect(u - 17, 6, 34, 20); }
          if (R.p(.55)) { const u = x + R.f(10, 80); g.fillStyle = '#0e1418'; g.fillRect(u - 1, 27, 28, 17); g.fillStyle = R.pick(['#3E6B3C', '#2F5A78', '#6B5A3A']); g.fillRect(u + .5, 28.5, 25, 14); }
          for (let n = R.i(2, 5), j = 0; j < n; j++) this.guest(g, R, x + 15 + (w - 30) * (j + R.f(.15, .85)) / n, R.f(50, 64) + (R.p(.3) ? 13 : 0), R.f(.94, 1.1), j % 2 ? 0 : R.f(0, 1));
        }
        g.fillStyle = 'rgba(255,255,255,.045)'; g.beginPath(); g.moveTo(x, 122); g.lineTo(x + w * .5, 6); g.lineTo(x + w * .68, 6); g.lineTo(x + w * .18, 122); g.fill();
      }
      const t = this.keep(tex(c, { rep: 1 })), b = new MB(); b.grid([P.map(q => [q.x + q.nx * r, q.y + q.ny * r, z0]), P.map(q => [q.x + q.nx * r, q.y + q.ny * r, z1])], (i, j) => [P[j].d / 36, i], W1, true); this.add(b.geo(), new T.MeshBasicMaterial({ map: t, color: new T.Color(1, 1, 1).multiplyScalar(lit ? .85 : .7) }));
    }
    /* 전광 띠: 글자가 흐른다 */
    ribbon(P, r, z0, z1) { if (!this.rb) { const [c, g] = cvs(2048, 48); this.rbc = c; this.rbg = g; this.rb = this.keep(tex(c, { rep: 1, no: 1 })); this.rbm = new T.MeshBasicMaterial({ map: this.rb }); this.rbm.color.setScalar(this.E.led * .8); this.ribText(); } const b = new MB(); b.grid([P.map(q => [q.x + q.nx * r, q.y + q.ny * r, z0]), P.map(q => [q.x + q.nx * r, q.y + q.ny * r, z1])], (i, j) => [P[j].d / 52, i], W1, true); this.add(b.geo(), this.rbm); }
    ribText(txt, c1, c2) { const g = this.rbg, T0 = this.home, bg = c1 || T0.c, fg = c2 || '#FFFFFF'; g.fillStyle = dk(bg, .25); g.fillRect(0, 0, 2048, 48); g.font = `34px ${KF}`; g.textBaseline = 'middle'; g.textAlign = 'left'; const L = txt ? [txt] : this.k.ft ? [T0.full, G3.ADSE[0][0], this.p.n, G3.ADSE[3][0], T0.nick, G3.ADSE[5][0]] : [T0.full, '한입치킨', `${this.p.n}`, '별빛은행', '오늘도 힘내라 ' + T0.n, '솔숲생수']; let x = 20, i = 0; while (x < 2000) { const s = L[i++ % L.length], w = g.measureText(s).width; if (x + w > 2040) break; g.fillStyle = i % 2 ? fg : '#F6D860'; g.fillText(s, x, 26); x += w + 70; } g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 48; y += 4) g.fillRect(0, y, 2048, 1); this.rb.needsUpdate = true; }

    sky() { const { E, k, p } = this; if (p.dome) return; { const g = new T.CircleGeometry(700, 48); g.rotateX(-Math.PI / 2); g.translate(0, -.35, 0); const m = new T.MeshLambertMaterial({ color: E.gnd }); this.add(g, m, { ro: -8 }).frustumCulled = false; } const s = this.skm = skyMat(E), g = new T.SphereGeometry(1500, 32, 18); const m = this.add(g, s, { ro: -10 }); m.frustumCulled = false; const t = this.keep(this.bgTex ? this.bgTex() : cityTex(k.bg, E, this.seed)), b = new MB(), n = 72, R = 640, H = 205, P = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; P.push([Math.sin(a) * R, Math.cos(a) * R + 60]); } b.grid([P.map(q => [q[0], q[1], -10]), P.map(q => [q[0], q[1], H])], (i, j) => [j / n * 1, i], W1); const mt = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false }); mt.color.setScalar(E.k === 'day' ? .92 : E.k === 'dusk' ? .8 : 1.05); const c = this.add(b.geo(), mt, { ro: -9 }); c.frustumCulled = false; }
    dome() { const { E } = this, b = new MB(), n = 64, rows = []; const cy = 48; for (let i = 0; i <= 10; i++) { const t = i / 10, r = 158 * Math.cos(t * 1.5), z = 24 + 46 * Math.sin(t * 1.55), row = []; for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2; row.push([Math.sin(a) * r, cy + Math.cos(a) * r * .96, z]); } rows.push(row); } b.grid(rows, (i, j) => [j / n * 32, i / 10 * 10], i => { const v = lerp(.30, .50, i / 10) * (this.o.time === 'day' ? 1.75 : 1); return [v, v * 1.02, v * 1.06]; }); const [c, g] = cvs(128, 128); g.fillStyle = this.k.dm || '#AEB5BD'; g.fillRect(0, 0, 128, 128); g.strokeStyle = dk(this.k.dm || '#AEB5BD', .28); g.lineWidth = 7; g.strokeRect(0, 0, 128, 128); g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 128); g.moveTo(128, 0); g.lineTo(0, 128); g.lineWidth = 3; g.stroke(); const t = this.keep(tex(c, { rep: 1, repT: 1 })); this.add(b.geo(), new T.MeshBasicMaterial({ map: t, vertexColors: true, side: T.DoubleSide }));
      const w = new MB(), P = []; for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2; P.push([Math.sin(a) * 158, cy + Math.cos(a) * 152]); } w.grid([P.map(q => [q[0], q[1], -1]), P.map(q => [q[0], q[1], 26])], (i, j) => [j / n * 4, i], W1); const wm = new T.MeshBasicMaterial({ map: this.domeWall(), side: T.DoubleSide }); wm.color.setScalar(.92); this.add(w.geo(), wm);
      const L = new MB(), gl = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .3, x = Math.sin(a) * 74, y = cy + Math.cos(a) * 74; L.box(x, y, 55.6, 13, 1.6, .4, W1, -a); gl.push([x, 55, -y, 20]); } const m = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); m.color.setScalar(E.lamp); this.add(L.geo(), m); this.glows(gl, .35); }
    /* 돔 안쪽 벽: 'glass' 는 큰 유리창(낮에는 바깥이 환하다), 아니면 골 진 철판 벽에 배관, 통로, 현수막, 비상구, 벽등 */
    domeWall() {
      const W = 2048, H = 256, [c, g] = cvs(1536, 192), R = new FC.Rng(this.seed + 19), day = this.o.time === 'day', m = H / 27, Y = z => H - (z + 1) * m, T0 = this.home, gl = this.k.dw === 'glass'; let q; g.scale(.75, .75);
      if (gl) {
        q = g.createLinearGradient(0, 0, 0, H); (day ? ['#CFE2F0', '#E9F0F2', '#B9C6BE'] : ['#0C1220', '#141B2B', '#1B1E27']).forEach((v, i) => q.addColorStop(i / 2, v)); g.fillStyle = q; g.fillRect(0, 0, W, H);
        for (let x = 0; x < W;) { const w = R.f(26, 70), h = R.f(3, 13) * m; g.fillStyle = day ? R.pick(['#A9B8C2', '#B7C0C4', '#9FAEB6', '#B4ADA5']) : '#0A0E17'; g.globalAlpha = day ? .75 : 1; g.fillRect(x, Y(9) - h, w, h + 40); g.globalAlpha = 1; if (!day) for (let i = 0; i < 14; i++) if (R.p(.6)) { g.fillStyle = R.pick(['#FFD98E', '#FFE9BF', '#CFE0FF']); g.globalAlpha = R.f(.3, .9); g.fillRect(x + R.f(2, w - 4), Y(9) - R.f(4, h), 2.2, 2.2); g.globalAlpha = 1; } x += w * R.f(.8, 1.5); }
        g.fillStyle = day ? '#5F6A70' : '#1C2126'; for (let x = 0; x <= W; x += 32) g.fillRect(x - 1.5, 0, 3, Y(8)); for (const z of [12.4, 16.8, 21.2, 25.6]) g.fillRect(0, Y(z), W, 2.6); for (let x = 0; x <= W; x += 256) { g.fillStyle = day ? '#767F84' : '#2A3036'; g.fillRect(x - 8, 0, 16, H); } g.fillStyle = day ? '#4F565B' : '#23272C'; g.fillRect(0, Y(9), W, H);
      } else {
        const b = this.k.dc || '#565C64'; q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, lt(b, day ? .22 : .04)); q.addColorStop(.55, day ? b : dk(b, .22)); q.addColorStop(1, dk(b, .55)); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 9.4) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 2.2, H); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 2.6, 0, 2, H); }
        for (let x = 60; x < W; x += 171) { q = g.createRadialGradient(x, Y(16.5), 2, x, Y(13), 74); q.addColorStop(0, 'rgba(255,244,222,.55)'); q.addColorStop(.3, 'rgba(255,240,214,.20)'); q.addColorStop(1, 'rgba(255,240,214,0)'); g.fillStyle = q; g.fillRect(x - 76, Y(20), 152, 150); g.fillStyle = '#fffaf0'; g.fillRect(x - 5, Y(16.9), 10, 3); }
      }
      /* 통로 난간과 배관 */ g.fillStyle = 'rgba(10,12,15,.55)'; g.fillRect(0, Y(9.2), W, 5); g.fillStyle = 'rgba(210,216,222,.55)'; g.fillRect(0, Y(10.3), W, 1.6); for (let x = 0; x < W; x += 13) g.fillRect(x, Y(10.3), 1, 10); if (!gl) { q = g.createLinearGradient(0, Y(23.6), 0, Y(21.6)); q.addColorStop(0, '#8D949B'); q.addColorStop(.35, '#B9C0C6'); q.addColorStop(1, '#4A5057'); g.fillStyle = q; g.fillRect(0, Y(23.6), W, 2 * m); for (let x = 0; x < W; x += 58) { g.fillStyle = 'rgba(20,24,28,.5)'; g.fillRect(x, Y(23.6), 2, 2 * m); } }
      /* 구단 색 현수막 */ for (let x = 118, i = 0; x < W - 60; x += 171, i++) { const w = 26, h = 6.4 * m, y = Y(20.6), wt = i % 2; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 2, y + 2, w, h); g.fillStyle = wt ? '#ECEAE4' : T0.c; g.fillRect(x, y, w, h); g.fillStyle = wt ? T0.c : lum(T0.c) > .6 ? '#15171b' : '#fff'; g.font = `26px ${NF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(R.i(1, 59)), x + w / 2, y + h * .42, w - 4); g.fillRect(x, y + h * .74, w, 3); q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, 'rgba(0,0,0,.25)'); q.addColorStop(.4, 'rgba(255,255,255,.10)'); q.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = q; g.fillRect(x, y, w, h); }
      for (let x = 32; x < W; x += 256) { g.fillStyle = '#17191c'; g.fillRect(x, Y(2.6), 17, 3.2 * m); g.fillStyle = '#43E08A'; g.fillRect(x + 3, Y(3.5), 11, 4); }
      const t = this.keep(tex(c, { rep: 1, an: 8 })); return t;
    }
    lights() {
      const { E } = this, on = E.k !== 'day', c = new MB(), la = new MB(), P = [], tz = this.top.z, hi = Math.max(38, tz + 9), sc = v => rgb(v).map(x => x * lerp(.35, 1, E.st)); const L = [[-58, 124], [-32, 146], [32, 146], [58, 124], [104, 74], [-104, 74], [146, 62], [-146, 62]], gl = [];
      for (const [a, r] of L) { const q = a * Math.PI / 180, x = Math.sin(q) * r, y = Math.cos(q) * r + (Math.abs(a) > 90 ? 4 : 0), h = hi + (Math.abs(a) < 60 ? 4 : 0); const fx = -(x) / Math.hypot(x, y - 26), fy = -(y - 26) / Math.hypot(x, y - 26), rx = -fy, rz = fx; la.box(x, y, 0, 2.3, 2.3, h - 3, sc('#B4BBC2'), -q, [1, (h - 3) / 4.6]); for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) { const u = (j - 4) * 1.36, z = h + (i - 2.5) * 1.22, px = x + rx * u + fx * .5, py = y + rz * u + fy * .5; P.push([px, z, -py]); } const W = 6.5, n = [[x + rx * W, y + rz * W], [x - rx * W, y - rz * W]]; c.grid([[[...n[0], h - 3.9], [...n[1], h - 3.9]], [[...n[0], h + 4.1], [...n[1], h + 4.1]]], UV0, sc('#3A4046')); for (let i = 0; i < 4; i++) { const zz = h - 3.7 + i * 2.44; c.grid([[[n[0][0] + fx * .7, n[0][1] + fy * .7, zz], [n[1][0] + fx * .7, n[1][1] + fy * .7, zz]], [[n[0][0], n[0][1], zz], [n[1][0], n[1][1], zz]]], UV0, sc('#7C848B')); } gl.push([x + fx, h, -(y + fy), on ? 34 : 0]); }
      this.add(c.geo(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); const lt2 = this.keep(latTex()); this.add(la.geo(), new T.MeshLambertMaterial({ vertexColors: true, map: lt2, alphaTest: .4, side: T.DoubleSide }));
      /* 등 하나하나가 떨어져 보이게: 크고 밝으면 멀리서 흰 사각형 하나로 뭉친다 */ const g = new T.CircleGeometry(on ? .385 : .46, 14), m = new T.MeshBasicMaterial({ fog: false, side: T.DoubleSide }); m.color.set(on ? '#FFFBF0' : '#D6DBE0').multiplyScalar(on ? E.lamp * .55 : .7); const I = new T.InstancedMesh(g, m, P.length), v = new T.Vector3(); P.forEach((q, i) => { const e = new T.Object3D(); e.position.set(...q); e.lookAt(v.set(0, 2, -26)); e.updateMatrix(); I.setMatrixAt(i, e.matrix); I.setColorAt(i, new T.Color().setScalar(on ? .62 + .5 * ((i * .618 + (i % 7) * .13) % 1) : 1)); }); I.frustumCulled = false; this.g.add(I); if (on) this.glows(gl, E.k === 'dusk' ? .22 : .34);
    }
    glows(a, op) { const t = this.keep(glowTex()); for (const [x, y, z, s] of a) { if (!s) continue; const m = new T.Sprite(new T.SpriteMaterial({ map: t, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: op, fog: false, color: '#EAF1FF' })); m.position.set(x, y, z); m.scale.set(s, s, 1); this.g.add(m); } }

    /* 큰 글자(홈런, 삼진 등) */
    flash(t, col) { const g = this.bg, W = this.bc.width, H = this.bc.height; g.fillStyle = dk(col || this.home.c, .2); g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(-.05); g.fillStyle = 'rgba(255,255,255,.10)'; for (let i = -8; i < 9; i++) { g.save(); g.transform(1, 0, -.5, 1, i * W * .09, 0); g.fillRect(0, -H, W * .04, H * 2); g.restore(); } g.font = `${H * .52}px ${KF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = H * .07; g.strokeStyle = 'rgba(0,0,0,.45)'; g.strokeText(t, 0, H * .02); g.fillStyle = '#fff'; g.fillText(t, 0, H * .02); g.restore(); this.scan(); this.bt.needsUpdate = true; }
    scan() { const g = this.bg, W = this.bc.width, H = this.bc.height; g.fillStyle = 'rgba(0,0,0,.13)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1); }

    props() {
      const { p, E } = this, b = new MB(), wt = [.80, .80, .78], bs = (x, y) => { const c = Math.cos(Math.PI / 4), P = (r, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, e]) => [x + (a * c - e * c) * r, y + (a * c + e * c) * r, z]); b.grid([P(.212, 0), P(.212, .055), P(.185, .085)], UV0, i => i ? wt : wt.map(v => v * .7), true); b.grid([P(.185, .085).slice(0, 2), [P(.185, .085)[3], P(.185, .085)[2]]], UV0, wt, true); }; for (const [x, y] of [[19.4, 19.4], [-19.4, 19.4], [0, 38.8]]) bs(x, y); b.box(0, 18.44, .245, .61, .15, .022, wt); if (!this.gk) this.add(b.geo(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { rs: 1 });
      const c = new MB(), Y = rgb('#F1CF2E').map(v => v * 1.15); for (const s of [-1, 1]) { const l = lineL(p, s), x = s * RT * l, y = RT * l; c.box(x, y, 0, .22, .22, Math.max(17, wallH(p, s * 45) + 9), Y, Math.PI / 4); for (let i = 0; i < 9; i++) c.box(x - s * .55, y + .55, wallH(p, s * 45) + 1 + i * 1.2, 1.35, .05, .05, Y, s * Math.PI / 4 * -1 + Math.PI); } this.add(c.geo(), new T.MeshLambertMaterial({ vertexColors: true, emissive: '#F1CF2E', emissiveIntensity: E.k === 'day' ? .05 : .22 }));
    }

    /* 응원: 0 원정, 1 홈. v 0~1 */
    roar(side, v, hold = 2.5) { this.ct[side] = Math.max(this.ct[side], v); this.hold = this.hold || [0, 0]; this.hold[side] = this.t + hold; if (v > .8) this.fl = Math.max(this.fl || 0, 5); }
    /* 카메라가 그물 바깥(관중석 쪽)에 있으면 그물과 기둥을 그리지 않는다 */
    eye(x, y) { let q = null, bd = 1e9; for (const n of this.nq || []) { const d = (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y); if (d < bd) { bd = d; q = n; } } const v = !q || (x - q.x) * q.nx + (y - q.y) * q.ny < 0; for (const n of this.nets || []) n.visible = v; }
    tick(dt) { this.t += dt; const h = this.hold || [0, 0], u = this.cm.uniforms; for (const i of [0, 1]) { if (this.t > h[i]) this.ct[i] = lerp(this.ct[i], this.base ? this.base[i] : .10, 1 - Math.exp(-dt * .9)); this.cheer[i] = lerp(this.cheer[i], this.ct[i], 1 - Math.exp(-dt * 4.5)); } this.fl = lerp(this.fl || 0, this.E.k === 'day' ? 0 : .35, 1 - Math.exp(-dt * .6)); u.uFl.value = this.fl; u.uT.value = this.t; u.uA.value = this.cheer[0]; u.uH.value = this.cheer[1]; if (this.rb) this.rb.offset.x = this.t * .035 % 1; if (this.skm) this.skm.uniforms.uT.value = this.t; }
  }
  Object.assign(G3, { noise, loopOf, lineL, ADS, wallTex, numTex, netTex }); /* g4-stand.js, g4-crowd.js 가 쓴다 */
  G3.Park = Park; G3.wallH = wallH; G3.tex = tex; G3.cvs = cvs; G3.rgbL = rgb; G3.DGS = DG; G3.FOf = FO;
})(typeof window !== 'undefined' ? window : globalThis);

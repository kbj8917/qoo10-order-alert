/* 그라운드: 잔디(깎은 결·잎 카드), 인조잔디와 글자, 흙(긁개·스파이크 자국·흙덩이), 분필 선, 홈·마운드·누, 그물, 흙먼지.
   자료 m3/m-ground.js 가 없거나 늦으면 g4-park.js 의 옛 바닥으로 그린다. 좌표 (x, y 외야 쪽, z 높이) → 3D (x, z, -y) */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC && FC.G3, G = FC && FC.G4; if (!T || !G3 || !G || !G3.Park) return;
  const { clamp, lerp } = FC, RT = Math.SQRT1_2, Park = G3.Park, MB = G3.MB, rgb = G3.rgbL;
  const V3 = a => ({ value: new T.Vector3(...a) }), V4 = (...a) => ({ value: new T.Vector4(...a) }), LL = (p, k) => k > 0 && p.r ? p.r : p.l;
  const KF = '"Black Han Sans","Pretendard",sans-serif', NF = '"Graduate",Georgia,serif';

  /* ---------- 구장별 땅 ----------
     g 잔디 바탕색(반사율) mw [외야, 내야] 깎은 폭 ma 결의 세기 | c 흙 t 워닝트랙 tk 트랙 결(0 흙, 1 고무·벽돌 가루) | tf 0 천연, 1 전부 인조, 2 홈 둘레만 인조 tc 인조잔디 색 | lt 홈 뒤 글자 lk 글자 모양(1 흰 글자+날개선, 2 연두 띠+흰 글자, 3 잔디에 흰 활꼴 칠) */
  const GB = [.112, .171, .039], CB = [.246, .131, .064], TB = [.180, .080, .053];
  const GK = {
    GWJ: { ip: 1, g: [.115, .176, .038], c: [.252, .130, .063], t: [.202, .072, .043], mw: [4.8, 2.5], ma: 1.1 },
    DGU: { ip: 0, g: [.126, .182, .035], c: [.254, .121, .056], t: [.150, .071, .066], mw: [4.4, 2.4], ma: 1, lk: 3 },
    JAM: { ip: 2, g: [.120, .172, .036], c: [.264, .143, .069], t: [.207, .081, .043], mw: [5.2, 2.6], ma: .9 },
    SUW: { ip: 1, g: [.108, .170, .040], c: [.226, .121, .064], t: [.154, .036, .028], tk: 1, mw: [4.6, 2.5], ma: 1, tf: 2, tc: [.072, .100, .037], lt: 'SUWON', lk: 1 },
    INC: { ip: 0, g: [.106, .166, .036], c: [.226, .126, .069], t: [.082, .056, .049], mw: [4.2, 2.4], ma: 1.15 },
    BUS: { ip: 1, g: [.122, .172, .034], c: [.243, .128, .062], t: [.176, .073, .050], mw: [5, 2.6], ma: .85 },
    CHW: { ip: 0, g: [.106, .168, .040], c: [.238, .117, .055], t: [.167, .049, .035], tk: 1, mw: [4.4, 2.5], ma: 1.1 },
    DAJ: { ip: 1, g: [.112, .176, .038], c: [.242, .158, .082], t: [.080, .052, .043], tk: 1, mw: [4.6, 2.5], ma: 1, tf: 2, tc: [.100, .138, .047], lt: 'DAEJEON', lk: 2 },
    GOC: { g: [.055, .104, .044], c: [.240, .118, .058], t: [.137, .033, .027], tk: 1, mw: [6.4, 3.2], ma: .35, tf: 1, tc: [.055, .104, .044], lt: 'SEOUL', lk: 3 }
  };
  const TURF = { PTBR: 1, PTOR: 1, PARI: 1, PMIA: 1, PTEX: 1 };
  const gk = (p, k) => { const b = { g: GB, c: CB, t: TB, tk: 0, mw: [4.8, 2.6], ma: 1, tf: 0, tc: [.073, .123, .048], lt: '', lk: 0 }, o = Object.assign(b, GK[p.id]); if (!GK[p.id]) { const h = FC.hash(p.id), f = (n, a) => 1 + (((h >> n) & 15) / 15 - .5) * a; o.g = GB.map((v, i) => v * f(i * 3, .10)); o.c = [CB[0] * f(2, .14), CB[1] * f(6, .14), CB[2] * f(9, .2)]; o.t = [TB[0] * f(4, .2), TB[1] * f(8, .2), TB[2] * f(11, .2)]; o.mw = [4 + ((h >> 5) & 3) * .7, 2.4]; o.ma = 1.15; o.ip = (h >> 9) % 3; if (TURF[p.id]) { o.tf = 1; o.tc = [.064, .120, .050]; o.g = o.tc; o.ma = .4; o.tk = 1; } } else if (p.id !== 'GOC') o.ma *= .65; /* 국내 구장의 깎은 줄무늬는 옅다: 밝고 어두운 띠의 차이가 한 할쯤 */ return o; };

  /* ---------- 그림 자료 ---------- */
  /* 때에 따라(표의 값에 곱한다) [밤, 낮], 저녁은 그 사이. 낮 해는 이미 세므로 바탕색을 밝히지 않는다. 실제 중계 그림에서 잰 가운데 값(낮 잔디 124,156,75 · 낮 흙 185,134,104 · 밤 흙 144,102,83 · 밤 잔디 121,147,86)에 맞춘 것이라, 노출을 바꾸면 여기만 고치면 된다 */
  const TN = { c: [[1.04, .91, .93], [.95, .875, .93]], t: [[1, 1, 1], [.95, .92, .92]], g: [[.87, .96, .77], [.655, .785, .60]] };
  const tint = (o, k) => { const w = k === 'day' ? 1 : k === 'dusk' ? .35 : 0, f = (c, [a, b]) => c.map((v, i) => v * lerp(a[i], b[i], w)); o.c = f(o.c, TN.c); o.t = f(o.t, TN.t); if (o.tf !== 1) o.g = f(o.g, TN.g); return o; };
  const px = (r, g, b, a = 255) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return { value: t }; };
  const TX = { tG: px(128, 128, 128), tA: px(128, 128, 128), tB: px(128, 128, 128), tL: px(0, 128, 128, 64), tC: px(140, 150, 100, 0), tP: px(160, 160, 160, 0), uOk: { value: 0 } };
  /* 잡음 네 장을 한 장에: r·b 구름, g 흰 잡음, a 얼룩 */
  let NZ = null; const noise = () => {
    if (NZ) return NZ; const n = 256, R = new FC.Rng(77), d = new Uint8Array(n * n * 4), sm = t => t * t * (3 - 2 * t);
    const oct = (L, ch, k0) => { const a = new Float32Array(n * n); for (const [k, w] of L) { const g = Array.from({ length: k * k }, () => R.next()); for (let y = 0; y < n; y++) { const v = y / n * k, j = Math.floor(v), fy = sm(v - j), r0 = (j % k) * k, r1 = ((j + 1) % k) * k; for (let x = 0; x < n; x++) { const u = x / n * k, i = Math.floor(u), fx = sm(u - i), i1 = (i + 1) % k; a[y * n + x] += w * ((g[r0 + i] * (1 - fx) + g[r0 + i1] * fx) * (1 - fy) + (g[r1 + i] * (1 - fx) + g[r1 + i1] * fx) * fy); } } } for (let i = 0; i < n * n; i++) d[i * 4 + ch] = clamp((a[i] - .5) * k0 + .5, 0, 1) * 255; };
    oct([[8, .30], [16, .25], [32, .2], [64, .15], [128, .10]], 0, 1.9); oct([[8, .28], [16, .24], [32, .2], [64, .16], [128, .12]], 2, 1.9); oct([[48, .5], [96, .3], [128, .2]], 3, 1.8); for (let i = 0; i < n * n; i++) d[i * 4 + 1] = R.next() * 255;
    NZ = new T.DataTexture(d, n, n, T.RGBAFormat); NZ.wrapS = NZ.wrapT = T.RepeatWrapping; NZ.minFilter = T.LinearMipmapLinearFilter; NZ.magFilter = T.LinearFilter; NZ.generateMipmaps = true; NZ.anisotropy = 8; NZ.needsUpdate = true; return NZ;
  };
  let LQ = -1, LP = null, HT = null;
  /* q2 는 원래 크기, 그 아래는 절반 크기로 올린다 */
  const load = q => {
    const w = q > 1 ? 2 : 1; if (LP && w <= LQ) return LP; if (!FC.Bin) return Promise.reject(); LQ = w; const half = b => w > 1 || !root.createImageBitmap ? b : root.createImageBitmap(b, { resizeWidth: b.width >> 1, resizeHeight: b.height >> 1, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => b);
    /* 풀잎 그림(c)은 색에 투명도를 곱해 올리고 셰이더에서 나눈다. 사파리는 투명한 자리의 색을 지워, 줄인 그림일수록 풀잎이 어두워졌다 */ const f = (k, key, an, rep) => FC.Bin.img('m-ground', key, key === 'c' ? 'premultiply' : 'none').then(b => { if (key === 'l' && !HT) HT = heights(b); return key === 'c' || key === 'p' ? b : half(b); }).then(b => { if (LQ > w) return; const t = new T.Texture(b); t.flipY = false; t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = an; t.premultiplyAlpha = key === 'c' && !(root.ImageBitmap && b instanceof root.ImageBitmap); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; TX[k].value.dispose(); TX[k].value = t; });
    return LP = Promise.all([f('tG', 'g', 8, 1), f('tA', 'a', 16, 1), f('tB', 'b', 16, 1), f('tL', 'l', 16), f('tC', 'c', 4), f('tP', 'p', 1)]).then(() => { TX.uOk.value = 1; Ground.ok = true; }).catch(e => { LP = null; LQ = -1; throw e; });
  };
  /* 자리 지도의 높이만 작게 읽어 둔다(땅 모양을 실제로 파내는 데 쓴다) */
  const heights = b => { try { const c = document.createElement('canvas'); c.width = 192; c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, 192, 128); return g.getImageData(0, 0, 192, 128).data; } catch (e) { return null; } };
  /* 자리: 홈 5.6m(가운데 0,-.55), 마운드 5.7m, 누 4.4m. 그림에서의 칸 [x, y, 폭, 높이] (아래가 0) */
  const hAt = (u, v) => { if (!HT) return 0; const x = clamp(u * 192 - .5, 0, 190), y = clamp(v * 128 - .5, 0, 126), i = Math.floor(x), j = Math.floor(y), a = x - i, c = y - j, q = (m, n) => (HT[(n * 192 + m) * 4 + 2] / 255 - .5) * .08; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), c); };
  const hPlate = (x, y) => { const u = x / 5.6 + .5, v = (y + .55) / 5.6 + .5; return u < 0 || v < 0 || u > 1 || v > 1 ? 0 : hAt(u * 2 / 3, v); }, hMound = (x, y) => { const u = x / 5.7 + .5, v = (y - 17.94) / 5.7 + .5; return u < 0 || v < 0 || u > 1 || v > 1 ? 0 : hAt(2 / 3 + u / 3, .5 + v / 2); };

  /* ---------- 공통 GLSL: 경계 거리, 잔디색 ---------- */
  const COM = `
uniform vec4 uF; uniform vec2 uFe; uniform sampler2D uNz; uniform vec4 uGp; uniform vec3 uG; uniform vec3 uTc; uniform vec4 uTf; uniform float uWr; uniform vec4 uSd; uniform vec4 uSe; /* 경기마다 다른 값: uSd 무늬 자리(0~1 둘, -1~1 둘), uSe (어느 타석이 더 파였나 -1~1, 물기, 잔디 닳음, 끌개 돈 자리) */
float fen(float a){ float t = min(1., abs(a) / .785398); return uF.y - (uF.y - (a > 0. ? uF.z : uF.x)) * pow(t, a > 0. ? uFe.y : uFe.x); }
float foS(float s){ return s < 24. ? mix(16.2, 17.2, clamp(s / 24., 0., 1.)) : mix(17.2, 7.2, clamp((s - 24.) / 72., 0., 1.)); }
float bx(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
/* 흙까지의 거리: 음수면 흙 안 */
float dirtD(vec2 p, vec2 uv, float mr, float w1, float w2){
  float skin = max(max(-(uv.x + 1.75), -(uv.y + 1.75)), mr - 28.96), grs = bx(uv - 13.715, vec2(12.2)) , cut = min(min(length(vec2(uv.x - 27.43, uv.y)), length(vec2(uv.x, uv.y - 27.43))), length(uv - 27.43)) - 3.96;
  grs = max(grs, -cut); float d = max(skin, -grs), h = length(p) - 3.96; d = min(d, h); d = min(d, mr - 2.75); return d + w1 + w2; }
/* 워닝트랙: 담장까지 남은 거리 */
float trkD(vec2 p, float r, float a, vec2 uv){ if (abs(a) < .785398) return fen(a) - r; float s = p.x > 0. ? uv.x : uv.y, o = p.x > 0. ? -uv.y : -uv.x, t = s > 0. ? foS(s) - o : 16.2 - r; return min(t, (p.x > 0. ? uF.z : uF.x) - s + .1) + 1.4; }
/* 사람이 자주 서는 잔디: 외야수 자리, 마운드와 홈 사이 길, 타석 뒤 */
float wearG(vec2 p){ float sx = sign(p.x); vec2 a = vec2(abs(p.x) - 38. - uSd.z * 4. - sx * uSd.w * 3., p.y - 78. - uSd.w * 5. + sx * uSd.z * 4.), b = vec2(p.x - uSd.w * 4., p.y - 93. - uSd.z * 5.), e = vec2((abs(p.x) - 6.4) * .42, p.y + 2.6), k = vec2(abs(p.x) - 27.5, p.y - 21.); float w = exp(-dot(a, a) * .22) + exp(-dot(b, b) * .22); w += exp(-p.x * p.x * 3.) * smoothstep(3.6, 4.4, p.y) * (1. - smoothstep(14.8, 15.4, p.y)) * .62 + exp(-dot(e, e) * .9) * .55 + exp(-dot(k, k) * .30) * .6; return w * uSe.z; }
/* 깎은 띠: x 는 띠를 가로지르는 거리. 돌려주는 값 (방향 ±1, 띠마다 다른 밝기) */
vec2 band(float x, float w, float e){ float k = x / w, i = floor(k), f = k - i, s = mod(i, 2.) * 2. - 1., d = min(f, 1. - f) * w; return vec2(s * smoothstep(0., e, d), fract(sin(i * 12.9898 + 4.1) * 43758.547) - .5); }
/* 잔디 색: h 보는 방향(땅 위), gz 비스듬히 보는 정도 */
vec3 grassC(vec2 p, vec2 uv, vec2 m, vec2 h, float gz, vec4 n1, vec4 n2, float e, float tf){
  float r = length(p), wb = ((n2.r - .5) * .11 + (n1.b - .5) * .36) * (1. - tf) /* 깎은 띠의 가장자리: 조금만 흔들린다. 크게 흔들면 멀리서 비스듬히 볼 때 톱니가 된다 */; vec2 A = vec2(0.), B = vec2(0.), le; float w = uGp.y, pt = uGp.x;
  /* 홈 둘레 인조잔디는 깎은 결이 없다: 4.57m 폭 두루마리마다 밝기만 조금 다르다 */
  if (tf > .5 && uTf.x > 1.5) { A = band(p.x + 2.285, 4.57, e); le = vec2(0., A.x * .16); }
  else if (step(-2., uv.x) * step(-2., uv.y) * step(length(m), 29.2) > .5) { w = uGp.z; if (uTf.z > 1.5) { A = band(p.y + wb * .25, w, e); le = vec2(0., A.x * .92); } else if (uTf.z > .5) { A = band(p.x + w * .5 + wb * .25, w, e); le = vec2(0., A.x * .92); } else { A = band(uv.y + wb * .4, w, e); B = band(uv.x + wb * .4, w, e); le = (vec2(1., 1.) * A.x + vec2(-1., 1.) * B.x) * .46; } }
  else if (pt < .5) { A = band(p.x + wb, w, e); le = vec2(0., A.x); }
  else if (pt < 1.5) { A = band(uv.y + wb, w, e); B = band(uv.x + wb, w, e); le = (vec2(1., 1.) * A.x + vec2(-1., 1.) * B.x) * .5; }
  else if (pt < 2.5) { A = band(r + wb, w, e); le = p / max(r, 1.) * A.x; }
  else { A = band(p.y + wb, w * 1.1, e); B = band(p.x + wb, w * 1.1, e); le = vec2(A.x, B.x) * .74; }
  float mo = clamp(dot(h, le) * uGp.w, -1., 1.), hs = (A.y + B.y) * .07 + (le.x + le.y) * .035;
  vec3 g = mix(uG, uTc, tf) * mix(vec3(.775, .825, .76), vec3(1.225, 1.175, 1.28), .5 + .5 * mo * (.55 + .45 * gz)); g *= 1. + hs * uGp.w;
  float mac = (n1.r - .5) * .17 + (n2.b - .5) * .10; g *= 1. + mac * mix(1., .35, tf);
  float we = wearG(p) * (.45 + uWr * .55), dry = smoothstep(.72, 1.05, n1.b * .55 + n2.r * .42 + we * .46) * (1. - tf); vec3 st = vec3(.205, .172, .070); g = mix(g, st * (.8 + .4 * n2.b), dry * .30); g = mix(g, g * vec3(1.12, 1.03, .80), smoothstep(.45, .85, n1.b) * .35 * (1. - tf));
  return g; }
`;
  /* ---------- 땅 셰이더 ---------- */
  const FLD = `
uniform sampler2D tG; uniform sampler2D tA; uniform sampler2D tB; uniform sampler2D tL; uniform sampler2D tW; uniform float uOk; uniform vec3 uC; uniform vec3 uT; uniform float uTk; uniform vec4 uLt; uniform vec3 uOD; uniform vec3 uAs; uniform float uDm; varying vec3 vW;
#define GR texture2DGradEXT
float ln(float d, float w, float s){ float f = max(s, 1e-4), h = w * .5, e = max(h, f * .7); return (1. - smoothstep(e - f * .6, e + f * .6, abs(d))) * min(1., h / e * 1.35); }
float ed(float d, float s){ float f = max(fwidth(d) * .7, s); return 1. - smoothstep(-f, f, d); } /* ed 는 갈래(if) 밖에서만 부른다: 갈래 안에서 셈한 값의 기울기는 정해져 있지 않다 */
/* 분필: 폭이 흔들리고 가장자리가 성기다 */
float chk(float d, float w, float fd, vec4 n){ float f = max(fd * .6, .009); return smoothstep(-f, f, w * .5 + (n.r - .5) * .030 - abs(d) + (n.a - .5) * .022) * (.86 + n.g * .16) + exp(-max(abs(d) - w * .5, 0.) / .035) * .10 * n.a; }
/* 타석에 파인 자리: 뒷발 자리는 깊고 앞발 자리는 얕다. 파낸 흙은 뒤쪽 가장자리에 쌓인다. 돌려주는 값 = 깊이(파임 +, 쌓임 -) */
float dug(vec2 p){ float sx = p.x < 0. ? -1. : 1., k = clamp((.30 + uWr) * (1. + sx * uSe.x * .7), .12, 1.5), s = 0.; vec2 q = vec2(abs(p.x), p.y);
 for (int i = 0; i < 4; i++) { float f = float(i), h1 = fract(uSd.x * (17.3 + f * 5.1) + sx * .31), h2 = fract(uSd.y * (23.7 + f * 3.9) - sx * .17); vec2 c = i == 0 ? vec2(1.04, -.26) : i == 1 ? vec2(.99, .60) : i == 2 ? vec2(1.13, .10) : vec2(.86, -.52), w = i == 0 ? vec2(.150, .255) : i == 1 ? vec2(.135, .235) : vec2(.095, .165); c += (vec2(h1, h2) - .5) * vec2(.24, .30); float t = (h1 - .5) * .9; vec2 e = q - c; e = vec2(e.x * cos(t) - e.y * sin(t), e.x * sin(t) + e.y * cos(t)) / w; float d = dot(e, e), a = i == 0 ? 1. : i == 1 ? .78 : .5; s += a * (exp(-d * d * .55) - .50 * exp(-(d - 2.1) * (d - 2.1) * .8) * smoothstep(1.2, -1.4, e.y)); } return s * k; }
vec3 field(out vec2 nm){
  vec2 p = vec2(vW.x, -vW.z), dx = dFdx(p), dy = dFdy(p); float r = length(p), a = atan(p.x, p.y); vec2 uv = vec2(p.x + p.y, p.y - p.x) * .70710678, m = p - vec2(0., 17.94); vec3 ve = cameraPosition - vW; float cd = length(ve), mr = length(m); vec2 h = -vec2(ve.x, -ve.z) / max(length(ve.xz), .01); float gz = 1. - clamp(ve.y / cd, 0., 1.), fw = max(length(dx), length(dy)), fm = min(length(dx), length(dy));
  vec4 n1 = texture2D(uNz, p / 41. + uSd.xy), n2 = texture2D(uNz, p / 6.3 + uSd.yx), n3 = texture2D(uNz, p * .83 + uSd.xy); nm = vec2(0.);
  #ifdef LQ
  vec4 n4 = n3.gbra;
  #else
  vec4 n4 = texture2D(uNz, p * 3.7);
  #endif
  /* 인조잔디 자리 */
  float tf = uTf.x > 1.5 ? step(max(min(uv.x, uv.y), -(uv.x + uv.y) * .5 - 40.), -.02) : uTf.x;
  /* 경계: 큰 굴곡 + 잔 굴곡 */
  float rg = mix(1., .25, tf), w1 = ((n2.r - .5) * .085 + (n3.r - .5) * .060) * rg, w2 = (n4.a - .5) * .036 * rg, dd = dirtD(p, uv, mr, w1, w2), dirt = ed(dd, .010);
  float tr = trkD(p, r, a, uv), td = tr - 4.65 + (n2.r - .5) * .30 * (1. - uTk) + (n3.r - .5) * .05, trk = 1. - smoothstep(-max(fwidth(td), .02), max(fwidth(td), .02), td);
  vec3 c = vec3(0.); float soil = max(dirt, trk);
  /* ---- 잔디 ---- */
  if (soil < .999) {
    vec3 g = grassC(p, uv, m, h, gz, n1, n2, max(.17, fw * 1.2), tf); vec3 t0 = GR(tG, p * .92, dx * .92, dy * .92).rgb * 2.;
    #ifdef LQ
    vec3 t1 = vec3(1.);
    #else
    vec2 p2 = vec2(p.x * .31 - p.y * .13, p.x * .13 + p.y * .31); vec3 t1 = GR(tG, p2, vec2(dx.x * .31 - dx.y * .13, dx.x * .13 + dx.y * .31), vec2(dy.x * .31 - dy.y * .13, dy.x * .13 + dy.y * .31)).rgb * 2.;
    #endif
    float ct = mix(1., .55, tf);
    t0 = mix(vec3(1.), t0, ct * (1. - .82 * smoothstep(.022, .075, fw))); /* 멀리서는 한 장 그림이 되풀이되는 격자가 보이므로 옅게 */ vec3 tx = t0 * mix(vec3(1.), t1, .5 * ct); g *= mix(vec3(1.), tx, uOk); float sk = dot(tx, vec3(.3, .6, .1));
    /* 비스듬히 보면 잎 끝이 이어져 밝고 고르게, 가까이 내려다보면 틈이 어둡다 */
    g *= 1. + gz * gz * gz * .20; g = mix(g, g * vec3(1.07, 1.02, 1.05), gz * .6);
    /* 결 방향으로 길게 끌린 가는 줄(깎은 자국, 밟힌 자리) */
    #ifndef LQ
    float fs = GR(uNz, vec2(p.x * .045, p.y * .62) + .37, dx * vec2(.045, .62), dy * vec2(.045, .62)).r - .5, fv = GR(uNz, vec2(uv.x * .035, uv.y * .5), dx * .3, dy * .3).b - .5; g *= 1. + (fs * .13 + fv * .10) * (1. - tf * .6);
    #endif
    /* 낮게 비스듬히 보면 잎 끝이 서 있는 결이 보인다: 화면에서 가늘고 곧은 얼룩. 잎을 세우지 않는 화질(휴대폰)에서 융단처럼 매끈해 보이지 않게 한다 */
    #ifndef LQ
    { float sg = clamp(ve.y / cd, .03, 1.), gf = (1. - smoothstep(.22, .45, sg)) * (1. - smoothstep(.011, .030, fw * sg)); if (gf > .01) { mat2 V = mat2(-h.y, h.x * sg, h.x, h.y * sg); vec2 e = V * p, ex = V * dx, ey = V * dy, k1 = vec2(.87, .52), k2 = vec2(.41, .27);
    #ifdef HQ
    gf *= .4;
    #endif
    g *= 1. + ((GR(uNz, e * k1, ex * k1, ey * k1).a - .5) * .34 + (GR(uNz, e * k2 + .4, ex * k2, ey * k2).a - .5) * .19) * gf * (1. - tf * .5); } }
    #endif
    /* 인조잔디 이음매 */
    if (tf > .5) { float sx = abs(mod(p.x + 2.28, 4.57) - 2.28), sf = max(fm, .015); g *= 1. - .16 * uTf.y * smoothstep(sf * 1.5, 0., sx) * min(1., .03 / sf); }
    /* 흙이 잔디로 넘어온 자리와 턱의 그늘 */
    float sp = smoothstep(.62, .04, dd) * smoothstep(.40, .78, n3.r * .5 + n4.a * .62) * (1. - tf); g = mix(g, uC * .92, sp * .62); g *= 1. - .34 * smoothstep(.085, .0, dd) * (1. - tf * .5);
    c = g;
    /* 홈 뒤 글자 */
    if (uLt.x > .5) { vec2 lu = vec2(p.x / uLt.y + .5, (p.y - uLt.w) / uLt.z + .5); if (lu.x > 0. && lu.x < 1. && lu.y > 0. && lu.y < 1. && r > 3.99) { vec4 w = GR(tW, lu, dx / uLt.yz, dy / uLt.yz); float wn = (.78 + .22 * n3.r) * mix(.62, 1., tf) * (.80 + .20 * sk); c = mix(c, vec3(.150, .270, .045) * (.7 + .3 * sk), w.g * .92); c = mix(c, vec3(.60, .56, .47) * (.72 + .28 * sk), w.r * wn); } }
  }
  /* ---- 흙 ---- */
  vec4 lc = vec4(0., .5, .5, 0.); float lw = 0., tm = 0.;
  if (soil > .001) {
    /* 홈·마운드·누: 자리마다 만들어 둔 지도 */
    vec2 q = vec2(9.), ax = dx, ay = dy; vec4 cl = vec4(0.); float sz = 1.;
    if (r < 4.6) { q = (p - vec2(0., -.55)) / 5.6 + .5; sz = 5.6; cl = vec4(0., 0., .66667, 1.); }
    else if (mr < 2.86) { q = m / 5.7 + .5; sz = 5.7; cl = vec4(.66667, .5, .33333, .5); }
    else { vec2 w = uv - 27.43 * step(13.7, uv), ux = vec2(dx.x + dx.y, dx.y - dx.x) * .70710678, uy = vec2(dy.x + dy.y, dy.y - dy.x) * .70710678; if (uv.x < 13.7) { w = -w; ax = -ux; ay = -uy; } else if (uv.y < 13.7) { ax = ux; ay = uy; } else { w = vec2(w.y, -w.x); ax = vec2(ux.y, -ux.x); ay = vec2(uy.y, -uy.x); } q = w / 4.4 + .5; sz = 4.4; cl = vec4(.66667, 0., .33333, .5); }
    vec2 qe = min(q, 1. - q); float em = min(qe.x, qe.y); lw = smoothstep(.002, .06, em) * uOk; if (lw > 0.) { vec4 s = GR(tL, cl.xy + clamp(q, .004, .996) * cl.zw, ax / sz * cl.zw, ay / sz * cl.zw); s.a = (s.a - .25) * 1.3333; lc = mix(lc, s, lw); }
    float wr = .55 + .45 * uWr, bs = 1.; if (r < 4.6) { bs = clamp(1. + uSe.x * .60 * smoothstep(.25, .7, abs(p.x)) * sign(p.x), .35, 1.5); lc.a = min(lc.a * bs, 1.); lc.g = .5 + (lc.g - .5) * bs; } tm = lc.a * wr; vec2 k1 = uv - vec2(26.2, 1.6), k2 = uv - vec2(1.6, 26.2), k3 = uv - vec2(26., 26.); tm = max(tm, (.85 * exp(-dot(k1, k1) * .22) + .85 * exp(-dot(k2, k2) * .22) + .75 * exp(-dot(k3, k3) * .16)) * wr * (.55 + .6 * n2.r));
    /* 자주 밟는 곳: 누 사이 길, 베이스 앞, 잔디 둘레 */
    float bl = min(min(abs(uv.y) + step(uv.x, 0.) * 9., abs(uv.x) + step(uv.y, 0.) * 9.), min(abs(uv.x - 27.43), abs(uv.y - 27.43))); tm = max(tm, .55 * exp(-bl * bl * .7) * (.3 + n2.b)); vec2 fp = vec2(abs(p.x) - 11.2, p.y - 36.6), fq = vec2(abs(p.x) - 23., p.y - 27.1); tm = max(tm, (.62 * exp(-dot(fp, fp) * .10) + .6 * exp(-dot(fq, fq) * .16)) * (.35 + n2.r)); tm = clamp(tm + (n2.r - .5) * .5 + (n3.b - .5) * .35 * step(.02, tm), 0., 1.) * uOk;
    vec3 A = GR(tA, p * .41667, dx * .41667, dy * .41667).rgb; vec2 pb = vec2(p.x * .5077 - p.y * .2211, p.x * .2211 + p.y * .5077); vec3 B = GR(tB, pb, vec2(dx.x * .5077 - dx.y * .2211, dx.x * .2211 + dx.y * .5077), vec2(dy.x * .5077 - dy.y * .2211, dy.x * .2211 + dy.y * .5077)).rgb; vec2 bn = B.xy * 2. - 1.; bn = vec2(bn.x * .917 + bn.y * .399, bn.y * .917 - bn.x * .399);
    #ifdef LQ
    float l2 = 1.;
    #else
    float l2 = GR(tA, vec2(p.x * .0921 + p.y * .0941 + .3, p.y * .0921 - p.x * .0941), vec2(dx.x * .0921 + dx.y * .0941, dx.y * .0921 - dx.x * .0941), vec2(dy.x * .0921 + dy.y * .0941, dy.y * .0921 - dy.x * .0941)).b * 2.;
    #endif
    float tt = smoothstep(.12, .62, tm + (B.b - .5) * .3), lu = min(pow(mix(A.b, B.b, tt) * 2., 1.15 + tt * 1.), 1.7) * mix(1., l2, .38 + .32 * tt);
    nm = mix((A.xy * 2. - 1.) * 1.5, bn * 1.35, tt);
    /* 끌개 자국: 마운드를 중심으로 도는 옅은 줄 */
    #ifndef LQ
    vec2 mk = m - vec2(uSe.w * 5., uSd.z * 4. - 1.); float ra = max(length(mk), 1.), an = atan(mk.x, mk.y) + uSd.x, dg = GR(uNz, vec2(ra * .33, an * 1.7), dx * .33, dy * .33).r * .6 + GR(uNz, vec2(ra * 1.27, an * 2.3 + .4), dx * 1.27, dy * 1.27).b * .4 - .5; lu *= 1. + dg * .44 * (1. - tt * .4);
    #endif
    /* 중계 화면에서 흙은 고르게 보인다: 화소 하나가 1~4 cm 를 넘게 덮을 때부터 잔 얼룩을 누른다 */
    lu = mix(lu, 1., .42 * smoothstep(.008, .040, fw));
    /* 물기와 마른 자리 */
    float wt = (n1.r - .5) * .36 + (n2.b - .5) * .26 + (lc.g - .5) * 2.6 * wr + (uWr - .55) * .16 - .16 * exp(-r * r * .10); lu *= exp2(wt); lu *= 1. - .10 * tt;
    /* 물 뿌린 자리: 호스가 지나간 넓은 얼룩이 짙다. 경기 전과 5회가 끝난 뒤에 뿌리고 이닝이 갈수록 마른다 */
    float dm = smoothstep(.38, .76, n1.r * .80 + n1.a * .10 + n2.a * .08 + (n3.r - .5) * .04 + uSe.y * .10) * uSe.y; lu *= 1. - .18 * dm; wt -= dm * .55;
    /* 발자국이 뭉개 놓은 크고 작은 얼룩: 마른 흙은 밝고 뒤집힌 흙은 어둡다 */
    #ifndef LQ
    { float sc = (.35 + .65 * uWr) * (.45 + .9 * tm) * (1. - .40 * smoothstep(.008, .040, fw)); lu *= 1. + (.30 * smoothstep(.52, .74, n2.g * .42 + n3.g * .58) - .30 * smoothstep(.52, .74, n2.r * .36 + n3.a * .64)) * sc; }
    #endif
    if (r < 2.4 && abs(p.x) > .3) { float h0 = dug(p + (n3.rb - .5) * .16 + (n4.rb - .5) * .05) * (.72 + .56 * n4.r) + (n4.a - .5) * .30; lu *= 1. - .46 * clamp(h0, 0., 1.) + .26 * clamp(-h0, 0., 1.);
    #ifndef LQ
    float e = .02; vec2 dh = vec2(dug(p + vec2(e, 0.)), dug(p + vec2(0., e))) - dug(p); nm += dh * min(.055 / e, 2.4) * 1.0;
    #endif
    }
    /* 스파이크가 뒤집은 젖은 흙: 드문드문 어두운 점과 짧은 줄 */
    vec2 gs = vec2(.62, 1.9); float gn = GR(uNz, p * gs + n2.xz * .12 + uSd.yx, dx * gs, dy * gs).a, gg = smoothstep(.60 - tm * .13, .74 - tm * .13, gn * .72 + n3.a * .30) * (.06 + tm * 1.0) * mix(1., .35, smoothstep(.012, .045, fw)); lu *= 1. - .50 * min(gg, 1.) * smoothstep(.30, .70, n4.r + .1);
    /* 비스듬히 멀리서 보면 납작한 무늬는 눌려 사라지고 선 것(흙덩이, 파인 턱)만 남는다: 화면에서 둥근 어둡고 밝은 점들 */
    #ifndef LQ
    if (r < 4.6 || mr < 2.86) { vec2 o = r < 4.6 ? p : m; float sg = clamp(ve.y / cd, .05, 1.), am = (1. - smoothstep(.25, .55, sg)) * smoothstep(.016, .036, fw) * (1. - .85 * smoothstep(.011, .022, fw * sg)) * clamp(tm * 1.25 - .05, 0., 1.); mat2 V = mat2(-h.y, h.x * sg, h.x, h.y * sg); vec2 e = V * o, ex = V * dx, ey = V * dy; vec4 z1 = GR(uNz, e * .9 + .13, ex * .9, ey * .9), z2 = GR(uNz, e * .37 + vec2(.5, 0.), ex * .37, ey * .37); am *= .45 + 1.1 * smoothstep(.35, .65, z2.r); lu *= (1. - .62 * min(1., smoothstep(.56, .80, z1.a * .75 + z2.a * .25) * am)) * (1. + .55 * min(1., smoothstep(.60, .84, 1.02 - z1.a * .7 - z2.b * .3) * am)); }
    #endif
    /* 넓게 잡은 중계 화면의 흙은 거의 한 가지 색이다: 화소 하나가 1~3 cm 를 덮으면 자국과 얼룩은 걷히고 물기 같은 큰 결만 남는다. 파인 홈·마운드·누 둘레는 덜 걷는다 */
    lu = mix(lu, exp2(wt + dm * .55) * (1. - .10 * tt) * (1. - .18 * dm), .50 * smoothstep(.006, .030, fw) * (1. - .6 * lw));
    vec3 dt = uC * pow(vec3(clamp(lu, .12, 2.6)), vec3(.94, 1.03, 1.10)) * (1. + wt * vec3(.0, .07, .12));
    /* 트랙 */
    if (trk > .001) { vec3 k = uT * mix(pow(vec3(lu), vec3(.95, 1., 1.05)), vec3(1. + (A.b * 2. - 1.) * .55 + (n4.g - .5) * .20 + (n2.r - .5) * .22), uTk); dt = mix(dt, k, trk * (1. - dirt)); nm *= 1. - trk * (1. - dirt) * .4; }
    /* 자리 지도의 높낮이 */
    #ifdef HQ
    if (lw > 0.) { vec2 tx = vec2(1.4 / 1024.), t0 = cl.xy + clamp(q, .004, .996) * cl.zw, gx = ax / sz * cl.zw, gy = ay / sz * cl.zw; float hx = GR(tL, t0 + vec2(tx.x * .66667, 0.), gx, gy).b - GR(tL, t0 - vec2(tx.x * .66667, 0.), gx, gy).b, hy = GR(tL, t0 + vec2(0., tx.y), gx, gy).b - GR(tL, t0 - vec2(0., tx.y), gx, gy).b; vec2 sl = -vec2(hx, hy) * .08 / (2.8 / 1024. * sz * (cl.z < .5 ? 2. : 1.)) * wr; if (r < 4.6 || mr < 2.86) nm += sl * lw; else { vec2 s2 = uv.x < 13.7 ? -sl : uv.y < 13.7 ? sl : vec2(-sl.y, sl.x); nm += vec2(s2.x - s2.y, s2.x + s2.y) * .70710678 * lw; } }
    #endif
    /* 잔디 턱 아래: 부스러기가 쌓여 밝고, 바로 옆은 그늘 */
    dt *= 1. - .30 * smoothstep(-.05, .0, dd) * (1. - tf * .6); dt *= 1. + .10 * smoothstep(-.35, -.10, dd) * smoothstep(.0, -.06, dd);
    c = mix(c, dt, soil);
  }
  c = mix(c, uAs * (.85 + n2.r * .3), smoothstep(-.4, -.9, tr));
  /* ---- 흰 선 ---- */
  float L = 0., Lf = 0.; vec4 nc = vec4(n3.r * .55 + n4.r * .45, n4.g, 0., n4.a); vec2 bq = vec2(abs(p.x) - .98, p.y - .2159);
  vec2 fa = abs(dx) + abs(dy), fu = (abs(vec2(dx.x + dx.y, dx.y - dx.x)) + abs(vec2(dy.x + dy.y, dy.y - dy.x))) * .70710678; float f1 = abs(uv.y - .04) + step(uv.x, 1.62) * 9., f2 = abs(uv.x - .04) + step(uv.y, 1.62) * 9.; if (r < edgeR(a) + .2) Lf = f1 < f2 ? chk(f1, .10, fu.y, nc) : chk(f2, .10, fu.x, nc);
  float bl2 = bx(bq, vec2(.61, .915)), cb2 = bx(vec2(p.x, p.y + 1.62), vec2(.56, .90)); if (r < 4.6) { vec2 e1 = abs(bq) - vec2(.61, .915), e2 = abs(vec2(p.x, p.y + 1.62)) - vec2(.56, .90); Lf = max(Lf, chk(bl2, .10, e1.x > e1.y ? fa.x : fa.y, nc)); if (p.y < -.70) Lf = max(Lf, chk(cb2, .085, e2.x > e2.y ? fa.x : fa.y, nc) * .9); float kw = smoothstep(0., 1., (uWr - .30) * 2.4 + (n3.b - .5) * 1.25 + .16 + uSe.x * .55 * sign(p.x)) * lw; L = mix(Lf, min(lc.r * 1.25, 1.) * (.45 + .55 * smoothstep(.25, .75, n4.r + lc.r * .6 - .15)), kw); } else L = Lf * mix(1., .80 + .3 * n3.r, dirt);
  L = max(L, ln(uv.y + .914, .08, fu.y) * step(13.7, uv.x) * step(uv.x, 27.2) * .92); vec2 cb = vec2(abs(p.x) * .70710678 + p.y * .70710678 - 25.9, abs(p.x) * .70710678 - p.y * .70710678 - 6.1); float cy = min(cb.y, 1.1); /* 코치 자리: 파울 선 쪽 긴 선과 관중석 쪽으로 뻗은 짧은 선 둘, 뒤는 트여 있다 */ L = max(L, ln(bx(vec2(cb.x, cy), vec2(3.05, 1.5)), .08, abs(cb.x) - 3.05 > abs(cy) - 1.5 ? max(fu.x, fu.y) : min(fu.x, fu.y)) * step(cb.y, 1.5) * .85);
  L = clamp(L, 0., 1.); c = mix(c, vec3(.66, .64, .595) * (.86 + n4.r * .2), L * mix(.90, .80 + .2 * n4.g, dirt)); nm *= 1. - L * .45;
  /* ---- 홈플레이트 ---- */
  float pl = max(max(abs(p.x) - .216, p.y - .432), abs(p.x) - p.y), pk = ed(pl - .014, .003), pe = ed(pl + (n4.a - .5) * .010, .003); if (r < .8) { c = mix(c, vec3(.022), pk * .7); float sm = smoothstep(.40, .80, n3.r * .55 + n4.r * .35 + n2.b * .18 + uWr * .13); vec3 pc = mix(vec3(.62, .61, .575), uC * 1.25, sm * .42) * (.93 + n4.g * .10); pc *= 1. - .22 * smoothstep(-.02, .0, pl); c = mix(c, pc, pe); nm *= 1. - pe * .92; }
  /* ---- 대기 타석: 미끄럼 막는 깔개 ---- */
  float od = length(vec2(abs(p.x) - 11.4, p.y + 5.4)), oe = ed(od - .76, .008), ok = ed(od - .80, .03); if (od < 1.2) { c = mix(c, c * .55, ok * (1. - oe)); vec3 mt = uOD * (.72 + n4.g * .35); mt = mix(mt, vec3(.50), ln(od - .66, .045, max(fm, .004) * 2.) * .85); mt = mix(mt, uC, smoothstep(.40, .80, n3.r * .6 + n2.r * .5) * .55); c = mix(c, mt, oe); nm *= 1. - oe; }
  /* 담장 밑 그늘, 멀리서는 법선이 뭉개진다 */
  c *= mix(.58, 1., smoothstep(-.1, 1.1, tr)); nm *= 1. - smoothstep(.02, .22, fm); return c;
}`;
  const uniforms = (p, k, E, o) => ({ uF: V4(p.l, p.c, LL(p, 1), 0), uFe: { value: new T.Vector2(p.el || 1.35, p.er || 1.35) }, uNz: { value: noise() }, uGp: V4(k.pat || 0, o.mw[0], o.mw[1], o.ma), uG: V3(o.g), uTc: V3(o.tc), uTf: V4(o.tf, 1, o.ip || 0, 0), uWr: { value: .3 }, uSd: V4(0, 0, 0, 0), uSe: V4(0, .5, 1, 0) });
  const groundMat = (park, q) => {
    const { p, k, E } = park, o = park.gk, m = new T.MeshLambertMaterial({ color: '#ffffff' }), W = o.lk ? park.keep(letterTex(o, park)) : null;
    const U = Object.assign({}, park.gu, { tG: TX.tG, tA: TX.tA, tB: TX.tB, tL: TX.tL, uOk: TX.uOk, tW: { value: W || px(0, 0, 0).value }, uC: V3(o.c), uT: V3(o.t), uTk: { value: o.tk || 0 }, uLt: o.lk === 3 ? V4(1, 15, 5.2, -8.1) : o.lk === 2 ? V4(1, 11.5, 4.0, -6.9) : V4(o.lk ? 1 : 0, 15, 5.0, -6.5), uOD: { value: new T.Color(E.home || '#444').lerp(new T.Color('#3a3a3c'), .22).multiplyScalar(.46) }, uAs: { value: new T.Color(E.k === 'day' ? '#7E8285' : '#4A4F55') }, uDm: { value: p.dome ? 1 : 0 } });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + ['#define LQ 1\n', '', '#define HQ 1\n'][m.userData.q == null ? q : m.userData.q] + COM + 'float edgeR(float a){ return abs(a) < .8 ? fen(a) : 9999.; }\n' + FLD).replace('#include <map_fragment>', 'vec2 fNm; diffuseColor.rgb *= field(fNm);').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(fNm.x, 0., -fNm.y, 0.)).xyz);'); if (G.gsh) G.gsh(s); };
    m.userData.q = q; m.customProgramCacheKey = () => 'g4ground' + m.userData.q; m.userData.U = U; return m;
  };
  /* 홈 뒤 글자: r 흰 칠, g 연두 띠. 중견수 쪽 카메라에서 바로 읽힌다 */
  const letterTex = o => {
    const [c, g] = G3.cvs(1024, 340); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 340); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.lk === 1) { g.save(); g.translate(512, 246); g.scale(1, 1); g.font = `900 176px ${NF}`; const w = g.measureText(o.lt).width; g.scale(860 / w, 1); g.fillStyle = '#f00'; g.fillText(o.lt, 0, 0); g.restore(); g.fillStyle = '#f00'; g.beginPath(); g.moveTo(40, 96); g.lineTo(392, 62); g.lineTo(512, 30); g.lineTo(632, 62); g.lineTo(984, 96); g.lineTo(652, 90); g.lineTo(512, 66); g.lineTo(372, 90); g.closePath(); g.fill(); }
    else if (o.lk === 2) { g.fillStyle = '#0f0'; g.fillRect(0, 150, 1024, 156); g.save(); g.translate(512, 230); g.font = `900 132px ${NF}`; const w = g.measureText(o.lt).width; g.scale(900 / w, 1); g.fillStyle = '#f00'; g.fillText(o.lt, 0, 0); g.restore(); }
    else { g.strokeStyle = '#f00'; g.lineWidth = 13; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(512 + s * 40, 120); g.quadraticCurveTo(512 + s * 250, 40, 512 + s * 470, 150); g.quadraticCurveTo(512 + s * 260, 96, 512 + s * 40, 150); g.closePath(); g.fillStyle = '#700'; g.fill(); g.beginPath(); g.moveTo(512 + s * 60, 214); g.quadraticCurveTo(512 + s * 260, 170, 512 + s * 420, 250); g.stroke(); } }
    /* 중계 화면(중견수 쪽)에서 바로 읽히게 180도 돌린다 */
    const [c2, g2] = G3.cvs(1024, 340); g2.translate(1024, 340); g2.rotate(Math.PI); g2.drawImage(c, 0, 0); const t = new T.CanvasTexture(c2); t.colorSpace = T.NoColorSpace; t.anisotropy = 16; return t;
  };

  /* ---------- 땅 모양 ---------- */
  const PR = 2.76, PH = 2.70, MR = 2.78; /* 홈 주변 원판, 마운드 */
  const shape = (rad, n, cy, H) => { const P = [], I = [], S = 64; for (let i = 0; i <= n; i++) { const r = rad * (1 - i / n); for (let j = 0; j <= S; j++) { const a = j / S * Math.PI * 2, x = Math.cos(a) * r, y = cy + Math.sin(a) * r; P.push(x, H(x, y, i / n), -y); } } for (let i = 0; i < n; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const plane = () => { const s = new T.Shape(); s.moveTo(-165, -115); s.lineTo(165, -115); s.lineTo(165, 215); s.lineTo(-165, 215); s.closePath(); const h = new T.Path(); for (let j = 0; j <= 64; j++) { const a = -j / 64 * Math.PI * 2; h[j ? 'lineTo' : 'moveTo'](Math.cos(a) * PH, -.55 + Math.sin(a) * PH); } s.holes.push(h); const g = new T.ShapeGeometry(s, 1); g.rotateX(-Math.PI / 2); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
  const flat = g => { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g; };

  /* ---------- 잔디 잎 카드: 화면에 들어온 1m(멀면 2~3m) 칸에만 세운다 ---------- */
  const NP = 112; let CG = null;
  const cardGeo = () => { if (CG) return CG; const R = new FC.Rng(19), N = 460, P = [], C = [], I = []; for (let i = 0; i < N; i++) { const x = (i % 20 + R.next()) / 20 - .5, y = (Math.floor(i / 20) + R.next()) / 23 - .5, s = R.next(), v = R.i(0, 15); for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x, a, y); C.push(b, v, s, R.next()); } const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = CG = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 4)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); g.instanceCount = 0; return g; };
  class Cards {
    constructor(park) {
      const m = new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide, alphaToCoverage: true }), U = this.U = Object.assign({}, park.gu, { tC: TX.tC, uC: park.gm.userData.U.uC, tW: park.gm.userData.U.tW, uLt: park.gm.userData.U.uLt, uP: { value: Array.from({ length: NP }, () => new T.Vector4()) }, uS: { value: 1 }, uH: { value: .032 }, uMs: { value: 1 }, uR: { value: new T.Vector2(1, 0) } });
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; uniform vec4 uP[' + NP + ']; uniform float uS; uniform float uH; uniform vec2 uR; uniform vec3 uC; uniform sampler2D tW; uniform vec4 uLt; varying vec3 vG; varying vec3 vK;' + COM).replace('#include <begin_vertex>', `
vec4 P = uP[gl_InstanceID]; float qr = fract(sin(dot(P.xy, vec2(12.9898, 78.233))) * 43758.547); vec2 lp = position.xz; if (qr > .75) lp = -lp; else if (qr > .5) lp = vec2(lp.y, -lp.x); else if (qr > .25) lp = vec2(-lp.y, lp.x); vec2 bp = P.xy + lp * uS;
vec4 z1 = textureLod(uNz, bp / 41. + uSd.xy, 0.), z2 = textureLod(uNz, bp / 6.3 + uSd.yx, 0.), z3 = textureLod(uNz, bp * .83 + uSd.xy, 0.); vec2 uv2 = vec2(bp.x + bp.y, bp.y - bp.x) * .70710678, mm = bp - vec2(0., 17.94); float dd = dirtD(bp, uv2, length(mm), (z2.r - .5) * .085 + (z3.r - .5) * .060, 0.), rr = length(bp), td = trkD(bp, rr, atan(bp.x, bp.y), uv2) - 4.65 + (z2.r - .5) * .30;
float on = smoothstep(-.015, .03, dd) * step(.02, td) * step(.0, dd + (aC.z - .5) * .03); vec3 ve = cameraPosition - vec3(bp.x, 0., -bp.y); vec2 hv = -vec2(ve.x, -ve.z) / max(length(ve.xz), .01);
float tfv = uTf.x > 1.5 ? step(min(uv2.x, uv2.y), -.02) : uTf.x; vG = grassC(bp, uv2, mm, hv, 1. - clamp(ve.y / length(ve), 0., 1.), z1, z2, .25, tfv) * (.86 + aC.z * .30); vG = mix(vG, uC * .8, smoothstep(.10, .0, dd) * .30); if (uLt.x > .5) { vec2 lu = vec2(bp.x / uLt.y + .5, (bp.y - uLt.w) / uLt.z + .5); if (lu.x > 0. && lu.x < 1. && lu.y > 0. && lu.y < 1.) { vec4 pw = textureLod(tW, lu, 1.); vG = mix(vG, vec3(.150, .270, .045), pw.g * .92); vG = mix(vG, vec3(.58, .54, .455), pw.r * mix(.55, .95, tfv)); } }
float wl = min(abs(uv2.y - .04) + step(uv2.x, 1.62) * 9., abs(uv2.x - .04) + step(uv2.y, 1.62) * 9.); vec2 cbx = vec2(abs(bp.x) * .70710678 + bp.y * .70710678 - 25.9, abs(bp.x) * .70710678 - bp.y * .70710678 - 6.1), cbe = abs(cbx) - vec2(3.05, 1.5); if (cbx.y > -1.45) wl = min(wl, abs(max(cbe.x, cbe.y)) + .01);
wl = smoothstep(.066, .040, wl + (aC.z - .5) * .022 + (z3.r - .5) * .02) * step(fract(aC.w * 7.3 + aC.z * 3.1), .94); vG = mix(vG, vec3(.62, .60, .55) * (.82 + .3 * aC.z), wl * .93);
float hh = (1. - .35 * wl) * uH * (.62 + .60 * aC.w) * (.80 + .45 * z3.b) * on * P.z * mix(1., .62, tfv) * (1. - .35 * min(1., wearG(bp))); float ya = (aC.z - .5) * 1.3; vec2 rt = uR * cos(ya) + vec2(-uR.y, uR.x) * sin(ya); vec2 q2 = bp + rt * position.y * .048 * uS + (vec2(aC.z, aC.w) - .5) * .022 * aC.x; vec3 transformed = vec3(q2.x, hh * aC.x * 1.42, -q2.y); if (hh < .003) transformed = vec3(0., -9., 0.);
vK = vec3((mod(aC.y, 4.) + position.y * .49 + .5) * .25, (floor(aC.y * .25) + mix(.02, .98, aC.x)) * .25, aC.x);`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tC; uniform float uMs; varying vec3 vG; varying vec3 vK;').replace('#include <map_fragment>', 'vec4 cT = texture2D(tC, vK.xy); float cA = cT.a; cA = clamp((cA - .34) / max(fwidth(cA), .12) + .5, 0., 1.); if (cA < mix(.5, .06, uMs)) discard; cA = mix(1., cA, uMs); diffuseColor.rgb = vG * mix(vec3(1.), cT.rgb / (max(cT.a, .01) * vec3(.538, .591, .387)), .85) * mix(.60, 1.12, vK.z); diffuseColor.a = cA;').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); if (G.gsh) G.gsh(s);
      }; m.customProgramCacheKey = () => 'g4cards';
      const g = cardGeo().clone(); g.instanceCount = 0; const o = this.o = new T.Mesh(g, m); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; o.renderOrder = 1; this.last = ''; this.a = 1;
      o.onBeforeRender = (r, sc, cam) => this.pick(r, cam); park.g.add(o); this.park = park; this.v = new T.Vector3(); this.im = new T.Matrix4();
    }
    /* 보이는 땅을 칸으로 나눠 고른다 */
    pick(r, cam) {
      const g = this.o.geometry, H = r.getDrawingBufferSize(Cards.sz || (Cards.sz = new T.Vector2())).y; if (!cam.isPerspectiveCamera || !Ground.ok) { g.instanceCount = 0; return; } const e = cam.matrixWorld.elements, pe = cam.projectionMatrix.elements, cx = e[12], cy = -e[14], cz = e[13], fy = H * .5 * pe[5], rt = r.getRenderTarget(), ms = rt ? rt.samples > 0 : true; if (this.ms !== ms) { this.ms = ms; this.U.uMs.value = ms ? 1 : 0; }
      const ray = (sx, sy) => { const x = (sx + pe[8]) / pe[0], y = (sy + pe[9]) / pe[5], dx = e[0] * x + e[4] * y - e[8], dz = e[1] * x + e[5] * y - e[9], dy = -(e[2] * x + e[6] * y - e[10]), t = dz < -.004 ? Math.min(-cz / dz, 320) : 320; return [cx + dx * t, cy + dy * t, t]; };
      if (cz < .15) { g.instanceCount = 0; return; } const Q = [ray(-1.06, -1.06), ray(1.06, -1.06), ray(1.06, 1), ray(-1.06, 1)], pm = d => fy / Math.max(d, .1); let near = Math.min(Q[0][2], Q[1][2]); const far = Math.max(Q[2][2], Q[3][2]), px0 = pm(near) * .03; if (px0 < 7) { g.instanceCount = 0; return; }
      /* 먼 쪽은 잎이 7px 이하가 되는 곳에서 끊는다 */
      const dm = Math.min(far, fy * .03 / 7), k = clamp((dm - near) / Math.max(.01, far - near), .02, 1), A = Q[0], B = Q[1], C = Q[1].map((v, i) => lerp(v, Q[2][i], k)), D = Q[0].map((v, i) => lerp(v, Q[3][i], k)), pol = [A, B, C, D], ar = Math.abs((A[0] * B[1] - B[0] * A[1]) + (B[0] * C[1] - C[0] * B[1]) + (C[0] * D[1] - D[0] * C[1]) + (D[0] * A[1] - A[0] * D[1])) / 2;
      let S = ar < 58 ? 1 : ar < 230 ? 2 : ar < 620 ? 3 : 4, n = 0; const L = [], sg = Math.sign((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) || 1;
      for (let tr = 0; tr < 3; tr++) { L.length = 0; const x0 = Math.floor(Math.min(...pol.map(q => q[0])) / S), x1 = Math.ceil(Math.max(...pol.map(q => q[0])) / S), y0 = Math.floor(Math.min(...pol.map(q => q[1])) / S), y1 = Math.ceil(Math.max(...pol.map(q => q[1])) / S); if ((x1 - x0) * (y1 - y0) > 9000) { S++; continue; }
        for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const x = (i + .5) * S, y = (j + .5) * S; let ok = 1; for (let q = 0; q < 4 && ok; q++) { const a = pol[q], b = pol[(q + 1) % 4], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; if (((ex * (y - a[1]) - ey * (x - a[0])) / l) * sg < -S * .75) ok = 0; } if (!ok || !this.green(x, y, S)) continue; L.push([x, y, Math.hypot(x - cx, y - cy)]); } if (L.length <= NP) break; S++; }
      L.sort((a, b) => b[2] - a[2]); if (L.length > NP) L.splice(0, L.length - NP); const u = this.U.uP.value; for (const q of L) { const w = pm(Math.hypot(q[2], cz)) * .03; u[n++].set(q[0], q[1], clamp((w - 7) / 6, 0, 1), 0); } g.instanceCount = n; this.U.uS.value = S; const mx = (A[0] + B[0] + C[0] + D[0]) / 4 - cx, my = (A[1] + B[1] + C[1] + D[1]) / 4 - cy, ml = Math.hypot(mx, my) || 1; this.U.uR.value.set(-my / ml, mx / ml); this.n = n;
    }
    /* 칸 안에 잔디가 있는지 어림 */
    green(x, y, S) { const p = this.park.p, u = (x + y) * RT, v = (y - x) * RT, h = S * .75, r = Math.hypot(x, y), mr = Math.hypot(x, y - 17.94), fr = Math.abs(Math.atan2(x, y)) < .8 ? FC.fence(p, Math.atan2(x, y) * 180 / Math.PI) : 999; if (r < 3.96 - h || mr < 2.75 - h || r > fr - 4.5 + h) return false; if (u > -1.75 + h && v > -1.75 + h && mr < 28.96 - h) return Math.max(Math.abs(u - 13.715), Math.abs(v - 13.715)) < 12.2 + h; return true; }
  }

  const NC = [0, 1300, 3600];
  /* ---------- 흙덩이: 잔 알갱이 수천 개를 한 번에 그린다 ---------- */
  const clods = (park, n) => {
    const R = new FC.Rng(park.seed + 91), g = new T.OctahedronGeometry(1, 0), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), h = Math.sin(x * 7.1 + y * 5.3 + 1) * Math.cos(z * 6.7 + x * 3.1) * .28 + .95; P.setXYZ(i, x * h + z * .18, y * h, z * h - x * .12); } g.computeVertexNormals(); const gg = () => (R.next() + R.next() + R.next() - 1.5) * .82;
    const m = new T.MeshLambertMaterial({ color: '#ffffff' }), U = { uV: { value: 800 } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uV; varying float vCy;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal = normalize(transformedNormal) + normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz) * 1.5; vCy = (mat3(instanceMatrix) * position).y / max(1e-5, length(instanceMatrix[1].xyz));').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 cw = viewMatrix * modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float pr = length(instanceMatrix[0].xyz) * projectionMatrix[1][1] * uV / max(.1, -cw.z); if (pr < .5) gl_Position = vec4(2., 2., 2., 1.); }'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCy;').replace('#include <map_fragment>', 'diffuseColor.rgb *= .66 + .34 * smoothstep(-.35, .65, vCy);'); if (G.gsh) G.gsh(s); }; m.customProgramCacheKey = () => 'g4clod';
    const o = new T.InstancedMesh(g, m, n), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S = new T.Vector3(), X = new T.Vector3(), C = new T.Color(), c = park.gk.c; let i = 0; const bad = (x, y) => { const pl = Math.max(Math.abs(x) - .24, y - .45, Math.abs(x) - y - .03); return pl < 0 && y > -.03; };
    while (i < n) {
      let x, y, k = R.next(), big = 1; if (k < .40) { x = R.pick([-1, 1]) * .95 + gg() * 1.05; y = gg() * 1.3 - .05; } else if (k < .50) { x = gg() * .9; y = -1.55 + gg() * .9; } else if (k < .60) { const a = R.f(0, 6.283), r = 3.9 * Math.sqrt(R.next()); x = Math.cos(a) * r; y = Math.sin(a) * r; } else if (k < .76) { x = gg() * .9; y = 17.2 + gg() * 1.6; } else if (k < .88) { const b = R.pick([[19.4, 19.4], [-19.4, 19.4], [0, 38.8]]); x = b[0] + gg() * 1.9; y = b[1] + gg() * 1.9; } else { const a = R.f(-.78, .78), r = R.f(17.3, 28.4), e = [Math.sin(a) * r, 17.94 + Math.cos(a) * r]; x = e[0]; y = e[1]; }
      if (bad(x, y)) continue; const s = (.0024 + Math.pow(R.next(), 3.6) * .0085) * big, mr = Math.hypot(x, y - 17.94), z = mr < 2.74 ? G3.gh(x, y) + (mr < 2.6 ? hMound(x, y) : 0) : Math.hypot(x, y + .55) < PR ? hPlate(x, y) : 0; E.set(R.f(0, 6.28), R.f(0, 6.28), R.f(0, 6.28)); Q.setFromEuler(E); X.set(x, z + s * .32, -y); S.set(s * R.f(.8, 1.25), s * R.f(.6, .95), s * R.f(.8, 1.2)); M.compose(X, Q, S); o.setMatrixAt(i, M); const l = R.f(.70, 1.16), w = R.next(); C.setRGB(c[0] * l * lerp(1, 1.05, w), c[1] * l * lerp(.96, 1.1, w), c[2] * l * lerp(.9, 1.2, w)); o.setColorAt(i, C); i++;
    }
    o.frustumCulled = false; o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; o.onBeforeRender = r => { U.uV.value = r.getDrawingBufferSize(Cards.sz || (Cards.sz = new T.Vector2())).y * .5; }; park.g.add(o); return o;
  };

  /* ---------- 누와 투수판: 흙이 묻은 흰 고무 ---------- */
  /* 왼쪽 절반은 윗면, 오른쪽 절반은 옆면(아래로 갈수록 흙때) */
  const rubberTex = (seed, c, base) => {
    const [cv, g] = G3.cvs(256, 128), R = new FC.Rng(seed), q = c.map(v => Math.round(Math.pow(Math.min(1, v * 1.35), .4545) * 255)).join(','), blob = (x, y, r, col, a) => { const e = g.createRadialGradient(x, y, 0, x, y, r); e.addColorStop(0, `rgba(${col},${a})`); e.addColorStop(1, `rgba(${col},0)`); g.fillStyle = e; g.fillRect(x - r, y - r, r * 2, r * 2); };
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 256, 128); g.save(); g.beginPath(); g.rect(0, 0, 128, 128); g.clip();
    if (base) for (let i = 0; i < 70; i++) { const a = R.f(0, 6.283); blob(64 + clamp(Math.cos(a) * 88, -58, 58), 64 + clamp(Math.sin(a) * 88, -58, 58), R.f(5, 17), '196,150,74', R.f(.05, .24)); }
    for (let i = 0; i < 120; i++) blob(R.f(0, 128), R.f(0, 128), R.f(2, 11), q, R.f(.03, .20)); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${q},${R.f(.06, .26)})`; g.lineWidth = R.f(.5, 1.8); g.beginPath(); const x = R.f(0, 128), y = R.f(0, 128), a = R.f(0, 6.28), l = R.f(6, 34); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + R.f(-3, 3), y + Math.sin(a) * l * .5 + R.f(-3, 3), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.restore();
    const e = g.createLinearGradient(0, 128, 0, 30); e.addColorStop(0, `rgba(${q},.85)`); e.addColorStop(.35, `rgba(${q},.28)`); e.addColorStop(1, `rgba(${q},0)`); g.fillStyle = e; g.fillRect(130, 0, 126, 128); for (let i = 0; i < 90; i++) blob(R.f(138, 256), 128 - R.next() * R.next() * 120, R.f(3, 13), R.p(.6) ? q : '196,150,74', R.f(.05, .3)); return G3.tex(cv);
  };
  /* 모서리가 둥근 판: 반폭 hx, hy, 높이 h. dm 만큼 가운데가 봉긋하다 */
  const slab = (cx, cy, hx, hy, h, rot, z0, rd, dm = .16) => {
    const P = [], U = [], I = [], n = 24, c = Math.cos(rot), s = Math.sin(rot), base = Array.from({ length: n }, (_, i) => { const k = Math.floor(i / 6), a = (k * 90 + (i % 6) / 5 * 90) * Math.PI / 180, sx = [1, -1, -1, 1][k], sy = [1, 1, -1, -1][k]; return [sx * (hx - rd), sy * (hy - rd), Math.cos(a), Math.sin(a)]; });
    const ring = (e, z, f, side) => base.forEach(([x0, y0, a, b], i) => { const x = (x0 + a * (rd - e)) * f, y = (y0 + b * (rd - e)) * f, X = cx + x * c - y * s, Y = cy + x * s + y * c; P.push(X, z0(X, Y) + z, -Y); if (side == null) U.push((x / hx * .48 + .5) * .5, y / hy * .48 + .5); else U.push(.52 + .47 * Math.abs(((i / n * 4) % 2) - 1), side); });
    ring(0, -.02, 1, .02); ring(0, h * .70, 1, .62); ring(rd * .14, h * .90, 1, .80); ring(rd * .5, h, 1, .97); ring(rd * .5, h, 1); ring(rd * .5, h * (1 + dm * .55), .62); ring(rd * .5, h * (1 + dm * .92), .25);
    for (const r of [0, 1, 2, 4, 5]) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; I.push(a, b, a + n, a + n, b, b + n); } const t = 6 * n; for (let i = 1; i < n - 1; i++) I.push(t, t + i, t + i + 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const bases = park => {
    const c = park.gk.c, mk = (t, gs) => { const m = new T.MeshLambertMaterial({ map: park.keep(t) }); m.onBeforeCompile = s => { if (G.gsh) G.gsh(s); }; m.customProgramCacheKey = () => 'g4base'; for (const g of gs) { const o = park.add(g, m, { rs: 1 }); o.castShadow = true; } return m; }, z = () => 0; mk(rubberTex(park.seed + 4, c, 1), [[19.4, 19.4], [-19.4, 19.4], [0, 38.8]].map(([x, y]) => slab(x, y, .2286, .2286, .078, Math.PI / 4, z, .035))); mk(rubberTex(park.seed + 5, c), [slab(0, 18.44, .305, .076, .022, 0, (x, y) => G3.gh(x, y), .010, .02)]);
  };

  /* ---------- 그물: 화면 크기에 맞춰 줄이 얇아지면 옅어질 뿐 무늬가 생기지 않는다 ---------- */
  const netMat = E => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, uniforms: { uC: { value: new T.Color('#0c0e10') }, uA: { value: E.k === 'day' ? .62 : .52 }, uL: { value: E.k === 'night' ? .05 : .02 }, uCo: { value: new T.Vector2(30, 0) } }, vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 q = modelViewMatrix * vec4(position, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }', fragmentShader: `
uniform vec3 uC; uniform float uA; uniform float uL; uniform vec2 uCo; varying vec2 vU; varying float vD;
/* 줄 하나의 덮는 넓이(상자 필터): 줄 간격보다 픽셀이 크면 평균값으로 간다 */
float gl(float x, float w, float co){ float f = max(fwidth(x), 1e-5), h = f * (.75 + co); if (h > .48) return w; float d = abs(fract(x - .5) - .5); float c = clamp((min(d + h, w * .5) - max(d - h, -w * .5)) / (2. * h), 0., 1.); return mix(c, w, smoothstep(.12, .30, h)); }
void main(){ float w = .036, co = abs(vD - uCo.x) / max(vD, .3) * uCo.y, a = 1. - (1. - gl(vU.x, w, co)) * (1. - gl(vU.y, w, co)); a *= uA; if (a < .004) discard; gl_FragColor = vec4(uC + uL, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  Park.prototype.net = function (F) {
    const isD = q => q.z === 'f' && q.s > G3.DGS[0] && q.s < G3.DGS[1], N = F.filter(q => q.z === 'b' || (q.z === 'f' && q.s < 40)), hN = q => q.z === 'b' ? 11 : lerp(11, 4.5, clamp((q.s - 14) / 26, 0, 1)), e = new MB(), c = new MB(), d0 = N[0].d, bot = q => isD(q) ? 2.75 : this.fh(q), V = (q, h, r = 0) => [q.x + q.nx * r, q.y + q.ny * r, h], W1 = [1, 1, 1], K = 4, rows = [];
    for (let i = 0; i <= K; i++) { const t = i / K; rows.push(N.map(q => V(q, lerp(bot(q), hN(q), t), .02 + .23 * t - .10 * Math.sin(t * Math.PI)))); } e.grid(rows, (i, j) => [(N[j].d - d0) / .045, i / K * (hN(N[j]) - bot(N[j])) / .045], W1, true);
    const nm = netMat(this.E), no = this.add(e.geo(), nm, { ro: 3 }); this.nets = [no]; this.nq = N; no.onBeforeRender = rr => { const st = Ground.st, v = st && st.v; if (!v || st.r !== rr) return; const d = st.fd || Math.hypot(v.p[0] - v.t[0], v.p[1] - v.t[1], v.p[2] - v.t[2]); nm.uniforms.uCo.value.set(d, .075 * (v.ap == null ? 1 : v.ap) / (4 * Math.max(.2, v.h)) * rr.getDrawingBufferSize(Cards.sz || (Cards.sz = new T.Vector2())).y); }; for (const [h, r] of [[hN, .24], [bot, .02]]) c.grid([N.map(q => V(q, h(q) - .012, r)), N.map(q => V(q, h(q) + .012, r))], () => [0, 0], [.05, .05, .055], true);
    this.nets.push(this.add(c.geo(), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  };

  /* ---------- 흙먼지: 부피로 계산해 둔 먼지 덩이(빛·덮임)가 낮게 깔려 퍼지다 흩어지고, 알갱이가 튄다 ---------- */
  const BS = [[0, 0], [19.4, 19.4], [0, 38.8], [-19.4, 19.4]];
  /* 이 자리가 흙인가 */
  const clayAt = (x, y) => { if (Math.hypot(x, y) < 3.9 || Math.hypot(x, y - 17.94) < 2.7) return true; const u = (x + y) * RT, v = (y - x) * RT; return u > -1.6 && v > -1.6 && Math.hypot(x, y - 17.94) < 28.8 && Math.max(Math.abs(u - 13.715), Math.abs(v - 13.715)) > 12.3; };
  /* 미끄러진 자국: 땅 그림 위에 곱해지는 얇은 판(최근 14개). 파인 데는 젖어 어둡고 밀린 흙은 밝다 */
  class Marks {
    constructor(st) {
      const n = this.n = 24, g = new T.InstancedBufferGeometry(), at = () => new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute('iA', this.a = at()); g.setAttribute('iB', this.b = at()); g.instanceCount = 0; this.st = st; this.c = 0;
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { uNz: { value: noise() } }, vertexShader: `
attribute vec4 iA; attribute vec4 iB; varying vec2 vU; varying vec4 vS;
void main(){ vU = position.xz; vS = vec4(iA.zw, iB.z, iB.w); vec2 q = vec2(position.x * iA.z, position.z * iA.w), w = iA.xy + vec2(iB.x * q.x - iB.y * q.y, iB.y * q.x + iB.x * q.y); gl_Position = projectionMatrix * viewMatrix * vec4(w.x, .005, -w.y, 1.); }`, fragmentShader: `
uniform sampler2D uNz; varying vec2 vU; varying vec4 vS;
void main(){ vec2 q = vU * vS.xy; vec4 a = texture2D(uNz, q * vec2(.34, .9) + vS.z), b = texture2D(uNz, q * vec2(.16, 1.5) + vS.z * 1.7), c = texture2D(uNz, q * 1.9 + vS.z);
float y = abs(vU.y + (a.r - .5) * .55), x = vU.x + (a.b - .5) * .34, w = 1. - smoothstep(.42, .92, y), e = smoothstep(-1., -.62, x) * (1. - smoothstep(.70, .98, x)), m = w * e * vS.w;
float t = 1. - m * (.12 + .22 * smoothstep(.30, .75, b.r * .6 + c.r * .4)) + m * .20 * smoothstep(.56, .84, b.b) + e * vS.w * .16 * smoothstep(.40, .70, y) * (1. - smoothstep(.70, .98, y)) * smoothstep(.35, .7, c.b) + smoothstep(.62, .84, x) * (1. - smoothstep(.84, 1., x)) * w * vS.w * .20;
if (abs(t - 1.) < .004) discard; gl_FragColor = vec4(vec3(t) * mix(vec3(1.), vec3(1.02, .99, .95), clamp((1. - t) * 3., 0., 1.)), 1.); }` });
      const o = this.o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; o.visible = false; st.sc.add(o);
    }
    add(x0, y0, x1, y1, w, k = 1) { if (this.st.park !== this.pk) { this.pk = this.st.park; this.c = 0; } const l = Math.hypot(x1 - x0, y1 - y0) || 1, i = this.c++ % this.n; this.a.array.set([(x0 + x1) / 2, (y0 + y1) / 2, l / 2 + Math.min(.12, w * .5), w], i * 4); this.b.array.set([(x1 - x0) / l, (y1 - y0) / l, (this.c * .37) % 1, k], i * 4); this.o.geometry.instanceCount = Math.min(this.n, this.c); this.a.needsUpdate = this.b.needsUpdate = true; this.show(); }
    show() { this.o.visible = this.c > 0 && this.pk === this.st.park && this.st.q > 0; }
  }
  class Dust {
    constructor(st) {
      this.st = st; const n = this.n = 240, g = new T.InstancedBufferGeometry(), at = k => new T.InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(T.DynamicDrawUsage); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', this.a = at(4)); g.setAttribute('iB', this.b = at(4)); g.setAttribute('iC', this.d = at(4)); g.instanceCount = 0;
      const m = this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { tP: TX.tP, uNz: { value: noise() }, uL: { value: 1 }, uT: { value: 0 } }, vertexShader: `
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vU; varying vec2 vQ; varying vec4 vC; varying vec3 vZ;
void main(){ float s = iA.w, an = iB.y, hh = abs(iB.w); vec4 q = viewMatrix * vec4(iA.xyz, 1.); vec2 o = position.xy, r = vec2(o.x * cos(an) - o.y * sin(an), o.x * sin(an) + o.y * cos(an)); if (iB.w < 0.) r.x = -r.x; q.xy += o * s * vec2(1., hh); vZ = vec3(iA.y - fract(iB.z) + o.y * s * hh * viewMatrix[1][1], iB.z, iC.w); vQ = vec2(dot(iA.xyz, vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])) + o.x * s, iA.y + o.y * s * hh); float c = floor(mod(iB.z, 4.)); vU = iB.z > 7.5 ? o : (r * .47 + .5 + vec2(mod(c, 2.), floor(c * .5))) * .5; vC = vec4(iC.rgb, iB.x); gl_Position = projectionMatrix * q; }`, fragmentShader: `
uniform sampler2D tP; uniform sampler2D uNz; uniform float uL; uniform float uT; varying vec2 vU; varying vec2 vQ; varying vec4 vC; varying vec3 vZ;
/* 덩이마다 테두리가 보이지 않게: 덩이 그림은 가운데만 짙은 봉우리이고, 바람 따라 흐르는 잡음 하나가 모든 덩이를 함께 찢어 한 구름처럼 보인다. 오래될수록 엷은 데부터 삭는다 */
void main(){ float a; vec3 c = vC.rgb * uL; if (vZ.y > 7.5) { float d = dot(vU, vU); a = 1. - smoothstep(.55, 1., d); c *= .75 + .35 * vU.y; } else { vec4 t = texture2D(tP, vU); vec2 g = vec2(vQ.x * .83 + vQ.y * .56, vQ.y * .83 - vQ.x * .56); float nz = texture2D(uNz, g * vec2(.30, .42) - uT * vec2(.05, .10)).r * .46 + texture2D(uNz, g * vec2(.9, 1.2) + vec2(.4, 0.) - uT * vec2(.16, .30)).b * .36 + texture2D(uNz, vQ * vec2(2.1, 2.3) + vec2(.1, .7) - uT * vec2(.36, .6)).r * .18, lo = .28 + .24 * vZ.z; a = min(1., 1.35 * t.a * smoothstep(0., .9, t.a) * smoothstep(lo - .10, lo + .24, nz)) * smoothstep(-.02, .16, vZ.x); c *= .72 + .40 * t.r + .45 * (nz - .5); } a *= vC.a; if (a < .003) discard; gl_FragColor = vec4(c, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
      const o = this.o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; st.sc.add(o); this.q = []; this.E = []; this.pm = new WeakMap(); this.mk = new Marks(st); this.z0 = 0;
    }
    /* 마른 먼지는 흙보다 밝고 색이 바랬다 */
    col() { const p = this.st.park, c = p && p.gk ? p.gk.c : CB; return [.52, .43, .34].map((v, i) => lerp(Math.min(.5, c[i] * 1.45), v, .72)); }
    puff(x, y, z, k, C, a, dir, lo) { const R = v => (Math.random() * 2 - 1) * v, v = .5 + Math.random() * .8, b = .95 + Math.random() * .10; this.q.push({ g0: this.z0, x: x + R(.12 * k), y: y + R(.12 * k), z: this.z0 + z + Math.random() * .04, vx: R(1.05 * k) + (dir ? dir[0] * v : 0), vy: R(1.05 * k) + (dir ? dir[1] * v : 0), vz: (z > .5 ? R(.4) : .15 + Math.random() * .75) * k, g: -.06, d: 2.6, t: 0, l: (.85 + Math.random() * .95) * (.5 + .5 * k), s: .07 + .12 * k, s1: (.52 + Math.random() * .55) * k * (lo ? 1.25 : 1), a: a * (.75 + Math.random() * .5), r: R(.42), w: R(.22), f: Math.floor(Math.random() * 4), h: (lo ? .34 + Math.random() * .30 : .60 + Math.random() * .34) * (Math.random() < .5 ? -1 : 1), c: C.map(q => q * b) }); }
    wisp(x, y, C, dir) { const R = v => (Math.random() * 2 - 1) * v, v = .8 + Math.random() * .9; this.q.push({ g0: this.z0, x: x + R(.15), y: y + R(.15), z: this.z0 + .05, vx: dir[0] * v + R(.5), vy: dir[1] * v + R(.5), vz: .9 + Math.random() * 1.5, g: -2.2, d: 1.9, t: 0, l: .45 + Math.random() * .5, s: .04, s1: .18 + Math.random() * .24, a: .20 + Math.random() * .14, r: R(.6), w: R(.5), f: Math.floor(Math.random() * 4), h: 1, c: C }); }
    bits(x, y, z, n, k, C, dir) { const R = v => (Math.random() * 2 - 1) * v; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (.4 + Math.random() * 1.9) * Math.sqrt(k), b = .72 + Math.random() * .55; this.q.push({ g0: this.z0, x: x + R(.10), y: y + R(.10), z: this.z0 + Math.max(.02, z), vx: Math.cos(a) * v + (dir ? dir[0] * 1.3 : 0), vy: Math.sin(a) * v + (dir ? dir[1] * 1.3 : 0), vz: (z > .5 ? .3 : .5) + Math.random() * 1.7 * Math.sqrt(k), g: -9.8, d: .35, t: 0, l: .35 + Math.random() * .45, s: .0022 + Math.pow(Math.random(), 2.2) * .0062, s1: 0, a: .92, r: 0, w: 0, f: 8, h: 1, c: C.map(q => q * b) }); } }
    /* 예전 dust(x, y, z, n, c, k) 와 같은 인자 + dir [vx, vy]. c 가 흰색에 가까우면 분필·가죽 가루, 초록이면 뜯긴 잔디(인조잔디는 검은 고무 알갱이), 없으면 흙. 누 앞에서 크게 부르면(슬라이딩) 미끄러지는 길을 따라 잇달아 피어오른다 */
    add(x, y, z = .05, n = 14, c, k = 1, dir) {
      const p = this.st.park, o = p && p.gk; this.z0 = G3.gh && z < .5 ? G3.gh(x, y) : 0; if (c && c[1] > c[0]) { const tf = o && o.tf === 1; this.bits(x, y, z, Math.round(n * .8), k, tf ? [.012, .012, .013] : [.075, .13, .03]); if (!tf) this.puff(x, y, z, k * .7, [.22, .26, .13], .10); return this.trim(); }
      const pow = c && Math.min(c[0], c[1], c[2]) > .62, C = pow ? [.62, .61, .58] : this.col(), cl = o ? o.c : CB; if (!pow && z < .3 && !clayAt(x, y)) k *= .8; const a = pow ? .30 : n >= 14 && z < .3 && !dir ? .50 : .52, h0 = Math.hypot(x, y) || 1; /* 땅볼이 처음 닿은 자리 */ if (c && !pow && !dir && n === 6 && z < .06 && h0 > 3 && clayAt(x, y)) this.mk.add(x - x / h0 * .07, y - y / h0 * .07, x + x / h0 * .10, y + y / h0 * .10, .07, .8);
      if (!c && !dir && n >= 14 && z < .3) { let b = null, d = 5.2; for (const q of BS) { const e = Math.hypot(q[0] - x, q[1] - y); if (e < d) { d = e; b = q; } } if (b && d > .5) { const u = (b[0] - x) / d, v = (b[1] - y) / d; this.E.push({ x, y, u, v, L: d - .25, t: 0, T: .50, e: 0, k, C, cl }); if (b !== BS[0]) this.mk.add(x + u * .1, y + v * .1, b[0] - u * .34, b[1] - v * .34, .24 + Math.random() * .10); } }
      const N = Math.max(1, Math.min(13, Math.round(n * .5))); for (let i = 0; i < N; i++) this.puff(x, y, z > .3 ? z : .03, z > .5 ? k * .55 : k, C, a, dir, n >= 14 && !dir); if (!pow) this.bits(x, y, z, Math.round(n * .9), k, cl.map(v => v * 1.05), dir); this.trim();
    }
    trim() { while (this.q.length > this.n) this.q.shift(); this.o.visible = this.q.length > 0; }
    /* 발이 흙을 딛는 순간(발끝 뼈가 들렸다 내려온 때): 달리는 발은 뒤로 차고, 투수가 내딛는 발은 앞으로 민다 */
    steps(dt) {
      if (!G.men || dt <= 0) return; const rest = G.R ? G.R[52] : .03;
      for (const m of G.men) {
        const ob = m.obj, P = m.rig && m.rig.p; if (!P || !ob || !ob.parent) continue; ob.updateWorldMatrix(true, false); const e = ob.matrixWorld.elements, x = e[12], y = -e[14]; let s = this.pm.get(m); if (!s) { this.pm.set(m, s = { x, y, f: [new Float32Array(7), new Float32Array(7)] }); continue; }
        const vx = (x - s.x) / dt, vy = (y - s.y) / dt, v = Math.hypot(vx, vy); s.x = x; s.y = y;
        for (let i = 0; i < 2; i++) {
          const j = i ? 63 : 51, a = P[j], b = P[j + 1], c = P[j + 2], F = s.f[i], wx = e[0] * a + e[4] * b + e[8] * c + x, wy = -(e[2] * a + e[6] * b + e[10] * c) + y, u = (wx - F[0]) / dt, w = (wy - F[1]) / dt, sp = Math.hypot(u, w), cut = Math.abs(b - F[2]) > .16 || sp > 24; F[0] = wx; F[1] = wy; F[2] = b; if (cut) { F[3] = F[4] = 0; continue; }
          const h = b - rest; if (h > .07) { F[3] = Math.max(F[3], h); F[4] = Math.max(F[4] * .9, sp); F[5] = lerp(F[5], u, .4); F[6] = lerp(F[6], w, .4); continue; } if (h > .035 || F[3] <= 0) continue;
          const pk = F[3], fs = F[4], run = v > 3.4; F[3] = F[4] = 0; if (v > 12 || !(run || pk > .14 && fs > 1.6) || !clayAt(wx, wy)) continue; const cl = this.st.park && this.st.park.gk ? this.st.park.gk.c : CB, C = this.col(), D = run ? [-vx * .10, -vy * .10] : [F[5] * .30, F[6] * .30], k = run ? .34 : Math.min(.46, .22 + fs * .05);
          this.z0 = G3.gh ? G3.gh(wx, wy) : 0; for (let n = run ? 2 : 3; n--;) this.puff(wx, wy, .02, k * (.8 + .4 * Math.random()), C, .42, D); this.bits(wx, wy, .03, run ? 5 : 8, .5, cl, D); this.trim();
        }
      }
    }
    tick(dt) {
      this.mk.show(); this.steps(dt); for (const e of this.E) { e.t += dt; const u = Math.min(1, e.t / e.T), s = e.L * (1 - (1 - u) * (1 - u)), sp = (1 - u) * 2.4; this.z0 = 0; for (e.e += dt * 30; e.e > 1; e.e--) { this.puff(e.x + e.u * s, e.y + e.v * s, .03, e.k * (1.05 - .25 * u), e.C, .50, [e.u * sp, e.v * sp], 1); if (Math.random() < .55) this.wisp(e.x + e.u * (s + .3), e.y + e.v * (s + .3), e.C, [e.u * sp, e.v * sp]); this.bits(e.x + e.u * s, e.y + e.v * s, .03, 3, e.k, e.cl, [e.u * sp, e.v * sp]); } } if (this.E.length) { this.E = this.E.filter(e => e.t < e.T); this.trim(); }
      const U = this.m.uniforms.uT; if (!this.q.length) { U.value = 0; this.o.visible = false; this.o.geometry.instanceCount = 0; return; } U.value += dt; const E = this.st.park && this.st.park.E, k = E ? E.k : 'night'; this.m.uniforms.uL.value = G.lt && G.lt.k ? G.lt.k * .84 : k === 'day' ? 2.1 : 1.2; const q = this.q = this.q.filter(a => (a.t += dt) < a.l), A = this.a.array, B = this.b.array, D = this.d.array;
      q.forEach((a, i) => { const e = Math.exp(-a.d * dt), big = a.f < 8, w = big ? Math.min(1, a.t * 1.6) * dt : 0; a.vx *= e; a.vy *= e; a.vz = a.vz * (big ? e : 1) + a.g * dt; a.x += a.vx * dt + .26 * w; a.y += a.vy * dt - .12 * w; a.z += a.vz * dt; const gr = a.g0 + .012; if (a.z < gr) { a.z = gr; if (!big) { a.vz *= -.25; a.vx *= .5; a.vy *= .5; } else a.vz = 0; } const u = a.t / a.l, s = a.s1 ? lerp(a.s, a.s1, 1 - Math.pow(1 - u, 2.4)) : a.s; A.set([a.x, a.z + (big ? s * Math.abs(a.h) * .55 : 0), -a.y, s], i * 4); B.set([a.a * (big ? Math.pow(1 - u, .9) * Math.min(1, u * 16 + .2) : Math.min(1, (1 - u) * 6)), a.r + a.w * a.t, a.f + Math.min(.49, a.g0), a.h], i * 4); D.set([a.c[0], a.c[1], a.c[2], u], i * 4); }); this.o.geometry.instanceCount = q.length; this.a.needsUpdate = this.b.needsUpdate = this.d.needsUpdate = true;
    }
  }

  /* ---------- 구장에 끼우기 ---------- */
  const Ground = G.Ground = {
    ok: false, load, gk, TX, GK, clayAt,
    /* 무대가 만들어질 때: 먼지를 새것으로 */
    fx(st) { Ground.st = st; const uq = st.useQ; st.useQ = q => { uq.call(st, q); if (st.park && st.park.groundQ) st.park.groundQ(q); }; const d = st.dust4 = new Dust(st), f = st.fx, tk = f.tick, cl = f.clear; f.dust = (...a) => d.add(...a); f.tick = dt => { tk.call(f, dt); d.tick(dt); }; f.clear = () => { cl.call(f); d.q.length = d.E.length = 0; d.o.visible = false; }; }
  };
  const og = Park.prototype.ground, op = Park.prototype.props, os = Park.prototype.score, od = Park.prototype.dens;
  Park.prototype.ground = function () {
    if (!FC.Bin) return og.call(this); const q = this.q, o = this.gk = tint(gk(this.p, this.k), this.E.k); load(q).then(() => { if (!this.gone) this.dig(); }).catch(() => { }); this.gu = uniforms(this.p, this.k, this.E, o); this.reseed(); const m = this.gm = groundMat(this, q); this.add(plane(), m, { rs: 1 });
    this.gP = this.add(shape(PR, 26, -.55, (x, y, t) => t ? 0 : -.006), m, { rs: 1 }); this.gM = this.add(shape(MR, 26, 17.94, (x, y, t) => G3.gh(x, y) + (t ? .003 : -.004)), m, { rs: 1 }); if (HT) this.dig(); this.gq = -1; this.groundQ(q);
  };
  /* 품질: 2 잎 카드·잔 높낮이까지, 1 흙덩이 일부, 0 단순한 셰이더 */
  Park.prototype.groundQ = function (q) { if (q === this.gq || !this.gm) return; this.gq = q; const m = this.gm; load(q).catch(() => { }); m.userData.q = q; m.needsUpdate = true; if (q > 1 && !this.gc) this.gc = new Cards(this); if (this.gc) this.gc.o.visible = q > 1; if (q > 0 && !this.gd) this.gd = clods(this, NC[2]); if (this.gd) { this.gd.visible = q > 0; this.gd.count = NC[q]; } };
  /* 자리 지도대로 땅을 파낸다 */
  Park.prototype.dig = function () { if (this.dug4 || !HT || !this.gP) return; this.dug4 = 1; const f = (o, H) => { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, H(P.getX(i), -P.getZ(i))); P.needsUpdate = true; }; f(this.gP, (x, y) => { const r = Math.hypot(x, y + .55); return r > PR - .01 ? -.006 : hPlate(x, y) * clamp((PH - .12 - r) / .3, 0, 1); }); f(this.gM, (x, y) => { const r = Math.hypot(x, y - 17.94); return r > MR - .02 ? -.004 : G3.gh(x, y) + .003 + hMound(x, y) * clamp((MR - .1 - r) / .3, 0, 1); }); if (this.gd) { this.g.remove(this.gd); this.gd.geometry.dispose(); this.gd.material.dispose(); this.gd = clods(this, NC[2]); this.gd.count = NC[this.gq]; this.gd.visible = this.gq > 0; } };
  Park.prototype.props = function () { if (!this.gk) return op.call(this); op.call(this); bases(this); };
  /* 경기마다: 잔디 얼룩과 닳은 자리, 끌개 돈 자리, 어느 타석이 더 파였는지, 물을 얼마나 뿌렸는지 */
  Park.prototype.reseed = function () { if (!this.gu) return; const R = new FC.Rng((this.gsd() ^ 0x6a09) >>> 0), S = () => R.f(-1, 1), g = this.gu; g.uSd.value.set(R.next(), R.next(), S(), S()); g.uSe.value.set((R.p(.5) ? 1 : -1) * R.f(.15, .85), 0, R.f(.65, 1.35) * (this.k.ft ? .4 : 1) /* 미국 구장 잔디는 거의 안 닳는다 */, S()); this.wet4 = R.f(.45, 1.15) * (this.p.dome ? .6 : 1); this.damp4(0); };
  Park.prototype.damp4 = function (t) { this.gu.uSe.value.y = this.wet4 * (t < 5 ? .85 * Math.exp(-t * .42) : .75 * Math.exp(-(t - 5) * .5)); };
  Park.prototype.score = function (s) { os.call(this, s); if (this.gu && s && s.inn) { const t = s.inn - 1 + (s.top ? 0 : .5); this.gu.uWr.value = clamp(.30 + t / 8 * .7, .3, 1); this.damp4(t); } };
  const ox = Park.prototype.dispose; Park.prototype.dispose = function () { this.gone = 1; ox.call(this); };
  const lp = G3.loadPark; G3.loadPark = () => Promise.all([lp(), load(LQ > 1 ? 2 : 1).catch(() => { })]);
})(typeof window !== 'undefined' ? window : globalThis);

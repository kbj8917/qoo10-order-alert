/* 관중: 지어낸 사람들의 사진 같은 그림판(m-crowd) 한 장을 자리마다 돌려 쓴다. 한 번의 그리기로 2만 명 안팎.
   그림판은 밝기(R8)와 색·옷·윤곽(RGBA8, 반 크기) 두 장으로 나눠 기억 장치를 절반으로 줄인다.
   윗옷은 구단 색으로 칠하고 가슴에는 구단 글자를 얹는다. 시선은 그라운드를 향하고, 응원 정도에 따라 앉기·손뼉·일어서기를 저마다 다른 때에 한다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3, G4 = FC.G4; if (!T || !G3 || !G3.Park) return;
  const { clamp, lerp } = FC, P = G3.Park.prototype, N = 'm-crowd', rgb = G3.rgbL, { mix, lum } = G3;

  /* ---------- 그림판 불러오기 ---------- */
  const U1 = (v, f) => { const t = new T.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return { value: t }; }, CT = { y: U1([90, 90, 90, 255]), c: U1([128, 128, 0, 0]), i: U1([0, 0, 0, 0]), ok: { value: 0 }, m: null, bm: null, r: null };
  const dec = k => { const b = FC.Bin.get(N)[k]; return (root.createImageBitmap ? root.createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : Promise.reject()).catch(() => FC.Bin.img(N, k)); };
  const pull = () => Promise.all([dec('y'), dec('c')]).then(b => { CT.bm = b; CT.r = null; });
  G3.crowdMeta = () => CT.m;
  G3.loadCrowd = () => CT.p || (CT.p = FC.Bin ? FC.Bin.load(N).then(() => { CT.m = FC.Bin.get(N).meta; return pull(); }).catch(() => { }) : Promise.resolve());
  /* 손팻말에 쓰는 말 */
  const SGT = { ko: n => [['홈런 한 방', '부탁해요!'], ['오늘은', '우리가 이긴다'], ['첫 직관', '승리 요정'], ['엄마 나', 'TV 나왔어'], ['연차 쓰고', '왔습니다'], ['안타 치면', '치킨 쏜다'], [n, '사랑해♥'], ['끝까지', '함께해요']], en: () => [['HI MOM!'], ['MY FIRST', 'GAME EVER'], ['HIT IT', 'HERE'], ['HOME RUN', 'PLEASE'], ['I SKIPPED', 'SCHOOL'], ['BEST', 'FANS EVER'], ['GO GO GO'], ['BIRTHDAY', 'TODAY']] }, glyphs = () => (G3.words ? G3.words() : '') + SGT.ko('').flat().join('') + '최강';
  /* 웹 글꼴은 글자 묶음별로 나뉘어 늦게 온다. 광고와 전광판에 쓰는 글자를 먼저 받아 둔다(안 오면 2.5초 뒤에 그냥 시작) */
  let fp = null; const fonts = () => fp || (fp = !(document.fonts && document.fonts.load) ? Promise.resolve() : Promise.race([Promise.all([['40px "Black Han Sans"', glyphs()], ['700 24px "Pretendard Variable"', G3.words ? G3.words() : ''], ['40px "Graduate"', '0123456789ABC'], ['600 24px "Barlow Condensed"', '0123456789ABC']].map(([f, t]) => document.fonts.load(f, t || 'A').catch(() => 0))), new Promise(r => setTimeout(r, 2500))]));
  const lp = G3.loadPark; G3.loadPark = () => { if (G3.loadAds) G3.loadAds(); /* 기다리지 않는다. 늦게 오면 광고판만 다시 그린다 */ return Promise.all([lp(), G3.loadCrowd(), fonts()]).then(() => { G3.parkOk = true; }); };
  /* 그림 두 장을 화질에 맞는 크기의 질감으로 옮긴다(그래픽 칩에서 한 번). 메모리 q2 22MB, q1 14MB(밝기는 그대로, 색만 절반), q0 6MB */
  const bake = (r, q) => {
    const M = CT.m, B = CT.bm; if (!B) { if (CT.r && CT.r !== r && !CT.w) { CT.w = 1; pull().then(() => { CT.w = 0; }); } return; }
    const k = q > 0 ? 1 : 2, k2 = q > 1 ? 1 : 2, src = b => { const t = new T.Texture(b); t.format = T.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }, rt = (w, h, f) => new T.WebGLRenderTarget(w, h, { format: f, type: T.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 2 });
    const sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const VS = 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', mk = fs => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null } }, vertexShader: VS, fragmentShader: 'varying vec2 v; uniform sampler2D t;\n' + fs });
    const m = new T.Mesh(g); m.frustumCulled = false; sc.add(m); const old = r.getRenderTarget(), ac = r.autoClear, su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = true;
    const go = (b, w, h, f, fs) => { const t = src(b), o = rt(w, h, f), a = mk(fs); a.uniforms.t.value = t; m.material = a; r.setRenderTarget(o); r.render(sc, cam); t.dispose(); a.dispose(); return o; };
    const y = go(B[0], M.W / k, M.H / k, T.RedFormat, 'void main(){ gl_FragColor = vec4(texture2D(t, v).r, 0., 0., 1.); }'), c = go(B[1], M.W / 2 / k2, M.H / 2 / k2, T.RGBAFormat, 'void main(){ vec2 h = v * .5; gl_FragColor = vec4(texture2D(t, h + vec2(0., .5)).r, texture2D(t, h + vec2(.5)).r, texture2D(t, h).r, texture2D(t, h + vec2(.5, 0.)).r); }');
    r.setRenderTarget(old); r.autoClear = ac; r.shadowMap.autoUpdate = su; g.dispose(); for (const b of B) if (b.close) b.close(); CT.bm = null; if (CT.rt) CT.rt.forEach(x => x.dispose()); CT.rt = [y, c]; CT.y.value = y.texture; CT.c.value = c.texture; CT.r = r;
    /* 칸마다 가슴 글자 자리와 목 높이, 바라보는 쪽 */
    const n = M.n, d = new Float32Array(n * 12); M.an.forEach((a, i) => d.set(a, i * 4)); M.ps.forEach((a, i) => d.set([a[0], a[1], a[2], a[3] || a[0]], (n + i) * 4)); (M.hd || []).forEach((a, i) => d.set(a, (n * 2 + i) * 4)); const t = new T.DataTexture(d, n, 3, T.RGBAFormat, T.FloatType); t.needsUpdate = true; CT.i.value = t; CT.ok.value = 1;
  };

  /* ---------- 그리는 재질 ---------- */
  /* 한 사람의 지금 자세: 사람 그림과 응원 막대가 같은 식을 쓴다. iA = (응원석 정도, 무리, 그늘, 햇빛), 무리 0 원정 1 홈 2 섞임 3 앉은 채 4 서 있는 사람 */
  const POSE = `attribute vec4 iP; attribute vec4 iA; attribute vec4 iC; uniform highp sampler2D tI; uniform float uT; uniform float uH; uniform float uA; uniform vec2 uB; uniform vec4 uE0; uniform vec4 uE1; uniform vec2 uCp; uniform float uK; uniform vec3 uAm; uniform vec3 uSu; uniform vec3 uLk; uniform vec3 uS0; uniform vec3 uS2; uniform vec3 uS3;
vec3 off; float s1, s2, s3, ch, e, up, cl, st, dn, bk, cell, ph, fl, sc, cT, sT; vec3 sz, rt; vec4 an, ps;
float rv, cp; float h1(float x){ return fract(sin(x * 12.9898) * 43758.5453); }
/* 터진 순간의 반응(v = 시작, 세기, 길이, 무리): 사람마다 알아채는 때와 서 있는 시간이 다르고, 세기만큼만 일어선다 */
float react(vec4 v, float g){ float x = uT - v.x; if (v.y < .01 || x < 0. || x > v.z * 1.5 + 3.) return 0.; float q = iP.w + v.x * .37, a = h1(q * 13.7), b = h1(q * 5.9), m = g > 2.5 ? 0. : g > 1.5 ? .62 : 1. - abs(g - v.w), d = .08 + .95 * b * b + .35 * a * b, L = v.z * (.38 + .95 * h1(q * 3.1)); return step(a, v.y * m) * smoothstep(0., .40, x - d) * (1. - smoothstep(0., .65, x - d - L)); }
void pose(){
 s1 = fract(iP.w * 7.13); s2 = fract(iP.w * 3.77); s3 = fract(iP.w * 5.31); float g = iA.y; ch = g > 2.5 ? 0. : g > 1.5 ? max(uH, uA) * .7 : g > .5 ? max(uH, uB.y * iA.x) : max(uA, uB.x * iA.x); off = vec3(0.);
 /* 저마다 다른 문턱: 응원이 커지면 하나둘 일어선다 */
 float th = fract(s2 + floor(uT * .055 + s3 * 7.) * .381) * .94 + .055, sl = floor(uT * .27 + s3 * 9.); rv = max(react(uE0, g), react(uE1, g)); cp = g > 2.5 ? 0. : g > 1.5 ? max(uCp.x, uCp.y) * .8 : g > .5 ? uCp.y : uCp.x; e = max(smoothstep(th - .03, th + .05, ch), rv); up = step(.5, e); cl = step(h1(sl + iP.w * 31.7), .07 + ch * .80 + cp) * (1. - up) * step(g, 2.5);
 st = step(3.5, g); dn = step(4.5, g); cell = up > .5 ? iC.z : cl > .5 ? iC.y : iC.x; if (dn > .5) { float b = mod(floor(uT * 1.1), 3.); cell = b < .5 ? iC.x : b < 1.5 ? iC.y : iC.z; } an = texelFetch(tI, ivec2(int(cell + .5), 0), 0); ps = texelFetch(tI, ivec2(int(cell + .5), 1), 0);
 sz = st > .5 ? uS3 : up > .5 ? uS2 : uS0; rt = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 lk = normalize(uLk - iP.xyz); vec2 tc = normalize(cameraPosition.xz - iP.xz); bk = (1. - smoothstep(-.22, .02, dot(normalize(lk.xz), tc))) * (1. - dn); /* 뒤에서 본 사람 */
 if (st > .5 && dn < .5 && iA.x > .01) { float w = fract(uT * .062 + s1), d = abs(w * 4. - 2.) * 2.2 - 2.2; vec2 o = -normalize(lk.xz); off = vec3(o.x, iA.x, o.y) * d; off.y += abs(sin(uT * 5.6 + s2 * 6.)) * .03; if (w > .5) bk = 1. - bk; } /* 통로를 오르내리는 사람 */
 float lx = dot(lk, rt); fl = abs(lx * ps.y) > .04 ? sign(lx * ps.y) * (s2 < .12 ? -1. : 1.) : s3 > .5 ? -1. : 1.; /* 열에 하나는 옆 사람 쪽을 본다 */ if (g < 2.5) off.y += (h1(iP.w * 2.31) - .5) * .07 * (1. - up); if (dn > .5) fl = mod(floor(uT * .366), 2.) > .5 ? -1. : 1.;
 ph = s1 * mix(6.28, 1.1, iA.x); sc = (.925 + s2 * .145) * uK; float tl = (s3 - .5) * .10 * (1. - st); cT = cos(tl); sT = sin(tl); }
/* 칸 안 자리(x -.5~.5, y 0~1) → 사람 발밑에서 옆·위로 몇 m */
vec2 at(vec2 o){ vec2 q = vec2(o.x * sz.x, o.y * sz.y + sz.z);
 if (dn > .5) { q.x += sin(uT * 3.45) * .12 * o.y; q.y += abs(sin(uT * 3.45)) * .05; } else if (up > .5) { q.y += abs(sin(uT * (rv > .01 ? 4.6 + s2 * 2.2 : 5.2) + ph)) * (.10 * (.4 + ch) + .07 * rv) - .22 * (1. - e) * step(.001, 1. - e); q.x += sin(uT * 2.6 + ph) * .07 * (o.y + .2); } else { q.x += (sin(uT * .7 + s1 * 20.) * .012 + sin(uT * .23 + s2 * 40.) * .016) * o.y; q.y += e * .16; if (cl > .5) { q.y += abs(sin(uT * 7. + s2 * 6.)) * .010; q.x *= 1. + .05 * sin(uT * 14. + s2 * 6.) * o.y * (1. - o.y); } }
 return vec2(q.x * cT + (q.y - .4) * sT, (q.y - .4) * cT - q.x * sT + .4) * sc; }
vec3 lite(){ return (uAm * iA.z + uSu * iA.w) * (.88 + s3 * .24); }
`;
  const FRAG0 = 'uniform vec3 fogColor; uniform vec2 uFog; uniform float uMs; uniform vec4 uVe;\n/* 번진 빛: 어둠은 들리고 밝은 곳은 가라앉는다. f 화면에서 아주 작은 사람일수록 1 */\nvec3 veil(vec3 c, float f){ return c * uVe.a * (1. - .22 * f) + uVe.rgb * (1. + 1.1 * f); }\n', FAR = '(1. - smoothstep(.011, .032, projectionMatrix[1][1] * .52 / -mv.z))', mat = M => new T.ShaderMaterial({
    alphaToCoverage: true, uniforms: { tY: CT.y, tC: CT.c, tI: CT.i, uOk: CT.ok, tW: { value: null }, uT: { value: 0 }, uH: { value: 0 }, uA: { value: 0 }, uB: { value: new T.Vector2() }, uE0: { value: new T.Vector4(-99, 0, 1, 0) }, uE1: { value: new T.Vector4(-99, 0, 1, 0) }, uCp: { value: new T.Vector2() }, uK: { value: 1 }, uUs: { value: 0 }, uFl: { value: 0 }, uMs: { value: 1 }, uAm: { value: new T.Color(1, 1, 1) }, uSu: { value: new T.Color(0, 0, 0) }, uLk: { value: new T.Vector3(0, 1.2, -12) }, uG: { value: new T.Vector4(M.W / M.cw | 0, M.cw / M.W, M.ch / M.H, 0) }, uS0: { value: new T.Vector3(...M.sz[0]) }, uS2: { value: new T.Vector3(...M.sz[2]) }, uS3: { value: new T.Vector3(...(M.sz[3] || M.sz[2])) }, uVe: { value: new T.Vector4(0, 0, 0, 1) }, fogColor: { value: new T.Color() }, uFog: { value: new T.Vector2(120, 700) } }, vertexShader: POSE + `attribute vec4 iJ; attribute vec4 iH; uniform float uFl; uniform float uUs; uniform vec4 uG;
varying vec2 vU; varying vec2 vQ; varying vec3 vJ; varying vec3 vH; varying vec3 vL; varying vec4 vW; varying vec3 vN; varying float vD; varying float vF; varying vec3 vB; varying vec4 vV; varying vec4 vS; varying vec4 vA;
void main(){
 pose(); { float w = abs(sin(uT * (6.1 + s1 * (1.6 - 1.5 * smoothstep(.15, .5, cp))) + s2 * mix(6.28, .5, smoothstep(.15, .5, cp)))); vA = vec4(cl * (.42 * w - .16) * .985 * uG.y, an.y + .055, cl * (w - .5) * .016 * uG.z, 0.); }

 /* 사람마다 다른 머리 색(vV.rgb 더할 빛)과 살결(vS.rgb 곱), 평상복 무늬(vV.w 1 가로줄, 2 체크). 미국 구장(uUs)은 폭이 훨씬 넓다. 처음부터 미국 사람으로 그린 칸(ps.z 4)은 그대로 */
 float v1 = fract(iP.w * 17.77), v2 = fract(iP.w * 29.31), v3 = fract(iP.w * 41.17), ml = mod(floor(ps.z * .5 + .01), 2.); vec3 hr, sn;
 if (uUs > .5) { sn = (v2 < .54 ? vec3(1.16, 1.10, 1.10) : v2 < .74 ? vec3(.74, .64, .56) : v2 < .90 ? vec3(.34, .25, .21) : vec3(1.)) * (.92 + .16 * v1); hr = sn.r < .5 ? vec3(0.) : v3 < .20 ? vec3(.235, .150, .066) : v3 < .50 ? vec3(.060, .031, .015) : v3 < .70 ? vec3(.024, .012, .006) : v3 < .81 ? vec3(.21, .20, .19) : v3 < .86 ? vec3(.15, .048, .016) : vec3(0.); }
 else { sn = mix(vec3(.84, .79, .74), vec3(1.06, 1.04, 1.04), v2); hr = vec3(.075, .037, .017) * pow(max(v3 - .42, 0.) * 1.7, 2.) * (1. - .65 * ml); }
 if (ps.z > 3.5 || dn > .5) { sn = vec3(1.); hr = vec3(0.); }
 vS = vec4(sn, ps.w); vV = vec4(hr, iJ.a > .001 || st > .5 ? 0. : v1 < .08 ? 1. : v1 < .16 ? 2. : 0.);
 vB = vec3(bk, ps.w, 0.); vec2 q = at(position.xy); vec3 p = iP.xyz + off + rt * q.x; p.y += q.y; float r = floor(cell / uG.x + .0001), c = cell - r * uG.x; vU = vec2((c + .5 + (uv.x - .5) * fl * .985) * uG.y, 1. - (r + 1. - .007 - uv.y * .986) * uG.z); vQ = vec2((uv.x - .5) * fl + .5, uv.y);
 vJ = iJ.rgb; vH = iH.rgb; vW = vec4(an.xyz, iJ.a * 255. * step(.001, an.z) * fl); vN = vec3(ps.x, max(up, st), an.w);
 vL = lite(); vF = step(1. - uFl * .0016, h1(floor(uT * 14.) * .137 + iP.w * 91.7)) * uv.y; vec4 mv = viewMatrix * vec4(p, 1.); mv.z += (s1 - .5) * .16; vD = -mv.z; vB.z = ${FAR}; gl_Position = projectionMatrix * mv; }`, fragmentShader: FRAG0 + `uniform sampler2D tY; uniform sampler2D tC; uniform sampler2D tW; uniform float uOk;
varying vec2 vU; varying vec2 vQ; varying vec3 vJ; varying vec3 vH; varying vec3 vL; varying vec4 vW; varying vec3 vN; varying float vD; varying float vF; varying vec3 vB; varying vec4 vV; varying vec4 vS; varying vec4 vA;
float bd(float x, float d, float w){ return 1. - smoothstep(d - w, d + w, abs(fract(x) - .5)); }
void main(){
 if (uOk < .5) discard; float fy = fwidth(vQ.y); vec2 uv = vU; if (abs(vA.x) > 0.) { vec2 d = vQ - vec2(.5, vA.y), g2 = d * vec2(5.4, 5.8); float g = exp(-dot(g2, g2)); uv.x -= d.x * g * vA.x; uv.y += g * vA.z; } vec4 k = texture2D(tC, uv); float a = (k.a - .46) / max(fwidth(k.a), .03) + .5; if (a < (uMs > .5 ? .06 : .5)) discard;
 float y = texture2D(tY, uv).r, co = k.r - .502, cg = k.g - .502, t = y - cg; vec3 c = pow(max(vec3(t + co, y + cg, t - co), 0.), vec3(2.2));
 /* 구단 옷과 모자 색, 가슴 글자 */
 float lu = dot(c, vec3(.2126, .7152, .0722)), l = lu * 2.; vec2 w = (vQ - vW.xy) / max(vW.z, .001); w = vec2(w.x, w.y * 1.333 - w.x * vN.z); float f = abs(vW.w) > .5 ? texture2D(tW, vec2(w.x * .5 + .5, (abs(vW.w) - 1. + clamp(w.y + .5, .01, .99)) * .5)).r * step(abs(w.x), 1.) : 0.; if (vW.w < 0.) f *= .0; f *= 1. - step(.5, vB.x); float sk = smoothstep(1.35, 1.9, c.r / max(c.b, .004)) * step(.02, c.r);
 /* 살결과 머리 색 */
 float sn = smoothstep(1.10, 1.45, c.r / max(c.b, .004)) * smoothstep(.02, .07, lu) * (1. - smoothstep(.3, .6, k.b)), dk = (1. - smoothstep(.014, .075, lu)) * (1. - smoothstep(.3, .7, k.b)) * smoothstep(vS.w - .22, vS.w - .02, vQ.y); c = c * mix(vec3(1.), vS.rgb, sn) + dk * vV.rgb * (.30 + 18. * lu);
 float lj = dot(vJ, vec3(.3, .6, .1)); vec3 cj = mix(vJ, mix(vec3(.80), vH, step(.35, lj)), f * .85);
 if (vV.w > .5) { float ck = step(1.5, vV.w), n = ck > .5 ? 15. : 24., w1 = clamp(fy * 1.5 * n, .001, .5), a1 = (vQ.y + .45 * (vQ.x - .5) * (vQ.x - .5) + y * .022) * n, a2 = (vQ.x + y * .015) * n * 1.15; float m = ck > .5 ? (bd(a1, .22, w1) + bd(a2, .22, w1)) * .4 : bd(a1, .15, w1); cj = mix(cj, lj > .30 ? vJ * vec3(.24, .25, .32) : mix(vJ, vec3(.62, .61, .58), .8), mix(m, .34, smoothstep(.22, .5, w1))); }
 c = mix(c, (vQ.y > vN.x ? vH : cj) * l, smoothstep(.3, .7, k.b));
 if (vB.x > .5) { float hd = smoothstep(vB.y - .012, vB.y + .012, vQ.y); c = mix(mix(c, vJ * .42, sk), mix(c, (vec3(.017, .0135, .012) + vV.rgb * .8) * (.45 + y * 1.2), 1. - smoothstep(.3, .7, k.b)), hd); }
 /* 화면에서 몇 점밖에 안 되는 사람은 무리의 평균색으로 다가간다(휴대폰 화면에서 흰 점 잡음이 되지 않게) */
 float tn = 1. - smoothstep(4., 16., 1. / max(fy, .001)); c = mix(c, vec3(.195, .168, .152), tn * mix(.22, .55, smoothstep(.12, .5, dot(c, vec3(.2126, .7152, .0722)))));
 /* 아래로 갈수록 앞줄에 가려 어둡고, 어깨 아래 양옆은 옆 사람 그늘 */
 float oc = mix(.30, 1., smoothstep(.02, vN.y > .5 ? .34 : .56, vQ.y)) * (1. - .42 * smoothstep(.14, .34, abs(vQ.x - .5)) * (1. - smoothstep(.46, .70, vQ.y))); c *= vL * mix(oc, .74, tn * .6);
 c = veil(c, vB.z); vec2 fq = vQ - vec2(.5, .66); if (vF > 0.) c += vec3(9., 9.5, 10.) * (1. - smoothstep(.0, .10, length(fq))); c = mix(c, fogColor, smoothstep(uFog.x, uFog.y, vD) * .9); gl_FragColor = vec4(c, clamp(a, 0., 1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  /* 응원 막대(막대풍선): 두 개씩. 치켜든 주먹이나 가슴 앞에서 박자에 맞춰 부딪친다 */
  const stickMat = u => new T.ShaderMaterial({ alphaToCoverage: true, side: T.DoubleSide, uniforms: u, vertexShader: POSE + `attribute vec4 iK; varying vec2 vS; varying vec3 vC; varying vec3 vL; varying vec2 vD;
void main(){
 pose(); float d = position.z, b = abs(sin(uT * 5.2 + ph)), a; vec4 hd = texelFetch(tI, ivec2(int(cell + .5), 2), 0); vec2 h;
 if (up > .5 && hd.x + hd.z > .01) { vec2 k = d < 0. ? hd.xy : hd.zw, o = d < 0. ? hd.zw : hd.xy; float two = step(.01, k.x); k = mix(o, k, two); h = vec2((k.x - .5) * fl, k.y); a = mix(d * .22, sign(h.x) * .16, two) + sin(uT * 2.6 + ph + d) * .22 - sign(h.x) * b * .30 * two; }
 else if (up > .5) { h = vec2(d * (.10 + .10 * b) / sz.x, .50); a = d * (.08 + .5 * b); }
 else if (cl > .5) { h = vec2(d * (.05 + .07 * b) / sz.x, .50); a = d * (.10 + .55 * b); }
 else { h = vec2((s2 - .5) * .22 / sz.x + d * .03, .30 + s1 * .04); a = (s2 - .5) * 2.6 + d * (.08 + .10 * s1); if (s3 > .45) h.y = -9.; } /* 응원하지 않을 때는 무릎에 모아 쥐거나 내려놓는다 */
 vec2 q = at(h), t = vec2(sin(a), cos(a)), n = vec2(t.y, -t.x), o = position.xy; q += t * (o.y * .50 - .07) + n * o.x * .048; vec3 p = iP.xyz + rt * q.x; p.y += q.y; vS = vec2(o.x * .048, o.y * .50); vC = iK.rgb; vL = lite(); vec4 mv = viewMatrix * vec4(p, 1.); mv.z += (s1 - .5) * .16 + (bk > .5 ? -.10 : .10) + d * .01; vD = vec2(-mv.z, ${FAR}); gl_Position = projectionMatrix * mv; }`, fragmentShader: FRAG0 + `varying vec2 vS; varying vec3 vC; varying vec3 vL; varying vec2 vD;
void main(){ float d = length(vS - vec2(0., clamp(vS.y, .045, .455))) - .040, a = clamp(.5 - d / max(fwidth(d), .0004), 0., 1.); if (uMs > .5) a *= clamp(.11 / max(fwidth(vS.x), .001), .35, 1.); if (a < (uMs > .5 ? .06 : .5)) discard; float x = vS.x / .040, z = sqrt(max(1. - x * x, 0.)); vec3 c = vC * (.42 + .62 * z); float w = step(.13, vS.y) * step(vS.y, .38) * step(abs(x), .55) * step(.42, fract(sin(floor(vS.y * 54.) * 12.9 + floor(x * 2.) * 4.1) * 437.5)); c = mix(c, vC * .10, w * .55) + (1. - smoothstep(.0, .22, abs(x + .38))) * z * .22; c = mix(c, vec3(.17, .16, .14), smoothstep(.06, .24, fwidth(vS.y)) * .7); c *= vL * (.72 + .28 * smoothstep(.0, .2, vS.y)); c = mix(veil(c, vD.y), fogColor, smoothstep(uFog.x, uFog.y, vD.x) * .9); gl_FragColor = vec4(c, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  /* 손팻말과 응원 수건: 몇 사람만 든다. 글씨와 쥔 손까지 그림 한 장에 그린다. 위 두 줄 팻말 8, 아래 두 줄 수건(홈 4, 원정 4) */
  const signArt = (h, a, kbo) => {
    const [c, g] = G3.cvs(1024, 512), R = new FC.Rng(77), F = '"Black Han Sans","Pretendard",sans-serif', L = kbo ? SGT.ko(h.n) : SGT.en(), PP = ['#F6F4EC', '#F6F4EC', '#FFF09A', '#F9D3DE', '#F6F4EC', '#D6ECF7', '#F6F4EC', '#FFF09A'], IK = ['#1D1D22', '#C2202C', '#1E4FA8', '#C4308E', '#1D1D22', '#1D1D22', h.c, '#C2202C']; g.textAlign = 'center'; g.textBaseline = 'middle';
    const hand = (x, y, s) => { g.fillStyle = R.pick(['#E3B190', '#D9A27E', '#C98F6C']); for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(x - s * 4, y + i * 8.4, 11, 4.7, s * .12, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,30,15,.35)'; g.lineWidth = 1; g.stroke(); } };
    const put = (t, cx, cy, sz, col) => { g.font = `${sz}px ${F}`; const W = g.measureText(t).width, k = Math.min(1, 204 / W); let x = cx - W * k / 2; for (const ch of t) { const w = g.measureText(ch).width * k; g.save(); g.translate(x + w / 2, cy + R.f(-2.5, 2.5)); g.rotate(R.f(-.07, .07)); g.scale(k, 1); g.fillStyle = col; g.fillText(ch, 0, 0); g.restore(); x += w; } };
    L.forEach((l, i) => { const x = i % 4 * 256 + 14, y = (i >> 2) * 180 + 12, q = g.createLinearGradient(x, y, x + 228, y + 156); q.addColorStop(0, PP[i]); q.addColorStop(.5, PP[i]); q.addColorStop(1, G3.dk(PP[i], .10)); g.fillStyle = q; g.fillRect(x, y, 228, 156); l.forEach((t, j) => put(t, x + 114, y + (l.length > 1 ? 46 + j * 66 : 80), l.length > 1 ? 62 : 84, j ? IK[(i + 1) % 8] : IK[i])); hand(x, y + 92, 1); hand(x + 228, y + 88, -1); });
    for (let i = 0; i < 8; i++) { const t = i < 4 ? h : a, x = i % 4 * 256 + 12, y = 360 + (i >> 2) * 76 + 8, w = i % 2, tc = t.c; g.fillStyle = w ? '#F1F0EC' : tc; g.fillRect(x, y, 232, 60); g.fillStyle = w ? tc : (t.c2 || '#fff'); g.fillRect(x, y, 232, 4); g.fillRect(x, y + 56, 232, 4); g.fillStyle = w ? tc : G3.lum(tc) > .6 ? '#15171b' : '#fff'; g.font = `38px ${F}`; g.fillText((kbo ? '최강 ' : '') + (kbo ? t.n : t.nick || t.n), x + 116, y + 32, 190); for (let j = 0; j < 5; j++) { const u = x + R.f(20, 212), q = g.createLinearGradient(u - 14, 0, u + 14, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.5, 'rgba(0,0,0,.20)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(u - 14, y, 28, 60); } hand(x + 2, y + 16, 1); hand(x + 230, y + 16, -1); }
    return G3.tex(c, { an: 4 });
  };
  const signMat = u => new T.ShaderMaterial({ alphaToCoverage: true, side: T.DoubleSide, uniforms: u, vertexShader: POSE + `attribute vec4 iK; varying vec2 vU; varying vec3 vL; varying vec3 vD;
void main(){
 pose(); vec4 hd = texelFetch(tI, ivec2(int(cell + .5), 2), 0); float tw = step(iK.w, .2), two = step(.01, hd.x) * step(.01, hd.z) * step(.5, up); vec2 h = mix(vec2(0., up > .5 ? .36 : .42), vec2(((hd.x + hd.z) * .5 - .5) * fl, (hd.y + hd.w) * .5), two), o = position.xy, s = mix(vec2(.60, .422), vec2(.78, .2316), tw);
 vec2 q = at(h); float a = (s2 - .5) * .20 + sin(uT * 1.3 + s1 * 20.) * .05 + two * sin(uT * 2.6 + ph) * .10; q += vec2(cos(a), sin(a)) * o.x * s.x + vec2(-sin(a), cos(a)) * o.y * s.y; vec3 p = iP.xyz + rt * q.x; p.y += q.y; vU = iK.xy + (o + .5) * iK.zw; vL = lite(); vec4 mv = viewMatrix * vec4(p, 1.); mv.z += (s1 - .5) * .16 + (bk > .5 ? -.12 : .12); vD = vec3(-mv.z, bk, ${FAR}); gl_Position = projectionMatrix * mv; }`, fragmentShader: FRAG0 + `uniform sampler2D tS; varying vec2 vU; varying vec3 vL; varying vec3 vD;
void main(){ vec4 k = texture2D(tS, vU); float a = (k.a - .5) / max(fwidth(k.a), .04) + .5; if (a < (uMs > .5 ? .06 : .5)) discard; vec3 c = (vD.y > .5 ? vec3(.62) : k.rgb) * vL * .92; c = mix(veil(c, vD.z), fogColor, smoothstep(uFog.x, uFog.y, vD.x) * .9); gl_FragColor = vec4(c, clamp(a, 0., 1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  /* 구단 응원 막대 색 */
  const STK = { HT: '#F4D010', LG: '#F4D010', SS: '#2C6FD6', KT: '#F0386E', OB: '#E9EBEE', SK: '#E8202E', LT: '#F07A1E', NC: '#36B4C4', HH: '#FF7A1A', WO: '#EE4E9C' };

  /* ---------- 옷 색 ---------- 응원석에서 실제로 많이 보이는 유니폼 색 [색, 비중] */
  const JC = {
    HT: [['#E6E3DC', 5], ['#A8142A', 4], ['#1B1B1E', 3]], SS: [['#1B4C9E', 5], ['#E3E5E8', 4], ['#7FA0CC', 1]], LG: [['#E4E2DC', 6], ['#1C1C20', 3], ['#8E1338', 2]], KT: [['#1C1D21', 5], ['#E2E3E4', 4], ['#A01526', 1]], OB: [['#E4E4E2', 5], ['#1A2142', 5]],
    SK: [['#E6E3DD', 4], ['#A5152A', 5]], LT: [['#E6E1D6', 5], ['#152B4E', 4], ['#C33B2C', 1]], NC: [['#E3E4E3', 4], ['#1E456F', 4], ['#2B7C84', 2]], HH: [['#CF4E15', 5], ['#E4E2DC', 4], ['#1D2230', 2]], WO: [['#68142F', 5], ['#E5E1DE', 4], ['#C795A6', 1]]
  };
  /* 평상복 윗옷 */
  const WEAR = [['#DEDDD9', 19], ['#1A1B1E', 19], ['#33363B', 8], ['#1E2A3E', 9], ['#6E7175', 6], ['#8F8877', 5], ['#5F7790', 6], ['#A9B7C6', 5], ['#4A4636', 3], ['#B78C93', 3], ['#7D9A8E', 3], ['#7A2A2E', 2], ['#C98F3E', 1.5], ['#EAC9D2', 4], ['#BCD3E8', 6], ['#2F63A4', 4], ['#BE3D36', 2.5], ['#EBCB57', 2], ['#DCCBA8', 5], ['#2E6B4F', 2], ['#8A6BA8', 1.5], ['#E98A4A', 1.5], ['#9FD0C4', 2]];
  const C8 = {}, col8 = c => C8[c] || (C8[c] = rgb(c).map(v => Math.round(clamp(v, 0, 1) * 255))), tab = l => { const s = l.reduce((a, b) => a + b[1], 0), o = []; for (const [c, w] of l) for (let i = Math.max(1, Math.round(w / s * 90)); i--;) o.push(c); return o; };
  /* 가슴 글자(흰 그림): 위 원정, 아래 홈 */
  const words = (h, a) => { const K = 1390, [c, g] = G3.cvs(512, 512); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); [a, h].forEach((t, i) => { const u = G4 && G4.UNI && G4.UNI[t.id] ? G4.uni(t.id, i === 1) : null, w = u && u.wm, cy = 128 + i * 256; g.save(); g.beginPath(); g.rect(0, cy - 126, 512, 252); g.clip(); /* 가슴 글씨는 실제 크기와 자리 그대로(왼쪽 가슴의 작은 마크도) */ try { if (w && G4.mark) G4.mark(g, G4.markOf(w), 256 + (w.x || 0) * K, cy + (1.326 - (w.y || 1.326)) * K, w.w * K, K, { f: '#fff', o: [], r: w.r }); else throw 0; } catch (e) { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 120px "Barlow Condensed",sans-serif'; g.fillText(String(t.nick || t.n || ''), 256, cy, 470); } g.restore(); }); const t = G3.tex(c, { raw: 1 }); t.format = T.RedFormat; return t; };

  /* ================= 자리 배치 ================= */
  P.crowd3 = function () {
    const { k, E, home, away } = this, M = CT.m, R = new FC.Rng((this.seed ^ FC.hash(home.id + away.id) ^ this.gsd()) >>> 0), full = clamp(this.o.crowd == null ? .85 : this.o.crowd, 0, 1), L = [], kbo = !!JC[home.id]; if (!M) { this.cm = null; this.crN = 0; return; }
    const nP = M.idx.sit.length, pal = t => JC[t.id] || [['#E4E3DE', 5], [t.c, 5], ['#8D9196', 1.2], [t.c2 && lum(t.c2) > .06 ? t.c2 : '#1B1C1F', 1]], jh = tab(pal(home)), ja = tab(pal(away)), wear = tab(WEAR), cap = (t, h) => { const u = G4 && G4.uni && G4.UNI && G4.UNI[t.id] ? G4.uni(t.id, h) : null; return u && typeof u.c === 'string' && u.c[0] === '#' ? u.c : t.c; }, ch = cap(home, true), ca = cap(away, false), jer = M.ps.map(q => q[2] & 1);
    /* 같은 사람처럼 보이게 옷 종류와 성별이 같은 칸끼리 짝을 짓는다. k 비트: 1 구단 옷, 2 남자 */
    const kd = i => M.ps[i][2], grp = l => { const o = [[], [], [], []]; (l || []).forEach(i => o[kd(i) & 3].push(i)); return o; }, us = !kbo && M.idx.usit, SI = us ? us.concat(us, us, R.shuffle(M.idx.sit.slice()).slice(0, 16)) : M.idx.sit, Gc = grp(M.idx.clap), Gu = grp(us && M.idx.uup ? M.idx.uup.concat(M.idx.uup, M.idx.up.slice(0, 5)) : M.idx.up), pk = (o, q, h) => { for (const t of [q, q ^ 2, q ^ 1, q ^ 3]) if (o[t].length) return o[t][h % o[t].length]; return h; };
    /* 같은 얼굴이 가까이 앉지 않게: 같은 줄 여섯 자리, 앞줄 양옆 두 자리 안에서는 다시 쓰지 않는다 */
    let hs = [], r0 = [], r1 = [], s0 = 0; const near = i => { if (hs.includes(i)) return true; for (let q = s0 - 3; q < s0 + 4; q++) if (r0[q] === i) return true; return false; }, who = j => { let i, t = 0; do i = R.pick(SI); while (++t < 30 && ((t < 22 && near(i)) || ((kd(i) & 1) !== j && R.p(j ? 1 : .55)))); hs.push(i); if (hs.length > 10) hs.shift(); r1[s0] = i; return i; };
    /* side 1 홈 응원석, 0 원정, 2 섞임. sh 그늘, su 햇빛 */
    const cq = (x, y, r, d) => { if (!kbo || d.side !== 'in' || Math.abs(x) < 14) return 0; const t = Math.atan2(Math.abs(x), y) * 57.3, u = clamp(1 - Math.abs(t - 62) / 34, 0, 1); return clamp(u * 1.9, 0, 1) * lerp(1, .55, r / d.rows); }, SL = [], SG = [], mid = { j: 1, h: null, a: null }, add = (x, y, z, side, sh, su, w = 0, wall = 0, S = mid, gj = null) => { const pj = clamp((side === 2 ? .40 : .66) * (kbo ? 1 : .72) * S.j, .04, .96), own = side === 2 ? R.p(.78) : side === 1, j = gj != null && R.p(.75) ? gj : R.p(pj), i = who(j ? 1 : 0), m1 = own ? S.h : S.a, c = j && m1 && R.p(.55) ? m1 : R.pick(j ? (own ? jh : ja) : wear), cp = j || R.p(.3) ? (own ? ch : ca) : R.pick(['#17181B', '#D8D6D0', '#20304A', '#5A5D61']); const h = R.i(0, 4095), q = kd(i) & 3; sh *= S.l || 1; L.push([x, y, z, i, side, sh, su, c, j ? (own ? 1 : 2) : 0, cp, Gc ? pk(Gc, q, h) : i, pk(Gu, q, h >> 3), side === 2 ? 0 : w, wall ? 0 : R.p(kbo ? (w > .2 ? .016 : .002) : .003) ? 2 : kbo && side !== 2 && R.p(.05 + .40 * w) ? 1 : 0]); };
    /* 서 있는 사람(복도, 통로, 사진기자). 늘 같은 자세 */
    const stand = (x, y, z, i, sh, su = 0, own = 1, wk = 0) => { const j = M.ps[i][2] & 1; L.push([x, y, z, i, 4, sh, su, j ? R.pick(own ? jh : ja) : '#8D9196', 0, own ? ch : ca, i, i, wk, 0]); };
    /* 구역(통로와 통로 사이)마다 찬 정도, 유니폼 입은 비율, 많이 입은 색이 다르다. 사람들은 일행끼리 붙어 앉고 일행 사이에 빈자리가 난다 */
    const nt = E.k === 'night' || E.k === 'dome' ? 1 : 0, lm = (side, r, x, y) => { const b = side === 'in' ? clamp(1.15 - Math.hypot(x, y + 18) / 24, 0, 1) : 0; return 1 + .62 * b + nt * (1 - b) * (side === 'up' ? .24 : side === 'in' ? .42 + .30 * Math.max(0, 1 - r / 12) : .42 + .26 * Math.max(0, 1 - r / 8)); }; /* 밤: 조명탑 빛이 넘쳐 들어오는 앞줄이 밝다 */
    const sec = (side) => ({ f: lerp(1, R.f(.40, 1.18), clamp((1.10 - full) * 1.7, side === 'in' ? .07 : .15, .85)), j: Math.pow(R.f(.55, 1.38), 1.6) * (side === 'of' ? .95 : 1), h: R.pick(jh), a: R.pick(ja), l: R.f(.86, 1.12) }), GS = [1, 2, 2, 2, 2, 3, 3, 4, 4, 5, 6];
    for (const d of this.decks) { const S0 = [], S1 = []; let sc = null, gl = 0, gj = 0, go = 0; for (let r = 0; r < d.rows; r++) { const { side, rows } = d, u = (r + .5) / rows, f = full * (side === 'up' ? lerp(.98, .84, u) : .975) * (full < .5 ? lerp(1.5, .4, u) : 1), sh = lerp(d.a0, d.a1, u) * (side === 'up' ? lerp(.86, .55, u) : side === 'in' ? lerp(1, .72, Math.pow(u, 1.6)) : lerp(.95, .72, u)); let gone = 0; r0 = r1; r1 = []; hs = [];
      gl = 0; d.seats(r, (x, y, z, nx, ny, rr, si, sn, wl) => { const bx = x - nx * rr, by = y - ny * rr; if (!r) { if (!si) S1.push(sec(side)); if (si % 4 === 1) S0.push([bx, by, S1.length - 1]); sc = S1[S1.length - 1]; } else if (!si || !sc) { let b = 1e9; const cx = bx - ny * .8, cy = by + nx * .8, ex = bx + ny * .8, ey = by - nx * .8; for (const q of S0) { const e = Math.min(Math.hypot(q[0] - cx, q[1] - cy), Math.hypot(q[0] - ex, q[1] - ey)); if (e < b) { b = e; sc = S1[q[2]]; } } if (!sc) sc = sec(side); } if (side === 'in' && r < 3 && this.stg) for (const g of this.stg) if (x * g.s > 0 && Math.abs((x - g.x) * g.tx + (y - g.y) * g.ty) < g.w) return; const fs = Math.min(.992, f * sc.f); if (gone > 0) { gone--; gl = 0; return; } if (gl <= 0) { gl = R.pick(GS); gj = R.p(clamp((side === 'of' ? .5 : .6) * sc.j, .04, .96)); go = R.f(-.05, .05); if (R.p(Math.min(.9, 2.9 * (1 - fs) / fs / 2.2))) { gone = R.i(0, 3); gl = 0; return; } } gl--; s0 = si; { const t = go + (gl ? .035 : -.035) + R.f(-.05, .05), n = R.f(-.07, .05); x += -ny * t + nx * n; y += nx * t + ny * n; } add(x, y, z, side === 'of' ? (x * k.hs > 0 ? 1 : 0) : x * k.hs > 9 ? 1 : x * k.hs < -9 ? 0 : 2, sh * lm(side, r, x, y), this.sunAt ? this.sunAt(nx, ny, rr, z + 1, side) : 1, cq(x, y, r, d), wl, sc, gj); if (r < 2) L[L.length - 1][14] = 1; }); } }
    if (M.idx.st) { const I = M.idx, wk = I.wk || I.st, ln = I.ln || I.st; for (const q of this.ppl || []) if (R.p(.35 + full * .65)) stand(q[0], q[1], q[2], R.pick(q[6] ? wk : ln), q[5], 0, q[0] * k.hs > 0); for (const d of this.decks) if (d.stair) for (let i = 0, n = Math.round(d.rows * .62 * full); i < n; i++) { const v = d.stair(R); if (v) stand(v[0], v[1], v[2], R.pick(wk), lerp(d.a0, d.a1, .4) * .95, this.sunAt ? this.sunAt(v[3], v[4], v[5], v[2] + 1, d.side) : 1, v[0] * k.hs > 0, d.side !== 'of' && R.p(.6) ? v[6] : 0); }
      if (full > 0) for (const q of this.fld || []) stand(q[0], q[1], q[2], R.pick(I[q[3]] || I.st), 1.05, this.sunAt ? this.sunAt(q[4], q[5], -1, q[2] + 1, 'in') : 1); }
    /* 응원 단상: 단장, 치어리더, 북, 깃발 */
    if (full > .2 && M.idx.dn && this.per && this.per.length) { const D = M.idx.dn, nd = Math.max(1, D.length - 3), cl = D.slice(0, nd), [cp, dr, fg] = D.slice(nd); let n = 0; for (const q of this.per) { const own = q[6], h = q[3], A = h === 'dn' ? [0, 1, 2].map(j => cl[(n * 3 + j * 2 + (own ? 0 : 1)) % cl.length]) : h === 'cap' ? [cp, cp, cp] : h === 'drum' ? [dr, dr, dr] : [fg, fg, fg]; if (A.some(v => v == null)) continue; n++; L.push([q[0], q[1], q[2], A[0], 5, 1.25, this.sunAt ? this.sunAt(q[4], q[5], 1.4, q[2] + 1, 'in') : 1, own ? home.c : away.c, 0, own ? ch : ca, A[1], A[2], 0, 0]); } }
    for (const q of this.lawn || []) if (R.p(.15 + full)) add(q[0], q[1], q[2], 2, q[3], 1);
    const nb = full > 0 && this.bench ? this.bench.length : 0, n = L.length + nb, i0 = R.shuffle(L.map((_, i) => i)), ix = i0.filter(i => L[i][14]).concat(i0.filter(i => !L[i][14])) /* 맨 앞 두 줄은 화질이 낮아도 비우지 않는다 */, a = new Float32Array(n * 4), b = new Float32Array(n * 4), e4 = new Uint8Array(n * 4), c = new Uint8Array(n * 4), h = new Uint8Array(n * 4);
    for (let j = 0; j < nb; j++) { const q = this.bench[j], t = q[3] ? home : away, i = M.idx.sit[[2, 6, 8][j % 3] % nP]; e4.set([i, i, i, 0], j * 4); a.set([q[0], q[2], -q[1], (j * .37) % 1], j * 4); b.set([0, 3, q[4], 0], j * 4); c.set([...col8(q[3] ? '#E8E7E2' : mix(t.c, '#ffffff', .06)), 0], j * 4); h.set([...col8(cap(t, q[3])), 255], j * 4); }
    for (let m = 0; m < ix.length; m++) { const j = m + nb, q = L[ix[m]], o = j * 4, k1 = col8(q[7]), k2 = col8(q[9]); a[o] = q[0]; a[o + 1] = q[2]; a[o + 2] = -q[1]; a[o + 3] = R.f(.01, 9.9); b[o] = q[12]; b[o + 1] = q[4]; b[o + 2] = q[5]; b[o + 3] = q[6]; if (q[13]) (q[13] > 1 ? SG : SL).push(j); e4[o] = q[3]; e4[o + 1] = q[10]; e4[o + 2] = q[11]; c[o] = k1[0]; c[o + 1] = k1[1]; c[o + 2] = k1[2]; c[o + 3] = q[8]; h[o] = k2[0]; h[o + 1] = k2[1]; h[o + 2] = k2[2]; h[o + 3] = 255; }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('iA', new T.InstancedBufferAttribute(b, 4)); g.setAttribute('iC', new T.InstancedBufferAttribute(e4, 4)); g.setAttribute('iJ', new T.InstancedBufferAttribute(c, 4, true)); g.setAttribute('iH', new T.InstancedBufferAttribute(h, 4, true)); g.instanceCount = this.crN = n;
    const m = this.cm = mat(M), u = m.uniforms; u.tW.value = this.wdT || (this.wdT = this.keep(words(home, away))); this.lit(); u.fogColor.value.set(E.fog); const e = this.crowd = new T.Mesh(g, m); e.frustumCulled = false; e.onBeforeRender = r => { if (CT.bm || CT.r !== r) bake(r, this.q); }; this.g.add(e);
    /* 팻말과 수건 */
    this.sg = null; if (SG.length) { const n3 = SG.length, R3 = new FC.Rng(this.seed + 71), a3 = new Float32Array(n3 * 4), b3 = new Float32Array(n3 * 4), e5 = new Uint8Array(n3 * 4), k3 = new Float32Array(n3 * 4); SG.forEach((j, i) => { for (let o = 0; o < 4; o++) { a3[i * 4 + o] = a[j * 4 + o]; b3[i * 4 + o] = b[j * 4 + o]; e5[i * 4 + o] = e4[j * 4 + o]; } const hm = b[j * 4 + 1] > .5, sn = hm && R3.p(.58), v = sn ? i * 3 % 8 : i % 4 + (hm ? 0 : 4), rw = v >> 2; k3.set(sn ? [v % 4 / 4, 1 - (rw + 1) * 180 / 512, .25, 180 / 512] : [v % 4 / 4, 1 - (360 + (rw + 1) * 76) / 512, .25, 76 / 512], i * 4); });
      const g3 = new T.InstancedBufferGeometry(); g3.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g3.setIndex([0, 1, 2, 0, 2, 3]); g3.setAttribute('iP', new T.InstancedBufferAttribute(a3, 4)); g3.setAttribute('iA', new T.InstancedBufferAttribute(b3, 4)); g3.setAttribute('iC', new T.InstancedBufferAttribute(e5, 4)); g3.setAttribute('iK', new T.InstancedBufferAttribute(k3, 4)); g3.instanceCount = this.sgN = n3; this.sgj = SG; u.tS = { value: this.sgT || (this.sgT = this.keep(signArt(home, away, kbo))) }; const e6 = this.sg = new T.Mesh(g3, this.sgm = signMat(u)); e6.frustumCulled = false; this.g.add(e6); }
    /* 응원 막대 */
    this.sk = null; if (SL.length) { const n2 = SL.length, a2 = new Float32Array(n2 * 4), b2 = new Float32Array(n2 * 4), e2 = new Uint8Array(n2 * 4), k2 = new Uint8Array(n2 * 4), sh = col8(STK[home.id] || home.c), sa = col8(STK[away.id] || away.c); SL.forEach((j, i) => { for (let o = 0; o < 4; o++) { a2[i * 4 + o] = a[j * 4 + o]; b2[i * 4 + o] = b[j * 4 + o]; e2[i * 4 + o] = e4[j * 4 + o]; } k2.set([...(b[j * 4 + 1] > .5 ? sh : sa), 0], i * 4); });
      const g2 = new T.InstancedBufferGeometry(), v = []; for (const d of [-1, 1]) v.push(-1, 0, d, 1, 0, d, 1, 1, d, -1, 1, d); g2.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g2.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g2.setAttribute('iP', new T.InstancedBufferAttribute(a2, 4)); g2.setAttribute('iA', new T.InstancedBufferAttribute(b2, 4)); g2.setAttribute('iC', new T.InstancedBufferAttribute(e2, 4)); g2.setAttribute('iK', new T.InstancedBufferAttribute(k2, 4, true)); g2.instanceCount = n2; this.skN = n2; this.skj = SL; const e3 = this.sk = new T.Mesh(g2, this.skm2 = stickMat(u)); e3.frustumCulled = false; this.g.add(e3); }
    this.dens(this.q);
  };
  /* 관중석에 닿는 빛: 낮에는 하늘빛과 햇빛, 밤에는 조명탑 */
  P.lit = function () { const E = this.E, u = this.cm.uniforms; u.uUs.value = this.k.ft ? 1 : 0; u.uVe.value.fromArray((G3.VE && (G3.VE[E.k] || G3.VE.night)) || [0, 0, 0, 1]); const k = E.cr * (E.k === 'day' ? 1 : 1.9); if (E.k === 'day') { u.uAm.value.setRGB(.40 * k, .45 * k, .54 * k); u.uSu.value.setRGB(.78 * k, .72 * k, .60 * k); } else if (E.k === 'dusk') { u.uAm.value.setRGB(.86 * k, .84 * k, .92 * k); u.uSu.value.setRGB(.10 * k, .06 * k, .02 * k); } else { u.uAm.value.setRGB(.93 * k, 1.0 * k, 1.12 * k); u.uSu.value.setRGB(0, 0, 0); } };
  /* 관중 수: 화질이 낮으면 덜어 내고 조금 크게 */
  P.dens = function (q) { if (!this.cm) return; const f = q > 1 ? 1 : q > .5 ? .92 : .80; this.crowd.geometry.instanceCount = Math.round(this.crN * f); this.cm.uniforms.uK.value = f === 1 ? 1 : q > .5 ? 1.02 : 1.06; const m = this.crowd.geometry.instanceCount, cut = (e, l) => { if (!e) return; let k = 0; while (k < l.length && l[k] < m) k++; e.geometry.instanceCount = k; }; cut(this.sk, this.skj); cut(this.sg, this.sgj); };
  P.ms = function (on) { this.msOn = on; if (this.dgm) { this.dgm.uniforms.uMs.value = on ? 1 : 0; this.dgm.alphaToCoverage = !!on; } if (!this.cm) return; this.cm.uniforms.uMs.value = on ? 1 : 0; this.cm.alphaToCoverage = !!on; if (this.skm2) this.skm2.alphaToCoverage = !!on; if (this.sgm) this.sgm.alphaToCoverage = !!on; };
  /* 새 경기: 같은 구장을 다시 쓸 때 관중을 새로 앉히고 땅의 자국도 새로 정한다 */
  P.deal = function (seed) {
    this.gs = seed == null ? (G3.gseed != null ? G3.gseed : Math.random() * 1e9 | 0) : seed; this.gsr = false; G3.gsm = { k: [this.p.id, this.o.home, this.o.away].join(), s: this.gs }; if (this.reseed) this.reseed(); if (!this.cm) return; const old = this.cm;
    for (const o of [this.crowd, this.sk, this.sg]) if (o) { this.g.remove(o); o.geometry.dispose(); o.material.dispose(); } this.crowd3(); if (this.cm) for (const k of ['uB', 'uE0', 'uE1', 'uCp']) this.cm.uniforms[k].value.copy(old.uniforms[k].value); this.ms(this.msOn);
  };
  /* ---------- 관중의 반응 ----------
     react(무리, 세기, 길이): 그 무리에서 세기만큼의 사람이 저마다 조금씩 늦게 일어나 두 팔을 들고, 제각각 앉는다. clap(무리, 세기, 길이): 앉은 채 손뼉 */
  P.react = function (side, v, len = 3) { const u = this.cm && this.cm.uniforms; if (!u) return; const E = [u.uE0.value, u.uE1.value], sm = E.find(e => e.w === side && this.t - e.x < 1.1 && e.y > 0), e = sm || (E[0].x < E[1].x ? E[0] : E[1]); if (sm) { sm.y = Math.max(sm.y, v); sm.z = Math.max(sm.z, len); } else e.set(this.t, v, len, side); };
  P.clap = function (side, v, len = 3) { const c = this.cl4 = this.cl4 || [[0, 0], [0, 0]], q = c[side]; if (v >= q[0] || this.t > q[1]) q[0] = v; q[1] = Math.max(q[1], this.t + len); };
  P.roar = function (side, v, hold = 2.5) { this.react(side, Math.min(.96, v), hold * .85); this.clap(side, .75 * v, hold + 4); this.hold = this.hold || [0, 0]; this.ct[side] = Math.max(this.ct[side], v * .26); this.hold[side] = this.t + hold; if (v > .8) this.fl = Math.max(this.fl || 0, 5); };
  /* 경기에서 벌어진 일을 듣는다(g3-play.js 가 알려 준다): 안타, 호수비, 득점 */
  const HV = { '1B': [.42, 2.4], '2B': [.66, 3.4], '3B': [.84, 4.4] };
  P.hear = function (k, d) {
    const ev = d && d.ev, b = ev ? (ev.top ? 0 : 1) : this.bat == null ? 1 : this.bat, hm = i => i ? 1 : .8; if (ev) this.bat = b;
    if (k === 'land' && ev && HV[ev.k]) { const h = HV[ev.k]; this.react(b, h[0] * hm(b), h[1]); this.clap(b, .72, h[1] + 3.5); }
    else if (k === 'catch' && !d.err) { const s = d.dive || d.wall; this.react(1 - b, s ? .62 : .07, s ? 2.6 : 1.4); this.clap(1 - b, s ? .8 : .42, s ? 4.5 : 2.6); }
    else if (k === 'field' && d.dive) { this.react(1 - b, .30, 1.6); this.clap(1 - b, .6, 3.5); }
    else if (k === 'run') { this.react(b, .60 * hm(b), 3.2); this.clap(b, .8, 6); }
    else if (k === 'leap') this.clap(1 - b, .3, 1.5);
  };
  /* 무대가 이 구장을 쓰기 시작할 때: 새로 지은 구장이 아니면 관중을 새로 앉히고, 경기 소식을 듣는다 */
  P.join = function (show) { if (this.used || this.gsr) this.deal(); this.used = this.hrd = true; const on = show.on; show.on = function (k, d) { const p = show.st.park; if (p && p.hear) { p.hrd = true; try { p.hear(k, d); } catch (e) { } } return on.apply(this, arguments); }; };
  /* 공격하는 쪽 응원석은 내내 서서 응원한다: 전광판에 알려 주는 초·말로 안다. 스트라이크가 둘이면 지키는 쪽이 박자를 맞춰 손뼉을 친다 */
  const sco = P.score; P.score = function (o) {
    if (o && o.top != null) {
      const b = this.bat = o.top ? 0 : 1, L = this.lst, S = this.lst = { i: (o.inn || 1) * 2 - (o.top ? 1 : 0), o: o.o || 0, s: o.s || 0, r: o.r ? o.r.slice() : [0, 0], h: o.hh ? o.hh.slice() : [0, 0] }; this.two = S.s > 1 && S.o < 3 ? 1 - b : -1;
      if (L && L.i === S.i) { if (S.o > L.o && !this.quiet) { const k3 = L.s > 1; this.react(1 - b, S.o > 2 ? .30 : k3 ? .24 : .05, S.o > 2 ? 2.4 : 1.5); this.clap(1 - b, S.o > 2 ? .75 : k3 ? .65 : .38, S.o > 2 ? 4 : 2.6); } if (!this.hrd) { if (S.r[b] > L.r[b]) this.hear('run'); else if (S.h[b] > L.h[b]) { this.react(b, .45, 2.6); this.clap(b, .7, 5); } } }
    }
    return sco.apply(this, arguments);
  };
  const tk = P.tick; P.tick = function (dt) {
    if (this.dgm) this.dgm.uniforms.uT.value = this.t; if (this.adt) { const k = Math.floor(this.t / 26); if (k !== this.adk) { this.adk = k; this.adt.offset.y = (k % this.adn) / this.adn; } }
    if (this.cm) { const U = this.cm.uniforms, b = U.uB.value, w = this.bat == null ? 1 : this.bat, k = 1 - Math.exp(-dt * .5), c = this.cl4 || [[0, 0], [0, 0]], q = 1 - Math.exp(-dt * 2.6), tg = i => Math.max(this.t < c[i][1] ? c[i][0] : 0, this.two === i ? (i ? .72 : .42) : 0), C = U.uCp.value; b.x += ((w ? .12 : .86) - b.x) * k; b.y += ((w ? .86 : .12) - b.y) * k; C.x += (tg(0) - C.x) * q; C.y += (tg(1) - C.y) * q; return tk.call(this, dt); }
    this.t += dt; if (this.rb) this.rb.offset.x = this.t * .035 % 1; if (this.skm) this.skm.uniforms.uT.value = this.t;
  };
})(typeof window !== 'undefined' ? window : globalThis);

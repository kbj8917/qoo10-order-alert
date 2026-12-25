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
  G3.loadCrowd = () => CT.p || (CT.p = FC.Bin ? FC.Bin.load(N).then(() => { CT.m = FC.Bin.get(N).meta; return pull(); }).catch(() => { }) : Promise.resolve());
  /* 웹 글꼴은 글자 묶음별로 나뉘어 늦게 온다. 광고와 전광판에 쓰는 글자를 먼저 받아 둔다(안 오면 2.5초 뒤에 그냥 시작) */
  let fp = null; const fonts = () => fp || (fp = !(document.fonts && document.fonts.load) ? Promise.resolve() : Promise.race([Promise.all([['40px "Black Han Sans"', G3.words ? G3.words() : ''], ['700 24px "Pretendard Variable"', G3.words ? G3.words() : ''], ['40px "Graduate"', '0123456789ABC'], ['600 24px "Barlow Condensed"', '0123456789ABC']].map(([f, t]) => document.fonts.load(f, t || 'A').catch(() => 0))), new Promise(r => setTimeout(r, 2500))]));
  const lp = G3.loadPark; G3.loadPark = () => Promise.all([lp(), G3.loadCrowd(), fonts()]);
  /* 그림 두 장을 화질에 맞는 크기의 질감으로 옮긴다(그래픽 칩에서 한 번) */
  const bake = (r, q) => {
    const M = CT.m, B = CT.bm; if (!B) { if (CT.r && CT.r !== r && !CT.w) { CT.w = 1; pull().then(() => { CT.w = 0; }); } return; }
    const k = q > 1 ? 1 : 2, src = b => { const t = new T.Texture(b); t.format = T.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }, rt = (w, h, f) => new T.WebGLRenderTarget(w, h, { format: f, type: T.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 2 });
    const sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const VS = 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', mk = fs => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null } }, vertexShader: VS, fragmentShader: 'varying vec2 v; uniform sampler2D t;\n' + fs });
    const m = new T.Mesh(g); m.frustumCulled = false; sc.add(m); const old = r.getRenderTarget(), ac = r.autoClear, su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = true;
    const go = (b, w, h, f, fs) => { const t = src(b), o = rt(w, h, f), a = mk(fs); a.uniforms.t.value = t; m.material = a; r.setRenderTarget(o); r.render(sc, cam); t.dispose(); a.dispose(); return o; };
    const y = go(B[0], M.W / k, M.H / k, T.RedFormat, 'void main(){ gl_FragColor = vec4(texture2D(t, v).r, 0., 0., 1.); }'), c = go(B[1], M.W / 2 / k, M.H / 2 / k, T.RGBAFormat, 'void main(){ vec2 h = v * .5; gl_FragColor = vec4(texture2D(t, h + vec2(0., .5)).r, texture2D(t, h + vec2(.5)).r, texture2D(t, h).r, texture2D(t, h + vec2(.5, 0.)).r); }');
    r.setRenderTarget(old); r.autoClear = ac; r.shadowMap.autoUpdate = su; g.dispose(); for (const b of B) if (b.close) b.close(); CT.bm = null; if (CT.rt) CT.rt.forEach(x => x.dispose()); CT.rt = [y, c]; CT.y.value = y.texture; CT.c.value = c.texture; CT.r = r;
    /* 칸마다 가슴 글자 자리와 목 높이, 바라보는 쪽 */
    const n = M.n, d = new Float32Array(n * 12); M.an.forEach((a, i) => d.set(a, i * 4)); M.ps.forEach((a, i) => d.set([a[0], a[1], a[2], 0], (n + i) * 4)); (M.hd || []).forEach((a, i) => d.set(a, (n * 2 + i) * 4)); const t = new T.DataTexture(d, n, 3, T.RGBAFormat, T.FloatType); t.needsUpdate = true; CT.i.value = t; CT.ok.value = 1;
  };

  /* ---------- 그리는 재질 ---------- */
  /* 한 사람의 지금 자세: 사람 그림과 응원 막대가 같은 식을 쓴다. iA = (응원석 정도, 무리, 그늘, 햇빛), 무리 0 원정 1 홈 2 섞임 3 앉은 채 4 서 있는 사람 */
  const POSE = `attribute vec4 iP; attribute vec4 iA; attribute vec4 iC; uniform sampler2D tI; uniform float uT; uniform float uH; uniform float uA; uniform vec2 uB; uniform float uK; uniform vec3 uAm; uniform vec3 uSu; uniform vec3 uLk; uniform vec3 uS0; uniform vec3 uS2; uniform vec3 uS3;
float s1, s2, s3, ch, e, up, cl, st, cell, ph, fl, sc, cT, sT; vec3 sz, rt; vec4 an, ps;
float h1(float x){ return fract(sin(x * 12.9898) * 43758.5453); }
void pose(){
 s1 = fract(iP.w * 7.13); s2 = fract(iP.w * 3.77); s3 = fract(iP.w * 5.31); float g = iA.y; ch = g > 2.5 ? 0. : g > 1.5 ? max(uH, uA) * .7 : g > .5 ? max(uH, uB.y * iA.x) : max(uA, uB.x * iA.x);
 /* 저마다 다른 문턱: 응원이 커지면 하나둘 일어선다 */
 float th = fract(s2 + floor(uT * .055 + s3 * 7.) * .381) * .94 + .055, sl = floor(uT * .27 + s3 * 9.); e = smoothstep(th - .03, th + .05, ch); up = step(.5, e); cl = step(h1(sl + iP.w * 31.7), .08 + ch * .95) * (1. - up) * step(g, 2.5);
 st = step(3.5, g); cell = up > .5 ? iC.z : cl > .5 ? iC.y : iC.x; an = texelFetch(tI, ivec2(int(cell + .5), 0), 0); ps = texelFetch(tI, ivec2(int(cell + .5), 1), 0);
 sz = st > .5 ? uS3 : up > .5 ? uS2 : uS0; rt = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 lk = normalize(uLk - iP.xyz); float lx = dot(lk, rt); fl = abs(lx * ps.y) > .04 ? sign(lx * ps.y) : s3 > .5 ? -1. : 1.;
 ph = s1 * mix(6.28, 1.1, iA.x); sc = (.95 + s2 * .10) * uK; float tl = (s3 - .5) * .10 * (1. - st); cT = cos(tl); sT = sin(tl); }
/* 칸 안 자리(x -.5~.5, y 0~1) → 사람 발밑에서 옆·위로 몇 m */
vec2 at(vec2 o){ vec2 q = vec2(o.x * sz.x, o.y * sz.y + sz.z);
 if (up > .5) { q.y += abs(sin(uT * 5.2 + ph)) * .10 * (.4 + ch) - .22 * (1. - e) * step(.001, 1. - e); q.x += sin(uT * 2.6 + ph) * .07 * (o.y + .2); } else { q.x += (sin(uT * .7 + s1 * 20.) * .012 + sin(uT * .23 + s2 * 40.) * .016) * o.y; q.y += e * .16; if (cl > .5) { q.y += abs(sin(uT * 7. + s2 * 6.)) * .010; q.x *= 1. + .05 * sin(uT * 14. + s2 * 6.) * o.y * (1. - o.y); } }
 return vec2(q.x * cT + (q.y - .4) * sT, (q.y - .4) * cT - q.x * sT + .4) * sc; }
vec3 lite(){ return (uAm * iA.z + uSu * iA.w) * (.88 + s3 * .24); }
`;
  const FRAG0 = 'uniform vec3 fogColor; uniform vec2 uFog; uniform float uMs;\n', mat = M => new T.ShaderMaterial({
    alphaToCoverage: true, uniforms: { tY: CT.y, tC: CT.c, tI: CT.i, uOk: CT.ok, tW: { value: null }, uT: { value: 0 }, uH: { value: 0 }, uA: { value: 0 }, uB: { value: new T.Vector2() }, uK: { value: 1 }, uFl: { value: 0 }, uMs: { value: 1 }, uAm: { value: new T.Color(1, 1, 1) }, uSu: { value: new T.Color(0, 0, 0) }, uLk: { value: new T.Vector3(0, 1.2, -12) }, uG: { value: new T.Vector4(M.W / M.cw | 0, M.cw / M.W, M.ch / M.H, 0) }, uS0: { value: new T.Vector3(...M.sz[0]) }, uS2: { value: new T.Vector3(...M.sz[2]) }, uS3: { value: new T.Vector3(...(M.sz[3] || M.sz[2])) }, fogColor: { value: new T.Color() }, uFog: { value: new T.Vector2(120, 700) } }, vertexShader: POSE + `attribute vec4 iJ; attribute vec4 iH; uniform float uFl; uniform vec4 uG;
varying vec2 vU; varying vec2 vQ; varying vec3 vJ; varying vec3 vH; varying vec3 vL; varying vec4 vW; varying vec3 vN; varying float vD; varying float vF;
void main(){
 pose(); vec2 q = at(position.xy); vec3 p = iP.xyz + rt * q.x; p.y += q.y; float r = floor(cell / uG.x + .0001), c = cell - r * uG.x; vU = vec2((c + .5 + (uv.x - .5) * fl * .985) * uG.y, 1. - (r + 1. - .007 - uv.y * .986) * uG.z); vQ = vec2((uv.x - .5) * fl + .5, uv.y);
 vJ = iJ.rgb; vH = iH.rgb; vW = vec4(an.xyz, iJ.a * 255. * step(.001, an.z) * fl); vN = vec3(ps.x, max(up, st), an.w);
 vL = lite(); vF = step(1. - uFl * .0016, h1(floor(uT * 14.) * .137 + iP.w * 91.7)) * uv.y; vec4 mv = viewMatrix * vec4(p, 1.); mv.z += (s1 - .5) * .16; vD = -mv.z; gl_Position = projectionMatrix * mv; }`, fragmentShader: FRAG0 + `uniform sampler2D tY; uniform sampler2D tC; uniform sampler2D tW; uniform float uOk;
varying vec2 vU; varying vec2 vQ; varying vec3 vJ; varying vec3 vH; varying vec3 vL; varying vec4 vW; varying vec3 vN; varying float vD; varying float vF;
void main(){
 if (uOk < .5) discard; vec4 k = texture2D(tC, vU); float a = (k.a - .46) / max(fwidth(k.a), .03) + .5; if (a < (uMs > .5 ? .06 : .5)) discard;
 float y = texture2D(tY, vU).r, co = k.r - .502, cg = k.g - .502, t = y - cg; vec3 c = pow(max(vec3(t + co, y + cg, t - co), 0.), vec3(2.2));
 /* 구단 옷과 모자 색, 가슴 글자 */
 float l = dot(c, vec3(.2126, .7152, .0722)) * 2.; vec2 w = (vQ - vW.xy) / max(vW.z, .001); w = vec2(w.x, w.y * 1.333 - w.x * vN.z); float f = abs(vW.w) > .5 ? texture2D(tW, vec2(w.x * .5 + .5, (abs(vW.w) - 1. + clamp(w.y * 1.6 + .5, .02, .98)) * .5)).r * step(abs(w.x), 1.) : 0.; if (vW.w < 0.) f *= .0;
 float lj = dot(vJ, vec3(.3, .6, .1)); vec3 cj = mix(vJ, mix(vec3(.80), vH, step(.35, lj)), f * .85); c = mix(c, (vQ.y > vN.x ? vH : cj) * l, smoothstep(.3, .7, k.b));
 /* 아래로 갈수록 앞줄에 가려 어둡고, 어깨 아래 양옆은 옆 사람 그늘 */
 float oc = mix(.30, 1., smoothstep(.02, vN.y > .5 ? .34 : .56, vQ.y)) * (1. - .42 * smoothstep(.14, .34, abs(vQ.x - .5)) * (1. - smoothstep(.46, .70, vQ.y))); c *= vL * oc;
 vec2 fq = vQ - vec2(.5, .66); if (vF > 0.) c += vec3(9., 9.5, 10.) * smoothstep(.10, .0, length(fq)); c = mix(c, fogColor, smoothstep(uFog.x, uFog.y, vD) * .9); gl_FragColor = vec4(c, clamp(a, 0., 1.));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  /* 응원 막대(막대풍선): 두 개씩. 치켜든 주먹이나 가슴 앞에서 박자에 맞춰 부딪친다 */
  const stickMat = u => new T.ShaderMaterial({ alphaToCoverage: true, side: T.DoubleSide, uniforms: u, vertexShader: POSE + `attribute vec4 iK; varying vec2 vS; varying vec3 vC; varying vec3 vL; varying float vD;
void main(){
 pose(); float d = position.z, b = abs(sin(uT * 5.2 + ph)), a; vec4 hd = texelFetch(tI, ivec2(int(cell + .5), 2), 0); vec2 h;
 if (up > .5 && hd.x + hd.z > .01) { vec2 k = d < 0. ? hd.xy : hd.zw, o = d < 0. ? hd.zw : hd.xy; float two = step(.01, k.x); k = mix(o, k, two); h = vec2((k.x - .5) * fl, k.y); a = mix(d * .22, sign(h.x) * .16, two) + sin(uT * 2.6 + ph + d) * .22 - sign(h.x) * b * .30 * two; }
 else if (up > .5) { h = vec2(d * (.10 + .10 * b) / sz.x, .50); a = d * (.08 + .5 * b); }
 else if (cl > .5) { h = vec2(d * (.05 + .07 * b) / sz.x, .50); a = d * (.10 + .55 * b); }
 else { h = vec2((s2 - .5) * .22 / sz.x + d * .03, .30 + s1 * .04); a = (s2 - .5) * 2.6 + d * (.08 + .10 * s1); if (s3 > .45) h.y = -9.; } /* 응원하지 않을 때는 무릎에 모아 쥐거나 내려놓는다 */
 vec2 q = at(h), t = vec2(sin(a), cos(a)), n = vec2(t.y, -t.x), o = position.xy; q += t * (o.y * .62 - .08) + n * o.x * .058; vec3 p = iP.xyz + rt * q.x; p.y += q.y; vS = vec2(o.x * .058, o.y * .62); vC = iK.rgb; vL = lite(); vec4 mv = viewMatrix * vec4(p, 1.); mv.z += (s1 - .5) * .16 + .10 + d * .01; vD = -mv.z; gl_Position = projectionMatrix * mv; }`, fragmentShader: FRAG0 + `varying vec2 vS; varying vec3 vC; varying vec3 vL; varying float vD;
void main(){ float d = length(vS - vec2(0., clamp(vS.y, .055, .565))) - .050, a = clamp(.5 - d / max(fwidth(d), .0004), 0., 1.); if (a < (uMs > .5 ? .06 : .5)) discard; float x = vS.x / .050, z = sqrt(max(1. - x * x, 0.)); vec3 c = vC * (.42 + .62 * z); float w = step(.16, vS.y) * step(vS.y, .47) * step(abs(x), .55) * step(.42, fract(sin(floor(vS.y * 44.) * 12.9 + floor(x * 2.) * 4.1) * 437.5)); c = mix(c, vC * .10, w * .55) + smoothstep(.22, .0, abs(x + .38)) * z * .22; c *= vL * (.72 + .28 * smoothstep(.0, .2, vS.y)); c = mix(c, fogColor, smoothstep(uFog.x, uFog.y, vD) * .9); gl_FragColor = vec4(c, a);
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
  const WEAR = [['#D9D8D4', 20], ['#1A1B1E', 24], ['#3A3D42', 12], ['#1E2A3E', 11], ['#6E7175', 8], ['#8F8877', 6], ['#5F7790', 6], ['#A9B7C6', 4], ['#4A4636', 3], ['#B78C93', 2], ['#7D9A8E', 1.5], ['#7A2A2E', 1.5], ['#C4A35A', 1], ['#E6CDD2', 3], ['#BFD0E0', 4], ['#33608F', 3], ['#B5433C', 1.5], ['#E3C65E', 1], ['#D7C7A8', 4]];
  const lin = c => rgb(c), col8 = c => lin(c).map(v => Math.round(clamp(v, 0, 1) * 255));
  /* 가슴 글자(흰 그림): 위 원정, 아래 홈 */
  const words = (h, a) => { const [c, g] = G3.cvs(512, 256); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); [a, h].forEach((t, i) => { const u = G4 && G4.UNI && G4.UNI[t.id] ? G4.uni(t.id, i === 1) : null, w = u && u.wm; g.save(); try { if (w && G4.mark) G4.mark(g, G4.markOf(w), 256, 64 + i * 128, 480, 1000, { f: '#fff', o: [], r: w.r }); else throw 0; } catch (e) { g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 86px "Barlow Condensed",sans-serif'; g.fillText(String(t.nick || t.n || ''), 256, 64 + i * 128, 480); } g.restore(); }); const t = G3.tex(c, { raw: 1 }); t.format = T.RedFormat; return t; };

  /* ================= 자리 배치 ================= */
  P.crowd3 = function () {
    const { k, E, home, away } = this, M = CT.m, R = new FC.Rng(this.seed + 3), full = clamp(this.o.crowd == null ? .85 : this.o.crowd, 0, 1), L = [], kbo = !!JC[home.id]; if (!M) { this.cm = null; this.crN = 0; return; }
    const nP = M.idx.sit.length, pal = t => JC[t.id] || [['#E4E3DE', 5], [t.c, 5], ['#8D9196', 1.2], [t.c2 && lum(t.c2) > .06 ? t.c2 : '#1B1C1F', 1]], jh = pal(home), ja = pal(away), cap = (t, h) => { const u = G4 && G4.uni && G4.UNI && G4.UNI[t.id] ? G4.uni(t.id, h) : null; return u && typeof u.c === 'string' && u.c[0] === '#' ? u.c : t.c; }, ch = cap(home, true), ca = cap(away, false), jer = M.ps.map(q => q[2] & 1);
    /* 같은 사람처럼 보이게 옷 종류와 성별이 같은 칸끼리 짝을 짓는다. k 비트: 1 구단 옷, 2 남자 */
    const kd = i => M.ps[i][2], grp = l => { const o = [[], [], [], []]; (l || []).forEach(i => o[kd(i) & 3].push(i)); return o; }, us = !kbo && M.idx.usit, SI = us ? us.concat(us, us, M.idx.sit.slice(0, 8)) : M.idx.sit, Gc = us ? null : grp(M.idx.clap), Gu = grp(us && M.idx.uup ? M.idx.uup.concat(M.idx.uup, M.idx.up.slice(0, 5)) : M.idx.up), pk = (o, q, h) => { for (const t of [q, q ^ 2, q ^ 1, q ^ 3]) if (o[t].length) return o[t][h % o[t].length]; return h; };
    let last = -1; const who = j => { let i; do i = R.pick(SI); while (i === last || ((kd(i) & 1) !== j && R.p(j ? 1 : .55))); last = i; return i; };
    /* side 1 홈 응원석, 0 원정, 2 섞임. sh 그늘, su 햇빛 */
    const cq = (x, y, r, d) => { if (!kbo || d.side !== 'in' || Math.abs(x) < 14) return 0; const t = Math.atan2(Math.abs(x), y) * 57.3, u = clamp(1 - Math.abs(t - 62) / 34, 0, 1); return clamp(u * 1.9, 0, 1) * lerp(1, .55, r / d.rows); }, SL = [], add = (x, y, z, side, sh, su, w = 0) => { const pj = (side === 2 ? .40 : .66) * (kbo ? 1 : .72), own = side === 2 ? R.p(.78) : side === 1, j = R.p(pj), i = who(j ? 1 : 0), c = j ? R.w(own ? jh : ja) : R.w(WEAR), cp = j || R.p(.3) ? (own ? ch : ca) : R.pick(['#17181B', '#D8D6D0', '#20304A', '#5A5D61']); const h = R.i(0, 4095), q = kd(i) & 3; L.push([x, y, z, i, side, sh, su, c, j ? (own ? 1 : 2) : 0, cp, Gc ? pk(Gc, q, h) : i, pk(Gu, q, h >> 3), side === 2 ? 0 : w, kbo && side !== 2 && R.p(.05 + .40 * w) ? 1 : 0]); };
    /* 서 있는 사람(복도, 통로, 사진기자). 늘 같은 자세 */
    const stand = (x, y, z, i, sh, su = 0, own = 1) => { const j = M.ps[i][2] & 1; L.push([x, y, z, i, 4, sh, su, j ? R.w(own ? jh : ja) : '#8D9196', 0, own ? ch : ca, i, i, 0, 0]); };
    for (const d of this.decks) for (let r = 0; r < d.rows; r++) { const { side, rows } = d, u = (r + .5) / rows, f = full * (side === 'up' ? lerp(.97, .84, u) : .97) * (full < .5 ? lerp(1.5, .4, u) : 1), sh = lerp(d.a0, d.a1, u) * (side === 'up' ? lerp(.86, .55, u) : side === 'in' ? lerp(1, .72, Math.pow(u, 1.6)) : lerp(.95, .72, u)); let gone = 0;
      d.seats(r, (x, y, z, nx, ny, rr) => { if (gone > 0) { gone--; return; } if (!R.p(f)) { if (R.p(.35)) gone = R.i(1, 3); return; } add(x + R.f(-.06, .06), y + R.f(-.06, .06), z, side === 'of' ? (x * k.hs > 0 ? 1 : 0) : x * k.hs > 9 ? 1 : x * k.hs < -9 ? 0 : 2, side === 'in' ? sh * (1 + .32 * clamp(1.15 - Math.hypot(x, y + 18) / 24, 0, 1)) : sh, this.sunAt ? this.sunAt(nx, ny, rr, z + 1, side) : 1, cq(x, y, r, d)); }); }
    if (M.idx.st) { const I = M.idx, wk = I.wk || I.st, ln = I.ln || I.st; for (const q of this.ppl || []) if (R.p(.35 + full * .65)) stand(q[0], q[1], q[2], R.pick(q[6] ? wk : ln), q[5], 0, q[0] * k.hs > 0); for (const d of this.decks) if (d.stair) for (let i = 0, n = Math.round(d.rows * .62 * full); i < n; i++) { const v = d.stair(R); if (v) stand(v[0], v[1], v[2], R.pick(wk), lerp(d.a0, d.a1, .4) * .95, this.sunAt ? this.sunAt(v[3], v[4], v[5], v[2] + 1, d.side) : 1, v[0] * k.hs > 0); }
      if (full > 0) for (const q of this.fld || []) stand(q[0], q[1], q[2], R.pick(I[q[3]] || I.st), 1.05, this.sunAt ? this.sunAt(q[4], q[5], -1, q[2] + 1, 'in') : 1); }
    for (const q of this.lawn || []) if (R.p(.15 + full)) add(q[0], q[1], q[2], 2, q[3], 1);
    const nb = full > 0 && this.bench ? this.bench.length : 0, n = L.length + nb, ix = R.shuffle(L.map((_, i) => i)), a = new Float32Array(n * 4), b = new Float32Array(n * 4), e4 = new Uint8Array(n * 4), c = new Uint8Array(n * 4), h = new Uint8Array(n * 4);
    for (let j = 0; j < nb; j++) { const q = this.bench[j], t = q[3] ? home : away, i = M.idx.sit[[2, 6, 8][j % 3] % nP]; e4.set([i, i, i, 0], j * 4); a.set([q[0], q[2], -q[1], (j * .37) % 1], j * 4); b.set([0, 3, q[4], 0], j * 4); c.set([...col8(q[3] ? '#E8E7E2' : mix(t.c, '#ffffff', .06)), 0], j * 4); h.set([...col8(cap(t, q[3])), 255], j * 4); }
    ix.forEach((i, j) => { j += nb; const q = L[i]; a.set([q[0], q[2], -q[1], R.f(.01, 9.9)], j * 4); b.set([q[12], q[4], q[5], q[6]], j * 4); if (q[13]) SL.push(j); e4.set([q[3], q[10], q[11], 0], j * 4); c.set([...col8(q[7]), q[8]], j * 4); h.set([...col8(q[9]), 255], j * 4); });
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('iA', new T.InstancedBufferAttribute(b, 4)); g.setAttribute('iC', new T.InstancedBufferAttribute(e4, 4)); g.setAttribute('iJ', new T.InstancedBufferAttribute(c, 4, true)); g.setAttribute('iH', new T.InstancedBufferAttribute(h, 4, true)); g.instanceCount = this.crN = n;
    const m = this.cm = mat(M), u = m.uniforms; u.tW.value = this.keep(words(home, away)); this.lit(); u.fogColor.value.set(E.fog); const e = this.crowd = new T.Mesh(g, m); e.frustumCulled = false; e.onBeforeRender = r => { if (CT.bm || CT.r !== r) bake(r, this.q); }; this.g.add(e);
    /* 응원 막대 */
    this.sk = null; if (SL.length) { const n2 = SL.length, a2 = new Float32Array(n2 * 4), b2 = new Float32Array(n2 * 4), e2 = new Uint8Array(n2 * 4), k2 = new Uint8Array(n2 * 4), sh = col8(STK[home.id] || home.c), sa = col8(STK[away.id] || away.c); SL.forEach((j, i) => { for (let o = 0; o < 4; o++) { a2[i * 4 + o] = a[j * 4 + o]; b2[i * 4 + o] = b[j * 4 + o]; e2[i * 4 + o] = e4[j * 4 + o]; } k2.set([...(b[j * 4 + 1] > .5 ? sh : sa), 0], i * 4); });
      const g2 = new T.InstancedBufferGeometry(), v = []; for (const d of [-1, 1]) v.push(-1, 0, d, 1, 0, d, 1, 1, d, -1, 1, d); g2.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g2.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); g2.setAttribute('iP', new T.InstancedBufferAttribute(a2, 4)); g2.setAttribute('iA', new T.InstancedBufferAttribute(b2, 4)); g2.setAttribute('iC', new T.InstancedBufferAttribute(e2, 4)); g2.setAttribute('iK', new T.InstancedBufferAttribute(k2, 4, true)); g2.instanceCount = n2; this.skN = n2; this.skj = SL; const e3 = this.sk = new T.Mesh(g2, this.skm2 = stickMat(u)); e3.frustumCulled = false; this.g.add(e3); }
    this.dens(this.q);
  };
  /* 관중석에 닿는 빛: 낮에는 하늘빛과 햇빛, 밤에는 조명탑 */
  P.lit = function () { const E = this.E, u = this.cm.uniforms, k = E.cr * (E.k === 'day' ? 1 : 1.9); if (E.k === 'day') { u.uAm.value.setRGB(.40 * k, .45 * k, .54 * k); u.uSu.value.setRGB(.78 * k, .72 * k, .60 * k); } else if (E.k === 'dusk') { u.uAm.value.setRGB(.86 * k, .84 * k, .92 * k); u.uSu.value.setRGB(.10 * k, .06 * k, .02 * k); } else { u.uAm.value.setRGB(.93 * k, 1.0 * k, 1.12 * k); u.uSu.value.setRGB(0, 0, 0); } };
  /* 관중 수: 화질이 낮으면 덜어 내고 조금 크게 */
  P.dens = function (q) { if (!this.cm) return; const f = q > 1 ? 1 : q > .5 ? .84 : .5; this.crowd.geometry.instanceCount = Math.round(this.crN * f); this.cm.uniforms.uK.value = f === 1 ? 1 : f > .6 ? 1.05 : 1.18; if (this.sk) { const m = this.crowd.geometry.instanceCount; let k = 0; while (k < this.skN && this.skj[k] < m) k++; this.sk.geometry.instanceCount = k; } };
  P.ms = function (on) { if (this.dgm) { this.dgm.uniforms.uMs.value = on ? 1 : 0; this.dgm.alphaToCoverage = !!on; } if (!this.cm) return; this.cm.uniforms.uMs.value = on ? 1 : 0; this.cm.alphaToCoverage = !!on; if (this.skm2) this.skm2.alphaToCoverage = !!on; };
  /* 공격하는 쪽 응원석은 내내 서서 응원한다: 전광판에 알려 주는 초·말로 안다 */
  const sco = P.score; P.score = function (o) { if (o && o.top != null) this.bat = o.top ? 0 : 1; return sco.apply(this, arguments); };
  const tk = P.tick; P.tick = function (dt) { if (this.dgm) this.dgm.uniforms.uT.value = this.t; if (this.adt) { const k = Math.floor(this.t / 26); if (k !== this.adk) { this.adk = k; this.adt.offset.y = (k % this.adn) / this.adn; } } if (this.cm) { const b = this.cm.uniforms.uB.value, w = this.bat == null ? 1 : this.bat, k = 1 - Math.exp(-dt * .5); b.x += ((w ? .12 : .86) - b.x) * k; b.y += ((w ? .86 : .12) - b.y) * k; return tk.call(this, dt); } this.t += dt; if (this.rb) this.rb.offset.x = this.t * .035 % 1; if (this.skm) this.skm.uniforms.uT.value = this.t; };
})(typeof window !== 'undefined' ? window : globalThis);

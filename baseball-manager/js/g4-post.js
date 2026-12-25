/* 화면 처리: 넓은 밝기로 그린 뒤 → 접촉 그림자 → 심도 → 빛 번짐 → 톤·색 보정.
   three.js 에 들어 있는 기능만 쓰고, 필요한 셰이더는 여기서 만든다 */
(function () {
  const FC = window.FC, G = FC.G4, T = window.THREE; if (!T || !G) return;
  /* 중계 카메라의 밝기 곡선: 어두운 곳은 조금 눌리고(검정 감마), 흰 유니폼까지는 곧게, .6 위에서 무릎처럼 눕는다(.8 → .76, 1.0 → .85, 1.5 → .96). 색이 바래지 않게 밝기 기준 결과를 조금 섞는다. fcChr: 중계 카메라는 잔디·흙·살의 노란 기가 덜하다(실제 화면의 파랑이 25% 높다). 광고판처럼 아주 짙은 색은 그대로 둔다 */
  const TONE = `
float fcT1(float x){ x = max(x, 0.); return x > .6 ? 1. - .4 * exp((.6 - x) / .4) : mix(.18 * pow(x / .18 + 1e-6, 1.36), x, smoothstep(.03, .22, x)); }
vec3 fcTone(vec3 x){ vec3 a = vec3(fcT1(x.r), fcT1(x.g), fcT1(x.b)); float l = max(dot(x, vec3(.2126, .7152, .0722)), 1e-5), t = fcT1(l); vec3 b = x * (t / l); return clamp(mix(a, min(b, vec3(1.)), .30), 0., 1.); }
vec3 fcChr(vec3 c, float k){ float l = dot(c, vec3(.2126, .7152, .0722)); c.b += k * max(l - c.b, 0.) * smoothstep(.02, .16, c.b / max(l, 1e-4)); return c; }`;
  const C = T.ShaderChunk, K0 = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (C.tonemapping_pars_fragment.includes(K0)) C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(K0, TONE + '\nvec3 CustomToneMapping( vec3 color ) { return fcChr(fcTone(color * toneMappingExposure), .18); }');

  const VS = 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
  const mat = (fs, u) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: u });
  const U = v => ({ value: v }), HF = T.HalfFloatType;
  const LIN = 'uniform highp sampler2D tZ; uniform vec2 uNF; float lin(vec2 u){ float d = texture2D(tZ, u).r; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }\n';

  /* cz: 렌즈 흐림 크기(초점 뒤 +, 앞 -), ca: 흐린 그림으로 바꿀 비율. 카메라가 따라가며 돌 때(uPn)는 그라운드 위의 사람만 남기고 땅과 배경을 흘린다(sw). cm: 그때 멈춰 있는 것의 값을 .16 이상으로 올려 사람 화소와 나눈다 */
  const COC = LIN + `uniform float uFo; uniform float uSt; uniform float uNr; uniform vec4 uP; uniform mat4 uCw; uniform float uPn;
float cz(float z){ float k = (z - uFo) / z * uSt; return clamp(k < 0. ? k * uNr : k, -1., 1.); }
float sw(vec2 u, float z){ if (uPn <= 0.) return 0.; vec3 w = (uCw * vec4((u * 2. - 1. + uP.zw) * z / uP.xy, -z, 1.)).xyz; return (1. - smoothstep(.03, .10, w.y) * (1. - smoothstep(2.4, 3., w.y)) * smoothstep(0., .5, 5.5 - w.z - abs(w.x)) * step(length(w.xz), 108.)) * uPn; }
float cm(vec2 u){ float z = lin(u), k = cz(z); return uPn > 0. ? mix(abs(k) < .3 ? 0. : k, max(abs(k), .16), sw(u, z) / uPn) : k; }
float ca(vec2 u){ float z = lin(u); return max(smoothstep(.05, .40, abs(cz(z))), sw(u, z)); }
`;

  class Post {
    constructor(r) {
      this.r = r; this.on = !!(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float')); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.m = new T.Mesh(g); this.m.frustumCulled = false; this.sc.add(this.m); this.b = []; this.w = this.h = 0; this.q = -1;
      this.dn = mat(`uniform sampler2D t; uniform vec2 px; uniform float uTh; vec3 s(vec2 o){ return max(texture2D(t, v + o * px).rgb, 0.); }
        float kw(vec3 c){ return 1. / (1. + max(c.r, max(c.g, c.b))); }
        void main(){ vec3 a = s(vec2(-1, 1)), b = s(vec2(1, 1)), c = s(vec2(-1, -1)), d = s(vec2(1, -1)), e = s(vec2(0)), f = s(vec2(-2, 2)), g = s(vec2(0, 2)), h = s(vec2(2, 2)), i = s(vec2(-2, 0)), j = s(vec2(2, 0)), k = s(vec2(-2, -2)), l = s(vec2(0, -2)), m = s(vec2(2, -2)); vec3 o;
          if (uTh > 0.) { vec3 A = (a + b + c + d) * .25, B = (f + g + i + e) * .25, C = (g + h + e + j) * .25, D = (i + e + k + l) * .25, E = (e + j + l + m) * .25; float wa = .5 * kw(A), wb = .125 * kw(B), wc = .125 * kw(C), wd = .125 * kw(D), we = .125 * kw(E); o = (A * wa + B * wb + C * wc + D * wd + E * we) / (wa + wb + wc + wd + we); float br = max(o.r, max(o.g, o.b)); o *= max(br - uTh, 0.) / max(br, 1e-4); o = min(o, vec3(24.)); }
          else o = (a + b + c + d) * .125 + e * .125 + (g + i + j + l) * .0625 + (f + h + k + m) * .03125; gl_FragColor = vec4(o, 1.); }`, { t: U(null), px: U(new T.Vector2()), uTh: U(0) });
      this.up = mat('uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb * 4.; c += (texture2D(t, v + px * vec2(1, 0)).rgb + texture2D(t, v - px * vec2(1, 0)).rgb + texture2D(t, v + px * vec2(0, 1)).rgb + texture2D(t, v - px * vec2(0, 1)).rgb) * 2.; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + px * vec2(1, -1)).rgb + texture2D(t, v + px * vec2(-1, 1)).rgb; gl_FragColor = vec4(c / 16. * k, 1.); }', { t: U(null), px: U(new T.Vector2()), k: U(1) }); this.up.blending = T.AdditiveBlending; this.up.transparent = true;
      /* 접촉 그림자 */
      this.ao = mat(LIN + `uniform vec4 uP; uniform vec2 px; uniform float uR; uniform float uK;
        vec3 vp(vec2 u){ float z = lin(u); return vec3((u * 2. - 1. + uP.zw) * z / uP.xy, -z); }
        void main(){ vec3 p = vp(v); float z = -p.z, R = uR * min(1., z * .5), pr = R * uP.y * .5 / (z * px.y); if (z > uNF.y * .4 || pr < 1.2) { gl_FragColor = vec4(1., min(z, 6e4), 0., 1.); return; } pr = min(pr, 90.);
          vec3 dx1 = vp(v + vec2(px.x, 0.)) - p, dx2 = p - vp(v - vec2(px.x, 0.)), dy1 = vp(v + vec2(0., px.y)) - p, dy2 = p - vp(v - vec2(0., px.y)); vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));
          vec2 q = floor(gl_FragCoord.xy); float a0 = fract(52.9829189 * fract(dot(mod(q, 4.), vec2(.06711056, .00583715) * 97.))) * 6.2832, s = 0.; const int N = 11;
          for (int i = 0; i < N; i++) { float f = (float(i) + .5) / float(N), a = a0 + float(i) * 2.39996; vec2 u = v + vec2(cos(a), sin(a)) * pr * sqrt(f) * px; vec3 w = vp(u) - p; float vv = dot(w, w), vn = dot(w, n) - .004 * z * .25 - .006, e = max(R * R - vv, 0.); s += e * e * e * max(vn / (.0006 + vv), 0.); }
          float o = max(0., 1. - s * uK * 5. / (pow(R, 5.) * float(N))); gl_FragColor = vec4(o, min(z, 6e4), 0., 1.); }`, { tZ: U(null), uNF: U(new T.Vector2()), uP: U(new T.Vector4()), px: U(new T.Vector2()), uR: U(.42), uK: U(1) });
      this.ab = mat('uniform sampler2D t; uniform vec2 px; void main(){ vec2 c = texture2D(t, v).rg; float s = 0., w = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 q = texture2D(t, v + (vec2(float(x), float(y)) + .5) * px).rg; float k = max(1e-3, 1. - abs(q.g - c.g) / (.02 * c.g + .05)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, 0., 0., 1.); }', { t: U(null), px: U(new T.Vector2()) });
      /* 심도: 배경과 초점 맞은 사람을 따로 다룬다. co = 반 크기로 줄이며 사람 둘레 한 칸까지 '초점'으로 표시 → df = 배경 화소끼리만 섞고 사람 뒤는 둘레 배경으로 메운다 → 마무리에서 원래 크기 깊이로 합친다. 그래서 사람 둘레에 테가 생기지 않는다 */
      const CU = () => ({ tZ: U(null), uNF: U(new T.Vector2()), uFo: U(10), uSt: U(1), uNr: U(1), uP: U(new T.Vector4()), uCw: U(new T.Matrix4()), uPn: U(0) });
      this.co = mat(COC + `uniform sampler2D t; uniform vec2 px;
        void main(){ vec4 s = vec4(0.); float m = 9., f = -9.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 3 ? -1. : 1., i < 2 ? -1. : 1.); float k = cm(v + o * px * .25), q = cm(v + o * px * .85); m = min(m, min(k, q)); f = max(f, k); s += vec4(min(texture2D(t, v + o * px * .25).rgb, vec3(12.)), 1.) * (.001 + smoothstep(f - .12, f - .02, k)); }
          gl_FragColor = vec4(s.rgb / s.a, m > -.04 ? max(m, 0.) : f < 0. ? f : m); }`, Object.assign({ t: U(null), px: U(new T.Vector2()) }, CU()));
      this.df = mat(`uniform sampler2D t; uniform vec2 px; uniform float uM; uniform float uS;
        void main(){ vec4 c0 = texture2D(t, v); float r0 = abs(c0.a) * uM, w0 = smoothstep(.02, .12, abs(c0.a)), nr = 0., n = 0., rad = uS, an = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) * 6.2832; vec4 s = vec4(c0.rgb, 1.) * w0, l = vec4(c0.rgb, 1.) * 1e-4;
          for (int i = 0; i < 80; i++) { if (rad >= uM) break; vec4 q = texture2D(t, v + vec2(cos(an), sin(an)) * px * rad); float r = abs(q.a) * uM, m = smoothstep(rad - .8, rad + .8, r), g = smoothstep(.03, .12, q.a); l += vec4(q.rgb, 1.) * m * g; if (q.a > c0.a) r = min(r, r0 * 2. + .4); m = smoothstep(rad - .8, rad + .8, r) * smoothstep(.02, .10, abs(q.a)); s += vec4(q.rgb, 1.) * m; if (q.a < -.05 && q.a < c0.a - .05) nr += m; n += 1.; an += 2.39996; rad += uS / rad; }
          if (w0 < .5 && l.a < .6) for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .39; vec2 o = vec2(cos(a), sin(a)) * px; vec4 q = texture2D(t, v + o * 1.6), r = texture2D(t, v + o * 3.2); l += vec4(q.rgb, 1.) * smoothstep(.03, .12, q.a) + vec4(r.rgb, 1.) * .3 * smoothstep(.03, .12, r.a); }
          s += l * .02; gl_FragColor = vec4(s.rgb / s.a, clamp(nr / max(n, 1.) * 2.4, 0., 1.)); }`, { t: U(null), px: U(new T.Vector2()), uM: U(9), uS: U(1.3) });
      /* 따라가는 카메라의 배경 흘림: 흐린 그림을 카메라가 도는 방향으로 민다. 사람 가장자리 안쪽도 둘레 배경으로 메워야 흰 테가 남지 않는다 */
      this.mv = mat('uniform sampler2D t; uniform vec2 uD; uniform float uW; uniform vec2 px; void main(){ vec4 s = vec4(0.); float j = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) - .5; for (int i = -5; i <= 5; i++) { vec4 q = texture2D(t, v + uD * (float(i) + j) / 5.5); s += vec4(q.rgb, 1.) * (uW > .5 ? .002 + smoothstep(.06, .15, abs(q.a)) : 1.); } if (uW > .5 && s.a < 3.) for (int i = 0; i < 8; i++) { float a = float(i) * .7854; vec2 o = vec2(cos(a), sin(a)) * px; vec4 q = texture2D(t, v + o * 2.6), r = texture2D(t, v + o * 6.); s += vec4(q.rgb, 1.) * .6 * smoothstep(.06, .15, abs(q.a)) + vec4(r.rgb, 1.) * .2 * smoothstep(.06, .15, abs(r.a)); } gl_FragColor = vec4(s.rgb / s.a, uW < 1.5 ? 0. : texture2D(t, v).a); }', { t: U(null), uD: U(new T.Vector2()), uW: U(0), px: U(new T.Vector2()) });
      /* 마무리: 노출·곡선 → 렌즈와 방송 압축의 무름(실제 720p 중계 화면의 가장자리는 2~3화소에 걸쳐 바뀐다. 밝기는 uSh 만큼만 또렷함을 남기고, 색은 가로로 두 화소까지 번진다) → 잡음 */
      this.fi = mat(TONE + COC + `
        uniform sampler2D t; uniform sampler2D tB; uniform sampler2D tA; uniform sampler2D tF; uniform vec2 px; uniform float uB; uniform float uAo; uniform float uDf; uniform float uE; uniform vec4 uG; uniform vec3 uTi; uniform float uSh; uniform vec4 uFl; uniform float uAs; uniform float uSd; uniform float uN; uniform float uPs; uniform float uCh;
        vec3 en(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
        float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031 + uSd * .0137); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        vec4 sk(vec2 o){ vec3 s = min(texture2D(t, v + o * px * uPs).rgb, vec3(64.)); return vec4(s, 1.) / (1. + max(s.r, max(s.g, s.b))); }
        void main(){ vec4 c4 = texture2D(t, v), b4 = sk(vec2(.5, .5)) + sk(vec2(-.5, .5)) + sk(vec2(-.5, -.5)) + sk(vec2(.5, -.5)), h4 = b4 * .6 + (sk(vec2(1.5, 0.)) + sk(vec2(-1.5, 0.))) * .8; vec3 c = c4.rgb, b = b4.rgb / b4.a, h = h4.rgb / h4.a;
          if (uAo > 0.) { float a = texture2D(tA, v).r; vec3 k = mix(vec3(1.), mix(vec3(a), vec3(1.), c / (c + 1.) * vec3(.35, .22, .18)), uAo * clamp(c4.a, 0., 1.)); c *= k; b *= k; h *= k; }
          if (uDf > 0.) { vec2 e = px * 1.7; vec4 d = (texture2D(tF, v + e * vec2(1., .4)) + texture2D(tF, v + e * vec2(-.4, 1.)) + texture2D(tF, v + e * vec2(-1., -.4)) + texture2D(tF, v + e * vec2(.4, -1.))) * .25; e = px * .6; float a = max(d.a, (ca(v + e * vec2(1., .5)) + ca(v + e * vec2(-.5, 1.)) + ca(v + e * vec2(-1., -.5)) + ca(v + e * vec2(.5, -1.))) * .25); c = mix(c, d.rgb, a); b = mix(b, d.rgb, a); h = mix(h, d.rgb, a); }
          vec3 g = uB > 0. ? texture2D(tB, v).rgb * uB : vec3(0.); vec2 q = (v - .5) * vec2(min(uAs, 1.8) / 1.6, 1.); vec3 m = uE * uTi * (1. - uG.w * smoothstep(.12, .95, dot(q, q) * 2.2)); c = en(fcChr(fcTone((c + g) * m), uCh)); b = en(fcChr(fcTone((b + g) * m), uCh)); h = en(fcChr(fcTone((h + g) * m), uCh));
          const vec3 L = vec3(.2126, .7152, .0722); float yc = dot(c, L), yb = dot(b, L), y = yb + (yc - yb) * uSh; h = mix(h, c, max(0., uSh - .42) * .86); c = y + (h - dot(h, L)) * uG.x; c = (c - .5) * uG.y + .5; c = mix(c, uFl.rgb, uFl.a); c = c * (1. - uG.z * 12.92) + uG.z * 12.92;
          vec2 p = floor(gl_FragCoord.xy / max(1., floor(uPs + .5))); float n = h1(p) + h1(p + vec2(1., 0.)) * .5 + h1(p + 57.3) - 1.25; c += n * uN * (1.25 - .75 * y); gl_FragColor = vec4(c + (h1(gl_FragCoord.xy + 9.7) - .5) / 255., 1.); }`,
        Object.assign(CU(), { t: U(null), tB: U(null), tA: U(null), tF: U(null), px: U(new T.Vector2()), uB: U(0), uAo: U(0), uDf: U(0), uE: U(1), uG: U(new T.Vector4(1, 1, 0, .2)), uTi: U(new T.Color(1, 1, 1)), uSh: U(0), uFl: U(new T.Vector4(1, 1, 1, 0)), uAs: U(1.6), uSd: U(0), uN: U(.008), uPs: U(1), uCh: U(.18) }));
    }
    free() { for (const k of ['rt', 'ra', 'rb', 'rc', 'rd']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); this[k] = null; } this.b.forEach(x => x.dispose()); this.b = []; this.w = 0; }
    size(w, h, q) {
      w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h && q === this.q) return; this.free(); this.w = w; this.h = h; this.q = q; const o = { type: HF, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false };
      const z = new T.DepthTexture(w, h, T.UnsignedIntType); this.rt = new T.WebGLRenderTarget(w, h, Object.assign({}, o, { depthBuffer: true, samples: q > 1 ? 4 : 2, depthTexture: z })); const H = (k, p) => new T.WebGLRenderTarget(Math.max(4, w >> k), Math.max(4, h >> k), Object.assign({}, o, p)); const n = q > 1 ? 6 : 4; for (let i = 1; i <= n; i++) { if ((h >> i) < 6) break; this.b.push(H(i)); }
      if (q > 1) { this.ra = H(1); this.rb = H(1); } this.rc = H(1); this.rd = H(1);
    }
    pass(m, to) { this.m.material = m; this.r.setRenderTarget(to || null); this.r.render(this.sc, this.cam); }
    /* o: {bloom, dof:{f 초점 거리, k 세기}, ao, exp, grade:[채도,대비,들림,테두리], ch 노란 기 빼기, tint, flash:[r,g,b,a]} */
    render(sc, cam, o) {
      const r = this.r, ac = r.autoClear, w = this.w, h = this.h, F = this.fi.uniforms, z = this.rt.depthTexture; r.setRenderTarget(this.rt); r.render(sc, cam); r.autoClear = false; const nf = [cam.near, cam.far];
      const ao = this.ra && o.ao !== 0; if (ao) { const u = this.ao.uniforms, e = cam.projectionMatrix.elements; u.tZ.value = z; u.uNF.value.set(...nf); u.uP.value.set(e[0], e[5], e[8], e[9]); u.px.value.set(1 / this.ra.width, 1 / this.ra.height); u.uK.value = o.aok || 1; this.pass(this.ao, this.ra); this.ab.uniforms.t.value = this.ra.texture; this.ab.uniforms.px.value.set(1 / this.ra.width, 1 / this.ra.height); this.pass(this.ab, this.rb); }
      const mo = o.pan && Math.hypot(o.pan[0], o.pan[1]) * h > 3 ? o.pan : null, d = o.dof && (o.dof.k > .01 || mo) ? o.dof : null; let tF = null; if (d) {
        const f = this.df.uniforms, W = this.rc.width, H = this.rc.height, e = cam.projectionMatrix.elements; for (const c of [this.co.uniforms, F]) { c.tZ.value = z; c.uNF.value.set(...nf); c.uFo.value = d.f; c.uSt.value = d.k; c.uNr.value = d.n == null ? 1 : d.n; c.uP.value.set(e[0], e[5], e[8], e[9]); c.uCw.value.copy(cam.matrixWorld); c.uPn.value = mo ? Math.min(1, (Math.hypot(mo[0], mo[1]) * h - 3) / 4) : 0; }
        this.co.uniforms.t.value = this.rt.texture; this.co.uniforms.px.value.set(1 / W, 1 / H); this.pass(this.co, this.rc); tF = this.rc; const df = d.k > .01;
        if (mo) { const m = this.mv.uniforms; m.t.value = tF.texture; m.uW.value = df ? 2 : 1; m.px.value.set(1 / W, 1 / H); m.uD.value.set(mo[0] * .5, mo[1] * .5); this.pass(this.mv, this.rd); tF = this.rd; } /* 흘림을 먼저, 심도를 나중에: 사람 색이 배경으로 번지지 않는다 */
        if (df) { const g = tF === this.rd ? this.rc : this.rd; f.t.value = tF.texture; f.px.value.set(1 / W, 1 / H); f.uM.value = Math.max(2.2, H * .0165 * (d.m || 1)); f.uS.value = this.q > 1 ? Math.max(1.2, f.uM.value * .135) : Math.max(1.6, f.uM.value * .2); this.pass(this.df, g); tF = g; } }
      const B = this.b; if (B.length && o.bloom) { const u = this.dn.uniforms, p = this.up.uniforms; let src = this.rt.texture, sw = w, sh = h; B.forEach((t, i) => { u.t.value = src; u.px.value.set(1 / sw, 1 / sh); u.uTh.value = i ? 0 : 1.9; this.pass(this.dn, t); src = t.texture; sw = t.width; sh = t.height; }); for (let i = B.length - 1; i > 0; i--) { p.t.value = B[i].texture; p.px.value.set(1 / B[i].width, 1 / B[i].height); p.k.value = .92; this.pass(this.up, B[i - 1]); } }
      F.t.value = this.rt.texture; F.tB.value = B[0] ? B[0].texture : null; F.uB.value = B.length && o.bloom ? o.bloom : 0; F.tA.value = ao ? this.rb.texture : null; F.uAo.value = ao ? (o.ao == null ? .85 : o.ao) : 0; F.tF.value = tF ? tF.texture : null; F.uDf.value = d ? 1 : 0; F.uE.value = o.exp || 1; F.px.value.set(1 / w, 1 / h); F.uSh.value = Math.max(.42, Math.min(1, 1 - (h - 400) / 550)); /* 작은 화면은 한 화소가 이미 720p 화면의 두 화소만큼 넓다: 덜 무르게 */ F.uPs.value = Math.max(1, h / 900); F.uN.value = o.noise == null ? .010 : o.noise; F.uCh.value = o.ch == null ? .18 : o.ch; F.uAs.value = w / h; F.uSd.value = (F.uSd.value + 7.13) % 97; if (o.grade) F.uG.value.set(...o.grade); F.uTi.value.set(o.tint || '#ffffff'); if (o.flash) F.uFl.value.set(...o.flash); else F.uFl.value.w = 0; this.pass(this.fi, null); r.autoClear = ac;
    }
  }
  G.Post = Post;

  /* 주변 빛: 하늘, 관중석, 조명탑, 그라운드를 간단한 상자로 만들어 반사·간접광에 쓴다 */
  const EC = new WeakMap(), EN = {
    day: { top: [.30, .52, .95], hor: [1.05, 1.18, 1.30], ring: [.30, .30, .32], gnd: [.15, .20, .075], lamp: 0, sky: 1 },
    dusk: { top: [.12, .18, .40], hor: [1.10, .62, .36], ring: [.20, .17, .17], gnd: [.12, .15, .06], lamp: 26, sky: 1 },
    night: { top: [.010, .016, .034], hor: [.045, .055, .085], ring: [.17, .16, .16], gnd: [.15, .19, .075], lamp: 52, sky: 1 },
    dome: { top: [.30, .32, .35], hor: [.34, .35, .38], ring: [.20, .20, .21], gnd: [.13, .17, .07], lamp: 30, sky: 1 }
  };
  G.env = (r, k) => {
    let m = EC.get(r); if (!m) EC.set(r, m = {}); if (m[k]) return m[k]; const E = EN[k] || EN.night, s = new T.Scene(), g = new T.SphereGeometry(60, 32, 24), c = new Float32Array(g.attributes.position.count * 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 60, t = y < 0 ? 0 : Math.pow(y, .55); for (let j = 0; j < 3; j++) c[i * 3 + j] = y < -.03 ? E.gnd[j] : y < .26 ? E.ring[j] + (y > .2 ? (E.hor[j] - E.ring[j]) * (y - .2) / .06 : 0) : E.hor[j] + (E.top[j] - E.hor[j]) * t; } g.setAttribute('color', new T.BufferAttribute(c, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    if (E.lamp) for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2, el = k === 'dome' ? .95 : .52, b = new T.Mesh(new T.PlaneGeometry(9, 4.6), new T.MeshBasicMaterial({ color: new T.Color(1, .985, .94).multiplyScalar(E.lamp), side: T.DoubleSide })); b.position.set(Math.sin(a) * Math.cos(el) * 50, Math.sin(el) * 50, Math.cos(a) * Math.cos(el) * 50); b.lookAt(0, 0, 0); s.add(b); }
    const pm = new T.PMREMGenerator(r), tm = r.toneMapping; r.toneMapping = T.NoToneMapping; const t = pm.fromScene(s, .02, .1, 200).texture; r.toneMapping = tm; pm.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return m[k] = t;
  };
})();

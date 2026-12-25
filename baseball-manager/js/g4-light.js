/* 경기장 빛: 조명탑 여덟 개의 방향·세기, 바닥에 별 모양으로 겹치는 옅은 그림자와 발밑 그늘, 실제 구장을 찍어 만드는 반사 환경.
   주광(그림자 지도)은 가까운 탑 하나, 둘째 빛은 맞은편 외야 탑, 나머지 탑은 반사 환경이 맡는다 */
(function () {
  const FC = window.FC, G = FC.G4 = FC.G4 || {}, T = window.THREE; if (!T) return;
  const V3 = T.Vector3, DEG = Math.PI / 180, L3 = c => .2126 * c.r + .7152 * c.g + .0722 * c.b;

  /* ---------- 조각 셰이더 손질 ----------
     선수(Standard)의 둘레 빛은 구장을 찍은 반사 환경이 맡으므로 반구광은 조금만 받는다. 아주 센 반사는 눌러 계단 현상을 막는다 */
  const C = T.ShaderChunk, H0 = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
  if (C.lights_fragment_begin.includes(H0)) C.lights_fragment_begin = '#ifdef STANDARD\n#define HEMK .12\n#else\n#define HEMK 1.\n#endif\n' + C.lights_fragment_begin.replace(H0, H0.replace('+= ', '+= HEMK * '));
  /* 잔디가 비춘 초록이 흰 유니폼에 배지 않게(중계 카메라는 흰 유니폼에 흰색을 맞춘다) 둘레 빛의 색을 반쯤 빼고 하늘빛(반구광 색)을 조금 준다: 낮에는 그늘이 푸르고 밤에는 희다 */
  const I0 = 'iblIrradiance += getIBLIrradiance( geometryNormal );'; if (C.lights_fragment_maps.includes(I0)) C.lights_fragment_maps = C.lights_fragment_maps.replace(I0, I0 + `
{ vec3 hc = vec3( 1. );
#if NUM_HEMI_LIGHTS > 0
hc = hemisphereLights[ 0 ].skyColor; hc = mix( vec3( 1. ), hc / max( dot( hc, vec3( .2126, .7152, .0722 ) ), 1e-4 ), .4 );
#endif
iblIrradiance = mix( dot( iblIrradiance, vec3( .2126, .7152, .0722 ) ) * hc, iblIrradiance, .42 ); }`);
  if (C.opaque_fragment && !C.opaque_fragment.includes('vec3( 2.6 )')) C.opaque_fragment = '#ifdef STANDARD\nif ( ! ( outgoingLight.r + outgoingLight.g + outgoingLight.b >= 0. ) ) outgoingLight = vec3( 0. ); outgoingLight = min( outgoingLight, vec3( 2.6 ) );\n#endif\n' + C.opaque_fragment;

  /* 모자챙 아래 그늘: 실제 중계 화면에서는 어느 구장에서나 이마와 눈이 챙 그늘에 들고 광대부터 밝다(이마는 볼의 0.15~0.2배, 눈은 0.4~0.5배). 두 광원과 둘레 빛만으로는 나오지 않는 앞쪽 탑들의 그늘을 식으로 더한다.
     고개를 숙이면 그늘이 내려오고 들면 걷힌다. 포수·심판의 마스크 속은 얼굴 전체가 한 번 더 어둡다(uMk). 첫 줄은 밤·저녁·돔의 살색(st): 실제 화면의 빨강/파랑 비 1.83~1.97 에 맞춘다. 그늘은 이마에서 눈썹까지 짙고 눈두덩에서 풀린다(실제 얼굴 84개: 이마 .34, 눈두덩 .45, 눈 .32). 넓은 등을 쓰는 초상(uSoft .32)에는 쓰지 않는다. g4-skin.js 의 AOF 끝에서 부른다(uCap uHt uHv uSoft vRest isArm kind) */
  G.brimGL = `
  if (kind < .5) { vec3 st = mix(vec3(1.),vec3(1.06,.95,.73),smoothstep(.10,.16,uSoft)*smoothstep(.30,.23,uSoft)); reflectedLight.indirectDiffuse *= st; reflectedLight.directDiffuse *= st; }
  if (isArm < .5 && uCap+uMk > .01) { float bc = max(uCap,uMk), bq = max(uHt,uMk), bt = clamp(.60-1.3*(uHv*viewMatrix[1].xyz).z,.12,1.25), be = (mix(.198,.180,bq)-vRest.z)*bt, bh = mix(1.733,1.718,bq)-vRest.y;
    float bk = bc*smoothstep(be-.002,be-.040,bh)*smoothstep(-.004,.050,vRest.z)*(1.-.62*smoothstep(.050,.078,abs(vRest.x)))*smoothstep(.30,.23,uSoft)*mix(.95,1.,smoothstep(.09,.15,uSoft))*(1.-uRlB*rl)*(kind > 1.5 ? .55 : 1.), mk = .52*uMk*smoothstep(-.010,.040,vRest.z)*smoothstep(1.560,1.585,vRest.y);
    reflectedLight.indirectDiffuse *= (1.-bk*(vec3(.50,.55,.57)+(kind > 1.5 ? 0. : mix(.10,.13,smoothstep(.10,.16,uSoft)))))*(1.-mk); reflectedLight.directDiffuse *= (1.-bk*(kind > 1.5 ? vec3(.34,.40,.42) : mix(vec3(.82,.84,.85),vec3(.66,.69,.70),smoothstep(.10,.16,uSoft))))*(1.-mk); /* 한낮에는 챙이 해를 막아 이마가 볼의 절반으로 어둡다 */ reflectedLight.indirectSpecular *= (1.-.64*bk)*(1.-mk); reflectedLight.directSpecular *= (1.-(kind > 1.5 ? .22 : .85)*bk)*(1.-mk); }`;

  /* ---------- 조명탑 ---------- [각도(홈에서 중견수 쪽이 0, 1루 쪽이 +), 거리, 높이 더하기, 밤의 세기] */
  const TW = [[-58, 124, 4, .75], [-32, 146, 4, .80], [32, 146, 4, .80], [58, 124, 4, 1.0], [104, 74, 0, 1.40], [-104, 74, 0, 1.9], [146, 62, 0, 1.55], [-146, 62, 0, 1.55]], KEY = 5, SEC = 3, CC = new V3(0, 0, -9);
  G.towers = park => {
    const dome = park.p.dome, hi = dome ? 60 : Math.max(54, park.top.z + 22), k = { night: 1, dusk: .72, dome: 1 }[park.E.k] || 0;
    return TW.map(([a, r, dh, I], i) => { if (dome) { a = [-67, -22, 22, 67, 112, -112, 157, -157][i]; r = 74; dh = 0; I = i === KEY ? 1.9 : .95; } const q = a * DEG, p = new V3(Math.sin(q) * r, hi + dh, -Math.cos(q) * r - (Math.abs(a) > 90 && !dome ? 4 : 0) - (dome ? 40 : 0)), d = p.clone().sub(CC), D = d.length(); d.divideScalar(D); return { p, d, D, I: I * k, i }; });
  };

  /* ---------- 바닥에 겹치는 그림자 ----------
     뼈마디를 알약 모양으로 보고 탑마다 바닥에 비춘 자리를 작은 그림 한 장에 그린다. 색 세 칸 = 탑 묶음, 투명 칸 = 발밑 그늘. 높이 있는 곳일수록 가장자리가 흐리다 */
  const NL = 8, MX = 520, U = { tGs: { value: null }, uGs: { value: new T.Vector4(0, 0, .02, 0) }, uGw: { value: new T.Vector4(0, 0, 0, 0) }, uGk: { value: 0 } }; let S = null; G.gsU = U;
  const make = () => {
    const g = new T.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i < NL; i++) { const b = i * 4; p.push(-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const A = n => { const a = new T.InstancedBufferAttribute(new Float32Array(MX * n), n); a.setUsage(T.DynamicDrawUsage); return a; }; g.setAttribute('aA', A(4)); g.setAttribute('aB', A(4)); g.setAttribute('aG', A(2)); g.instanceCount = 0;
    const v3 = () => Array.from({ length: NL }, () => new V3(0, 1, 0)), m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.DoubleSide, uniforms: { uD: { value: v3() }, uM: { value: Array.from({ length: NL }, () => new T.Vector4()) }, uP: { value: v3() }, uC: { value: new V3() } }, vertexShader: `
uniform vec3 uD[${NL}]; uniform vec4 uM[${NL}]; uniform vec3 uP[${NL}]; uniform vec3 uC; attribute vec4 aA; attribute vec4 aB; attribute vec2 aG; varying vec2 vP; varying vec4 vS; varying vec4 vR; varying vec4 vM; varying vec3 vN;
void main(){ int i = int(position.z + .5); vec3 d = uD[i], e1 = abs(d.y) > .999 ? vec3(1., 0., 0.) : normalize(vec3(d.z, 0., -d.x)), e2 = cross(d, e1); vec2 a = vec2(dot(aA.xyz, e1), dot(aA.xyz, e2)), b = vec2(dot(aB.xyz, e1), dot(aB.xyz, e2)), u = b - a; float ha = max(aA.y - aG.x, 0.), hb = max(aB.y - aG.x, 0.), l = length(u), x = max(aA.w, aB.w) + (uP[i].x + uP[i].y * max(ha, hb)) * .5; u = l > 1e-4 ? u / l : vec2(1., 0.);
 vec2 q = (position.x < 0. ? a - u * x : b + u * x) + vec2(-u.y, u.x) * position.y * x; vec3 g = q.x * e1 + q.y * e2; g += d * ((aG.x - g.y) / d.y); vP = q; vS = vec4(a, b); vR = vec4(aA.w, aB.w, ha, hb); vN = uP[i]; vM = uM[i] * (i == ${NL - 1} ? aG.y : i == ${NL - 2} ? step(.95, aG.y) : 1.); gl_Position = dot(uM[i], vec4(1.)) < .001 ? vec4(2., 2., 2., 1.) : vec4((g.xz - uC.xy) * uC.z, 0., 1.); }`, fragmentShader: `
varying vec2 vP; varying vec4 vS; varying vec4 vR; varying vec4 vM; varying vec3 vN;
void main(){ vec2 p = vP - vS.xy, b = vS.zw - vS.xy; float h = clamp(dot(p, b) / max(dot(b, b), 1e-6), 0., 1.), r = mix(vR.x, vR.y, h), H = mix(vR.z, vR.w, h), w = vN.x + vN.y * H, d = length(p - b * h) - r; gl_FragColor = vM * (1. - smoothstep(-.5 * w, .5 * w, d)) * min(1., 2.6 * r / w) / (1. + vN.z * vN.z * H * H); }` });
    const o = new T.Mesh(g, m), sc = new T.Scene(); o.frustumCulled = false; sc.add(o); sc.matrixAutoUpdate = false; return { g, m, sc, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), rt: new WeakMap(), n: 0 };
  };
  /* 한 선수의 뼈마디. [위 뼈, 아래 뼈, 위 굵기, 아래 굵기, 아래로 더 뻗는 비율, 바닥 그늘 세기, 작게 보일 때도 그릴지] */
  let SG = null; const segs = () => { const B = G.B; return SG = SG || [[B.NK, B.HD, .075, .118, .85, 0, 1], [B.SP2, B.NK, .165, .10, 0, .3, 1], [B.PEL, B.SP2, .145, .165, 0, .45, 1], [B.LUA, B.RUA, .07, .07, 0, 0, 0], [B.LTH, B.RTH, .10, .10, 0, .5, 0], [B.LUA, B.LFA, .056, .046, 0, .3, 1], [B.RUA, B.RFA, .056, .046, 0, .3, 1], [B.LFA, B.LHA, .046, .040, .5, .4, 1], [B.RFA, B.RHA, .046, .040, .5, .4, 1], [B.LTH, B.LCA, .088, .064, 0, .6, 1], [B.RTH, B.RCA, .088, .064, 0, .6, 1], [B.LCA, B.LFO, .060, .044, 0, .8, 1], [B.RCA, B.RFO, .060, .044, 0, .8, 1], [B.LFO, B.LTO, .050, .046, .6, 1, 1], [B.RFO, B.RTO, .050, .046, .6, 1, 1]]; };
  const _a = [0, 0, 0], _b = [0, 0, 0], _v = new V3(), _w = new V3();
  /* L: 화면에 드는 선수들(Show.live). gh(x, y): 땅 높이 */
  G.star = (L, gh, st) => {
    if (!G.gshOn) return; S = S || make(); const A = S.g.attributes.aA.array, B2 = S.g.attributes.aB.array, Q = S.g.attributes.aG.array; let n = 0;
    const put = (x0, y0, z0, r0, x1, y1, z1, r1, g, k) => { if (n >= MX) return; const i = n * 4; A[i] = x0; A[i + 1] = y0; A[i + 2] = z0; A[i + 3] = r0; B2[i] = x1; B2[i + 1] = y1; B2[i + 2] = z1; B2[i + 3] = r1; Q[n * 2] = g; Q[n * 2 + 1] = k; n++; };
    for (const m of L) { if (m.off || !m.a.root.visible || !m.a.rig) continue; const c = Math.cos(m.ry), s = Math.sin(m.ry), k = m.a.sc || 1, g = gh(m.x, m.y), big = !st || st.px(m.x, m.y) > 70, R = m.a.rig; for (const [i, j, r0, r1, e, f, w] of segs()) { if (!w && !big) continue; R.at(i, _a); R.at(j, _b); if (e) for (let q = 0; q < 3; q++) _b[q] += (_b[q] - _a[q]) * e; const X0 = _a[0] * k, Z0 = _a[2] * k, X1 = _b[0] * k, Z1 = _b[2] * k; put(m.x + X0 * c + Z0 * s, _a[1] * k + g, -m.y + Z0 * c - X0 * s, r0 * k, m.x + X1 * c + Z1 * s, _b[1] * k + g, -m.y + Z1 * c - X1 * s, r1 * k, g, f); }
      const b = m.a.bat; if (big && b && b.visible && !m.a.batFree) { _v.setFromMatrixPosition(b.matrixWorld); _w.set(0, .84, 0).applyMatrix4(b.matrixWorld); if (_v.y > .1) put(_v.x, _v.y, _v.z, .018, _w.x, _w.y, _w.z, .033, g, 0); } }
    S.n = n; for (const k of ['aA', 'aB', 'aG']) S.g.attributes[k].needsUpdate = true;
  };
  G.starClear = () => { if (S) S.n = 0; };
  /* 본 화면을 그리기 전에. 보고 있는 곳과 그 뒤쪽 땅을 덮는다 */
  G.starDraw = st => {
    if (!G.gshOn || !G.lt) return; S = S || make(); const r = st.r, v = st.v, sz = st.q > 0 ? 1024 : 512; let t = S.rt.get(r); if (!t || t.width !== sz) { if (t) t.dispose(); t = new T.WebGLRenderTarget(sz, sz, { depthBuffer: false, generateMipmaps: false }); S.rt.set(r, t); }
    const h = Math.min(70, Math.max(20, (v.s || Math.max(v.w, v.h) * 1.5) * 1.5)), dx = v.t[0] - v.p[0], dy = v.t[1] - v.p[1], d = Math.hypot(dx, dy) || 1, q = h * 2 / sz * 4, f = h * .45, x = Math.round((v.t[0] + dx / d * f) / q) * q, z = -Math.round((v.t[1] + dy / d * f) / q) * q; S.m.uniforms.uC.value.set(x, z, 1 / h); U.uGs.value.set(x, z, 1 / h, 0); U.tGs.value = t.texture;
    const D = S.m.uniforms.uD.value, M = S.m.uniforms.uM.value, P = S.m.uniforms.uP.value, W = U.uGw.value, X = G.lt.star, w = [0, 0, 0]; for (let i = 0; i < NL - 2; i++) { const a = X[i]; if (a && !(a.key && st.sun.castShadow)) w[a.c] = Math.max(w[a.c], a.w); } for (let i = 0; i < NL - 2; i++) { const a = X[i]; if (!a || a.key && st.sun.castShadow) { M[i].set(0, 0, 0, 0); continue; } D[i].copy(a.d); const k = a.w / Math.max(1e-5, w[a.c]); M[i].set(a.c === 0 ? k : 0, a.c === 1 ? k : 0, a.c === 2 ? k : 0, 0); P[i].set(Math.max(.016, h / sz * 2.2), G.lt.pen / Math.max(.2, a.d.y), 0); } /* 투명 칸: 몸 아래 넓은 그늘과 신발 바로 밑의 진한 자국 */ D[NL - 1].set(0, 1, 0); M[NL - 1].set(0, 0, 0, .68); P[NL - 1].set(.30, .85, 2.4); D[NL - 2].set(0, 1, 0); M[NL - 2].set(0, 0, 0, 1); P[NL - 2].set(Math.max(.075, h / sz * 3), .55, 7); W.set(w[0] * G.lt.sk, w[1] * G.lt.sk, w[2] * G.lt.sk, G.lt.ao); U.uGk.value = G.lt.gk;
    S.g.instanceCount = S.n; const o = r.getRenderTarget(), ca = r.getClearAlpha(), ac = r.autoClear; r.getClearColor(_cc); r.setRenderTarget(t); r.setClearColor(0, 0); r.autoClear = true; if (S.n) r.render(S.sc, S.cam); else r.clear(true, false, false); r.setRenderTarget(o); r.setClearColor(_cc, ca); r.autoClear = ac;
  };
  const _cc = new T.Color();
  /* 바닥 재질의 onBeforeCompile 끝에서 부른다(Lambert, Standard). uGk = 장면에 광원으로 없는 탑들의 몫(Standard 재질은 반사 환경이 대신한다) */
  G.gsh = s => {
    G.gshOn = true; Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGs;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 gw = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\ngw = instanceMatrix * gw;\n#endif\nvGs = (modelMatrix * gw).xz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGs; uniform sampler2D tGs; uniform vec4 uGs; uniform vec4 uGw; uniform float uGk;').replace('#include <lights_fragment_end>', `#ifndef STANDARD
irradiance += vec3(uGk);
#endif
#include <lights_fragment_end>
{ vec2 gq = (vGs - uGs.xy) * uGs.z * .5 + .5; vec4 g4 = max(abs(gq.x - .5), abs(gq.y - .5)) < .498 ? texture2D(tGs, gq) : vec4(0.); float gk = (1. - dot(g4.rgb, uGw.rgb)) * (1. - g4.a * uGw.a); reflectedLight.directDiffuse *= gk; reflectedLight.indirectDiffuse *= gk; reflectedLight.directSpecular *= gk; }`);
  };

  /* ---------- 빠르게 휘두른 방망이 ----------
     셔터가 열린 동안 지나간 자리를 옅은 방망이 여러 개로 겹쳐 그린다. 손잡이 쪽은 느려서 진하고 끝은 빨라서 비친다 */
  const SN = 9, SH = .0042 /* 셔터 1/240초: 더 길면 손에 쥔 방망이가 사라져 보인다 */, _p = new V3(), _q = new T.Quaternion(), _s = new V3(), _p2 = new V3(), _q2 = new T.Quaternion(), _m = new T.Matrix4(); let SB = [];
  G.smear = (L, st) => {
    const at = b => { _w.set(0, .84, 0).applyMatrix4(b.matrixWorld); return _w; }; let n = 0; for (const x of SB) x.used = 0;
    for (const m of L) {
      const b = m.a.bat; if (!b || !b.isMesh) continue; b.updateWorldMatrix(true, false); const u = b.userData, on = b.visible && m.a.root.visible && !m.a.batFree && st.q > 0, dt = st.time - (u.t0 == null ? -9 : u.t0); b.layers.mask = 1; if (!u.M) { u.M = b.matrixWorld.clone(); u.t0 = st.time; } if (dt <= 0 && !u.sm) continue;
      let f = Math.min(1, SH / Math.max(1e-4, dt)); if (dt > 0) { at(b); _v.set(0, .84, 0).applyMatrix4(u.M); u.d1 = _v.distanceTo(_w) * f; _v.setFromMatrixPosition(u.M); _p.setFromMatrixPosition(b.matrixWorld); u.d0 = _v.distanceTo(_p) * f; u.K = u.M.clone(); u.f = f; u.M.copy(b.matrixWorld); u.t0 = st.time; } f = u.f;
      const pm = st.px(m.x, m.y) / 1.85, go = on && dt < .1 && u.d1 < 1.6 && u.d1 * pm > 6; u.sm = go; if (n >= 2 || !(go || !u.warm && on)) continue;
      let x = SB[n]; if (!x) { const M = b.material.clone(); M.transparent = true; M.depthWrite = false; const U2 = x = SB[n] = { u: { uSm: { value: new T.Vector4(0, 0, SN, .06) } } }; M.onBeforeCompile = s => { Object.assign(s.uniforms, U2.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uSm; varying float vSm;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float d = mix(uSm.x, uSm.y, clamp(position.y / .84, 0., 1.)), w = uSm.w * mix(.42, 1., clamp(position.y / .84, 0., 1.)), c = min(.985, w / (w * .8 + d)), o = clamp(w * uSm.z / max(d, 1e-4), 1., uSm.z); vSm = 1. - pow(1. - c, 1. / o); }'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSm;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vSm;'); }; x.o = new T.InstancedMesh(b.geometry, M, SN); x.o.frustumCulled = false; x.o.renderOrder = 4; st.sc.add(x.o); }
      if (x.o.parent !== st.sc) st.sc.add(x.o); if (x.o.material.map !== b.material.map) { x.o.material.map = b.material.map; x.o.material.roughness = b.material.roughness; } x.used = 1; n++; u.warm = 1; x.u.uSm.value.set(u.d0 || 0, u.d1 || 0, SN, .06); if (!go) { x.o.count = 1; _m.makeScale(0, 0, 0); x.o.setMatrixAt(0, _m); x.o.instanceMatrix.needsUpdate = true; continue; }
      b.layers.mask = 0; x.o.count = SN; b.matrixWorld.decompose(_p, _q, _s); u.K.decompose(_p2, _q2, _v); for (let i = 0; i < SN; i++) { const e = i / (SN - 1) * f, P = _v.copy(_p).lerp(_p2, e), Q = _qr.copy(_q).slerp(_q2, e); _m.compose(P, Q, _s); x.o.setMatrixAt(i, _m); } x.o.instanceMatrix.needsUpdate = true;
    }
    for (const x of SB) x.o.visible = !!x.used;
  };
  const _qr = new T.Quaternion();

  /* ---------- 빛 놓기 ---------- 구장과 시간이 바뀔 때 한 번 */
  G.light = st => {
    const pk = st.park, E = pk.E, A = G.towers(pk), day = E.k === 'day', q = c => L3(new T.Color(c)); st.hemi.color.set(E.hs); st.hemi.groundColor.set(E.hg); st.hemi.intensity = E.hi; st.sun.color.set(E.sun); st.sun.intensity = E.si; st.rim.color.set(E.rc); st.rim.intensity = E.ri; st.sd = new V3(...E.sd).normalize(); const rd = E.rd ? new V3(...E.rd).normalize() : new V3(-st.sd.x, .75, -st.sd.z).normalize(); st.rim.position.copy(rd).multiplyScalar(100); st.r.toneMappingExposure = E.ex;
    /* 바닥이 받는 빛의 몫 */ const rest = A.filter(a => day ? 0 : a.i !== KEY && a.i !== SEC), kS = E.si * st.sd.y * q(E.sun), kR = E.ri * rd.y * q(E.rc), kH = E.hi * q(E.hs), kT = rest.reduce((s, a) => s + a.I * a.d.y, 0), all = E.gt ? Math.max(E.gt, kS + kR) : kS + kR + kH + kT;
    /* 외야의 이웃한 두 탑은 그림자를 하나로 합친다: 주광까지 여섯 갈래 */ const star = [{ d: st.sd.clone(), w: kS / all, c: 0, key: 1 }], wt = i => A[i].I * A[i].d.y / all, mix = (i, j, w, c) => star.push({ d: A[i].d.clone().add(A[j].d).normalize(), w, c }); if (!day) { for (const [i, c] of [[4, 0], [6, 1], [7, 2]]) star.push({ d: A[i].d, w: wt(i), c }); mix(0, 1, wt(0) + wt(1), 0); mix(2, 3, wt(2) + kR / all, 1); }
    G.lt = { star, sk: 1.2, gk: Math.max(0, all - kS - kR - kH), k: all / Math.PI * E.ex, ao: .80, pen: E.k === 'dome' ? .10 : day ? .012 : .055, A, rest }; U.uGk.value = G.lt.gk; /* 첫 장면부터 바닥이 어둡지 않게 */ return G.lt;
  };

  /* ---------- 반사 환경 ---------- 홈과 마운드 사이에서 구장을 찍는다. 등(燈)은 실제 밝기의 네모로 바꿔 끼운다 */
  G.envPark = st => {
    const sc = st.sc, r = st.r, hid = [], add = new T.Group(), wh = st.park.p.dome ? [15, 5] : [12.2, 7.4], hide = o => { if (o && o.visible) { o.visible = false; hid.push(o); } };
    for (const a of G.lt.rest) { const m = new T.MeshBasicMaterial({ color: new T.Color('#FFFDF4').multiplyScalar(a.I * a.D * a.D / (wh[0] * wh[1])), side: T.DoubleSide, fog: false, depthTest: false, depthWrite: false, transparent: true }), o = new T.Mesh(new T.PlaneGeometry(...wh), m); o.position.copy(a.p); o.lookAt(CC); o.renderOrder = 999; add.add(o); /* 지붕에 가리지 않게 */ }
    for (const o of sc.children) if (o !== st.park.g && !o.isLight) hide(o); st.park.g.traverse(o => { if (o.isSprite) hide(o); }); for (const n of st.park.nets || []) hide(n); sc.add(add);
    const e0 = sc.environment, gw = U.uGw.value.clone(), rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: false }), cc = new T.CubeCamera(.5, 900, rt), pm = new T.PMREMGenerator(r); sc.environment = null; U.uGw.value.set(0, 0, 0, 0); U.uGk.value = G.lt.gk; cc.position.set(CC.x, 1.6, CC.z); let t = null;
    try { cc.update(r, sc); t = pm.fromCubemap(rt.texture); } catch (x) { t = null; } pm.dispose(); rt.dispose(); U.uGw.value.copy(gw); sc.environment = e0; sc.remove(add); for (const o of hid) o.visible = true; add.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    if (!t) return null; if (st.envT) st.envT.dispose(); st.envT = t; return t.texture;
  };
})();

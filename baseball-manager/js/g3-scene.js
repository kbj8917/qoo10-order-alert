/* 3D 무대: 렌더러, 카메라, 빛과 그림자, 공, 효과, 화질 조절.
   경기 좌표 (x 1루 쪽, y 외야 쪽, z 높이). 화면마다 새로 만들지 않고 무대 하나를 옮겨 쓴다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3;
  if (!T || !G3) return;
  const { clamp, lerp } = FC, V3 = T.Vector3, { cvs, tex } = G3;

  /* 3D 를 쓸 수 있는 기기인지 */
  let OK = null;
  G3.ok = () => { if (OK != null) return OK; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); OK = !!g; const e = g && g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (e) { OK = false; } return OK; };
  G3.small = () => Math.min(root.innerWidth || 999, root.innerHeight || 999) < 560 || (root.navigator && root.navigator.hardwareConcurrency && root.navigator.hardwareConcurrency <= 4);

  /* 야구공 */
  const ballTex = () => { const [c, g] = cvs(256, 128); g.fillStyle = '#FBFAF5'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#C8232C'; g.lineWidth = 5; const f = x => 64 + Math.sin(x / 256 * Math.PI * 4) * 34; g.beginPath(); for (let x = 0; x <= 256; x += 4) x ? g.lineTo(x, f(x)) : g.moveTo(x, f(x)); g.stroke(); g.lineWidth = 2.4; for (let x = 0; x < 256; x += 9) { g.beginPath(); g.moveTo(x - 5, f(x) - 9); g.lineTo(x + 3, f(x)); g.lineTo(x - 5, f(x) + 9); g.stroke(); } return tex(c, { rep: 1 }); };
  const soft = () => { const [c, g] = cvs(64, 64), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.55, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return tex(c, { raw: 1 }); };

  class Ball {
    constructor(st) {
      this.st = st; const m = this.m = new T.Mesh(new T.SphereGeometry(.0375, 18, 12), new T.MeshStandardMaterial({ map: ballTex(), roughness: .55, emissive: '#ffffff', emissiveIntensity: .16 })); m.castShadow = false; m.visible = false; st.sc.add(m);
      const s = this.s = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: soft(), color: '#000', transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); s.rotation.x = -Math.PI / 2; s.visible = false; s.renderOrder = 2; st.sc.add(s);
      const N = this.N = 46, g = this.g = new T.BufferGeometry(); this.tp = new Float32Array(N * 6); this.ta = new Float32Array(N * 2); g.setAttribute('position', new T.BufferAttribute(this.tp, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('al', new T.BufferAttribute(this.ta, 1).setUsage(T.DynamicDrawUsage)); g.setAttribute('sd', new T.BufferAttribute(new Float32Array(N * 2).map((_, i) => i % 2 ? -1 : 1), 1)); const ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } g.setIndex(ix);
      this.tm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color('#fff') }, o: { value: 0 } }, vertexShader: 'attribute float al, sd; varying float vA, vS; void main(){ vA = al; vS = sd; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying float vA, vS; void main(){ float s = clamp(1. - vS * vS, 0., 1.); gl_FragColor = vec4(c, max(0., vA) * o * s); }' }); const t = this.tr = new T.Mesh(g, this.tm); t.frustumCulled = false; t.renderOrder = 6; st.sc.add(t);
      this.h = []; this.p = [0, 0, -9]; this.vis = false; this.sz = 1;
    }
    show(v) { this.vis = this.m.visible = v; this.s.visible = v; if (!v) { this.h.length = 0; this.tm.uniforms.o.value = 0; } }
    /* 꼬리: c 색, o 진하기, w 굵기, k 남는 시간(초) */
    tail(c, o = .5, w = 1, k = .28) { this.tm.uniforms.c.value.set(c || '#fff'); this.to = c ? o : 0; this.tw = w; this.tk = k; if (!c) this.h.length = 0; }
    at(x, y, z) { this.p[0] = x; this.p[1] = y; this.p[2] = z; }
    tick(dt) {
      if (!this.vis) return; const [x, y, z] = this.p, c = this.st.cam, H = this.st.H || 400, d = Math.max(.4, c.position.distanceTo(this.m.position.set(x, z, -y))), px = 2 * d * Math.tan(c.fov * Math.PI / 360) / H, r = Math.max(.0375 * this.sz, px * (this.min || 1.9)); this.m.scale.setScalar(r / .0375); this.m.rotation.x -= dt * 26; this.m.rotation.y += dt * 3;
      const gz = G3.gh(x, y), hh = Math.max(0, z - gz), sr = Math.max(r * 2.3, .10) * (1 + hh * .05); this.s.visible = hh < 40; this.s.position.set(x, gz + .014, -y); this.s.scale.set(sr * 2, sr * 2, 1); this.s.material.opacity = .62 / (1 + hh * .10);
      /* 꼬리 */
      const h = this.h; if (this.to) { const l = h[0]; if (!l || Math.hypot(l[0] - x, l[1] - y, l[2] - z) > .02) h.unshift([x, y, z, 0]); for (const q of h) q[3] += dt; while (h.length && (h.length > this.N || h[h.length - 1][3] > this.tk)) h.pop(); }
      const u = this.tm.uniforms.o; u.value = lerp(u.value, h.length > 1 ? this.to : 0, .3); const A = _a, B = _b, C = _c, n = h.length; for (let i = 0; i < this.N; i++) { const q = h[Math.min(i, n - 1)] || [x, y, z, 9], k = h[Math.min(i + 1, n - 1)] || q, j = h[Math.max(0, Math.min(i, n - 1) - 1)] || q; A.set(q[0], q[2], -q[1]); B.set(j[0] - k[0], j[2] - k[2], -(j[1] - k[1])); C.copy(c.position).sub(A); B.cross(C); if (B.lengthSq() < 1e-9) B.set(0, 1, 0); B.normalize(); const f = clamp(1 - q[3] / this.tk, 0, 1) * (i < n ? 1 : 0), w = Math.max(.0375 * this.sz, px / d * C.length() * (this.min || 1.9)) * (this.tw || 1) * (.35 + 1.05 * f); this.tp.set([A.x + B.x * w, A.y + B.y * w, A.z + B.z * w, A.x - B.x * w, A.y - B.y * w, A.z - B.z * w], i * 6); this.ta[i * 2] = this.ta[i * 2 + 1] = f * f; } this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true;
    }
  }
  const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3();

  /* 먼지, 꽃가루, 불꽃 */
  class Fx {
    constructor(st) {
      this.st = st; this.L = [this.mk(420, T.NormalBlending), this.mk(700, T.AdditiveBlending)];
    }
    mk(n, bl) { const g = new T.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 4), s = new Float32Array(n * 2); p.fill(-999); g.setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('co', new T.BufferAttribute(c, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('sz', new T.BufferAttribute(s, 2).setUsage(T.DynamicDrawUsage)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: bl, uniforms: { k: { value: 500 } }, vertexShader: 'attribute vec4 co; attribute vec2 sz; uniform float k; varying vec4 vC; varying float vS; void main(){ vC = co; vS = sz.y; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(sz.x * k / max(.1, -q.z), 0., 220.); }', fragmentShader: 'varying vec4 vC; varying float vS; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float a; if (vS > .5) { float t = vS * 7., s = sin(t), c = cos(t); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); a = step(abs(p.x), .72) * step(abs(p.y), .40); } else a = pow(max(0., 1. - dot(p, p)), 1.6); if (a * vC.a < .004) discard; gl_FragColor = vec4(vC.rgb, vC.a * a); }' }); const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; this.st.sc.add(o); return { n, o, g, p, c, s, q: [], i: 0 }; }
    /* q: {x,y,z,vx,vy,vz,g 중력,d 저항,l 수명,s 크기,s1 끝 크기,c [r,g,b],a 진하기,f 1 이면 종잇조각} */
    add(add, q) { const L = this.L[add ? 1 : 0]; q.t = 0; if (L.q.length >= L.n) L.q.shift(); L.q.push(q); L.o.visible = true; }
    dust(x, y, z = .05, n = 14, c = [.72, .52, .36], k = 1) { for (let i = 0; i < n; i++) this.add(0, { x: x + R(.2), y: y + R(.2), z: z + Math.random() * .1, vx: R(1.5 * k), vy: R(1.5 * k), vz: Math.random() * 1.3 * k, g: -1.2, d: 2.4, l: .5 + Math.random() * .7, s: .18 * k, s1: .75 * k, c, a: .34 }); }
    confetti(T0, x = 0, y = 20, w = 30, n = 170, z0 = 12, zh = 16) { const C = [T0.c, T0.c2, '#ffffff', '#F4D23E'].map(rgb); for (let i = 0; i < n; i++) this.add(0, { x: x + R(w), y: y + R(w), z: z0 + Math.random() * zh, vx: R(1.6), vy: R(1.6), vz: -Math.random(), g: -2.6, d: 1.1, l: 4 + Math.random() * 3, s: z0 < 6 ? .11 : .30, s1: z0 < 6 ? .11 : .30, c: C[i % 4], a: .95, f: 1 + Math.random() }); }
    boom(x, y, z, c = '#FFD45A', n = 70, v = 11) { const C = rgb(c); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.acos(R(1)), s = v * (.75 + Math.random() * .3); this.add(1, { x, y, z, vx: Math.sin(b) * Math.cos(a) * s, vy: Math.sin(b) * Math.sin(a) * s, vz: Math.cos(b) * s, g: -4.5, d: 1.25, l: .9 + Math.random() * .8, s: .75, s1: .2, c: C, a: .95 }); } this.add(1, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, d: 0, l: .22, s: 7, s1: 10, c: [1, .95, .8], a: .55 }); }
    /* 방망이에 맞는 순간 공에서 이는 옅은 흙먼지. 불꽃은 없다 */
    puff(x, y, z, k = 1) { for (let i = 0; i < 5 + 3 * k; i++) this.add(0, { x, y, z, vx: R(1.6 * k), vy: R(1.6 * k), vz: R(1.1) + .3, g: -.4, d: 5, l: .14 + Math.random() * .16, s: .03, s1: .13 * k, c: [.86, .80, .70], a: .15 }); }
    spark(x, y, z, c = '#ffffff', n = 14) { const C = rgb(c); for (let i = 0; i < n; i++) this.add(1, { x, y, z, vx: R(5), vy: R(5), vz: R(5), g: -5, d: 3, l: .16 + Math.random() * .2, s: .055, s1: .01, c: C, a: 1 }); }
    clear() { for (const L of this.L) L.q.length = 0; }
    tick(dt) { const k = this.st.H * this.st.pr * .5 / Math.tan(this.st.cam.fov * Math.PI / 360); for (const L of this.L) { if (!L.o.visible) continue; L.o.material.uniforms.k.value = k; const q = L.q = L.q.filter(a => (a.t += dt) < a.l); if (!q.length) L.o.visible = false; for (let i = 0; i < L.n; i++) { const a = q[i]; if (!a) { L.p[i * 3 + 1] = -999; L.s[i * 2] = 0; continue; } const e = Math.exp(-a.d * dt); a.vx *= e; a.vy *= e; a.vz = a.vz * e + a.g * dt; if (a.f && a.vz < -1.5) a.vz = -1.5; a.x += a.vx * dt; a.y += a.vy * dt; a.z = Math.max(.03, a.z + a.vz * dt); const u = a.t / a.l; L.p[i * 3] = a.x; L.p[i * 3 + 1] = a.z; L.p[i * 3 + 2] = -a.y; L.c[i * 4] = a.c[0]; L.c[i * 4 + 1] = a.c[1]; L.c[i * 4 + 2] = a.c[2]; L.c[i * 4 + 3] = a.a * (a.f ? Math.min(1, (1 - u) * 5) : (1 - u) * Math.min(1, u * 12 + .2)); L.s[i * 2] = lerp(a.s, a.s1, Math.sqrt(u)); L.s[i * 2 + 1] = a.f ? a.f + a.t * .4 : 0; } L.g.attributes.position.needsUpdate = L.g.attributes.co.needsUpdate = L.g.attributes.sz.needsUpdate = true; } }
  }
  const R = k => (Math.random() * 2 - 1) * k, rgb = c => { const n = new T.Color(c); return [Math.pow(n.r, .4545), Math.pow(n.g, .4545), Math.pow(n.b, .4545)]; };

  /* ================= 무대 ================= */
  /* 그림자 가장자리를 넓고 부드럽게: 조명이 넓은 경기장에서는 그림자가 또렷하지 않다. 표본 수는 화질 2에서 24, 그 아래 12 */
  { const C = T.ShaderChunk, a = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', s = C.shadowmap_pars_fragment, i = s.indexOf(a), j = s.indexOf('#elif', i + 8); if (i > 0 && j > i) C.shadowmap_pars_fragment = s.slice(0, i) + a + `
			float fa = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( .06711056, .00583715 ) ) ) ) * 1.6; shadow = 0.; vec2 fr = shadowRadius / shadowMapSize; float fn = shadowMapSize.x > 1500. ? 24. : 12.;
			for ( int i = 0; i < 24; i ++ ) { if ( float( i ) >= fn ) break; float r = sqrt( ( float( i ) + .5 ) / fn ), g = fa + float( i ) * 2.39996; shadow += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( g ), sin( g ) ) * r * fr, shadowCoord.z ); } shadow /= fn;
		` + s.slice(j); }
  class Stage {
    constructor() {
      const cv = this.cv = document.createElement('canvas'); cv.className = 'g3c'; const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.CustomToneMapping; r.info.autoReset = true; this.po = FC.G4 && FC.G4.Post ? new FC.G4.Post(r) : null;
      this.ov = document.createElement('canvas'); this.ov.className = 'g3o'; this.o2 = this.ov.getContext('2d');
      const sc = this.sc = new T.Scene(); this.hemi = new T.HemisphereLight(); this.sun = new T.DirectionalLight(); this.rim = new T.DirectionalLight(); sc.add(this.hemi, this.sun, this.sun.target, this.rim, this.rim.target); this.sun.castShadow = true; this.sun.shadow.bias = -.0007; this.sun.shadow.normalBias = .035; sc.fog = new T.Fog('#fff', 170, 1000);
      this.cam = new T.PerspectiveCamera(30, 1.6, .25, 2400); this.v = { p: [0, -30, 14], t: [0, 20, 0], h: 10, w: 16, s: 40 }; this.fn = null; this.k = 6; this.shk = 0; this.tm = []; this.ev = new Set(); this.lt = new Set(); this.sp = 1; this.slow = 1; this.hur = 1; this.time = 0; this.on = false; this.q = 2; this.pr = 1; this.W = 640; this.H = 400; this.sd = new V3(.4, .8, .3);
      this.ball = new Ball(this); this.fx = new Fx(this); this.shoes(); this.ms = []; this.bad = this.hn = this.hf = 0; this.low = 2; this.setQ();
      if (FC.G4 && FC.G4.Ground) FC.G4.Ground.fx(this); /* 마른 흙먼지(g4-ground.js) */
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (this.onlost) this.onlost(); }); this.ro = new ResizeObserver(() => this.fit());
    }
    /* 화질: 0 가볍게, 1 보통, 2 좋게. 자동이면 기기에 맞춰 시작하고 느리면 내린다 */
    setQ(m) { this.mode = m == null ? (this.mode == null ? 'auto' : this.mode) : m; const q = this.mode === 'auto' ? Math.min(this.low, G3.small() ? 1 : 2) : +this.mode; this.drop = 0; this.useQ(q); }
    useQ(q) { this.q = q; const d = root.devicePixelRatio || 1; this.pr = q === 2 ? Math.min(2, d) : q === 1 ? Math.min(1.6, d) : Math.min(1, d); const s = q === 2 ? 2048 : 1024, sh = this.sun.shadow; if (sh.mapSize.x !== s) { sh.mapSize.set(s, s); if (sh.map) { sh.map.dispose(); sh.map = null; } } const on = q > 0; if (this.sun.castShadow !== on) this.sun.castShadow = on; if (this.park) { this.park.dens(q); this.park.ms(this.hdr()); } this.fit(); }
    /* 후처리를 쓸 수 있는 화질인지 */
    hdr() { return !!(this.po && this.po.on && this.q > 0); }
    mount(el) { this.el = el; el.append(this.cv, this.ov); this.ro.disconnect(); this.ro.observe(el); this.fit(); this.start(); }
    unmount() { this.sh = this.sht = this.sm = null; this.stop(); this.ro.disconnect(); this.cv.remove(); this.ov.remove(); this.el = null; const E = [...this.ev, ...this.lt]; this.ev.clear(); this.lt.clear(); this.fn = null; const t = this.tm; this.tm = []; t.forEach(x => x.f()); E.forEach(f => { try { f(0); } catch (e) { /* 이미 치운 장면 */ } }); /* 매 장면 함수가 쥔 약속도 여기서 끝난다. 그러지 않으면 화면이 끊겼을 때 경기가 멈춘 채로 남는다 */ this.ball.show(false); this.fx.clear(); this.fx.tick(0); this.clearOv(); this.slow = this.hur = 1; this.calm = 0; this.post = null; this.onlost = null; }
    fit() { if (!this.el) return; const b = this.el.getBoundingClientRect(), w = Math.max(200, Math.round(b.width)), h = Math.max(150, Math.round(b.height)); this.W = w; this.H = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; if (this.hdr()) this.po.size(this.cv.width, this.cv.height, this.q); else if (this.po) this.po.free(); const d = Math.min(2, root.devicePixelRatio || 1); this.ov.width = Math.round(w * d); this.ov.height = Math.round(h * d); this.o2.setTransform(d, 0, 0, d, 0, 0); if (this.onfit) this.onfit(w, h); if (this.on) this.render(0); }
    clearOv() { this.o2.save(); this.o2.setTransform(1, 0, 0, 1, 0, 0); this.o2.clearRect(0, 0, this.ov.width, this.ov.height); this.o2.restore(); }

    /* 구장 바꾸기. 같은 구장이면 그대로 쓴다 */
    setPark(o) {
      const k = [o.park.id, o.home, o.away, o.time, o.crowd].join('|'); if (k !== this.pk || !this.park.cm && G3.crowdMeta && G3.crowdMeta()) /* 관중 자료가 오기 전에 세운 구장은 다시 세운다 */ { if (this.park) this.park.dispose(); this.park = new G3.Park(Object.assign({ q: this.q }, o)); this.park.ms(this.hdr()); this.sc.add(this.park.g); this.pk = k; }
      const E = this.park.E; this.hemi.color.set(E.hs); this.hemi.groundColor.set(E.hg); this.hemi.intensity = E.hi; this.sun.color.set(E.sun); this.sun.intensity = E.si; this.r.toneMappingExposure = E.ex; this.iris = 1; this.sc.fog.color.set(E.fog); this.r.setClearColor(E.fog); this.sd = new V3(...E.sd).normalize(); this.rim.color.set(E.rc); this.rim.intensity = E.ri; this.rim.position.set(-this.sd.x * 60, 46, -this.sd.z * 60 - 8); if (FC.G4 && FC.G4.env) { if (!this.hdr() || !FC.G4.envPark) this.sc.environment = FC.G4.env(this.r, E.k); if (FC.G4.setEnv) FC.G4.setEnv(E.env); }
      if (FC.G4 && FC.G4.light) { FC.G4.light(this); this.envK = null; this.envUp(); } return this.park;
    }

    /* 반사 환경: 실제 구장을 찍는다. 관중·잔디 그림이 도착하면 한 번 더. 가벼운 화질은 간단한 상자로 대신한다 */
    envUp() { const G4 = FC.G4, sky = this.park && this.park.skm && this.park.skm.uniforms.uOk, k = this.pk + (G3.parkOk ? 1 : 0) + (sky ? sky.value : '') + this.q; if (!G4 || !G4.envPark || !G4.lt || this.envK === k || !this.hdr()) return; this.envK = k; const t = G4.envPark(this) || (this.sc.environment ? null : G4.env(this.r, this.park.E.k)); if (t) this.sc.environment = t; }

    /* 정지 그림 한 장(메뉴 화면의 배경). 경기에 무대를 쓰고 있으면 그리지 않는다.
       돌려주는 값: {c 그림, at(x, y, z) → [가로 0~1, 세로 0~1]} */
    still(o, v, w, h) {
      if (this.el || this.lost) return null; const old = [this.W, this.H]; this.setPark(o); if (o.board) this.park.score(o.board); this.W = w; this.H = h; this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.cam.aspect = w / h; if (this.hdr()) this.po.size(w, h, this.q); this.real = 0; this.ball.show(false); this.feet([]); this.fx.clear(); this.fx.tick(0); this.cut(v); this.park.tick(.016); this.park.eye(v.p[0], v.p[1]); this.camera(0); this.cam.updateMatrixWorld(); this.draw();
      const [c, g] = cvs(w, h); g.drawImage(this.cv, 0, 0); const m = new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse), q = new V3(); [this.W, this.H] = old;
      return { c, at: (x, y, z = 0) => { q.set(x, z, -y).applyMatrix4(m); return [q.x * .5 + .5, -q.y * .5 + .5]; } };
    }

    /* ---------- 시간 ---------- */
    start() { if (this.on) return; this.on = true; this.last = 0; const f = t => { if (!this.on) return; this.raf = requestAnimationFrame(f); const ms = this.last ? t - this.last : 16; this.last = t; this.step(Math.min(.05, ms / 1000)); this.meter(ms); }; this.raf = requestAnimationFrame(f); }
    stop() { this.on = false; cancelAnimationFrame(this.raf); }
    /* 경기 속도로 s 초 기다리기 */
    wait(s) { return new Promise(f => { if (!this.on || s <= 0) return f(); this.tm.push({ t: s, f }); }); }
    until(fn) { return new Promise(f => { if (!this.on) return f(); this.tm.push({ t: 1e9, f, fn }); }); }
    every(f) { this.ev.add(f); return () => this.ev.delete(f); }
    /* 카메라를 옮긴 뒤 그리기 직전에 */
    late(f) { this.lt.add(f); return () => this.lt.delete(f); }
    step(real) {
      const dt = real * this.sp * this.slow * this.hur, n = Math.max(1, Math.ceil(dt / .034)); this.real = real;
      for (let i = 0; i < n; i++) { const d = dt / n; this.time += d; for (const f of this.ev) f(d); if (this.tm.length) { const go = []; this.tm = this.tm.filter(x => { x.t -= d; if (x.t <= 1e-6 || (x.fn && x.fn())) { go.push(x); return false; } return true; }); go.forEach(x => x.f()); } }
      if (this.fl && (this.fl[3] *= Math.exp(-real * this.fk)) < .004) this.fl = null; if (this.park) this.park.tick(real); this.camera(real * Math.min(2.2, Math.max(1, this.sp * this.hur)) * (this.slow < 1 ? .6 : 1)); this.park && this.park.eye(this.v.p[0], this.v.p[1]); this.cam.updateMatrixWorld(); for (const f of this.lt) f(); this.ball.tick(dt); this.fx.tick(dt); this.render();
    }
    render() { if (!this.park || this.lost) return; if (FC.G4 && this.sd) FC.G4.sunDir.copy(this.sd); this.draw(); if (this.post) this.post(this.o2, this.W, this.H); }
    /* 렌즈: 좁게 당겨 찍을수록 뒤가 흐려진다. v.ap 조리개 배수(0 이면 끔), v.nb 앞쪽 흐림 세기 */
    draw() {
      if (FC.G4 && FC.G4.starDraw) { this.envUp(); FC.G4.starDraw(this); }
      const E = this.park.E, ir = this.iris || 1; if (this.park.iris) this.park.iris(ir); const v = this.v, d = Math.hypot(v.p[0] - v.t[0], v.p[1] - v.t[1], v.p[2] - v.t[2]), rf = .075 * (v.ap == null ? 1 : v.ap) / (4 * Math.max(.2, v.h)), mx = clamp(rf * .85, .003, .030), hd = this.hdr() && this.po.rt;
      if (this.park.lens) { const H = this.cv.height; this.park.lens(this.fd || d, hd || this.lens === false ? 0 : 1.6 * rf * H, 1.2 * mx * H); } if (!hd) { const r = this.r; r.toneMappingExposure = E.ex * ir; r.render(this.sc, this.cam); r.toneMappingExposure = E.ex; return; } const F = this.fl, sf = this.lens === false ? 0 : clamp((rf * 25 / (d + 25) - .0016) / .0005, 0, 1); /* 25m 뒤가 한두 화소도 안 흐려지면 심도를 건너뛴다. 당길 때 갑자기 흐려지지 않게 문턱에서 서서히 */
      this.po.render(this.sc, this.cam, { exp: E.ex * ir * (this.ex || 1), bloom: E.bl * (this.blm || 1), ao: this.q > 1 ? .85 : 0, grade: this.gr || E.gr, ch: E.ch, tint: E.ti, dof: { f: this.fd || d, k: rf / mx * sf, m: mx / .0165, n: v.nb == null ? .7 : v.nb }, pan: this.panned(), flash: F && F[3] > .004 ? F : null });
    }
    /* 카메라가 도는 빠르기 → 셔터가 열린 동안 배경이 흐르는 길이(화면 비율). 사람을 따라가면 뒤 배경이 옆으로 흘러 보인다 */
    panned() { const M = this.pm1 = this.pm1 || new T.Matrix4(), a = this.pa = this.pa || new V3(), b = this.pb = this.pb || new V3(), t = this.v.t, c = this.cam; a.set(t[0], t[2], -t[1]); b.copy(a).applyMatrix4(M); M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); a.applyMatrix4(M); const p = this.pn = this.pn || [0, 0], dt = this.real || .016; if (this.pcut || this.calm || !this.on || this.v.p[1] > 96) { this.pcut = 0; p[0] = p[1] = 0; return null; } const k = .0085 * .5 / Math.max(.008, dt) * clamp(Math.pow(2.6 / this.v.h, 1.5), .12, 1), x0 = (a.x - b.x) * k, y0 = (a.y - b.y) * k, l = Math.hypot(x0, y0), e = l > .003 ? Math.min(.011, l - .003) / l : 0, x = x0 * e, y = y0 * e; /* 넓은 화면과 느린 움직임에서는 흘리지 않는다 */ p[0] += (x - p[0]) * .5; p[1] += (y - p[1]) * .5; return p; }
    /* 조명이 여럿인 경기장의 옅은 겹그림자와 발밑 그림자 */
    shoes() { const N = 140, t = soft(), g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = this.fm = new T.MeshBasicMaterial({ map: t, alphaMap: t, color: '#000', transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); const I = this.fs = new T.InstancedMesh(g, m, N); I.count = 0; I.frustumCulled = false; I.renderOrder = 1; this.sc.add(I); this.fo = new T.Object3D(); }
    feet(L) { if (FC.G4 && FC.G4.gshOn) { if (!L.length) FC.G4.starClear(); L = []; } const I = this.fs, o = this.fo, k = this.park ? this.park.E.k : 'night', multi = k === 'night' || k === 'dome' || k === 'dusk'; let n = 0; for (const [x, y, z = 0, s = 1, big = 1] of L) { if (n > 134) break; o.rotation.set(0, 0, 0); o.position.set(x, z + .016, -y); o.scale.set(.95 * s, 1, .80 * s); o.updateMatrix(); I.setMatrixAt(n++, o.matrix); if (multi && big) for (let i = 0; i < 3; i++) { const a = .5 + i * 2.0 + x * .012, l = 1.7 * s; o.position.set(x + Math.sin(a) * l * .42, z + .014, -y + Math.cos(a) * l * .42); o.rotation.y = a; o.scale.set(.50 * s, 1, l); o.updateMatrix(); I.setMatrixAt(n++, o.matrix); } } I.count = n; I.instanceMatrix.needsUpdate = true; this.fm.opacity = multi ? .34 : .42; }
    flashTo(c, a = .5, k = 7) { const q = new T.Color(c); this.fl = [q.r, q.g, q.b, a]; this.fk = k; }
    /* 느리면 화질을 한 단계씩 낮춘다 */
    /* 느린 기기에서 화질을 내린다. 준비 화면 뒤에서는 아무것도 그리지 않으므로, 그때의 간격이 브라우저가 정한 빠르기다(아이폰 저전력 모드, 노트북 절전은 초당 30장으로 묶는다).
       묶여 있거나 고르게 초당 30장이면 기기 탓이 아니니 화질을 지킨다. 묶이지 않았는데 30장이면 화소 수만 한 번 줄여 본다 */
    meter(ms) {
      if (document.hidden || ms > 400) return; if (this.hold) { if (this.hh !== this.hold) { this.hh = this.hold; this.hn = this.hf = 0; } this.hn++; if (ms < 25) this.hf++; return; }
      const a = this.ms; a.push(ms); if (a.length < 50) return; a.sort((x, y) => x - y); const m = a[30], even = a[5] > 29 && a[44] < 38, cap = this.hn > 20 && this.hf < this.hn * .1; a.length = 0; if (this.mode !== 'auto') return; if (this.drop && ++this.drop > 12) this.ease();
      if (m > (cap ? 45 : 27) && !(even && (cap || this.pr <= 1.3))) this.bad++; else this.bad = Math.max(0, this.bad - .5); if (this.bad < 2 || this.drop) return; this.bad = 0;
      if (this.pr > 1.3) { this.pr = Math.max(1, this.pr * .75); this.fit(); } else if (this.q > 0) this.drop = 1; else if (this.pr > .7) { this.pr = Math.max(.65, this.pr * .8); this.fit(); }
    }
    /* 단계를 내리면 재질을 모두 다시 만드느라 잠깐 멈춘다. 다음 타자가 들어올 때(Show.sync) 하고, 이 페이지에서는 내린 단계를 기억한다 */
    ease() { if (!this.drop) return; this.drop = 0; if (this.mode === 'auto' && this.q > 0) this.useQ(this.low = this.q - 1); }

    /* ---------- 카메라 ----------
       보기: {p 위치, t 바라보는 곳, w/h 그 거리에서 보여야 할 반너비·반높이(m), s 그림자 반경} */
    cut(v) { this.fn = null; this.tw = null; this.use(this.tele(v)); }
    use(v) {
      /* 조리개: 낮에 그늘진 관중석을 찍는 화면(g3-direct.js fans)은 자르기 바로 앞에 노출을 연다. 연 만큼을 받아 두고 그 화면 하나에만 쓴다(되돌리는 것을 잊어도 다음 화면이 하얗게 뜨지 않는다) */
      { const r = this.r, e = this.park ? this.park.E.ex : 1; this.iris = 1 + (r.toneMappingExposure / e - 1) * .75; r.toneMappingExposure = e; }
      this.v = { p: v.p.slice(), t: v.t.slice(), h: v.h || 1, w: v.w || (v.h || 1) * 1.3, s: v.s || 0, r: v.r || 0, ox: v.ox || 0, oy: v.oy || 0, ap: v.ap == null ? 1 : v.ap, nb: v.nb == null ? .7 : v.nb, nr: v.nr || 0 }; this.vt = [0, 0, 0]; this.vh = 0; this.pcut = 1; const d = this.fd = this.far(v); if (!this.calm && this.on && v.h < 1.5 && d > 20) this.fd = d * (1 + (Math.random() < .5 ? -.05 : .06)); }
    far(v) { return Math.hypot(v.p[0] - v.t[0], v.p[1] - v.t[1], v.p[2] - v.t[2]); }
    /* 중계 카메라는 관중석과 더그아웃 옆에서 긴 렌즈로 본다: 가까이 적힌 보기는 같은 방향으로 물러나 화각만 좁힌다(대상이 보이는 크기는 그대로).
       P: 지금 카메라 자리(이어지는 화면에서 카메라는 제자리에서 돌고 당기기만 한다), v.td 물러날 거리, v.nt 들고 다니는 카메라라 그대로 둔다, v.mv 크레인처럼 자리를 옮기는 카메라 */
    tele(v, P) {
      if (v.nt || this.calm) return v; const d = this.far(v), near = D => (v.h || 1) < 3.2 ? D * .5 : 0; if (P) { const D = Math.hypot(P[0] - v.t[0], P[1] - v.t[1], P[2] - v.t[2]); if (D > 19) return Object.assign({}, v, { p: P, nr: near(D) || Math.min(v.nr || (this.v && this.v.nr) || 0, D * .5) /* 관중석 구조물 안쪽에 선 카메라: 정해 둔 앞쪽 한계를 잃으면 벽 속이 찍힌다 */ }); }
      if (v.nr || d > 27) return v; const D = v.td || 33 + Math.min(16, (v.h || 1) * 5), k = D / Math.max(.5, d); return Object.assign({}, v, { p: [v.t[0] + (v.p[0] - v.t[0]) * k, v.t[1] + (v.p[1] - v.t[1]) * k, Math.max(1.5, v.t[2] + (v.p[2] - v.t[2]) * k)], nr: near(D) });
    }
    /* 따라가는 손: 조금 늦게 움직이기 시작해 살짝 지나쳤다가 멎는다(감쇠 스프링) */
    pan(v, dt) {
      const q = this.v, k = this.k, e = 1 - Math.exp(-k * dt), kp = v.kp == null ? e : 1 - Math.exp(-v.kp * dt), w = 1.75 * k, z = .84, n = Math.max(1, Math.ceil(dt * w / .35)), h = dt / n; for (let i = 0; i < 3; i++) q.p[i] = lerp(q.p[i], v.p[i], kp);
      for (let j = 0; j < n; j++) { for (let i = 0; i < 3; i++) { this.vt[i] += (w * w * (v.t[i] - q.t[i]) - 2 * z * w * this.vt[i]) * h; q.t[i] += this.vt[i] * h; } const w2 = w * .8; this.vh += (w2 * w2 * (Math.log(v.h || 1) - Math.log(q.h)) - 1.9 * w2 * this.vh) * h; q.h *= Math.exp(this.vh * h); }
      q.w = lerp(q.w, v.w || (v.h || 1) * 1.3, e); q.s = lerp(q.s, v.s || 0, e); q.r = lerp(q.r || 0, v.r || 0, e); q.ox = lerp(q.ox || 0, v.ox || 0, e); q.oy = lerp(q.oy || 0, v.oy || 0, e); q.ap = lerp(q.ap == null ? 1 : q.ap, v.ap == null ? 1 : v.ap, e); q.nb = lerp(q.nb == null ? .7 : q.nb, v.nb == null ? .7 : v.nb, e); q.nr = Math.min(v.nr || 0, q.nr || v.nr || 0);
    }
    /* 부드럽게 옮기기 */
    go(v, dur = 1, e) { this.fn = null; v = this.tele(v, v.mv ? null : this.v.p); return new Promise(f => { this.tw = { a: this.v, b: Object.assign({ w: (v.h || 1) * 1.3, s: 0, r: 0, ox: 0, oy: 0, ap: 1, nb: .7 }, v), t: 0, d: dur, e: e || (u => u * u * (3 - 2 * u)), f }; }); }
    /* 계속 따라가기: fn() 이 돌려주는 보기로 다가간다 */
    follow(fn, k = 6, cut = true) { this.tw = null; this.k = k; let P = cut ? null : this.v.p.slice(); this.fn = dt => { const v = fn(dt); if (!v) return v; const q = this.tele(v, P); P = v.mv ? null : q.p; return q; }; if (cut) { const v = this.fn(0); if (v) this.use(v); } }
    camera(dt) {
      if (this.tw) { const w = this.tw; w.t += dt; const u = clamp(w.t / w.d, 0, 1), e = w.e(u), L = (a, b) => a.map((x, i) => lerp(x, b[i], e)), a = w.a, b = w.b; this.v = { p: L(a.p, b.p), t: L(a.t, b.t), h: lerp(a.h, b.h, e), w: lerp(a.w, b.w, e), s: lerp(a.s || 0, b.s || 0, e), r: lerp(a.r || 0, b.r || 0, e), ox: lerp(a.ox || 0, b.ox || 0, e), oy: lerp(a.oy || 0, b.oy || 0, e), ap: lerp(a.ap == null ? 1 : a.ap, b.ap, e), nb: lerp(a.nb == null ? .7 : a.nb, b.nb, e), nr: Math.min(a.nr || 0, b.nr || 0) }; if (u >= 1) { this.tw = null; w.f(); } }
      else if (this.fn) { const v = this.fn(dt); if (v) this.pan(v, dt); }
      const v = this.v, c = this.cam, t = this.real ? (this.ct = (this.ct || 0) + dt) : 0, d = this.far(v), n = this.calm || !this.real ? 0 : Math.min(v.h, 3) * (v.nr > 50 ? .05 /* 투구 카메라는 잠가 둔다 */ : v.nr ? 1 : 1.5), /* 삼각대 위의 손: 느리게 흐르고 아주 조금 떨린다(화면 크기에 비례) */ hx = (Math.sin(t * .53) * .011 + Math.sin(t * 1.27 + 1) * .006 + Math.sin(t * 6.3) * .0011) * n, hy = (Math.sin(t * .41 + 2) * .007 + Math.sin(t * 1.09) * .004 + Math.sin(t * 5.1) * .0009) * n; this.fd += ((v.fd || d) - this.fd) * (1 - Math.exp(-dt * 3.4)); if (this.calm || !this.real) this.fd = v.fd || d; let sx = 0, sy = 0; if (this.shk > .001) { const a = Math.min(d * .01, Math.min(v.h, v.w || v.h) * .03); /* 멀리서 당겨 찍는 화면이 크게 튀지 않게 화면 크기에 맞춘다 */ sx = R(this.shk) * a; sy = R(this.shk) * a; this.shk *= Math.exp(-dt * 7); }
      c.position.set(v.p[0], v.p[2], -v.p[1]); c.up.set(Math.sin(v.r || 0), Math.cos(v.r || 0), 0); c.lookAt(v.t[0] + hx + sx, v.t[2] + hy + sy, -v.t[1]); c.fov = clamp(2 * Math.atan(Math.max(v.h / d, v.w / d / c.aspect)) * 57.2958, .6, 86); /* 멀리서 당겨 찍을 때 겹친 옷감이 지글거리지 않게 앞쪽 한계를 늘린다 */ c.near = v.nr || clamp(d * .03, .2, 4); /* ox, oy: 원근은 그대로 두고 화면만 옆·위로 민다 */ { const a = this.sm = this.sm || [0, 0], b = this.sht || [0, 0], e = 1 - Math.exp(-(this.real || .016) * 7); a[0] += (b[0] - a[0]) * e; a[1] += (b[1] - a[1]) * e; if (Math.abs(a[0]) + Math.abs(a[1]) < 4e-4) a[0] = a[1] = 0; } const ox = (v.ox || 0) + (this.sh ? this.sh[0] : 0) + this.sm[0], oy = (v.oy || 0) + (this.sh ? this.sh[1] : 0) + this.sm[1]; if (ox || oy) c.view = { enabled: true, fullWidth: this.W, fullHeight: this.H, offsetX: -ox * this.W, offsetY: -oy * this.H, width: this.W, height: this.H }; else c.view = null; c.updateProjectionMatrix();
      /* 그림자는 보고 있는 곳 둘레에만 그린다 */
      if (this.sun.castShadow || !this.sun.position.y) { const s = clamp(v.s || Math.max(v.w, v.h) * 1.5, 5, 62), S = this.sun, k = s * 2 / S.shadow.mapSize.x * 8, x = Math.round(v.t[0] / k) * k, y = Math.round(v.t[1] / k) * k, sc = S.shadow.camera; S.position.set(x + this.sd.x * 110, this.sd.y * 110, -y + this.sd.z * 110); S.target.position.set(x, 0, -y); if (Math.abs(sc.right - s) > .01) { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.near = 20; sc.far = 210; sc.updateProjectionMatrix(); } }
      this.r.shadowMap.autoUpdate = true; { const S = this.sun.shadow; S.radius = clamp((this.park ? this.park.E.ss : .05) / (S.camera.right * 2) * S.mapSize.x, 1.1, 9); }
    }
    shake(k = 1) { this.shk = Math.max(this.shk, k); }
    /* 경기 좌표 → 화면 px (z 는 카메라 앞이면 양수) */
    pr2(x, y, z) { _d.set(x, z, -y).project(this.cam); return [(_d.x * .5 + .5) * this.W, (-_d.y * .5 + .5) * this.H, 1 - _d.z]; }
    /* 화면 px → 홈플레이트 면(y = py)의 (x, z) */
    un(px, sy, py = 0) { _d.set(px / this.W * 2 - 1, -(sy / this.H * 2 - 1), .5).unproject(this.cam).sub(this.cam.position); const c = this.cam.position, k = (-py - c.z) / _d.z; return [c.x + _d.x * k, c.y + _d.y * k]; }
    /* 그 자리에 선 선수의 키(실제 화소) */
    px(x, y) { const c = this.cam; _d.set(x, 1, -y).applyMatrix4(c.matrixWorldInverse); return 1.85 * this.H * this.pr / (2 * Math.max(.3, -_d.z) * Math.tan(c.fov * Math.PI / 360)); }
    sees(x, y, z, r = 1.6) { const c = this.cam; _d.set(x, z, -y).applyMatrix4(c.matrixWorldInverse); const d = -_d.z; if (d < -r) return false; const t = Math.tan(c.fov * Math.PI / 360) * Math.max(d, .1); return Math.abs(_d.y) < t + r * 1.4 && Math.abs(_d.x) < t * c.aspect + r * 1.4; }
  }
  let ONE = null;
  G3.stage = () => { if (ONE && ONE.lost) ONE = null; return ONE || (ONE = new Stage()); };
  G3.has = () => !!ONE;
  G3.Stage = Stage;
})(typeof window !== 'undefined' ? window : globalThis);

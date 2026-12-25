/* 하늘: 실제 하늘을 찍은 사진(Poly Haven, CC0)을 반구에 두른다. 사진이 오기 전이나 받지 못하면 색 번짐만 그린다.
   낮과 저녁은 두 장씩 있어서 경기마다 다르고, 밤은 중계처럼 거의 검게 두고 구름과 도시 불빛만 옅게 비친다. */
(function () {
  const FC = window.FC, G3 = FC && FC.G3, T = window.THREE; if (!G3 || !G3.Park || !T) return;
  /* az: 사진 속 해가 올 방향(도, 0 이 중견수 쪽, + 가 우익수 쪽). null 이면 조명 방향에 맞춘다. g 밝기, hz 지평선 색, hk 지평선 안개 */
  const S = {
    day1: { az: null, g: [1.55, 1.62, 1.62], hz: [.62, .74, .88], hk: .55 }, day2: { az: null, g: [1.35, 1.4, 1.42], hz: [.66, .74, .84], hk: .45 },
    day3: { f: 'dusk1', az: null, g: [1.18, 1.24, 1.30], hz: [.60, .74, .90], hk: .50 }, /* 저녁 사진에서 해를 등진 쪽은 구름이 드문 맑은 하늘이다 */
    dusk1: { az: -34, g: [.86, .80, .82], hz: [.52, .38, .34], hk: .35 }, dusk2: { az: -30, g: [.72, .64, .70], hz: [.46, .30, .30], hk: .30 },
    night: { az: 40, g: [.0075, .0085, .0105], hz: [.020, .019, .020], hk: 1 }
  };
  const FS = `
uniform sampler2D uS; uniform vec3 uTop, uHor, uG, uHz; uniform float uR, uM, uOk, uTp, uN, uHk, uT; varying vec3 vP;
void main(){
  vec3 d = normalize(vP); float h = max(d.y, 0.), el = asin(clamp(h, 0., 1.));
  vec3 g0 = mix(uHor, uTop, pow(h, .46));
  vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 * uM + uR + uT * .000012, min(el / uTp, .999)), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
  vec3 s = textureGrad(uS, uv, dx, dy).rgb, c;
  if (uN > .5) c = vec3(.0022, .0026, .0040) + s.g * uG * (.35 + .65 * exp(-el * 2.4));
  else c = s * uG;
  c = mix(c, uHz, exp(-el * (uN > .5 ? 7. : 11.)) * uHk);
  gl_FragColor = vec4(mix(g0, c, uOk), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  const mat = E => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FS, uniforms: { uS: { value: null }, uTop: { value: new T.Color(E.top) }, uHor: { value: new T.Color(E.hor) }, uG: { value: new T.Vector3(1, 1, 1) }, uHz: { value: new T.Vector3() }, uR: { value: 0 }, uM: { value: 1 }, uOk: { value: 0 }, uTp: { value: 1.08 }, uN: { value: 0 }, uHk: { value: 0 }, uT: { value: 0 } } });
  const P = G3.Park.prototype, sky0 = P.sky, end0 = P.dispose; P.dispose = function () { this.dead = true; end0.call(this); };
  P.sky = function () {
    sky0.call(this); if (this.p.dome || !this.skm) return; const E = this.E, old = this.skm, me = this.g.children.find(m => m.material === old), r = new FC.Rng((this.gsd() ^ 0x5a17) >>> 0), k = E.k === 'day' ? 'day' + r.i(1, 3) : E.k === 'dusk' ? 'dusk' + r.i(1, 2) : 'night', c = S[k], f0 = 's-' + (c.f || k), mr = r.p(.5) ? -1 : 1, tn = E.k === 'day' ? r.f(-.11, .11) : E.k === 'dusk' ? r.f(-.05, .05) : r.f(-.5, .5) /* 구름은 경기마다 다르다: 좌우를 바꾸고 조금 돌린다(해는 카메라 뒤에 그대로) */, m = this.skm = mat(E), u = m.uniforms;
    if (E.k === 'night') { u.uTop.value.setRGB(.0022, .0026, .0040); u.uHor.value.setRGB(.020, .019, .020); } me.material = m; old.dispose(); this.skyK = k; u.uG.value.set(...c.g); u.uHz.value.set(...c.hz); u.uHk.value = c.hk * r.f(.75, 1.15); u.uM.value = mr; u.uN.value = E.k === 'night' ? 1 : 0;
    this.ring(); this.wood(); const q = this.q; FC.Bin.load(f0).then(() => { const o = FC.Bin.get(f0), b = o.c, w = q >= 2 ? 0 : 2560, f = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (w) Object.assign(f, { resizeWidth: w, resizeHeight: w / 5, resizeQuality: 'medium' }); return (window.createImageBitmap ? createImageBitmap(b, f).catch(() => FC.Bin.img(f0, 'c')) : FC.Bin.img(f0, 'c')).then(im => {
      if (this.dead) return; const t = this.keep(new T.Texture(im)); t.flipY = false; t.colorSpace = E.k === 'night' ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
      const az = c.az == null ? Math.atan2(E.sd[0], -E.sd[2]) / (2 * Math.PI) : c.az / 360; u.uS.value = t; u.uR.value = o.meta.sun[0] - az * mr + tn; u.uTp.value = o.meta.top * Math.PI / 180; u.uOk.value = 1; if (this.onSky) this.onSky();
    }); }).catch(() => { });
  };
  /* ---------- 구장 밖 풍경: 아파트 단지, 산, 미국 도심 사진을 띠로 둘러 세운다 ---------- */
  /* w: 띠 하나가 차지하는 너비(m), up: 띠 높이(m). 저녁은 낮 사진을 어둡게 물들이고 밤 사진의 불 켜진 창을 옅게 얹는다 */
  const BG = { apt: { f: 'apt', w: 1340 }, city: { f: 'apt', w: 1005 }, mt: { f: 'mt', w: 1340 }, mt2: { f: 'mt', w: 1005 }, us: { f: 'us', w: 1340 } };
  /* 구장마다 다른 먼 풍경: [사진, 띠 너비(m), 높이 배수, 가운데 자리, 좌우 바꿈, 안개]. 높이 배수를 낮추면 먼 산줄기나 지평선의 낮은 도시가 된다 */
  const RG = {
    GWJ: ['mt', 1340, 1, .34], DGU: ['mt', 1005, .82, .62, 1], JAM: ['apt', 1005, 1.12, .12], SUW: ['apt', 1340, 1, .30], INC: ['apt', 1340, .80, .84, 1], BUS: ['apt', 1005, 1.30, .50, 0], CHW: ['mt', 1340, .62, .92, 1], DAJ: ['mt', 1005, 1.2, .20],
    PBAL: ['us', 1340, .95, .30], PBOS: ['us', 1005, .85, .62, 1], PNYY: ['us', 1005, 1.15, .84], PCWS: ['us', 1340, .62, .20, 1], PCLE: ['us', 1005, 1.45, .70], PDET: ['us', 1340, 1.25, .28, 1], PKCR: ['mt', 2010, .13, .33, 0, .88], PMIN: ['us', 1005, 1.55, .32, 1], PATH: ['mt', 2010, .20, .36, 1, .70],
    PLAA: ['mt', 2010, .46, .30, 0, .62], PSEA: ['us', 1005, 1.5, .66, 1], PATL: ['us', 2010, .62, .40], PNYM: ['us', 2010, .52, .72, 0, .55], PPHI: ['us', 1340, .72, .68, 0, .52], PWSH: ['us', 1340, .58, .06, 1], PCHC: ['us', 1340, .66, .10], PCIN: ['us', 1005, 1.0, .50], PMIL: ['mt', 2010, .18, .62, 0, .66], PPIT: ['us', 1005, 1.6, .28], PSTL: ['us', 1005, 1.1, .35, 1], PCOL: ['mt', 2010, .66, .34, 0, .58], PLAD: ['mt', 2010, .52, .36, 1, .56], PSDP: ['us', 1005, 1.5, .30], PSFG: ['mt', 2010, .30, .60, 0, .66]
  };
  const BF = `
uniform sampler2D uD, uL; uniform vec3 uG, uHz, uW; uniform float uHk, uOk, uFz; varying vec2 vU; varying float vZ;
void main(){
  vec4 a = texture2D(uD, vU); vec3 c = a.rgb;
  /* 사진 속 먼 산줄기는 하늘보다 밝은 하늘색이라 오려 붙인 종이처럼 뜬다: 푸르고 밝은 자리를 하늘보다 어둡게, 회색 쪽으로 */
  float y = dot(c, vec3(.2126, .7152, .0722)), fz = uFz * smoothstep(.015, .07, c.b - c.r) * smoothstep(.28, .66, y); c = mix(c, vec3(y), fz * .25) * (1. - .46 * fz) * uG; vec3 l = texture2D(uL, vU).rgb; c += l * uW;
  c = mix(c, uHz, uHk * exp(-max(vZ, 0.) * .016)); float al = a.a * uOk; if (al < .004) discard; gl_FragColor = vec4(c, al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  P.bgTex = function () { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return this.bg0 = t; };
  P.ring = function () {
    const E = this.E, old = this.g.children.find(m => m.material && m.material.map === this.bg0); if (!old) return; old.visible = false; const rg = RG[this.p.id], b = rg ? { f: rg[0], w: rg[1] } : BG[this.us() ? 'us' : this.k.bg] || BG.apt, F = 's-bg-' + b.f, sh = rg ? rg[3] : (FC.hash(this.p.id) % 97) / 97, fx = rg && rg[4] ? -1 : 1, hs = rg ? rg[2] : 1;
    const G0 = { day: [[1.02, 1.05, 1.06], [.60, .70, .82], .42, 0], dusk: [[.20, .165, .19], [.34, .25, .25], .30, .55], night: [[.0040, .0046, .0068], [.010, .010, .012], .5, .9] }[E.k] || null; if (!G0) return;
    FC.Bin.load(F).then(() => { const o = FC.Bin.get(F), px = this.q >= 2 ? 0 : 2048; const im = k => { const f = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (px) Object.assign(f, { resizeWidth: px, resizeHeight: Math.round(px * o.meta.h / o.meta.w), resizeQuality: 'medium' }); return window.createImageBitmap ? createImageBitmap(o[k], f).catch(() => FC.Bin.img(F, k)) : FC.Bin.img(F, k); };
      return Promise.all([im('d'), E.k === 'day' || !o.n ? null : im('n')]).then(([d, n]) => {
        if (this.dead) return; const tx = m => { const t = this.keep(new T.Texture(m)); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
        const R = 640, H = b.w * o.meta.h / o.meta.w * hs, rep = Math.max(1, Math.round(2 * Math.PI * R / b.w)), z0 = -9, N = 96, ps = [], uv = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = Math.sin(a) * R, y = Math.cos(a) * R + 60; ps.push(x, z0, -y, x, z0 + H, -y); uv.push(i / N * rep * fx + sh, 0, i / N * rep * fx + sh, 1); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const blk = n ? null : this.keep(new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); if (blk) blk.needsUpdate = true;
        const m = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, fog: false, vertexShader: 'varying vec2 vU; varying float vZ; void main(){ vU = uv; vZ = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: BF, uniforms: { uD: { value: tx(d) }, uL: { value: n ? tx(n) : blk }, uG: { value: new T.Vector3(...G0[0]) }, uHz: { value: new T.Vector3(...G0[1]) }, uHk: { value: rg && rg[5] || G0[2] }, uW: { value: new T.Vector3(1, 1, 1).multiplyScalar(n ? G0[3] : 0) }, uFz: { value: b.f === 'us' ? 0 : 1 }, uOk: { value: 1 } } });
        old.geometry.dispose(); old.material.dispose(); old.geometry = g; old.material = m; old.visible = true; if (this.onSky) this.onSky();
      }); }).catch(() => { });
  };
  /* ---------- 구장과 먼 풍경 사이: 나무 줄을 여러 겹으로 둘러 세운다. 구장 바깥 모양을 재서 그 바로 뒤부터 심고, 물 위에는 심지 않는다 ---------- */
  const WF = `
uniform sampler2D uD; uniform vec3 uG, uHz; uniform float uN; varying vec2 vU; varying vec3 vK;
void main(){
  vec4 a = texture2D(uD, vU); vec3 c = a.rgb * uG * mix(1., .55, uN * vK.x) * (.90 + .2 * vK.z); c = mix(c, uHz, vK.x * .62); float al = a.a * vK.y; if (al < .004) discard; gl_FragColor = vec4(c, al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, W0 = { day: [[.92, .92, 1.02], [.44, .53, .62]], dusk: [[.20, .16, .17], [.24, .18, .19]], night: [[.0125, .0135, .0150], [.0062, .0066, .0076]] };
  P.wood = function () {
    const E = this.E, w0 = W0[E.k], wf = { us: .55, apt: .76 }[(RG[this.p.id] || [])[0]] || 1; /* 도심 구장은 숲이 낮다 */ if (this.p.dome || !w0) return;
    FC.Bin.load('s-trees').then(() => FC.Bin.img('s-trees', 'd')).then(im => {
      if (this.dead) return; const S = 96, far = new Float32Array(S).fill(118), v = new T.Vector3(), M = FC.Bin.get('s-trees').meta;
      for (const m of this.g.children) { const g = m.geometry, p = g && g.attributes && g.attributes.position; if (!p || m.isInstancedMesh || m.isSprite) continue; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius > 420) continue; const st = p.count > 6000 ? 5 : 1; for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); if (v.y < 1.5) continue; const x = v.x, y = -v.z - 60, r = Math.hypot(x, y); if (r > 205) continue; const k = Math.floor((Math.atan2(x, y) / (2 * Math.PI) + 1) * S) % S; if (r > far[k]) far[k] = r; } }
      for (let n = 0; n < 2; n++) { for (let i = 1; i < S * 2; i++) far[i % S] = Math.max(far[i % S], far[(i - 1) % S] - 6); for (let i = S * 2; i > 0; i--) far[i % S] = Math.max(far[i % S], far[(i + 1) % S] - 6); }
      const edge = i => Math.max(far[(i + S - 1) % S], far[i % S], far[(i + 1) % S]) + 6, wet = (x, y) => (this.wet || []).some(q => q(x, y));
      const L = [[0, 10], [17, 11.5], [40, 12], [70, 13], [108, 14], [160, 15], [225, 16.5], [310, 18], [410, 20]], ps = [], uv = [], kk = [], ix = []; let n = 0;
      for (let j = L.length - 1; j >= 0; j--) { const [d, h] = L[j], tw = h * wf * M.w / M.h, s = j % 2 ? -1 : 1; let u = FC.hash('w' + j + this.p.id) % 97 / 97, px = 0, py = 0; for (let i = 0; i <= S; i++) { const e = edge(i), r = Math.min(600, d < 60 ? e + d : lerp(e, 175, Math.min(1, d / 160)) + d), a = (i + .5) / S * 2 * Math.PI, x = Math.sin(a) * r, y = Math.cos(a) * r + 60; if (i) u += s * Math.hypot(x - px, y - py) / tw; px = x; py = y; const ok = wet(x, y) ? 0 : 1, H = h * wf * (1 + .20 * Math.sin(a * 5 + j * 2.1) + .14 * Math.sin(a * 11 + j * 4.7) + .08 * Math.sin(a * 23 + j)), hz = Math.min(1, d / 520), t = FC.hash('t' + j + '.' + (i >> 2)) % 100 / 100; ps.push(x, -.5, -y, x, H, -y); uv.push(u, .012, u, .995); kk.push(hz, ok, t, hz, ok, t); if (i) ix.push(n - 2, n, n - 1, n - 1, n, n + 1); n += 2; } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('k', new T.Float32BufferAttribute(kk, 3)); g.setIndex(ix);
      const t = this.keep(new T.Texture(im)); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
      const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, fog: false, vertexShader: 'attribute vec3 k; varying vec2 vU; varying vec3 vK; void main(){ vU = uv; vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: WF, uniforms: { uD: { value: t }, uG: { value: new T.Vector3(...w0[0]) }, uHz: { value: new T.Vector3(...w0[1]) }, uN: { value: E.k === 'night' ? 1 : 0 } } })); m.renderOrder = -7; m.frustumCulled = false; m.matrixAutoUpdate = false; this.g.add(m); this.wd = m;
      const f = this.g.children.find(q => q.geometry && q.geometry.type === 'CircleGeometry' && q.renderOrder === -8); if (f && E.k === 'day') f.material.color.multiplyScalar(.5); if (this.onSky) this.onSky();
    }).catch(() => { });
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  /* 메이저리그 구장인가 */
  P.us = function () { return !!(FC.MID && FC.MID.includes(this.o.home)); };

  /* 구장과 두 팀으로 정한 고정 값(0~n-1). 같은 경기는 늘 같은 하늘이다 */
  P.seedOf = function (n) { return FC.hash([this.p.id, this.o.home, this.o.away, 'sky'].join()) % n; };
})();

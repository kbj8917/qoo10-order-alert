/* 하늘: 실제 하늘을 찍은 사진(Poly Haven, CC0)을 반구에 두른다. 사진이 오기 전이나 받지 못하면 색 번짐만 그린다.
   낮과 저녁은 두 장씩 있어서 경기마다 다르고, 밤은 중계처럼 거의 검게 두고 구름과 도시 불빛만 옅게 비친다. */
(function () {
  const FC = window.FC, G3 = FC && FC.G3, T = window.THREE; if (!G3 || !G3.Park || !T) return;
  /* az: 사진 속 해가 올 방향(도, 0 이 중견수 쪽, + 가 우익수 쪽). null 이면 조명 방향에 맞춘다. g 밝기, hz 지평선 색, hk 지평선 안개 */
  const S = {
    day1: { az: null, g: [1.55, 1.62, 1.62], hz: [.62, .74, .88], hk: .55 }, day2: { az: null, g: [1.35, 1.4, 1.42], hz: [.66, .74, .84], hk: .45 },
    dusk1: { az: -34, g: [.86, .80, .82], hz: [.52, .38, .34], hk: .35 }, dusk2: { az: -30, g: [.72, .64, .70], hz: [.46, .30, .30], hk: .30 },
    night: { az: 40, g: [.0075, .0085, .0105], hz: [.020, .019, .020], hk: 1 }
  };
  const FS = `
uniform sampler2D uS; uniform vec3 uTop, uHor, uG, uHz; uniform float uR, uOk, uTp, uN, uHk, uT; varying vec3 vP;
void main(){
  vec3 d = normalize(vP); float h = max(d.y, 0.), el = asin(clamp(h, 0., 1.));
  vec3 g0 = mix(uHor, uTop, pow(h, .46));
  vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + uR + uT * .000012, min(el / uTp, .999)), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
  vec3 s = textureGrad(uS, uv, dx, dy).rgb, c;
  if (uN > .5) c = vec3(.0022, .0026, .0040) + s.g * uG * (.35 + .65 * exp(-el * 2.4));
  else c = s * uG;
  c = mix(c, uHz, exp(-el * (uN > .5 ? 7. : 11.)) * uHk);
  gl_FragColor = vec4(mix(g0, c, uOk), 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  const mat = E => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FS, uniforms: { uS: { value: null }, uTop: { value: new T.Color(E.top) }, uHor: { value: new T.Color(E.hor) }, uG: { value: new T.Vector3(1, 1, 1) }, uHz: { value: new T.Vector3() }, uR: { value: 0 }, uOk: { value: 0 }, uTp: { value: 1.08 }, uN: { value: 0 }, uHk: { value: 0 }, uT: { value: 0 } } });
  const P = G3.Park.prototype, sky0 = P.sky, end0 = P.dispose; P.dispose = function () { this.dead = true; end0.call(this); };
  P.sky = function () {
    sky0.call(this); if (this.p.dome || !this.skm) return; const E = this.E, old = this.skm, me = this.g.children.find(m => m.material === old), k = E.k === 'day' ? 'day' + (1 + this.seedOf(2)) : E.k === 'dusk' ? 'dusk' + (1 + this.seedOf(2)) : 'night', c = S[k], m = this.skm = mat(E), u = m.uniforms;
    if (E.k === 'night') { u.uTop.value.setRGB(.0022, .0026, .0040); u.uHor.value.setRGB(.020, .019, .020); } me.material = m; old.dispose(); this.skyK = k; u.uG.value.set(...c.g); u.uHz.value.set(...c.hz); u.uHk.value = c.hk; u.uN.value = E.k === 'night' ? 1 : 0;
    this.ring(); const q = this.q; FC.Bin.load('s-' + k).then(() => { const o = FC.Bin.get('s-' + k), b = o.c, w = q >= 2 ? 0 : 2560, f = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (w) Object.assign(f, { resizeWidth: w, resizeHeight: w / 5, resizeQuality: 'medium' }); return (window.createImageBitmap ? createImageBitmap(b, f).catch(() => FC.Bin.img('s-' + k, 'c')) : FC.Bin.img('s-' + k, 'c')).then(im => {
      if (this.dead) return; const t = this.keep(new T.Texture(im)); t.flipY = false; t.colorSpace = E.k === 'night' ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
      const az = c.az == null ? Math.atan2(E.sd[0], -E.sd[2]) / (2 * Math.PI) : c.az / 360; u.uS.value = t; u.uR.value = o.meta.sun[0] - az; u.uTp.value = o.meta.top * Math.PI / 180; u.uOk.value = 1; if (this.onSky) this.onSky();
    }); }).catch(() => { });
  };
  /* ---------- 구장 밖 풍경: 아파트 단지, 산, 미국 도심 사진을 띠로 둘러 세운다 ---------- */
  /* w: 띠 하나가 차지하는 너비(m), up: 띠 높이(m). 저녁은 낮 사진을 어둡게 물들이고 밤 사진의 불 켜진 창을 옅게 얹는다 */
  const BG = { apt: { f: 'apt', w: 1340 }, city: { f: 'apt', w: 1005 }, mt: { f: 'mt', w: 1340 }, mt2: { f: 'mt', w: 1005 }, us: { f: 'us', w: 1340 } };
  const BF = `
uniform sampler2D uD, uL; uniform vec3 uG, uHz, uW; uniform float uHk, uOk; varying vec2 vU; varying float vZ;
void main(){
  vec4 a = texture2D(uD, vU); vec3 c = a.rgb * uG; vec3 l = texture2D(uL, vU).rgb; c += l * uW;
  c = mix(c, uHz, uHk * exp(-max(vZ, 0.) * .016)); float al = a.a * uOk; if (al < .004) discard; gl_FragColor = vec4(c, al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  P.bgTex = function () { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); t.needsUpdate = true; return this.bg0 = t; };
  P.ring = function () {
    const E = this.E, old = this.g.children.find(m => m.material && m.material.map === this.bg0); if (!old) return; old.visible = false; const b = BG[this.us() ? 'us' : this.k.bg] || BG.apt, F = 's-bg-' + b.f, sh = this.seedOf(97) / 97;
    const G0 = { day: [[1.02, 1.05, 1.06], [.60, .70, .82], .42, 0], dusk: [[.20, .165, .19], [.34, .25, .25], .30, .55], night: [[.0040, .0046, .0068], [.010, .010, .012], .5, .9] }[E.k] || null; if (!G0) return;
    FC.Bin.load(F).then(() => { const o = FC.Bin.get(F), px = this.q >= 2 ? 0 : 2048; const im = k => { const f = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (px) Object.assign(f, { resizeWidth: px, resizeHeight: Math.round(px * o.meta.h / o.meta.w), resizeQuality: 'medium' }); return window.createImageBitmap ? createImageBitmap(o[k], f).catch(() => FC.Bin.img(F, k)) : FC.Bin.img(F, k); };
      return Promise.all([im('d'), E.k === 'day' || !o.n ? null : im('n')]).then(([d, n]) => {
        if (this.dead) return; const tx = m => { const t = this.keep(new T.Texture(m)); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };
        const R = 640, H = b.w * o.meta.h / o.meta.w, rep = Math.max(1, Math.round(2 * Math.PI * R / b.w)), z0 = -9, N = 96, ps = [], uv = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = Math.sin(a) * R, y = Math.cos(a) * R + 60; ps.push(x, z0, -y, x, z0 + H, -y); uv.push(i / N * rep + sh, 0, i / N * rep + sh, 1); if (i < N) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const blk = n ? null : this.keep(new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); if (blk) blk.needsUpdate = true;
        const m = new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, fog: false, vertexShader: 'varying vec2 vU; varying float vZ; void main(){ vU = uv; vZ = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: BF, uniforms: { uD: { value: tx(d) }, uL: { value: n ? tx(n) : blk }, uG: { value: new T.Vector3(...G0[0]) }, uHz: { value: new T.Vector3(...G0[1]) }, uHk: { value: G0[2] }, uW: { value: new T.Vector3(1, 1, 1).multiplyScalar(n ? G0[3] : 0) }, uOk: { value: 1 } } });
        old.geometry.dispose(); old.material.dispose(); old.geometry = g; old.material = m; old.visible = true; if (this.onSky) this.onSky();
      }); }).catch(() => { });
  };
  /* 메이저리그 구장인가 */
  P.us = function () { return !!(FC.MID && FC.MID.includes(this.o.home)); };

  /* 구장과 두 팀으로 정한 고정 값(0~n-1). 같은 경기는 늘 같은 하늘이다 */
  P.seedOf = function (n) { return FC.hash([this.p.id, this.o.home, this.o.away, 'sky'].join()) % n; };
})();

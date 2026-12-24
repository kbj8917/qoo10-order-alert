/* 장비: 글러브·미트·마스크·보호대(한 덩어리 스킨 메시), 배트, 공 */
(function () {
  const FC = window.FC, G = FC.G4, T = window.THREE, B = G.B; let D = null; const st = 2 / 32767, memo = {};
  G.initGear = async () => { if (D) return; await FC.Bin.load('m-gear'); D = FC.Bin.get('m-gear'); };
  /* 부품 목록 → 합친 지오메트리. 항목: [이름, 뼈(또는 'skin'), 색 자리(0..3), 옵션] */
  G.gearGeo = function (list) {
    const key = JSON.stringify(list); if (memo[key]) return memo[key]; let n = 0, f = 0; for (const [k] of list) { n += D[k + 'P'].length / 3; f += D[k + 'F'].length; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = new Uint8Array(n * 4), W = new Uint8Array(n * 4), C = new Uint8Array(n * 4), idx = new Uint16Array(f); let v = 0, i = 0;
    for (const [k, bone, slot, hand] of list) {
      const p = D[k + 'P'], q = D[k + 'N'], c = D[k + 'C'], F = D[k + 'F'], m = p.length / 3; let flip = false, bs = null;
      if (hand) { // 손에 끼는 것: 손 기준 축으로 옮긴다
        const r = G.RF[hand], h = B[hand + 'HA'] * 3, a = G.nrm(r.h), l = r.l, z = r.dn.map(x => -x), o = [G.R[h], G.R[h + 1], G.R[h + 2]], s = st / 4; flip = l[0] * (a[1] * z[2] - a[2] * z[1]) + l[1] * (a[2] * z[0] - a[0] * z[2]) + l[2] * (a[0] * z[1] - a[1] * z[0]) < 0; bs = (x, y, w, d, t, e, k2) => { for (let j = 0; j < 3; j++) d[t + j] = (l[j] * x + a[j] * y + z[j] * w) * k2 + e * o[j]; };
        for (let j = 0; j < m; j++) { bs(p[j * 3] * s, p[j * 3 + 1] * s, p[j * 3 + 2] * s, P, (v + j) * 3, 1, 1); bs(q[j * 3] / 127, q[j * 3 + 1] / 127, q[j * 3 + 2] / 127, N, (v + j) * 3, 0, 1); }
      } else for (let j = 0; j < m * 3; j++) { P[v * 3 + j] = p[j] * st; N[v * 3 + j] = q[j] / 127; }
      for (let j = 0; j < m; j++) { const d = (v + j) * 4; if (bone === 'skin') for (let b = 0; b < 4; b++) { I[d + b] = D[k + 'I'][j * 4 + b]; W[d + b] = D[k + 'W'][j * 4 + b]; } else { I[d] = bone; W[d] = 255; } C[d] = c[j * 2]; C[d + 1] = c[j * 2 + 1]; C[d + 2] = slot * 60; }
      for (let j = 0; j < F.length; j += 3) { idx[i + j] = F[j] + v; idx[i + j + 1] = F[j + (flip ? 2 : 1)] + v; idx[i + j + 2] = F[j + (flip ? 1 : 2)] + v; } v += m; i += F.length;
    }
    const g = new T.BufferGeometry(), A = (k, a, n, z) => g.setAttribute(k, new T.BufferAttribute(a, n, !!z)); A('position', P, 3); A('normal', N, 3); A('skinIndex', I, 4); A('skinWeight', W, 4, true); A('aC', C, 4, true); g.setIndex(new T.BufferAttribute(idx, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 3); return memo[key] = g;
  };
  /* 색 네 자리: 0 글러브 1 마스크 2 가슴·정강이 3 팔꿈치 */
  G.gearMat = function (cols, rough) {
    const m = new T.MeshStandardMaterial({ roughness: .5, metalness: 0 }), U = m.userData.u = { uCol: { value: cols.map(c => new T.Color(c)) }, uRg: { value: new T.Vector4(...(rough || [.56, .22, .5, .4])) } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'attribute vec4 aC; varying vec4 vC;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aC;'); s.fragmentShader = 'uniform vec3 uCol[4]; uniform vec4 uRg; varying vec4 vC;\n' + s.fragmentShader.replace('#include <map_fragment>', 'int sl = int(vC.z*255./60.+.5); vec3 cc = sl==0?uCol[0]:sl==1?uCol[1]:sl==2?uCol[2]:uCol[3]; float l = vC.x*2.; float gAo = vC.y; if (l < .3) cc = vec3(.035,.036,.04)*(.4+l*3.); else if (l > 1.2) cc = mix(cc*1.7, vec3(.46,.33,.19), .7); else cc *= l; diffuseColor.rgb *= cc;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = l < .3 ? .35 : sl==0?uRg.x:sl==1?uRg.y:sl==2?uRg.z:uRg.w;').replace('#include <aomap_fragment>', 'float ga = .28+.72*gAo; reflectedLight.indirectDiffuse *= ga; reflectedLight.indirectSpecular *= ga; reflectedLight.directDiffuse *= mix(1.,ga,.5);'); };
    m.customProgramCacheKey = () => 'g4gear'; return m;
  };
  const simple = k => { if (memo[k]) return memo[k]; const g = new T.BufferGeometry(), P = new Float32Array(D[k + 'P'].length), N = new Float32Array(P.length), U = new Float32Array(P.length / 3 * 2); for (let i = 0; i < P.length; i++) { P[i] = D[k + 'P'][i] * st; N[i] = D[k + 'N'][i] / 127; } for (let i = 0; i < U.length; i++) U[i] = D[k + 'U'][i] / 65535; g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(D[k + 'F'].slice(), 1)); return memo[k] = g; };
  /* 배트 그림: 나뭇결, 손잡이 테이프, 가상의 상표 */
  const batTex = {};
  G.bat = function (c = '#c99a5e', grip = '#1a1a1c') {
    const key = c + grip; if (!batTex[key]) { const cv = document.createElement('canvas'), w = cv.width = 256, h = cv.height = 1024, g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, w, h); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const dark = G.lum(c) < .25; for (let i = 0; i < 150; i++) { const x = rnd() * w; g.strokeStyle = dark ? `rgba(255,255,255,${.02 + rnd() * .03})` : `rgba(80,40,10,${.05 + rnd() * .13})`; g.lineWidth = .5 + rnd() * 2; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd() * 14 - 7, h * .3, x + rnd() * 14 - 7, h * .7, x + rnd() * 10 - 5, h); g.stroke(); } const Y = y => h - y / .855 * h; g.fillStyle = grip; g.fillRect(0, Y(.275), w, Y(.028) - Y(.275)); for (let y = .03; y < .275; y += .012) { g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(w, Y(y + .012)); g.stroke(); } g.save(); g.translate(w * .5, Y(.60)); g.rotate(-Math.PI / 2); g.strokeStyle = g.fillStyle = dark ? 'rgba(235,220,180,.9)' : 'rgba(40,20,8,.85)'; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 58, 21, 0, 0, 7); g.stroke(); g.font = '24px "Graduate",Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('F · C', 0, 1); g.restore(); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; batTex[key] = new T.MeshStandardMaterial({ map: t, roughness: dark ? .24 : .32, metalness: 0 }); }
    const m = new T.Mesh(simple('bat'), batTex[key]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  };
  let ballMat = null;
  G.ball = function () {
    if (!ballMat) { const cv = document.createElement('canvas'), w = cv.width = 1024, h = cv.height = 512, g = cv.getContext('2d'); g.fillStyle = '#f1eee6'; g.fillRect(0, 0, w, h); const pt = t => { const a = .44, x = Math.cos(t) * (1 - a) + a * Math.cos(3 * t), y = Math.sin(t) * (1 - a) - a * Math.sin(3 * t), z = 2 * Math.sqrt(a * (1 - a)) * Math.sin(2 * t), l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }; const uv = p => [((Math.atan2(p[0], p[2]) / (2 * Math.PI) + 1) % 1) * w, h - (p[1] + 1) / 2 * h]; const n = 108; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2, p = pt(t), q = pt(t + .012), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), s = G.cross(p, d.map(x => x / l)); for (const e of [-1, 1]) { const a = [0, 1, 2].map(k => p[k] + d[k] / l * .012), b = [0, 1, 2].map(k => p[k] + s[k] * e * .085 - d[k] / l * .03), nb = Math.hypot(...b), A = uv(a), Bb = uv(b.map(x => x / nb)); if (Math.abs(A[0] - Bb[0]) > w / 2) continue; g.strokeStyle = '#b3201d'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(...A); g.lineTo(...Bb); g.stroke(); } } const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; ballMat = new T.MeshStandardMaterial({ map: tx, roughness: .55 }); }
    const m = new T.Mesh(simple('ball'), ballMat); m.castShadow = true; m.frustumCulled = false; return m;
  };
  /* 선수에게 장비 입히기: o={glove:'L'|'R'|0, mitt, mask, umask, chest, shin, elbow:'L'|'R', cols} */
  G.Man.prototype.equip = function (o) {
    const L = []; if (o.glove) L.push([o.mitt ? 'mt0' : 'gl0', B[o.glove + 'HA'], 0, o.glove]); if (o.mask) L.push(['mask0', B.HD, 1]); if (o.umask) L.push(['umask0', B.HD, 1]); if (o.chest) L.push(['chest0', 'skin', 2]); if (o.shin) L.push(['shinL0', B.LCA, 2], ['shinR0', B.RCA, 2]); if (o.elbow) L.push(['elb' + o.elbow + '0', B[o.elbow + 'FA'], 3]);
    if (this.mg) { this.mg.removeFromParent(); this.mg = null; } if (!L.length) return this; const g = G.gearGeo(L), m = this.gm = this.gm || G.gearMat(o.cols || ['#7a3d1a', '#15161a', '#15161a', '#15161a']); const q = this.mg = new T.SkinnedMesh(g, m); q.bindMode = 'detached'; q.skeleton = this.sk; q.boundingSphere = g.boundingSphere; q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; this.obj.add(q); this.eq = o; return this;
  };
  G.Man.prototype.giveBat = function (c, grip) { if (!this.bat) { this.bat = G.bat(c, grip); this.bat.matrixAutoUpdate = false; this.obj.add(this.bat); } return this; };
  /* 클립에 기록된 배트 자세를 그대로 쓴다 (손잡이 끝 위치 + 회전) */
  G.Man.prototype.placeBat = function (bp, bq, s = 1) { const m = this.bat; if (!m) return; m.position.set(bp[0], bp[1], bp[2]); m.quaternion.set(bq[0], bq[1], bq[2], bq[3]); m.scale.setScalar(s); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; };
})();

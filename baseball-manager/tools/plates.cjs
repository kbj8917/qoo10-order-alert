/* 3D 를 쓸 수 없는 기기와 3D 자료를 못 받은 때에 보여 줄 초상의 재료(초상판)를 게임 엔진으로 그려 m3/p-*.js 로 묶는다.
   화면에 그리는 쪽은 js/g4-plate.js 다. 얼굴(js/data-heads.js, m3/h-*.js)이나 셰이더가 바뀌면 다시 돌린다.

     node tools/plates.cjs <게임 폴더> <작업 폴더> [한 번에 쓸 초=230]

   브라우저 하나로 몸 한 벌과 얼굴마다 한 장씩 그리고, 머리색·수염·머리 모양이 그 얼굴 그림과 다른 선수의 것을 한 장씩 더 그린다(js/data-feat.js, js/data-looks.js). 시간이 다 되면 거기까지 작업 폴더에 남기고 3 을 돌려주므로 끝날 때까지(0) 되풀이해 부른다.
   바뀌지 않은 얼굴은 다시 그리지 않고, 없어진 얼굴은 빠지고, 새 얼굴은 저절로 들어간다. 다 되면 게임 폴더의 m3/p-*.js 를 새로 쓴다.
   코어가 남으면 PART=0/2 와 PART=1/2 로 둘을 나란히 돌릴 수 있다(몸은 0 이 그리고 1 은 기다린다). PARTIAL=1 이면 다 그리지 못했어도 있는 얼굴만으로 묶고, PACK=1 이면 그리지 않고 묶기만 한다(시험용)
   눈으로 확인: node tools/plates.cjs <게임 폴더> <작업 폴더> check [이름,이름/팀,…]  위에 3D, 아래에 초상판을 놓은 <작업 폴더>/check.png 와 모자·얼굴·옷 색의 차이. 차이가 크다고 나오면 초상의 밝기 곡선이 바뀐 것이니 js/g4-plate.js 의 tone() 을 맞춘다
   작업 폴더에 남는 것: body.json(몸), <얼굴 번호>.json(얼굴), v-<해시>.json(머리·수염이 다른 얼굴), 그때의 열쇠(key: 엔진과 얼굴 자료의 해시)

   몸(p-b.js): 초상 화면(KIND.b)을 아래와 옆으로 넓힌 576x864 한 장. 화소마다 '무엇(라벨)·그림 좌표(u,v)·음영'만 담아 어느 구단 옷이든 그 위에 입힌다.
   얼굴(p-0.js …): 모자와 옷을 뺀 살과 머리카락만 투명 바탕 WebP. 모자와 옷에 가린 쪽은 몇 화소만 남긴다
   머리·수염이 다른 얼굴(그다음 번호들): 얼굴 그림과 눈에 띄게 다른 것(SEE)만 구단 차례로 묶는다. 목록은 p-b.js 의 alt */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [,, root0, work0, sec0] = process.argv;
if (!root0 || !work0) { console.log('node tools/plates.cjs <게임 폴더> <작업 폴더> [초]'); process.exit(2); }
const root = path.resolve(root0), work = path.resolve(work0), CHECK = sec0 === 'check', LIMIT = (+sec0 || 230) * 1000, T0 = Date.now(), left = () => LIMIT - (Date.now() - T0), PER = 12 /* 파일 하나에 담는 얼굴 수 */, FILES = 11 /* 얼굴 파일은 이보다 많지 않게 */, SEE = +process.env.SEE || 36 /* 머리·수염이 다른 그림을 따로 둘 만큼의 차이(PL.diff) */, HUE = /^#(7a3b20|b08a4e|8a5f3c)$/i /* 붉은 머리와 금발은 모자 밑으로 조금만 보여도 눈에 띄므로 차이가 작아도 따로 둔다 */;
fs.mkdirSync(work, { recursive: true });
let chromium; for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({ chromium } = require(m)); break; } catch (e) { /* 다음 자리 */ } }
const sha = L => { const h = crypto.createHash('sha1'); for (const f of L) h.update(fs.existsSync(f) ? fs.readFileSync(f) : f); return h.digest('hex').slice(0, 16); };
/* 모두에게 영향을 주는 파일: 엔진과 이 도구 자신. 옷 도안(글자·로고)은 화면에서 그리고 자료 번호(g4-bin.js)는 그림과 상관없으므로 넣지 않는다 */
const SKIP = /^(g4-(bin|kit|kitm|word|crowd|ground|park|parkm|sky|stand|light|plate|live|calls)|g3-(warm|bench|umps|play|direct|idle|people|scene|decide))\.js$/;
const code = fs.readdirSync(root + '/js').filter(f => /^g[34]-.*\.js$/.test(f) && !SKIP.test(f)).sort().map(f => root + '/js/' + f), VER = '2' /* 이 도구가 만드는 그림이 달라지면 올린다: 모두 다시 그린다 */, HV = '4' /* 얼굴 그림만 달라지면 이것을 올린다 */, BV = '2' /* 몸판만 달라지면 */, KEY = sha([...code, VER]);

/* ---------- 화면 안에서 도는 쪽 ---------- */
const PAGE = () => {
  const FC = window.FC, T = window.THREE, G3 = FC.G3, G = FC.G4, F = FC.Face, PL = window.PL = {};
  /* 초상판의 자는 늘 상반신 화면을 432 화소 폭으로 본 것이다. 게임이 초상을 몇 화소로 그리든(KIND.b) 달라지지 않는다 */
  const BW = 432, BH = Math.round(BW * F.KIND.b.h / F.KIND.b.w);
  /* 고개를 비틀지도 웃지도 않는 번호들: shot() 이 번호로 정하는 것이 모두 가운데가 되게 */
  const IDS = []; for (let i = 0; IDS.length < 16; i++) { const h = FC.hash('판' + i + 'pf'); if (h % 100 === 50 && (h >> 8) % 100 > 60) IDS.push('판' + i); } const id = IDS[0];
  const BD = { n: 0, w: .28, u: .5, s: .8, f: 1, g: .85, m: .85 }, GEAR = { vis: .7, tilt: .5, roll: 0, lift: -.0018, crn: [.968, .003, .05, .0015, 3.4], tar: 0, wb: 0, dust: 0 } /* 모자는 모두에게 같은 한 벌: 챙의 굽이, 눌러쓴 높이, 몸통 모양이 보통인 것 */, P0 = { id, n: '', no: null, k: 'C', bt: 'R', th: 'R', t: 'LG', by: 1999 };
  /* 모자의 테도 머리마다 다르게 당기지 않고 가운데 값으로: 머리카락이 눌린 자리와 몸판의 모자가 어느 얼굴에서나 맞는다 */
  if (G.capFit) { const f = G.capFit; G.capFit = m => { const v = f(m), u = G.capU(m).uFit.value; if ((m.s.hat || 'cap') === 'cap') u.set(.0033, 0, .0057); return v; }; }
  /* 얼굴 그림에 찍힌 머리·수염·살색 그대로, 보통 몸집 */
  const look0 = G.look; PL.FAT = .35; let HEAD = null, EX = {};
  const look = () => { const L = look0(Object.assign({}, P0, { team: 'LG', role: 'fld' })), h = (FC.HEADS || []).find(x => x.id === HEAD) || { lab: {} }, b = h.lab || {}; return Object.assign(L, { head: HEAD, own: 1, hairc: 0, beardc: 0, hs: b.hs != null ? b.hs : 2, bdt: b.bd || 'n', beard: BD[b.bd || 'n'] || 0, tone: [1, 1, 1], face: null, h: 1, fat: PL.FAT, gls: 0, chain: 0, blk: 0, slv: 0, high: 0, f: b, gear: GEAR }, EX, L.hair ? { hair: Object.assign({}, L.hair, { c: 0 }) } : null); };
  let ACT = null; let KEEP = null; const A0 = G3.Actor; G3.Actor = class extends A0 { constructor(...x) { super(...x); this.root.userData.act = this; } /* 왼손 투수에게도 맞는 한 벌이 되도록 글러브 없이 맨손으로 세운다 */ dress() { super.dress(); this.man.equip({ glove: 0, spec: this.look.gls ? 1 : 0 }); this.man.sm.userData.u.uHide.value = 0; } /* 셰이더를 다시 만들지 않게 바로 앞 사람까지는 남겨 둔다 */ dispose() { const o = KEEP; KEEP = this; if (this.root.parent) this.root.parent.remove(this.root); if (o) A0.prototype.dispose.call(o); } };
  if (!F.boot()) throw new Error('WebGL 없음'); const { R, sc } = F.studio(), r0 = R.render; let HOOK = null, OUT = null;
  R.render = function (s, c) { if (HOOK && s === sc) { const f = HOOK; HOOK = null; ACT = sc.children.map(o => o.userData.act).filter(Boolean).pop(); /* 게임이 뒤에서 미리 만드는 다른 사람이 아니라 지금 무대에 선 사람 */ OUT = f((q = c) => r0.call(R, s, q), c); return; } return r0.call(this, s, c); };
  PL.shoot = async (head, hook, ex = {}, kind = 'b') => { HEAD = head; EX = ex; G.look = look; HOOK = hook; OUT = null; try { const c = await F.shot(P0, kind, 'LG', true); return OUT === null ? c : OUT; } finally { G.look = look0; HOOK = null; } };
  /* 재질의 셰이더 끝에 한 줄을 보탠다. uQ 가 0 이면 게임과 똑같이 그린다 */
  const Q = { uQ: { value: 0 } }, wrap = (m, code) => { if (!m || m.userData.wq) return; m.userData.wq = 1; const f = m.onBeforeCompile, k = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.uniforms.uQ = Q.uQ; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uQ;\nvoid main() {').replace(/\}\s*$/, code + '\n}'); }; m.customProgramCacheKey = () => k.call(m) + '판' + code; m.needsUpdate = true; };
  const gray = (g, a = 255) => { const t = new T.DataTexture(new Uint8Array([g, g, g, a]), 1, 1); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }, li = g => { g /= 255; return g <= .04045 ? g / 12.92 : ((g + .055) / 1.055) ** 2.4; };
  const url = c => c.toDataURL('image/webp', .9).split(',')[1];

  /* 서 있는 자세(몸을 돌린 각도, 어깨의 높낮이, 숨쉬는 순간)와 웃는지는 선수 번호마다 다르다. 열여섯 번호를 세워 보고 자세가 가장 흔하고 웃지 않는 하나를 고른다 */
  const spots = (a, cam) => { const B = G.B; cam.updateMatrixWorld(true); a.root.updateMatrixWorld(true); const q = (b, x, y, z) => { const v = new T.Vector3(...a.rig.pt(B[b], x, y, z)).applyMatrix4(a.root.matrixWorld).project(cam); return [(v.x + 1) / 2 * BW, (1 - v.y) / 2 * BH]; }; return [q('HD', 0, .08, .02), q('HD', 0, .20, .02), q('HD', 0, .08, .14), q('SP2', 0, 0, 0), q('SP2', 0, 0, .2), q('LUA', 0, 0, 0), q('RUA', 0, 0, 0)]; };
  PL.still = async head => {
    const L = [], ok = []; for (const i of IDS) { P0.id = i; const v = (await PL.shoot(head, (render, cam) => [...spots(ACT, cam).flat(), ((ACT.man.face && ACT.man.face[1]) || 0) * 900])); if (Array.isArray(v) && v.every(Number.isFinite)) { L.push(v); ok.push(i); } } if (!L.length) throw new Error('자세를 재지 못했다');
    const sum = L.map(a => L.reduce((s, b) => s + Math.hypot(...a.map((x, i) => x - b[i])), 0) + a[a.length - 1] * 99), k = sum.indexOf(Math.min(...sum)); return { id: ok[k], of: L.length, at: L[k].map(x => +x.toFixed(1)), yaw: L.map(a => +(a[8] - a[6]).toFixed(0)).join() };
  }; PL.use = i => { P0.id = i; };
  /* 키(look.h)와 몸집(look.fat)이 달라지면 그림에서 얼마나 커지고 넓어지는지 재어 둔다: pv 붙박이 점, zk 키 1 에 커지는 비율, kf 몸집 1 에 넓어지는 비율 */
  PL.size = async head => {
    const at = ex => PL.shoot(head, (render, cam) => spots(ACT, cam), ex), wide = ex => PL.shoot(head, (render, cam) => {
      const km = ACT.man.km, W = 288, H = 432, rt = new T.WebGLRenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }), b = new Float32Array(W * H * 4), rest = []; wrap(km, KM); ACT.man.obj.traverse(x => { if (x.isMesh && x !== ACT.man.mk) rest.push(x); }); rest.forEach(x => { x.visible = false; });
      cam.setViewOffset(BW, BH, -72, 0, 576, 864); Q.uQ.value = 1; R.setRenderTarget(rt); R.clear(); render(); R.readRenderTargetPixels(rt, 0, 0, W, H, b); R.setRenderTarget(null); Q.uQ.value = 0; cam.clearViewOffset(); rt.dispose(); let s = 0; for (let y = 215; y < 300; y++) for (let x = 0; x < W; x++) if (b[((H - 1 - y) * W + x) * 4 + 2] > .5) s++; return s;
    }, ex);
    const [A, B] = [await at({ h: 1 }), await at({ h: 1.08 })], n = A.length, m = L => [0, 1].map(k => L.reduce((s, p) => s + p[k], 0) / n), a = m(A), b = m(B); let u = 0, v = 0; A.forEach((p, i) => { for (const k of [0, 1]) { u += (p[k] - a[k]) * (B[i][k] - b[k]); v += (p[k] - a[k]) ** 2; } }); const z = u / v, near = Math.abs(z - 1) < .002, w0 = await wide({ fat: 0 }), w1 = await wide({ fat: .8 });
    /* ff: 전신 화면(KIND.f)에 선 사람의 머리에 이 그림의 머리를 겹치려면 [폭에 대한 배율, 가로 자리, 세로 자리] */
    const f = await PL.shoot(head, (render, cam) => spots(ACT, cam), {}, 'f'), kf = F.KIND.f, sy = (f[1][1] - f[0][1]) / BH / (A[1][1] - A[0][1]), sx = sy * kf.h / kf.w;
    return { ff: [sx, f[0][0] / BW - sx * A[0][0], f[0][1] / BH - sy * A[0][1]], pv: near ? A[0] : [0, 1].map(k => (b[k] - z * a[k]) / (1 - z)), zk: near ? 0 : (z - 1) / .08, kf: (w1 / w0 - 1) / .8 };
  };

  /* ---------- 몸과 모자: 화소마다 라벨과 좌표와 음영 ---------- */
  const KM = 'if (uQ > .5 && uQ < 2.5) gl_FragColor = vec4(vMapUv, gl_FrontFacing ? 1. : 2., vViewPosition.z);';
  PL.body = async o => {
    const { W, H, ox, SS, G1, G2 } = o, N = W * H, sz = await PL.size(o.head), hc = await PL.shoot(o.head, (render, cam) => { cam.updateMatrixWorld(true); return cam.clone(); }, {}, 'h');
    return PL.shoot(o.head, (render, cam) => {
      const m = ACT.man, km = m.km, sm = m.sm, gm = m.gm, ku = km.userData.u, su = sm.userData.u, gu = gm.userData.u, hair = []; m.obj.traverse(x => { if (x.isMesh && x !== m.mk && x !== m.ms && x !== m.mg) hair.push(x); });
      wrap(km, KM);
      wrap(sm, 'if (uQ > .5 && uQ < 2.5) { if (vK.x <= .01 && uQ < 1.5) discard; gl_FragColor = vec4(vMapUv, vK.x > .01 ? vRest.x < 0. ? 3. : 5. : 4., vViewPosition.z); } if (uQ > 2.5) { if (vK.x <= .01) discard; if (uQ > 3.5) gl_FragColor = vec4(diffuseColor.rgb, 1.); }');
      wrap(gm, 'if (uQ > .5 && uQ < 2.5) gl_FragColor = vec4(vU4.zw, 10. + (gAc > .5 ? vCb.r * 1000. : vPr.w), vViewPosition.z);');
      /* 바탕색 자리에 고른 회색을 넣는다: 옷 그림, 팔 그림, 장비 색 */
      const map0 = km.map, arm0 = su.tArm.value, blank = gray(0, 0), col0 = gu.uCol.value, set = g => { const t = gray(g), A = li(g), k = gray(g); k.channel = map0.channel; km.map = k; ku.tNum.value = blank; su.tArm.value = t; su.uArm.value.setRGB(1, 1, 1); gu.uCol.value = col0.map(c => new T.Vector4(A, A, A, c.w)); gu.tDec.value = blank; };
      /* 네모 얼굴 그림(KIND.h)이 이 화면에서 차지하는 자리 hb. deep 보다 먼 것은 얼굴 뒤에 그린다 */
      cam.updateMatrixWorld(true); hc.updateMatrixWorld(true); const pj = (x, y, z) => { const v = new T.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * BW, (1 - v.y) / 2 * BH]; }, hd = new T.Vector3(...ACT.rig.pt(G.B.HD, 0, .08, .02)).applyMatrix4(ACT.root.matrixWorld), hit = (x, y) => { const v = new T.Vector3(x, y, .5).unproject(hc).sub(hc.position), t = (hd.z + .05 - hc.position.z) / v.z; return pj(hc.position.x + v.x * t, hc.position.y + v.y * t, hd.z + .05); }, h0 = hit(-1, 1), h1 = hit(1, -1), deep = -hd.applyMatrix4(cam.matrixWorldInverse).z + .015, hb = [h0[0], h0[1], h1[0] - h0[0], h1[1] - h0[1]];
      /* 얼굴의 가운데 줄과 크기: 머리 모형의 원래 자리 (0,1.70) (0,1.55) (±.06,1.62) 이 놓이는 화소. 선수마다 다른 얼굴형으로 옮길 때 쓴다 */
      const bm = new T.Matrix4().fromArray(m.sk.boneMatrices, G.B.HD * 16).premultiply(m.ms.matrixWorld), fp = [[0, 1.70, .08], [0, 1.55, .08], [-.06, 1.62, .06], [.06, 1.62, .06]].map(p => { const v = new T.Vector3(...p).applyMatrix4(bm); return pj(v.x, v.y, v.z).map(x => +x.toFixed(2)); });
      const TX = 4, TY = 4, tw = W / TX, th = H / TY, w = tw * SS, h = th * SS, rt = new T.WebGLRenderTarget(w, h, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }), buf = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(w * h * 4));
      const go = (i, q) => { Q.uQ.value = q; hair.forEach(x => { x.visible = false; }); R.setRenderTarget(rt); R.clear(); render(); R.readRenderTargetPixels(rt, 0, 0, w, h, buf[i]); R.setRenderTarget(null); };
      const lab = new Uint8Array(N), U = new Float32Array(N), V = new Float32Array(N), w1 = new Uint8Array(N), lab2 = new Uint8Array(N), U2 = new Float32Array(N), V2 = new Float32Array(N), w2 = new Uint8Array(N), L = [0, 1, 2].map(() => new Float32Array(N)), tint = {}, lum = (b, k) => b[k] * .2126 + b[k + 1] * .7152 + b[k + 2] * .0722, SQ = SS * SS;
      /* 장비의 둘째 색 자리를 알아내려고 색 대신 자리 번호를 넣는다 */
      const ids = col0.map((c, i) => new T.Vector4(i / 1000, 0, 0, c.w)), sh0 = R.shadowMap.autoUpdate; /* 얼굴마다 다른 살색 보정은 팔의 빛을 잴 때 빼 둔다(얼굴 쪽 tone 에 담는다) */ const np = sm.userData.np, np0 = np && np.clone(); if (np) np.setRGB(1, 1, 1);
      for (let ty = 0; ty < TY; ty++) for (let tx = 0; tx < TX; tx++) {
        cam.setViewOffset(BW, BH, tx * tw - ox, ty * th, tw, th); gu.uCol.value = ids; go(0, 1); go(1, 2); R.shadowMap.autoUpdate = false; gu.uCol.value = col0; su.uArm.value.setRGB(1, 1, 1); go(5, 4); set(0); go(2, 3); set(G1); go(3, 3); set(G2); go(4, 3); km.map = map0; su.tArm.value = arm0;
        const [a, b, l0, l1, l2, ar] = buf;
        for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
          const C = []; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const k = ((h - 1 - (y * SS + j)) * w + x * SS + i) * 4; let d = Math.round(a[k + 2]); if (!d) continue; const u = a[k], v = a[k + 1], z = a[k + 3], hd = Math.round(b[k + 2]) === 4 ? b[k + 3] : 0, fr = hd || z > deep ? 0 : 1;
            let c = C.find(q => q.d === d && Math.abs(q.u / q.n - u) + Math.abs(q.v / q.n - v) < .012); if (!c) C.push(c = { d, u: 0, v: 0, n: 0, f: 0, z: 0, l: [0, 0, 0], c: [0, 0, 0, 0, 0, 0, 0, 0, 0] }); c.n++; c.u += u; c.v += v; c.f += fr; c.z += z; const q = d === 3 || d === 5 ? lum(ar, k) / .314 /* 팔 그림의 평균 */ : 1; [l0, l1, l2].forEach((e, n) => { c.l[n] += lum(e, k) * (n ? q : 1); for (let z = 0; z < 3; z++) c.c[n * 3 + z] += e[k + z]; }); }
          if (!C.length) continue; C.sort((p, q) => q.n - p.n); const p = (ty * th + y) * W + tx * tw + x, [c, e] = C, put = q => q.d | (q.f * 2 >= q.n ? 128 : 0), n = C.reduce((s, q) => s + q.n, 0); lab[p] = put(c); U[p] = c.u / c.n; V[p] = c.v / c.n; w1[p] = Math.round((e ? c.n : n) / SQ * 255); for (let i = 0; i < 3; i++) L[i][p] = c.l[i] / c.n; if (e) { lab2[p] = put(e); U2[p] = e.u / e.n; V2[p] = e.v / e.n; w2[p] = Math.round((n - c.n) / SQ * 255); }
          const g = c.d < 3 ? 'k' : c.d < 10 ? 'a' : 'g', t = tint[g] || (tint[g] = new Float64Array(9)); for (let i = 0; i < 9; i++) t[i] += c.c[i] / c.n;
        }
      }
      cam.clearViewOffset(); Q.uQ.value = 0; R.shadowMap.autoUpdate = sh0; rt.dispose(); if (np) np.copy(np0);
      const ti = {}; for (const k in tint) ti[k] = [0, 1, 2].map(i => { const t = tint[k].subarray(i * 3, i * 3 + 3), l = lum(t, 0) || 1; return [...t].map(x => +(x / l).toFixed(4)); });
      return { lab, U, V, w1, lab2, U2, V2, w2, L, ti, A: [li(G1), li(G2)], hb, fp, sz };
    }).then(D => encode(D, o));
  };
  /* 음영: 어두울 때의 윤기 S, 짙은 천의 빛 D1, 흰 천의 빛 D2 를 한 그림의 B·R·G 에 제곱근으로 담는다 */
  /* 옷의 안쪽 면이 윤곽을 따라 점점이 비치는 것(면의 뒤쪽이 화소 틈으로 보인다)을 가까운 겉면으로 덮는다. 목 뒤의 깃처럼 넓게 보이는 안쪽 면은 그대로 둔다 */
  const speck = (D, W, H) => {
    const { lab, lab2, U, V, w1, w2, L } = D, N = W * H, near = (p, m) => { const x = p % W, y = p / W | 0; let n = 0; for (let j = Math.max(0, y - 3); j <= Math.min(H - 1, y + 3); j++) for (let i = Math.max(0, x - 3); i <= Math.min(W - 1, x + 3); i++) if ((lab[j * W + i] & 127) === m) n++; return n; }, S = [];
    for (let p = 0; p < N; p++) { if (lab2[p] && (lab2[p] & 127) === 2 && (lab[p] & 127) === 1 && near(p, 2) < 9) { w1[p] = Math.min(255, w1[p] + w2[p]); lab2[p] = w2[p] = 0; } if ((lab[p] & 127) === 2 && near(p, 2) < 9 && near(p, 1) > 6) S.push(p); }
    for (const p of S) { const x = p % W, y = p / W | 0; let b = -1, bd = 99; for (let j = Math.max(0, y - 4); j <= Math.min(H - 1, y + 4); j++) for (let i = Math.max(0, x - 4); i <= Math.min(W - 1, x + 4); i++) { const q = j * W + i, d = (i - x) ** 2 + (j - y) ** 2; if ((lab[q] & 127) === 1 && w1[q] > 249 && d < bd) { bd = d; b = q; } } if (b < 0) continue; lab[p] = lab[b]; U[p] = U[b]; V[p] = V[b]; for (const l of L) l[p] = l[b]; if (lab2[p] && (lab2[p] & 127) === 1) { w1[p] = Math.min(255, w1[p] + w2[p]); lab2[p] = w2[p] = 0; } }
    return S.length;
  };
  const encode = (D, o) => {
    speck(D, o.W, o.H); const { W, H } = o, N = W * H, [A1, A2] = D.A, M = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]; let ms = 0, md = 0; const hs = new Uint32Array(4096), hd = new Uint32Array(4096);
    for (let i = 0; i < N; i++) if (D.lab[i]) { const s = D.L[0][i], a = Math.max(0, D.L[1][i] - s) / A1, b = Math.max(0, D.L[2][i] - s) / A2; M[0][i] = s; M[1][i] = a; M[2][i] = b; hs[Math.min(4095, s * 2048 | 0)]++; hd[Math.min(4095, Math.max(a, b) * 1024 | 0)]++; }
    const cut = (h, q) => { let n = 0; for (const x of h) n += x; let s = 0; for (let i = 0; i < 4096; i++) { s += h[i]; if (s >= n * q) return i + 1; } return 4096; }; ms = cut(hs, .999) / 2048; md = cut(hd, .9995) / 1024;
    /* 빈 곳은 둘레의 값으로 메워 압축 때 가장자리가 번지지 않게 */
    const px = new Uint8ClampedArray(N * 4), on = new Uint8Array(N), q = []; for (let i = 0; i < N; i++) if (D.lab[i]) { on[i] = 1; q.push(i); px[i * 4] = Math.sqrt(M[1][i] / md) * 255; px[i * 4 + 1] = Math.sqrt(M[2][i] / md) * 255; px[i * 4 + 2] = Math.sqrt(M[0][i] / ms) * 255; }
    for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W, y = i / W | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || on[j]) continue; on[j] = 1; for (let c = 0; c < 3; c++) px[j * 4 + c] = px[i * 4 + c]; q.push(j); } } for (let i = 0; i < N; i++) px[i * 4 + 3] = 255;
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0);
    /* 줄마다 곧은 토막으로: [길이, 라벨, u0, v0, u1, v1]. 좌표는 1/32768, 어긋남은 0.24 화소를 넘지 않게 */
    const E = 32768, B = [], b2 = x => { x = Math.max(0, Math.min(65535, Math.round(x * E) + 8192)); B.push(x & 255, x >> 8); }, tol = .24 / 846 / 1.6;
    for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
      const i = y * W + x, l = D.lab[i]; let n = 1; while (x + n < W && D.lab[i + n] === l && n < 255) n++; if (!l) { B.push(n, 0); x += n; continue; }
      /* 라벨이 같아도 도면의 조각이 바뀌면 끊는다 */ let m = 1; while (m < n && Math.abs(D.U[i + m] - D.U[i + m - 1]) + Math.abs(D.V[i + m] - D.V[i + m - 1]) < .012) m++; n = m;
      const fit = k => { if (k < 3) return true; for (let j = 1; j < k - 1; j++) { const t = j / (k - 1); if (Math.abs(D.U[i] + (D.U[i + k - 1] - D.U[i]) * t - D.U[i + j]) > tol || Math.abs(D.V[i] + (D.V[i + k - 1] - D.V[i]) * t - D.V[i + j]) > tol) return false; } return true; };
      let k = n; if (!fit(k)) { k = 2; while (k < n && fit(k + 1)) k++; } B.push(k, l); b2(D.U[i]); b2(D.V[i]); b2(D.U[i + k - 1]); b2(D.V[i + k - 1]); x += k;
    }
    /* 가장자리: [앞 화소와의 거리(255 이상이면 여러 번), 첫째 몫, 둘째 몫, 둘째 라벨, (u, v)] */
    const S = []; let last = 0; for (let i = 0; i < N; i++) if (D.lab[i] && (D.w1[i] < 250 || D.lab2[i])) { let d = i - last; last = i; while (d >= 255) { S.push(255); d -= 255; } S.push(d, D.w1[i], D.lab2[i] ? D.w2[i] : 0, D.lab2[i]); if (D.lab2[i]) for (const z of [D.U2[i], D.V2[i]]) { const x = Math.max(0, Math.min(65535, Math.round(z * E) + 8192)); S.push(x & 255, x >> 8); } }
    const b64 = a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.slice(i, i + 8192)); return btoa(s); };
    return { w: W, h: H, ox: o.ox, A: D.A, ms, md, ti: D.ti, sh: c.toDataURL('image/webp', .92).split(',')[1], seg: b64(B), edge: b64(S), GS: G.GS, fat: PL.FAT, exp: R.toneMappingExposure, pv: D.sz.pv.map(x => +x.toFixed(2)), zk: +D.sz.zk.toFixed(4), kf: +D.sz.kf.toFixed(4), ff: D.sz.ff.map(x => +x.toFixed(6)), hb: D.hb.map(x => +x.toFixed(2)), fp: D.fp };
  };

  /* ---------- 덧그림: 사슬 목걸이(m), 끈 목걸이(c), 안경(g). 회색으로 그려 두고 화면에서 색을 입힌다 ---------- */
  PL.extra = (head, k) => PL.shoot(head, (render, cam) => {
    const m = ACT.man, K = { w: BW, h: BH }, w = R.domElement.width, h = R.domElement.height, S = G.GS, on = k === 'g' ? [S.frame] : [S.chain], rest = []; m.obj.traverse(x => { if (x.isMesh && x !== m.mg) rest.push(...[].concat(x.material)); });
    wrap(m.gm, `if (uQ > 5.5 && !(${on.map(i => `abs(vPr.w - ${i}.) < .5`).join(' || ')})) discard;`); Q.uQ.value = 6; const o = rest.map(q => [q, q.colorWrite]); rest.forEach(q => { q.colorWrite = false; }); R.setScissorTest(false); R.clear(); render(); o.forEach(([q, c]) => { q.colorWrite = c; }); Q.uQ.value = 0;
    const c = document.createElement('canvas'); c.width = K.w; c.height = K.h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, w, h, 0, 0, K.w, K.h); const d = g.getImageData(0, 0, K.w, K.h).data; let x0 = K.w, x1 = 0, y0 = K.h, y1 = 0; for (let i = 0; i < K.w * K.h; i++) if (d[i * 4 + 3] > 6) { const x = i % K.w, y = i / K.w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < x0) return { none: 1 }; const q = document.createElement('canvas'); q.width = x1 - x0 + 1; q.height = y1 - y0 + 1; q.getContext('2d').drawImage(c, -x0, -y0); return { x: x0, y: y0, w: q.width, h: q.height, img: url(q) };
  }, k === 'g' ? { gls: 'c', gear: Object.assign({}, GEAR, { frm: '#8a8a8a' }) } : { chain: 1, gear: Object.assign({}, GEAR, { chain: k === 'm' ? '#c9ccd2' : '#8a8a8a' }) });

  /* ---------- 얼굴 한 장 ---------- */
  /* FR: 얼굴보다 앞에 그려질 옷과 모자의 자리(몸판의 라벨에서). 그 밑으로만 살을 이어 두고, 얼굴 뒤쪽 겹에 그려질 깃 옆은 보이는 만큼만 남긴다 */
  let FR = null; PL.cover = L => { FR = new Uint8Array(BW * BH); const bk = new Uint8Array(BW * BH); for (const [y, a, b, f] of L) if (y < BH && b > 0 && a < BW) (f ? FR : bk).fill(1, y * BW + Math.max(0, a), y * BW + Math.min(BW, b)); /* 두 겹이 맞닿은 줄에서는 이어 두지 않는다 */ for (let y = 2; y < BH - 2; y++) for (let x = 2; x < BW - 2; x++) if (bk[y * BW + x]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) FR[(y + j) * BW + x + i] = 0; };
  PL.tone = m => { const H = m.H, t = H.tone || (H.o && H.o.meta && H.o.meta.tone) || [.7, .55, .46], n = m.sm.userData.np, k = n ? [n.r, n.g, n.b] : [1, 1, 1], en = x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055; return [...t].map((x, i) => +en(Math.min(1, li(x * 255) * k[i])).toFixed(4)); };
  PL.head = (head, full, ex) => PL.shoot(head, (render, cam) => {
    const m = ACT.man, K = { w: BW, h: BH }, w = R.domElement.width, h = R.domElement.height, meshes = []; m.obj.traverse(x => { if (x.isMesh) meshes.push(x); }); const body = [m.mk, m.mg], rest = meshes.filter(x => !body.includes(x)), draw = () => { render(); const c = document.createElement('canvas'); c.width = K.w; c.height = K.h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, w, h, 0, 0, K.w, K.h); return [c, g]; };
    wrap(m.sm, 'if (uQ > 4.5 && vK.x > .01) discard;'); Q.uQ.value = 5; const mats = L => L.flatMap(x => [].concat(x.material)), hide = (L, d, f) => { const o = mats(L).map(q => [q, q.colorWrite, q.depthWrite]); for (const [q] of o) { q.colorWrite = false; if (!d) q.depthWrite = false; } const r = f(); for (const [q, c, w] of o) { q.colorWrite = c; q.depthWrite = w; } return r; };
    /* 얼굴 둘레만 그린다(소프트웨어 그래픽에서 세 배쯤 빠르다) */ const z = w / K.w, bx = [100, 90, 250, 320]; R.setScissorTest(false); R.clear(); R.setScissor(bx[0] * z, h - (bx[1] + bx[3]) * z, bx[2] * z, bx[3] * z); R.setScissorTest(true);
    /* 옷과 모자가 앞에서 가리는 곳: 얼굴의 깊이를 먼저 적어 두고 옷만 그린다(목 뒤의 깃이 목을 가린 것으로 잡히지 않게) */
    const cover = () => { const v = meshes.map(x => x.visible), a = R.autoClear, s = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; body.forEach(x => { x.visible = false; }); render(); meshes.forEach((x, i) => { x.visible = v[i] && body.includes(x); }); R.autoClear = false; const r = draw(); R.autoClear = a; R.shadowMap.autoUpdate = s; meshes.forEach((x, i) => { x.visible = v[i]; }); return r; };
    const [c, g] = hide(body, false, draw), [, g2] = hide(rest, true, cover); R.setScissorTest(false); Q.uQ.value = 0;
    /* 모자와 옷에 가린 곳은 가장자리에서 여섯 화소까지만 남긴다 */
    const N = K.w * K.h, I = g.getImageData(0, 0, K.w, K.h), d = I.data, e = g2.getImageData(0, 0, K.w, K.h).data, far = new Uint8Array(N).fill(99), q = []; for (let i = 0; i < N; i++) { if (!FR[i] && e[i * 4 + 3]) d[i * 4 + 3] *= 1 - e[i * 4 + 3] / 255; if (d[i * 4 + 3] > 8 && e[i * 4 + 3] < 128) { far[i] = 0; q.push(i); } }
    for (let k = 0; k < q.length; k++) { const i = q[k]; if (far[i] >= 7) continue; for (const j of [i - 1, i + 1, i - K.w, i + K.w]) if (j >= 0 && j < N && FR[j] && far[j] > far[i] + 1) { far[j] = far[i] + 1; q.push(j); } }
    let x0 = K.w, x1 = 0, y0 = K.h, y1 = 0; for (let i = 0; i < N; i++) { const a = d[i * 4 + 3]; if (!a) continue; const f = far[i]; if (f > 6 && (FR[i] || a < 9 || e[i * 4 + 3] > 127)) d[i * 4 + 3] = 0; else { const x = i % K.w, y = i / K.w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    x0 = Math.max(0, x0 - 2 & ~1); y0 = Math.max(0, y0 - 2 & ~1); const cw = Math.min(K.w - x0, x1 - x0 + 4 & ~1), ch = Math.min(K.h - y0, y1 - y0 + 4 & ~1), o = document.createElement('canvas'); o.width = cw; o.height = ch; o.getContext('2d').putImageData(I, -x0, -y0);
    return { x: x0, y: y0, w: cw, h: ch, tone: PL.tone(m), img: url(o), full: full ? c.toDataURL('image/png').split(',')[1] : 0 };
  }, ex);
  /* 두 얼굴 그림의 다른 정도: 아홉 화소씩 뭉뚱그린 색이 알아볼 만큼(10) 넘게 다른 것을 넓이로 더한 값. 온통 다른 화소 하나가 1 이다. 머리카락 끝이 몇 화소 다른 것은 뭉개져 거의 세지 않는다 */
  PL.diff = async (a, b) => {
    const S = 9, W = BW / S | 0, H = BH / S | 0, px = async o => { const i = new Image(); i.src = 'data:image/webp;base64,' + o.img; await i.decode(); const c = document.createElement('canvas'); c.width = BW; c.height = BH; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#8a8f94'; g.fillRect(0, 0, BW, BH); g.drawImage(i, o.x, o.y); const d = g.getImageData(0, 0, BW, BH).data, m = new Float32Array(W * H * 3); for (let y = 0; y < H * S; y++) for (let x = 0; x < W * S; x++) for (let k = 0; k < 3; k++) m[((y / S | 0) * W + (x / S | 0)) * 3 + k] += d[(y * BW + x) * 4 + k] / (S * S); return m; }, [A, B] = [await px(a), await px(b)];
    let s = 0; for (let i = 0; i < A.length; i += 3) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d > 10) s += (d - 10) / 245 * S * S; } return +s.toFixed(1);
  };
};
/* 머리색·수염·머리 모양이 저마다 정해진 선수들의 겉모습 목록. 구단 차례(KBO 먼저)로 */
const LOOKS = () => {
  const FC = window.FC, G = FC.G4, sig = FC.Face.plate.sig, m = new Map(), T = [...FC.TID, ...FC.MID], at = p => (T.indexOf(p.t) + 99) % 99;
  for (const p of FC.Pic.pool().slice().sort((a, b) => at(a) - at(b))) { const L = G.look(Object.assign({}, p, { team: p.t, role: 'fld' })), b = G.LAB[L.head]; if (!b) continue; const own = { own: 1, hairc: 0, beardc: 0, bdt: b.bd || 'n', beard: { n: 0, w: .28, u: .5, s: .8, f: 1, g: .85, m: .85 }[b.bd || 'n'], hs: b.hs != null ? b.hs : 2 }, k = sig(L); if (k === sig(own)) continue; const id = L.head + ':' + k, o = m.get(id); if (o) o.n++; else m.set(id, { id, head: L.head, n: 1, who: `${p.n}/${p.t}`, ex: { own: L.own ? 1 : 0, hairc: L.hairc || 0, beardc: L.beardc || 0, bdt: L.bdt, beard: L.beard || 0, hs: L.hs } }); }
  return [...m.values()];
};

/* ---------- 확인: 같은 선수를 3D 와 초상판으로 그려 견준다 ---------- */
const LOOK = async ([nm, k]) => {
  const FC = window.FC, F = FC.Face, S = FC.UI.prev(), [n, t] = nm.split('/'), p = Object.values(S.pl).find(q => q.n === n && FC.TEAMS[q.t] && (!t || q.t === t)); if (!p) return null;
  const a = await F.shot(p, k, p.t, true, ''), b = await F.plate.draw(p, k, p.t, true), K = F.KIND[k], [[x0, y0], [, y1]] = F.plate.meta().fp, z = K.w / 432, mid = (c, x, y, w, h) => { const d = c.getContext('2d').getImageData(Math.round(x * z), Math.round(y * z), Math.round(w * z), Math.round(h * z)).data, L = [[], [], []]; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 250) for (let n = 0; n < 3; n++) L[n].push(d[i + n]); return L.map(v => v.sort((p, q) => p - q)[v.length >> 1]); };
  const m = (y1 - y0) / .15, Z = { 모자: [x0 - .068 * m, y0 - .10 * m, .02 * m, .04 * m], 얼굴: [x0 - .05 * m, y0 + .05 * m, .10 * m, .035 * m], 옷: [x0 - .20 * m, y0 + .27 * m, .05 * m, .05 * m] }, D = {}; if (k === 'b') for (const q in Z) { const u = mid(a, ...Z[q]), v = mid(b, ...Z[q]); D[q] = [u, v, Math.max(...u.map((x, i) => Math.abs(x - v[i])))]; }
  return { nm, t: p.t, c: FC.TEAMS[p.t].c, a: a.toDataURL('image/png'), b: b.toDataURL('image/png'), D };
};

/* ---------- 밖에서 도는 쪽 ---------- */
const BODY = { W: 576, H: 864, ox: 72, SS: 4, G1: 110, G2: 238 };
(async () => {
  const src = fs.readFileSync(root + '/js/data-heads.js', 'utf8'), box = {}; new Function('window', 'globalThis', src)(box, box); const HEADS = (box.FC && box.FC.HEADS || []).map(h => h.id).filter(h => fs.existsSync(`${root}/m3/h-${h}.js`)); if (!HEADS.length) throw new Error('얼굴 목록이 비었다');
  const rd = f => { try { return JSON.parse(fs.readFileSync(`${work}/${f}.json`, 'utf8')); } catch (e) { return null; } }, wr = (f, o) => fs.writeFileSync(`${work}/${f}.json`, JSON.stringify(o)), hkey = h => KEY + HV + sha([`${root}/m3/h-${h}.js`]) + sha([JSON.stringify((box.FC.HEADS.find(x => x.id === h) || {}).lab || 0)]);
  if (CHECK) {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(0); p.on('pageerror', e => console.log('ERR', e.message)); await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + root + '/index.html', { waitUntil: 'load' }); await p.waitForTimeout(300); await p.evaluate(() => { document.body.innerHTML = ''; }); /* 처음 화면이 저 혼자 그리는 3D 를 멈춘다 */
    const O = []; for (const nm of (process.argv[5] || '김도영,류현진,양의지,구자욱,오스틴,저지,오타니,곽빈').split(',')) { const o = await p.evaluate(LOOK, [nm, 'b']); if (!o) { console.log('없는 선수', nm); continue; } O.push(o); console.log(nm, o.t, Object.entries(o.D).map(([k, [u, v, d]]) => `${k} ${u.join()} / ${v.join()}${d > 14 ? ' 차이 ' + d + ' !!' : ''}`).join('  ')); }
    await p.evaluate(O => { document.body.innerHTML = `<div id="gg" style="padding:8px;background:#e9ebe6;width:max-content">${['a', 'b'].map(k => `<div style="display:flex;gap:6px;margin-bottom:4px">${O.map(o => `<img src="${o[k]}" style="width:150px;height:188px;border-radius:9px;background:radial-gradient(95% 80% at 50% 36%,#fbfcfc 0,color-mix(in srgb,${o.c} 5%,#e3e7ea) 52%,color-mix(in srgb,${o.c} 14%,#aab4bc) 100%)">`).join('')}</div>`).join('')}</div>`; }, O);
    await p.waitForTimeout(300); await (await p.$('#gg')).screenshot({ path: work + '/check.png' }); await b.close(); console.log(work + '/check.png'); return;
  }
  const [pi, pn] = (process.env.PART || '0/1').split('/').map(Number), fresh = h => { const o = rd(h); return o && o.key === hkey(h); }, first = (process.env.FIRST || '').split(',').filter(Boolean), todo = HEADS.filter((h, i) => i % pn === pi && !fresh(h)).sort((a, b) => first.includes(b) - first.includes(a)); let b0 = rd('body'); for (let i = 0; pi && (!b0 || b0.key !== KEY + BV) && i < 150; i++) { await new Promise(r => setTimeout(r, 1000)); b0 = rd('body'); } const nb = !b0 || b0.key !== KEY + BV;
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 })).newPage(); p.setDefaultTimeout(0);
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) console.log('콘솔', m.text().slice(0, 600)); });
  await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + root + '/index.html', { waitUntil: 'load' }); await p.waitForTimeout(300); await p.evaluate(() => { document.body.innerHTML = ''; });
  const looks = (await p.evaluate(LOOKS)).filter(v => HEADS.includes(v.head)).map(v => Object.assign(v, { f: 'v-' + sha([v.id]) })), vkey = v => hkey(v.head) + sha([JSON.stringify(v.ex)]), vfresh = v => { const o = rd(v.f); return o && o.key === vkey(v); }, more = looks.filter((v, i) => i % pn === pi && !vfresh(v));
  console.log(`얼굴 ${HEADS.length} 가운데 새로 그릴 것 ${todo.length}, 머리·수염이 다른 것 ${looks.length} 가운데 ${more.length}, 몸 ${nb ? '새로' : '그대로'}`); await p.evaluate(PAGE);
  if ((nb || todo.length || more.length) && !process.env.PACK) {
    let pid = b0 && b0.pid; if (nb) { const t = Date.now(), st = await p.evaluate(h => window.PL.still(h), HEADS[0]); pid = st.id; console.log('자세', JSON.stringify(st)); await p.evaluate(i => window.PL.use(i), pid); const o = await p.evaluate(o => window.PL.body(o), Object.assign({ head: HEADS[0] }, BODY)); o.key = KEY + BV; o.pid = pid; o.ex = {}; for (const k of 'mcg') { const e = await p.evaluate(([h, k]) => window.PL.extra(h, k), [HEADS[0], k]); if (e.img) o.ex[k] = e; } wr('body', o); console.log('덧그림', Object.entries(o.ex).map(([k, e]) => k + ' ' + [e.x, e.y, e.w, e.h, e.img.length].join()).join('  ')); console.log(`몸 ${((Date.now() - t) / 1000).toFixed(0)}초  음영 ${o.sh.length >> 10}KB  좌표 ${o.seg.length >> 10}KB  가장자리 ${o.edge.length >> 10}KB  ${JSON.stringify([o.ms, o.md, o.ti, o.pv, o.zk, o.kf, o.ff, o.hb, o.fp, o.exp])}`); }
    const fr = [], bd = rd('body'), sg = Buffer.from(bd.seg, 'base64'); for (let k = 0, i = 0; k < sg.length;) { const n = sg[k], l = sg[k + 1]; k += l ? 10 : 2; if (l) fr.push([i / bd.w | 0, i % bd.w - bd.ox, i % bd.w - bd.ox + n, l >> 7]); i += n; } await p.evaluate(L => window.PL.cover(L), fr);
    await p.evaluate(i => window.PL.use(i), pid); let n = 0, t = Date.now(); for (const h of todo) { if (left() < 12000) break; const o = await p.evaluate(h => window.PL.head(h), h); o.key = hkey(h); wr(h, o); n++; } if (n) console.log(`얼굴 ${n}장, 한 장에 ${((Date.now() - t) / n / 1000).toFixed(1)}초`);
    n = 0; t = Date.now(); for (const v of more) { if (left() < 12000) break; const o = await p.evaluate(v => window.PL.head(v.head, 0, v.ex), v); o.key = vkey(v); o.id = v.id; o.who = v.who; wr(v.f, o); n++; } if (n) console.log(`머리·수염이 다른 얼굴 ${n}장, 한 장에 ${((Date.now() - t) / n / 1000).toFixed(1)}초`); }
  const rest = HEADS.filter(h => !fresh(h)), late = looks.filter(v => !vfresh(v)); if (rest.length || late.length) { console.log(`남은 얼굴 ${rest.length}장, 머리·수염이 다른 것 ${late.length}장: 다시 부르면 이어서 그린다`); if (!process.env.PARTIAL) { await b.close(); process.exit(3); } }
  /* 얼굴 그림과 얼마나 다른지 재어 눈에 띄는 것만 고른다 */
  const alts = []; for (const v of looks) { const o = rd(v.f), a = rd(v.head); if (!o || !a || late.includes(v) || rest.includes(v.head)) continue; const dk = sha(['2', a.img, o.img]); if (o.dk !== dk) { o.dk = dk; o.d = await p.evaluate(([a, b]) => window.PL.diff(a, b), [a, o].map(o => ({ x: o.x, y: o.y, img: o.img }))); wr(v.f, o); } v.d = o.d; if (o.d >= SEE || HUE.test(v.ex.hairc)) alts.push(v); } await b.close(); wr('looks', looks);
  /* ---- 묶기: 같은 무리(번호 앞 두 글자)끼리 한 파일에. 목록과 몸은 p-b.js 에 ---- */
  const head = '/* 3D 를 쓸 수 없을 때의 초상 재료. tools/plates.cjs 가 만든다(손으로 고치지 않는다) */\n', pack = (name, m, parts) => { let off = 0; const M = {}, L = []; for (const [k, b, t] of parts) { M[k] = [off, b.length, t]; L.push(b); off += b.length; const r = (4 - off % 4) % 4; if (r) { L.push(Buffer.alloc(r)); off += r; } } const s = head + `FC.Bin.put("${name}",${JSON.stringify(Object.assign({ m: M }, m))},"${Buffer.concat(L).toString('base64')}");\n`; fs.writeFileSync(`${root}/m3/${name}.js`, s); return s.length; };
  for (const f of fs.readdirSync(root + '/m3')) if (/^p-(b|\d+)\.js$/.test(f)) fs.unlinkSync(root + '/m3/' + f);
  const L = HEADS.filter(h => !rest.includes(h)).sort((a, b) => a < b ? -1 : 1), per = Math.max(PER, Math.ceil(L.length / FILES)), at = {}; let sum = 0, nf = 0;
  for (let i = 0; i < L.length; i += per, nf++) { const q = L.slice(i, i + per).map(h => [h, rd(h)]); q.forEach(([h]) => { at[h] = nf; }); sum += pack('p-' + nf, { heads: Object.fromEntries(q.map(([h, o]) => [h, [o.x, o.y, ...o.tone.map(x => +x.toFixed(4))]])) }, q.map(([h, o]) => [h, Buffer.from(o.img, 'base64'), 'img'])); }
  /* 머리·수염이 다른 얼굴: 한 구단의 선수들이 되도록 한 파일에 */
  const alt = {}, ap = Math.max(PER, Math.ceil(alts.length / Math.max(1, Math.ceil(alts.length / 18)))); for (let i = 0; i < alts.length; i += ap, nf++) { const q = alts.slice(i, i + ap).map(v => [v.id, rd(v.f)]); q.forEach(([k]) => { alt[k] = nf; }); sum += pack('p-' + nf, { heads: Object.fromEntries(q.map(([k, o]) => [k, [o.x, o.y, ...o.tone.map(x => +x.toFixed(4))]])) }, q.map(([k, o]) => [k, Buffer.from(o.img, 'base64'), 'img'])); }
  const o = rd('body'), m = { w: o.w, h: o.h, ox: o.ox, A: o.A, ms: o.ms, md: o.md, ti: o.ti, fat: o.fat, exp: o.exp, pv: o.pv, zk: o.zk, kf: o.kf, ff: o.ff, hb: o.hb, fp: o.fp, ex: Object.fromEntries(Object.entries(o.ex).map(([k, e]) => [k, [e.x, e.y]])), heads: at, alt }; sum += pack('p-b', m, [['sh', Buffer.from(o.sh, 'base64'), 'img'], ['seg', Buffer.from(o.seg, 'base64'), 'u8'], ['edge', Buffer.from(o.edge, 'base64'), 'u8'], ...Object.entries(o.ex).map(([k, e]) => ['x' + k, Buffer.from(e.img, 'base64'), 'img'])]); console.log(`m3/p-b.js 와 m3/p-0..${nf - 1}.js, 모두 ${(sum / 1e6).toFixed(2)}MB. 머리·수염이 다른 얼굴은 ${looks.length} 가운데 ${alts.length}`); if (rest.length || late.length) process.exit(3);
})().catch(e => { console.log(e.stack || e); process.exit(1); });

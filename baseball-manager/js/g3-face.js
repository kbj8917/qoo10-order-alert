/* 선수 초상: 작은 3D 렌더러 하나로 상반신을 그려 화면 곳곳의 그림칸(canvas.fc)에 옮긴다.
   같은 선수는 한 번만 그리고, 화면에 보이는 칸부터 한 프레임에 하나씩 채운다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3, esc = FC.esc;
  const F = FC.Face = { on: false };
  /* 그림 종류: 화면 비율과 카메라. p 카메라, t 바라보는 곳, f 화각, s 몇 배로 크게 그려서 줄일지. 휴대폰은 한 점이 화소 셋이라 카드 하나에도 440화소가 넘게 든다: 작게 그려 늘리면 눈썹과 글자가 뭉개진다 */
  const SM = G3 && G3.small && G3.small(), KIND = {
    h: { w: 200, h: 200, s: 2, p: [.06, 1.690, 2.7], t: [.002, 1.685, 0], f: 7.5 },
    b: { w: SM ? 448 : 480, h: SM ? 560 : 600, s: SM ? 1.25 : 1.8, p: [.12, 1.66, 3.8], t: [0, 1.556, 0], f: 9.6 },
    f: { w: SM ? 576 : 640, h: SM ? 864 : 960, s: SM ? 1.15 : 1.35, p: [.42, 1.28, 6.4], t: [.02, .928, 0], f: 18.6 }
  };
  const blank = { h: [44, 44], b: [96, 120], f: [240, 360] };
  /* p: 선수, k: 종류, o: {w, h, home, pose, cls}. pose 'joy' 활짝 웃음, 'bat' 전신이 방망이를 든 자세만 */
  F.html = (p, k = 'h', o = {}) => { const [w, h] = [o.w || blank[k][0], o.h || blank[k][1]], t = FC.TEAMS[o.t || p.t] || FC.TEAMS.FA; return `<canvas class="fc fc-${k} ${o.cls || ''}" data-f="${esc(String(p.id))}" data-k="${k}" ${o.t ? `data-t="${o.t}"` : ''} ${o.pose ? `data-p="${o.pose}"` : ''} ${o.away ? 'data-w="1"' : ''} width="${KIND[k].w}" height="${KIND[k].h}" style="width:${w}px;height:${h}px;--c:${t.c}" role="img" aria-label="${esc(p.n)}"></canvas>`; };
  if (!T || !G3 || !root.document) { F.init = F.redo = () => { }; return; }
  const C = new Map(), Q = []; let mem = 0; const KD = new T.Vector3(); let R = null, sc, cam, busy = false, bad = 0 /* 이때까지는 3D 대신 초상판으로 */, find = () => null; const G4 = FC.G4;
  /* 스튜디오: 앞 왼쪽 위의 큰 조명 상자, 오른쪽 반사판, 뒤 양쪽의 세로 조명, 회색 벽. b 얼굴·상반신은 구단 프로필 사진처럼 앞 왼쪽의 부드러운 주광과 옅은 보조광, f 전신은 보조광을 더 줄여 몸의 굴곡과 옷 주름이 드러나게.
     e [벽, 앞 왼쪽 큰 상자, 오른쪽 반사판, 앞 아래, 뒤 양쪽, 천장, 바닥]  k 주광 세기  p 주광 자리  r 뒤 두 빛의 세기 */
  const LI = F.LI = { b: { e: [.30, 4.9, 1.0, 1.8, 5.5, 1.3, .5], k: 1.95, p: [-2.2, 3.3, 4.1], r: [.9, 1.25] }, f: { e: [.15, 4.4, .42, .30, 5.0, 1.2, .34], k: 2.75, p: [-3.3, 3.9, 3.1], r: [.75, 1.5] } }, EV = {}; let key, rims;
  const env = n => { const S = new T.Scene(), [bg, kb, fl, lo, bk, tp, fr] = LI[n].e, box = (c, k, p, s) => { const m = new T.Mesh(new T.PlaneGeometry(...s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); S.add(m); }; S.background = new T.Color('#cfd2d6').multiplyScalar(bg);
    box('#fffaf2', kb, [-2.9, 2.5, 4.4], [3.4, 3.4]); box('#f6f8ff', fl, [3.8, .9, 3.9], [2.8, 3.8]); box('#fffdf8', lo, [.2, -2.3, 3.4], [3.6, 1.8]); box('#f2f6ff', bk, [-4.6, 1.2, -3.2], [1, 4.8]); box('#f2f6ff', bk, [4.6, 1.2, -3.2], [1, 4.8]); box('#ffffff', tp, [0, 6, 0], [6, 6]); box('#c9c4bd', fr, [0, -4, 1.5], [9, 9]);
    const pm = new T.PMREMGenerator(R), tm = R.toneMapping; R.toneMapping = T.NoToneMapping; const e = pm.fromScene(S, .02).texture; R.toneMapping = tm; pm.dispose(); S.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return e; };
  const light = n => { const L = LI[n]; sc.environment = EV[n] || (EV[n] = env(n)); key.intensity = L.k; key.position.set(...L.p); KD.set(L.p[0], L.p[1] - 1.1, L.p[2]).normalize(); rims.forEach((l, i) => l.intensity = L.r[i]); sc.userData.re = n === 'f' ? .42 : .5; sc.userData.brim = n === 'f' ? .4 : 1; /* 전신은 주광이 높아 챙 그늘이 이미 짙다 */ };
  const boot = () => {
    if (R || bad > Date.now()) return !!R; try { if (!G3.ok()) throw 0; const cv = document.createElement('canvas'); R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = G4 && G4.Post ? T.CustomToneMapping : T.ACESFilmicToneMapping; R.toneMappingExposure = .86; R.setPixelRatio(1); R.setClearColor(0, 0); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!R || R.domElement !== cv) return; /* 이미 새것으로 바꾼 뒤에 온 옛 화면의 알림 */ R = null; for (const k in EV) delete EV[k]; /* 다음 초상 때 새로 만든다 */ }); } catch (e) { bad = G3.ok() ? Date.now() + 3e4 : Infinity; R = null; return false; }
    sc = new T.Scene(); Object.assign(sc.userData, { soft: .5, skq: 2, dsp: 1, re: .5 }); /* 초상은 늘 가까운 거리의 살결과 선명함으로 그린다(진행 중인 경기 화면의 설정을 따라가지 않게) */
    key = new T.DirectionalLight('#FFF8EE', 1.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = c.bottom = -1.2; c.right = c.top = 1.2; c.near = 1; c.far = 12; key.shadow.bias = -.0016; key.shadow.normalBias = .022; key.shadow.radius = 13; key.target.position.set(0, 1.1, 0); sc.add(key, key.target);
    rims = [-1, 1].map(x => { const rim = new T.DirectionalLight('#EFF4FF', 1); rim.position.set(x * 3.4, 2.7, -3); sc.add(rim); return rim; }); light('b'); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; cam = new T.PerspectiveCamera(20, 1, .1, 40); return true;
  };
  const role = p => p.k === 'P' ? 'pit' : 'bat', PO = { pit: 'cardPit', bat: 'cardBat' };
  /* 전신 자세: 구단 프로필 촬영처럼 저마다 다르게 선다(누가 어느 자세인지는 선수마다 정해져 있다). n 자세, y 몸을 돌리는 각도(오른손잡이 기준), cap 헬멧과 방망이 없이 모자만, ball 맨손에 공 */
  let PZ = null; const poses = () => PZ || (PZ = (S => { const P = G3.poseOf, on = (p, o) => { p.on = o; return p; }; return {
    bat: [{ n: P(S.cardBat, { hl: [.10, -.47, .09], el: [.7, 0, -1] }), y: -.24 }, { n: on(P(S.boShoulder, { bg: [-.235, 1.19, .30], bd: [-.32, .88, -.30] }), { G: 'hipL' }), y: -.30 }, { n: S.boHang, y: -.42 }, { n: S.cardArm, y: -.12, cap: 1 }],
    pit: [{ n: S.cardPit, y: -.26 }, { n: S.hipsG, y: .20 }, { n: S.cardArm, y: -.12, cap: 1 }, { n: P(S.stand, { hip: [-.03, .950, 0], pel: [.01, -.10, -.045], spn: [.02, -.06, .05], fl: [.18, .092, .06, .40, 0], fr: [-.12, .092, -.01, -.22, 0], hl: [.07, -.48, .09], ar: [-.21, 1.27, .33], aw: [0, 1], el: [.7, 0, -1], er: [-.6, -1, -.15], or: [.10, .97, -.10, .20, .12, .97, 1] }), y: .16, ball: 1 }] }; })(G3.POSES));
  /* 몸이 어느 쪽으로 돌아 있든 얼굴은 렌즈를 본다. 초상의 눈은 정면 사진이라 고개가 곧 눈길이다. 목은 가슴과 머리의 중간을 따른다. o 사람마다의 버릇 [돌림, 숙임, 기울임] */
  const aim = (a, kd, o) => {
    const s0 = a.sty, B = G4.B, Q = G4.Q, eye = 1.69 * (kd === KIND.f ? a.sc : 1) /* 상반신은 카메라가 키를 따라간다 */, q = new T.Quaternion().setFromEuler(new T.Euler(Math.atan2(eye - kd.p[1], kd.p[2]) + o[1], Math.atan2(kd.p[0], kd.p[2]) + o[0] - a.root.rotation.y, o[2], 'YXZ')).toArray();
    a.sty = function (P, m) { s0.call(this, P, m); Q.sl(P.q, B.NK * 4, P.q, B.SP2 * 4, q, 0, .45); for (let i = 0; i < 4; i++) P.q[B.HD * 4 + i] = q[i]; };
  };
  /* 살색: 초상만 누르스름하면 중계 화면의 같은 사람과 딴사람이 된다. 실제 중계 얼굴의 볼(빨강/초록 1.37)보다 붉은 기가 모자라는 만큼만, 밝기는 그대로 두고 보탠다 */
  const li = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4, blush = m => {
    const D = m.sm && m.sm.userData, np = D && D.np, t = m.H.o && m.H.o.meta && m.H.o.meta.pt; if (!np || !t) return; const v = [np.r * li(t[0]), np.g * li(t[1]), np.b * li(t[2])], l = v[0] * .3 + v[1] * .6 + v[2] * .1, s = D.sat || 1, k = FC.clamp((1.39 - ((l + (v[0] - l) * s) / (l + (v[1] - l) * s)) ** .435) / .07, 0, 1); np.r *= 1 + .07 * k; np.g *= 1 - .043 * k; np.b *= 1 + .02 * k;
  };
  /* 오려 낸 가장자리: 옷의 안쪽 면이 윤곽을 따라 점점이 비쳐 가위로 오린 티가 난다. 흰 천은 세 화소 안쪽보다 어두운 점을, 다른 색은 훨씬 어두운 점만 안쪽 색으로 덮는다. 둘레에 어두운 화소가 이어져 있으면 어깨선 같은 옷의 무늬이므로 그대로 둔다. 전신은 무늬가 가늘고 방망이가 있어 흰 천만, 더 넓게 살펴서 */
  const tidy = (g, w, h, full) => {
    const I = g.getImageData(0, 0, w, h), d = I.data, L = [], n4 = w * 4, lum = i => d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1, dark = (i, r, m) => { let n = 0; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const k = i + y * n4 + x * 4; if (d[k + 3] > 120 && lum(k) < m) n++; } return n; };
    for (let y = 6; y < h - 6; y++) for (let x = 6, i = (y * w + 6) * 4; x < w - 6; x++, i += 4) {
      if (!d[i + 3]) continue; const gx = d[i + 11] - d[i - 5], gy = d[i + 2 * n4 + 3] - d[i - 2 * n4 + 3]; if (!gx && !gy) continue; const r = 3 / Math.hypot(gx, gy), j = i + Math.round(gx * r) * 4 + Math.round(gy * r) * n4; if (d[j + 3] < 251) continue;
      const a = lum(i), b = lum(j), lo = Math.min(d[j], d[j + 1], d[j + 2]), wh = lo > 120 && Math.max(d[j], d[j + 1], d[j + 2]) - lo < 46; if (wh ? a > b * .95 || Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2])) < 13 : full || a > b * .6) continue; const m = b * .6; if ((!dark(i, 1, m) || dark(i, 3, m) < 4) && !(full && dark(i, 6, m) > 7)) L.push(i, d[j], d[j + 1], d[j + 2]);
    }
    for (let k = 0; k < L.length; k += 4) { const i = L[k]; d[i] = L[k + 1]; d[i + 1] = L[k + 2]; d[i + 2] = L[k + 3]; } if (L.length) g.putImageData(I, 0, 0);
  };
  /* 초상에 쓴 얼굴 그림은 최근 것만 그래픽 메모리에 남긴다 */
  const LR = [], used = H => { if (!H || !H.c) return; const i = LR.indexOf(H); if (i >= 0) LR.splice(i, 1); LR.push(H); { const o = LR[LR.length - 4]; if (o && o.hi && G4.headHi) G4.headHi(o, 0); } /* 큰 그림은 방금 쓴 셋만 */ while (LR.length > (SM ? 6 : 12)) { const o = LR.shift(); if (o.hi && G4.headHi) G4.headHi(o, 0); G4.headFree ? G4.headFree(o) : o.c.dispose(); if (G4.headDrop) G4.headDrop(o); } };
  /* 신발이 바닥에 닿은 그늘: 발 뼈가 놓인 자리를 그림 위로 옮겨, 그린 사람의 뒤쪽에 부드러운 타원으로 칠한다 */
  const floor = (g, a, kd) => {
    const B = G4.B, v = new T.Vector3(), M = a.root.matrixWorld, at = i => { const q = a.rig.at(i); return v.set(q[0], q[1], q[2]).applyMatrix4(M).clone(); }, pr = (x, z) => { v.set(x, 0, z).project(cam); return [(v.x + 1) / 2 * kd.w, (1 - v.y) / 2 * kd.h]; };
    const el = (x, z, ux, uz, r, w, al, h = 0) => { const c = pr(x, z), u = pr(x + ux * r, z + uz * r), n = pr(x - uz * w, z + ux * w); g.setTransform(u[0] - c[0], u[1] - c[1], n[0] - c[0], n[1] - c[1], c[0], c[1]); const q = g.createRadialGradient(0, 0, h, 0, 0, 1); for (const [t, k] of [[0, 1], [.25, .82], [.5, .46], [.75, .15], [1, 0]]) q.addColorStop(t, `rgba(14,15,20,${(al * k).toFixed(3)})`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); };
    g.save(); g.globalCompositeOperation = 'destination-over'; const F2 = [[B.LFO, B.LTO], [B.RFO, B.RTO]].map(([f, t]) => { const p = at(f), q = at(t), d = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [p.x + (q.x - p.x) * .55, p.z + (q.z - p.z) * .55, (q.x - p.x) / d, (q.z - p.z) / d, Math.max(0, Math.min(p.y - .09, q.y - .03))]; });
    for (const [x, z, ux, uz, y] of F2) { const k = Math.max(0, 1 - y * 5); el(x + .004, z, ux, uz, .165, .062, .74 * k, .35); el(x + .02, z - .01, ux, uz, .235, .125, .42 * k); }
    const [A, C2] = F2; el((A[0] + C2[0]) / 2 + .14, (A[1] + C2[1]) / 2 - .10, .96, -.28, .62, .30, .30); g.restore();
  };
  const shot = async (p, k, team, home, pose) => {
    const kd = KIND[k], S = G3.POSES, full = k === 'f', r = full || pose ? role(p) : 'fld', q = Object.assign({}, p, { team, role: r }), lk0 = G4.look(q), look = lk0.gls === 's' || lk0.blk && !full ? Object.assign({}, lk0, { gls: lk0.gls === 's' ? 0 : lk0.gls, blk: full ? lk0.blk : 0 }) : lk0; /* 초상에서는 색안경을 벗고(얼굴이 가려진다) 눈 밑 검은 칠도 지운다(구단 프로필 사진처럼) */ await G4.boot([look.head]);
    const H = i => FC.hash(i + 'pf' + p.id) % 997 / 996, Z = full && poses()[r].filter(q => pose !== 'bat' || !q.cap) /* 'bat' 타석에 나서는 화면: 방망이를 든 자세만 */, z = full ? Z[H(9) * .999 * Z.length | 0] : pose ? { n: S[PO[r]], y: -.09 } : 0, cap = z && z.cap; /* H: 선수마다 정해진 우연 0~1 */
    const a = new G3.Actor({ id: p.id, n: p.n, no: p.no, team, home, role: cap ? 'bat' : r, bt: p.bt === 'L' ? 'L' : 'R', th: p.th || 'R', look }, cap ? { cap: 1, nobat: 1 } : {}); await a.up; used(a.man.H); blush(a.man);
    if (k !== 'h' && G4.headHi) await G4.headHi(a.man.H, 1); /* 크게 보이는 초상에는 큰 얼굴 그림 */
    if (!R && !boot()) throw new Error('초상'); const w = Math.round(kd.w * kd.s), h = Math.round(kd.h * kd.s); if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
    /* 몸은 왼쪽이나 오른쪽으로 6~17도 돌아 서고 어깨 높이도 조금 다르다. 국내 선수는 다섯에 둘, 외국 선수는 둘에 하나가 옅게 웃는다 */
    let bl = null; try { const ry = z ? z.y + (H(2) - .5) * .28 : (H(1) < .5 ? -1 : 1) * (.10 + .20 * H(2)), kb = FC.TID && FC.TID.includes(team), sm = pose === 'joy' ? .9 : !full && H(3) < (kb ? .42 : .52) ? (kb ? .14 + .20 * H(4) : .22 + .25 * H(4)) : 0; sc.add(a.root); if (!full) { a.hs = 1; a.vk = [0, 2, 3][H(9) * 2.999 | 0]; /* 글러브가 그림 안으로 올라오지 않는 자세만 */ if (!z) a.mod = c => { c[G3.CH.spn[0] + 2] += (H(8) - .5) * .07; }; } a.at(0, 0, z && a.mir ? -ry : ry); a.first = true; if (sm) { a.fc[1] = sm; a.man.face[1] = sm; }
    aim(a, kd, [(H(5) - .5) * .07, .07 * H(6) - .03, (H(7) - .5) * .11]); a.pose(z ? z.n : S.stand, 0, { br: 0 }); a.t = .4; if (z && z.ball) a.ball = 1; a.tick(.0001);
    a.root.updateMatrixWorld(true); const B = G4.B, W = q => new T.Vector3(...q).applyMatrix4(a.root.matrixWorld), hd = W(a.rig.pt(B.HD, 0, .08, .02)), L = a.sc; if (a.ball) { bl = G4.ball(); a.hand(a.thr, bl.position); bl.scale.setScalar(L); sc.add(bl); }
    /* 얼굴이 그림 한가운데에 오게 카메라를 옮긴다. 전신은 발을 늘 같은 자리에 두고(작은 선수는 작게 선다) 키가 큰 선수만 조금 넓게 잡는다 */
    if (full) { const X = ['HD', 'PEL', 'LHA', 'RHA', 'LFA', 'RFA', 'LTO', 'RTO'].map(i => W(a.rig.at(B[i])).x), x = (Math.min(...X) + Math.max(...X) + X[0] + X[1]) / 4, u = Math.max(0, L - 1) * .8; cam.fov = kd.f * (1 + u); cam.position.set(x + kd.p[0], kd.p[1], kd.p[2]); cam.lookAt(x + kd.t[0], kd.t[1] + u * .98, 0); }
    else { const u = 1 + (L - 1) * .7, y = v => hd.y + (v - G4.R[B.HD * 3 + 1] - .08) * u; cam.fov = kd.f; cam.position.set(hd.x + kd.p[0] * u, y(kd.p[1]), kd.p[2] * u); cam.lookAt(hd.x + kd.t[0] * u, y(kd.t[1]), 0); }
    cam.aspect = kd.w / kd.h; cam.updateProjectionMatrix(); light(full ? 'f' : 'b'); G4.sunDir.copy(KD); R.render(sc, cam);
    const c = document.createElement('canvas'); c.width = kd.w; c.height = kd.h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, w, h, 0, 0, kd.w, kd.h); tidy(g, kd.w, kd.h, full); if (full) floor(g, a, kd); return c; } finally { /* 중간에 실패해도 이 사람이 다음 초상에 남아 서 있지 않게 */ if (bl) sc.remove(bl); a.dispose(); }
  };
  const keyOf = c => [c.dataset.f, c.dataset.k, c.dataset.t || '', c.dataset.w || '', c.dataset.p || '', bad === Infinity && c.classList.contains('vsx-f') ? 1 : '' /* 초상판은 칸에 따라 크기가 다르다 */].join('|');
  /* 그림칸은 화면에 보이는 크기의 1.25배에서 2.5배 사이로 둔다(한 배에 가까우면 다시 맞추느라 흐려진다). 큰 그림을 브라우저가 한 번에 몇 분의 일로 줄이면 눈의 반짝임만 흰 점으로 남으므로, 반씩 줄여 가며 고르게 섞는다(간직하는 그림은 큰 그대로) */
  const shown = c => { const K = KIND[c.dataset.k]; return K ? Math.max(c.clientWidth / K.w, c.clientHeight / K.h) * (root.devicePixelRatio || 1) : 1; };
  /* 목록의 작은 얼굴: 줄이며 뭉개진 눈·눈썹·입가를 조금 또렷하게 */
  const crisp = c => { const w = c.width, h = c.height, g = c.getContext('2d'), I = g.getImageData(0, 0, w, h), d = I.data, o = d.slice(), n = w * 4; for (let y = 1; y < h - 1; y++) for (let i = (y * w + 1) * 4, e = i + n - 8; i < e; i += 4) if (o[i + 3] > 250) for (let k = 0; k < 3; k++) d[i + k] = o[i + k] * 1.32 - (o[i + k - 4] + o[i + k + 4] + o[i + k - n] + o[i + k + n]) * .08; g.putImageData(I, 0, 0); };
  const put = (c, im, k = shown(c)) => {
    const K = KIND[c.dataset.k] || im; let n = 1, s = im; if (k > 0) while (n < 8 && k * n * 2 <= .8) { n *= 2; const h = document.createElement('canvas'); h.width = Math.round(K.w / n); h.height = Math.round(K.h / n); h.getContext('2d').drawImage(s, 0, 0, h.width, h.height); s = h; }
    c.width = Math.round(K.w / n); c.height = Math.round(K.h / n); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); if (n > 1 && !im._p && c.dataset.k === 'h') crisp(c); c.classList.toggle('pic', !!im._p); c.classList.add('ok');
  };
  /* 그림칸을 더 만들 수 없을 만큼 메모리가 모자란 기기에서도 나머지 초상은 이어서 그린다 */
  const set = (c, im, k) => { try { put(c, im, k); } catch (e) { later(c); } };
  /* 이미 그려 둔 그림이 여럿이면 크기를 한꺼번에 읽은 뒤에 옮긴다(하나씩 읽고 바꾸면 칸마다 화면 배치를 다시 계산한다) */
  let WT = null; const putAll = (c, im) => { if (!WT) { WT = []; queueMicrotask(() => { const L = WT, K = L.map(q => shown(q[0])); WT = null; L.forEach((q, i) => set(q[0], q[1], K[i])); }); } WT.push([c, im]); };
  /* 3D 를 쓸 수 없는 기기에는 늘, 3D 초상이 보이는 칸에 2초 안에 나오지 않으면 그동안만 미리 그려 둔 초상판(js/g4-plate.js)을 보여 준다. 판도 못 받으면 빈 칸으로 두고 3, 6, 12, 20초 뒤에 다시 해 본다. 만화 그림은 어디에도 쓰지 않는다 */
  const args = (c, p) => [p, c.dataset.k, c.dataset.t || (p.t && FC.TEAMS[p.t] ? p.t : 'FA'), !c.dataset.w, c.dataset.p], empty = c => c.isConnected && (c._tmp || !c.classList.contains('ok')), photo = (c, p) => FC.Pic && FC.Pic.has(p);
  const plate = c => { const p = find(c.dataset.f); return F.plate && p ? F.plate.draw(...args(c, p).slice(0, 4), c) : Promise.reject(new Error('초상판')); };
  const soon = c => { if (c._s) return; c._s = setTimeout(() => { c._s = 0; const p = find(c.dataset.f); if (!c.isConnected || c.classList.contains('ok') || !p || photo(c, p)) return; plate(c).then(im => { if (c.isConnected && !c.classList.contains('ok') && !photo(c, p)) { set(c, im); c._tmp = bad < Infinity ? 1 : 0; /* 3D 를 쓸 수 없는 기기에서는 이것이 끝 그림이다 */ } }).catch(() => 0); }, 2000); };
  /* 넣은 사진은 이 기기에 있으므로 3D 초상의 차례를 기다리지 않고 바로 그린다. 읽지 못하면 다른 초상처럼 차례를 기다린다 */
  let MQ = Promise.resolve(); const mine = c => { MQ = MQ.then(() => mine1(c)).catch(() => 0); };
  const mine1 = async c => { const p = find(c.dataset.f), im = p && await FC.Pic.draw(p, KIND[c.dataset.k], (FC.TEAMS[c.dataset.t || p.t] || {}).c).catch(() => null); if (!im) { if (empty(c)) { Q.push(c); soon(c); pump(); } return; } if (!photo(c, p)) return; /* 읽는 사이에 지웠다 */ im._p = 1; keep(keyOf(c), im); if (c.isConnected) { c._tmp = 0; set(c, im); } };
  const keep = (k, im) => { const o = C.get(k); if (o) { mem -= o.width * o.height * 4; C.delete(k); } C.set(k, im); mem += im.width * im.height * 4; while (mem > (SM ? 34e6 : 60e6) && C.size > 8) { const [k0, q] = C.entries().next().value; mem -= q.width * q.height * 4; C.delete(k0); } };
  const go = c => { const p = find(c.dataset.f); if (p && photo(c, p)) return mine(c); Q.push(c); soon(c); };
  const later = c => { c._n = (c._n || 0) + 1; setTimeout(() => { if (empty(c)) { Q.push(c); pump(); } }, [3, 6, 12, 20][Math.min(c._n, 4) - 1] * 1000); };
  const step = async () => {
    let c; while ((c = Q.shift())) if (empty(c)) break; if (!c) { busy = false; return; } const k = keyOf(c), pump = () => { busy = false; next(); }; let im = C.get(k);
    if (!im) {
      const p = find(c.dataset.f); if (!p) { c.classList.add('no'); return pump(); } const t0 = Date.now(), had = photo(c, p); let tmp = 0;
      try { if (had) { im = await FC.Pic.draw(p, KIND[c.dataset.k], (FC.TEAMS[c.dataset.t || p.t] || {}).c).catch(() => null); if (im) im._p = 1; } if (!im) { if (bad <= Date.now() && boot()) { im = await shot(...args(c, p)); if (F.plate && F.plate.idle() > 3e4) F.plate.free(); } else { tmp = bad < Infinity; if (!tmp || !c._tmp) im = await plate(c); } } }
      catch (e) { tmp = 1; /* 받는 데 오래 걸려 실패했으면 20초 동안은 나머지도 바로 초상판으로 */ if (Date.now() - t0 > 900 && bad < Infinity) bad = Date.now() + 2e4; if (!c._tmp && bad < Infinity) im = await plate(c).catch(() => null); }
      if (!!photo(c, p) !== !!had) { c._tmp = 0; if (empty(c)) go(c); return pump(); } /* 그리는 사이에 사진을 넣거나 지웠다 */
      if (tmp) { if (im && empty(c)) { set(c, im); c._tmp = 1; } later(c); return pump(); }
      keep(keyOf(c) /* 그리는 사이에 3D 를 쓸 수 없다는 것을 알았으면 이름이 바뀐다 */, im);
    }
    c._tmp = 0; set(c, im); pump();
  };
  const next = () => { if (!busy && Q.length) { busy = true; requestAnimationFrame(() => step().catch(() => { busy = false; next(); })); } }, pump = next;
  let io = null; const see = c => { const im = C.get(keyOf(c)); if (im) return putAll(c, im); io ? io.observe(c) : (go(c), pump()); };
  /* find: 선수 번호로 선수를 찾는 함수 */
  F.init = f => {
    find = f; if (F.on) return; F.on = true; if (root.IntersectionObserver) io = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } pump(); }, { rootMargin: '120px', scrollMargin: '160px' /* 창 안에서 내리는 목록에도 */ });
    new MutationObserver(L => { for (const m of L) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches('canvas.fc')) see(n); else n.querySelectorAll('canvas.fc').forEach(see); } }).observe(document.body, { childList: true, subtree: true }); document.querySelectorAll('canvas.fc').forEach(see);
  };
  /* 화면의 칸이 아니라 구장 전광판에 띄울 초상(넣은 사진이 있으면 그 사진). 자막이 이미 그린 그림이면 그대로 쓴다. 다 되면 f(그림) */
  F.board = (p, t, away, f) => { if (!F.on) return; const d = document.createElement('div'); d.hidden = true; d.innerHTML = F.html(p, 'b', { t, away }); const c = d.firstChild, im = C.get(keyOf(c)); if (im) return f(im); const m = new MutationObserver(() => { if (c.classList.contains('ok')) { m.disconnect(); d.remove(); f(C.get(keyOf(c)) || c); } else if (c.classList.contains('no')) { m.disconnect(); d.remove(); } }); m.observe(c, { attributes: true, attributeFilter: ['class'] }); document.body.append(d); go(c); pump(); };
  /* 사진을 넣거나 지웠을 때 그 선수의 그림칸을 다시 채운다 */
  F.redo = id => { for (const [k, o] of [...C]) if (id == null || k.startsWith(id + '|')) { mem -= o.width * o.height * 4; C.delete(k); } if (F.on) document.querySelectorAll('canvas.fc').forEach(c => { if (id == null ? FC.Pic && FC.Pic.has(find(c.dataset.f)) || c.classList.contains('pic') : c.dataset.f === String(id)) { c.classList.remove('ok', 'no'); c._tmp = 0; see(c); } }); };
  F.KIND = KIND; F.PZ = poses; F.clear = () => { C.clear(); mem = 0; }; F.get = k => C.get(k); F.shot = shot; F.boot = boot; F.studio = () => ({ R, sc, cam });
})(typeof window !== 'undefined' ? window : globalThis);

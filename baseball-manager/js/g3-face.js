/* 선수 초상: 작은 3D 렌더러 하나로 상반신을 그려 화면 곳곳의 그림칸(canvas.fc)에 옮긴다.
   같은 선수는 한 번만 그리고, 화면에 보이는 칸부터 한 프레임에 하나씩 채운다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3, esc = FC.esc;
  const F = FC.Face = { on: false };
  /* 그림 종류: 화면 비율과 카메라. p 카메라, t 바라보는 곳, f 화각, s 몇 배로 크게 그려서 줄일지 */
  const SM = G3 && G3.small && G3.small(), KIND = {
    h: { w: 200, h: 200, s: 2, p: [.06, 1.695, 2.7], t: [.002, 1.690, 0], f: 8.9 },
    b: { w: SM ? 336 : 432, h: SM ? 420 : 540, s: SM ? 1.5 : 2, p: [.12, 1.66, 3.8], t: [0, 1.556, 0], f: 9.6 },
    f: { w: SM ? 480 : 640, h: SM ? 720 : 960, s: 1.35, p: [.42, 1.28, 6.4], t: [.02, .95, 0], f: 18.6 }
  };
  const blank = { h: [44, 44], b: [96, 120], f: [240, 360] };
  /* p: 선수, k: 종류, o: {w, h, home, pose, cls} */
  F.html = (p, k = 'h', o = {}) => { const [w, h] = [o.w || blank[k][0], o.h || blank[k][1]], t = FC.TEAMS[o.t || p.t] || FC.TEAMS.FA; return `<canvas class="fc fc-${k} ${o.cls || ''}" data-f="${esc(String(p.id))}" data-k="${k}" ${o.t ? `data-t="${o.t}"` : ''} ${o.pose ? `data-p="${o.pose}"` : ''} ${o.away ? 'data-w="1"' : ''} width="${KIND[k].w}" height="${KIND[k].h}" style="width:${w}px;height:${h}px;--c:${t.c}" role="img" aria-label="${esc(p.n)}"></canvas>`; };
  if (!T || !G3 || !root.document) { F.init = F.redo = () => { }; return; }
  const C = new Map(), Q = []; let mem = 0; const KD = new T.Vector3(); let R = null, sc, cam, busy = false, bad = 0 /* 이때까지는 평면 그림으로 */, find = () => null; const G4 = FC.G4;
  /* 스튜디오: 앞 왼쪽 위의 큰 조명 상자, 오른쪽 반사판, 뒤 양쪽의 세로 조명, 회색 벽. b 얼굴·상반신은 구단 프로필 사진처럼 앞 왼쪽의 부드러운 주광과 옅은 보조광, f 전신은 보조광을 더 줄여 몸의 굴곡과 옷 주름이 드러나게.
     e [벽, 앞 왼쪽 큰 상자, 오른쪽 반사판, 앞 아래, 뒤 양쪽, 천장, 바닥]  k 주광 세기  p 주광 자리  r 뒤 두 빛의 세기 */
  const LI = F.LI = { b: { e: [.30, 4.9, 1.0, 1.8, 5.5, 1.3, .5], k: 1.95, p: [-2.2, 3.3, 4.1], r: [.9, 1.25] }, f: { e: [.15, 4.4, .42, .30, 5.0, 1.2, .34], k: 2.75, p: [-3.3, 3.9, 3.1], r: [.75, 1.5] } }, EV = {}; let key, rims;
  const env = n => { const S = new T.Scene(), [bg, kb, fl, lo, bk, tp, fr] = LI[n].e, box = (c, k, p, s) => { const m = new T.Mesh(new T.PlaneGeometry(...s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); S.add(m); }; S.background = new T.Color('#cfd2d6').multiplyScalar(bg);
    box('#fffaf2', kb, [-2.9, 2.5, 4.4], [3.4, 3.4]); box('#f6f8ff', fl, [3.8, .9, 3.9], [2.8, 3.8]); box('#fffdf8', lo, [.2, -2.3, 3.4], [3.6, 1.8]); box('#f2f6ff', bk, [-4.6, 1.2, -3.2], [1, 4.8]); box('#f2f6ff', bk, [4.6, 1.2, -3.2], [1, 4.8]); box('#ffffff', tp, [0, 6, 0], [6, 6]); box('#c9c4bd', fr, [0, -4, 1.5], [9, 9]);
    const pm = new T.PMREMGenerator(R), tm = R.toneMapping; R.toneMapping = T.NoToneMapping; const e = pm.fromScene(S, .02).texture; R.toneMapping = tm; pm.dispose(); S.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return e; };
  const light = n => { const L = LI[n]; sc.environment = EV[n] || (EV[n] = env(n)); key.intensity = L.k; key.position.set(...L.p); KD.set(L.p[0], L.p[1] - 1.1, L.p[2]).normalize(); rims.forEach((l, i) => l.intensity = L.r[i]); sc.userData.re = n === 'f' ? .42 : .5; sc.userData.brim = n === 'f' ? .4 : 1; /* 전신은 주광이 높아 챙 그늘이 이미 짙다 */ };
  const boot = () => {
    if (R || bad > Date.now()) return !!R; try { if (!G3.ok()) throw 0; const cv = document.createElement('canvas'); R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = G4 && G4.Post ? T.CustomToneMapping : T.ACESFilmicToneMapping; R.toneMappingExposure = .86; R.setPixelRatio(1); R.setClearColor(0, 0); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R = null; for (const k in EV) delete EV[k]; /* 다음 초상 때 새로 만든다 */ }); } catch (e) { bad = G3.ok() ? Date.now() + 3e4 : Infinity; R = null; return false; }
    sc = new T.Scene(); Object.assign(sc.userData, { soft: .5, skq: 2, dsp: 1, re: .5 }); /* 초상은 늘 가까운 거리의 살결과 선명함으로 그린다(진행 중인 경기 화면의 설정을 따라가지 않게) */
    key = new T.DirectionalLight('#FFF8EE', 1.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = c.bottom = -1.2; c.right = c.top = 1.2; c.near = 1; c.far = 12; key.shadow.bias = -.0016; key.shadow.normalBias = .022; key.shadow.radius = 13; key.target.position.set(0, 1.1, 0); sc.add(key, key.target);
    rims = [-1, 1].map(x => { const rim = new T.DirectionalLight('#EFF4FF', 1); rim.position.set(x * 3.4, 2.7, -3); sc.add(rim); return rim; }); light('b'); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; cam = new T.PerspectiveCamera(20, 1, .1, 40); return true;
  };
  const role = p => p.k === 'P' ? 'pit' : 'bat', PO = { pit: 'cardPit', bat: 'cardBat' };
  /* 초상에 쓴 얼굴 그림은 최근 것만 그래픽 메모리에 남긴다 */
  const LR = [], used = H => { if (!H || !H.c) return; const i = LR.indexOf(H); if (i >= 0) LR.splice(i, 1); LR.push(H); { const o = LR[LR.length - 4]; if (o && o.hi && G4.headHi) G4.headHi(o, 0); } /* 큰 그림은 방금 쓴 셋만 */ while (LR.length > (SM ? 6 : 12)) { const o = LR.shift(); if (o.hi && G4.headHi) G4.headHi(o, 0); G4.headFree ? G4.headFree(o) : o.c.dispose(); } };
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
    const a = new G3.Actor({ id: p.id, n: p.n, no: p.no, team, home, role: r, bt: p.bt === 'L' ? 'L' : 'R', th: p.th || 'R', look }); await a.up; used(a.man.H);
    if (k !== 'h' && G4.headHi) await G4.headHi(a.man.H, 1); /* 크게 보이는 초상에는 큰 얼굴 그림 */
    if (!R && !boot()) throw new Error('초상'); const w = Math.round(kd.w * kd.s), h = Math.round(kd.h * kd.s); if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
    const hs = FC.hash(String(p.id) + 'pf'), tw = (hs % 100 / 100 - .5) * .14, L = look.h, ry = (k === 'f' ? -.26 : -.09) + (full ? 0 : tw), top = 1.72 * L - 1.72; sc.add(a.root); if (!full) a.hs = 1; a.at(0, 0, a.mir ? -ry : ry); a.first = true; const sm = pose === 'joy' ? .9 : !full && (hs >> 8) % 100 < (FC.TID && FC.TID.includes(team) ? 24 : 52) ? .22 + (hs >> 16) % 100 / 400 : 0; if (sm) { a.fc[1] = sm; a.man.face[1] = sm; }
    a.pose(full || pose ? S[pose] || S[PO[r]] : S.stand, 0, { br: 0 }); a.lookAt(kd.p[0] * .8, -kd.p[2], kd.p[1] + top + .02, .85); a.lkC = .85; a.t = .4; a.tick(.0001);
    const dy = top * (full ? .6 : 1); cam.fov = kd.f; cam.aspect = kd.w / kd.h; cam.position.set(kd.p[0], kd.p[1] + dy, kd.p[2]); cam.lookAt(kd.t[0], kd.t[1] + dy, kd.t[2]); cam.updateProjectionMatrix(); light(full ? 'f' : 'b'); G4.sunDir.copy(KD); R.render(sc, cam);
    const c = document.createElement('canvas'); c.width = kd.w; c.height = kd.h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, w, h, 0, 0, kd.w, kd.h); if (full && a.rig && G4.B) floor(g, a, kd); a.dispose(); return c;
  };
  /* WebGL 을 쓸 수 없는 기기: 같은 생김새 값으로 간단한 평면 그림을 그린다 */
  const VIEW = { h: [1.665, .52], b: [1.455, .872], f: [.98, 2.19] };
  const flat = (p, k, team, home) => {
    const kd = KIND[k], c = document.createElement('canvas'); c.width = kd.w; c.height = kd.h; const g = c.getContext('2d'), L = G3.look(p), u = G3.uni(team, home), m = kd.h / VIEW[k][1], sk = G3.SKIN[L.skin], dk = (x, t) => G3.mix(x, '#000000', t), bat = p.k !== 'P';
    g.translate(kd.w / 2, kd.h / 2 + VIEW[k][0] * m); g.scale(m, -m); g.lineJoin = 'round';
    const poly = (f, q) => { g.fillStyle = f; g.beginPath(); q.forEach((v, i) => v.length === 2 ? g[i ? 'lineTo' : 'moveTo'](v[0], v[1]) : g.quadraticCurveTo(...v)); g.closePath(); g.fill(); }, el = (f, x, y, a, b, r = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
    for (const s of [-1, 1]) { poly(s < 0 ? u.p : dk(u.p, .06), [[s * .01, .98], [s * .20, .98], [s * .185, .30], [s * .05, .30]]); poly(u.k, [[s * .06, .32], [s * .165, .32], [s * .155, .08], [s * .065, .08]]); poly('#1B1D20', [[s * .05, .10], [s * .165, .10], [s * .21, .0], [s * .04, .0]]); }
    for (const s of [-1, 1]) { poly(dk(u.b, .08), [[s * .20, 1.44], [s * .28, 1.36, s * .285, 1.16], [s * .20, 1.14]]); poly(L.slv === 1 || L.slv === 2 ? u.u : sk, [[s * .205, 1.15], [s * .28, 1.16], [s * .275, .90], [s * .215, .90]]); el(sk, s * .245, .87, .042, .055); }
    poly(u.b, [[-.09, 1.50], [-.225, 1.445], [-.225, 1.40, -.20, 1.10], [-.185, .95], [.185, .95], [.20, 1.10, .225, 1.40], [.225, 1.445], [.09, 1.50]]); poly(u.o, [[-.005, 1.47], [.005, 1.47], [.005, .96], [-.005, .96]]); poly('#1B1D20', [[-.187, .975], [.187, .975], [.187, .935], [-.187, .935]]);
    poly(dk(sk, .16), [[-.056, 1.60], [.056, 1.60], [.07, 1.47], [0, 1.43, -.07, 1.47]]); el(dk(sk, .06), -.092, 1.652, .016, .03); el(dk(sk, .06), .092, 1.652, .016, .03);
    poly(L.hair, [[-.093, 1.75], [.093, 1.75], [.09, 1.645 - L.long * .04], [-.09, 1.645 - L.long * .04]]); poly(sk, [[-.086, 1.74], [-.09, 1.60, -.045, 1.55], [0, 1.537, .045, 1.55], [.09, 1.60, .086, 1.74]]);
    if (L.beard) poly(G3.mix(sk, L.hair, L.beard === 2 ? .72 : .4), [[-.082, 1.63], [-.078, 1.585, -.042, 1.552], [0, 1.538, .042, 1.552], [.078, 1.585, .082, 1.63], [.04, 1.60, 0, 1.612], [-.04, 1.60, -.082, 1.63]]);
    for (const s of [-1, 1]) { el('#FFFFFF', s * .035, 1.668, .0165, .0095); el('#20140E', s * .034, 1.668, .0078, .0088); g.strokeStyle = L.hair; g.lineWidth = .0075 + L.brow * .0006; g.beginPath(); g.moveTo(s * .056, 1.692); g.lineTo(s * .018, 1.690 + (L.brow % 3 - 1) * .003); g.stroke(); }
    g.strokeStyle = dk(sk, .34); g.lineWidth = .005; g.beginPath(); g.moveTo(-.010, 1.628); g.quadraticCurveTo(0, 1.622, .012, 1.629); g.stroke(); g.strokeStyle = '#8C4038'; g.lineWidth = .006; g.beginPath(); g.moveTo(-.024, 1.594); g.quadraticCurveTo(0, 1.588 - (L.mouth % 2) * .006, .026, 1.596); g.stroke();
    poly(u.c, [[-.098, 1.712], [-.104, 1.80, -.055, 1.835], [0, 1.853, .055, 1.835], [.104, 1.80, .098, 1.712]]); if (bat) poly(dk(u.c, .12), [[.066, 1.72], [.106, 1.72], [.108, 1.63, .078, 1.612], [.07, 1.66]]); poly(dk(u.v || u.c, .1), [[-.10, 1.722], [0, 1.742, .10, 1.722], [.118, 1.696, .07, 1.698], [0, 1.712, -.07, 1.698], [-.118, 1.696, -.10, 1.722]]);
    g.save(); g.scale(1, -1); g.textAlign = 'center'; g.fillStyle = u.w; const t = u.m || ''; g.font = `${(.40 / Math.max(3.6, t.length) * 1.5).toFixed(3)}px Graduate,serif`; g.fillText(t, 0, -1.30, .34); if (p.no != null) { g.font = '.095px Graduate,serif'; g.fillText(p.no, .10, -1.17); } g.restore(); return c;
  };
  const keyOf = c => [c.dataset.f, c.dataset.k, c.dataset.t || '', c.dataset.w || '', c.dataset.p || ''].join('|');
  /* 그림칸은 화면에 보이는 크기의 1.25배에서 2.5배 사이로 둔다(한 배에 가까우면 다시 맞추느라 흐려진다). 큰 그림을 브라우저가 한 번에 몇 분의 일로 줄이면 눈의 반짝임만 흰 점으로 남으므로, 반씩 줄여 가며 고르게 섞는다(간직하는 그림은 큰 그대로) */
  const shown = c => { const K = KIND[c.dataset.k]; return K ? Math.max(c.clientWidth / K.w, c.clientHeight / K.h) * (root.devicePixelRatio || 1) : 1; };
  const put = (c, im, k = shown(c)) => {
    const K = KIND[c.dataset.k] || im; let n = 1, s = im; if (k > 0) while (n < 8 && k * n * 2 <= .8) { n *= 2; const h = document.createElement('canvas'); h.width = Math.round(K.w / n); h.height = Math.round(K.h / n); h.getContext('2d').drawImage(s, 0, 0, h.width, h.height); s = h; }
    c.width = Math.round(K.w / n); c.height = Math.round(K.h / n); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); c.classList.toggle('pic', !!im._p); c.classList.add('ok');
  };
  /* 이미 그려 둔 그림이 여럿이면 크기를 한꺼번에 읽은 뒤에 옮긴다(하나씩 읽고 바꾸면 칸마다 화면 배치를 다시 계산한다) */
  let WT = null; const putAll = (c, im) => { if (!WT) { WT = []; queueMicrotask(() => { const L = WT, K = L.map(q => shown(q[0])); WT = null; L.forEach((q, i) => put(q[0], q[1], K[i])); }); } WT.push([c, im]); };
  const step = async () => {
    let c; while ((c = Q.shift())) if (c.isConnected && !c.classList.contains('ok')) break; if (!c) { busy = false; return; } const k = keyOf(c), pump = () => { busy = false; next(); }; let im = C.get(k);
    if (!im) { const p = find(c.dataset.f); if (!p) { c.classList.add('no'); return pump(); } let tmp = 0; const t0 = Date.now(), g = [p, c.dataset.k, c.dataset.t || (p.t && FC.TEAMS[p.t] ? p.t : 'FA'), !c.dataset.w, c.dataset.p]; try { if (c.dataset.k !== 'f' && FC.Pic && FC.Pic.has(p)) { im = await FC.Pic.draw(p, KIND[c.dataset.k]).catch(() => null); if (im) im._p = 1; } if (!im) { const on = bad <= Date.now() && boot(); im = on ? await shot(...g) : flat(...g); tmp = !on && bad < Infinity; } } catch (e) { tmp = 1; /* 통신이 끊긴 동안의 그림은 간직하지 않는다. 받는 데 오래 걸려 실패했으면 20초 동안은 나머지도 평면으로 그린다 */ if (Date.now() - t0 > 900) bad = Date.now() + 2e4; try { im = flat(...g); } catch (x) { c.classList.add('no'); return pump(); } } if (!tmp) { C.set(k, im); mem += im.width * im.height * 4; while (mem > (SM ? 24e6 : 56e6) && C.size > 8) { const [k0, o] = C.entries().next().value; mem -= o.width * o.height * 4; C.delete(k0); } } }
    put(c, im); pump();
  };
  const next = () => { if (!busy && Q.length) { busy = true; requestAnimationFrame(step); } }, pump = next;
  let io = null; const see = c => { const im = C.get(keyOf(c)); if (im) return putAll(c, im); io ? io.observe(c) : (Q.push(c), pump()); };
  /* find: 선수 번호로 선수를 찾는 함수 */
  F.init = f => {
    find = f; if (F.on) return; F.on = true; if (root.IntersectionObserver) io = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { io.unobserve(e.target); Q.push(e.target); } pump(); }, { rootMargin: '120px' });
    new MutationObserver(L => { for (const m of L) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches('canvas.fc')) see(n); else n.querySelectorAll('canvas.fc').forEach(see); } }).observe(document.body, { childList: true, subtree: true }); document.querySelectorAll('canvas.fc').forEach(see);
  };
  /* 사진을 넣거나 지웠을 때 그 선수의 그림칸을 다시 채운다 */
  F.redo = id => { for (const [k, o] of [...C]) if (id == null || k.startsWith(id + '|')) { mem -= o.width * o.height * 4; C.delete(k); } if (F.on) document.querySelectorAll('canvas.fc').forEach(c => { if (id == null ? FC.Pic && FC.Pic.has(find(c.dataset.f)) || c.classList.contains('pic') : c.dataset.f === String(id)) { c.classList.remove('ok', 'no'); see(c); } }); };
  F.KIND = KIND; F.flat = flat; F.clear = () => { C.clear(); mem = 0; }; F.get = k => C.get(k); F.shot = shot; F.boot = boot; F.studio = () => ({ R, sc, cam });
})(typeof window !== 'undefined' ? window : globalThis);

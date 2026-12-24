/* 선수 초상: 작은 3D 렌더러 하나로 상반신을 그려 화면 곳곳의 그림칸(canvas.fc)에 옮긴다.
   같은 선수는 한 번만 그리고, 화면에 보이는 칸부터 한 프레임에 하나씩 채운다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3, esc = FC.esc;
  const F = FC.Face = { on: false };
  /* 그림 종류: 화면 비율과 카메라. p 카메라, t 바라보는 곳, f 화각 */
  const KIND = {
    h: { w: 176, h: 176, p: [.13, 1.70, 2.5], t: [.004, 1.672, 0], f: 9.4 },
    b: { w: 288, h: 360, p: [.22, 1.64, 3.6], t: [0, 1.512, 0], f: 11.3 },
    f: { w: 480, h: 720, p: [.42, 1.28, 6.4], t: [.02, .95, 0], f: 18.6 }
  };
  const blank = { h: [44, 44], b: [96, 120], f: [240, 360] };
  /* p: 선수, k: 종류, o: {w, h, home, pose, cls} */
  F.html = (p, k = 'h', o = {}) => { const [w, h] = [o.w || blank[k][0], o.h || blank[k][1]], t = FC.TEAMS[o.t || p.t] || FC.TEAMS.FA; return `<canvas class="fc fc-${k} ${o.cls || ''}" data-f="${esc(String(p.id))}" data-k="${k}" ${o.t ? `data-t="${o.t}"` : ''} ${o.pose ? `data-p="${o.pose}"` : ''} ${o.away ? 'data-w="1"' : ''} width="${KIND[k].w}" height="${KIND[k].h}" style="width:${w}px;height:${h}px;--c:${t.c}" role="img" aria-label="${esc(p.n)}"></canvas>`; };
  if (!T || !G3 || !root.document) { F.init = F.redo = () => { }; return; }
  const C = new Map(), Q = []; const KD = new T.Vector3(); let R = null, sc, cam, busy = false, bad = false, find = () => null; const G4 = FC.G4;
  const boot = () => {
    if (R || bad) return !!R; try { if (!G3.ok()) throw 0; const cv = document.createElement('canvas'); R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .84; R.setPixelRatio(1); R.setClearColor(0, 0); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R = null; bad = true; }); } catch (e) { bad = true; R = null; return false; }
    sc = new T.Scene(); const S = new T.Scene(), box = (c, k, p, s) => { const m = new T.Mesh(new T.PlaneGeometry(...s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); S.add(m); }; S.background = new T.Color('#4a5058').multiplyScalar(.55); box('#fff4e2', 7, [-4, 4, 5], [4, 4]); box('#dfe9ff', 4.5, [5, 3, 1], [2, 5]); box('#ffffff', 5, [0, 6, -3], [6, 2]); box('#a08a70', .8, [0, -5, 2], [10, 8]); const pm = new T.PMREMGenerator(R); sc.environment = pm.fromScene(S, .03).texture; pm.dispose();
    const key = new T.DirectionalLight('#FFF1DC', 2.35), rim = new T.DirectionalLight('#CFE0FF', 2.6); key.position.set(-2.5, 2.75, 4.1); KD.set(-2.5, 1.65, 4.1).normalize(); rim.position.set(3, 2.6, -2.8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = c.bottom = -1.2; c.right = c.top = 1.2; c.near = 1; c.far = 12; key.shadow.bias = -.0016; key.shadow.normalBias = .022; key.target.position.set(0, 1.1, 0); sc.add(key, key.target, rim); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; cam = new T.PerspectiveCamera(20, 1, .1, 40); return true;
  };
  const role = p => p.k === 'P' ? 'pit' : 'bat', PO = { pit: 'cardPit', bat: 'cardBat' };
  const shot = async (p, k, team, home, pose) => {
    const kd = KIND[k], S = G3.POSES, full = k === 'f', r = full || pose ? role(p) : 'fld', q = Object.assign({}, p, { team, role: r }), look = G4.look(q); await G4.boot([look.head]); if (R.domElement.width !== kd.w || R.domElement.height !== kd.h) R.setSize(kd.w, kd.h, false);
    const a = new G3.Actor({ id: p.id, n: p.n, no: p.no, team, home, role: r, bt: p.bt === 'L' ? 'L' : 'R', th: p.th || 'R', look }); await a.up; sc.add(a.root); const L = look.h, ry = k === 'h' ? -.20 : -.26, top = 1.72 * L - 1.72; if (!full) a.hs = 1; a.at(0, 0, a.mir ? -ry : ry); a.first = true; if (pose === 'joy') { a.fc[1] = .9; a.man.face[1] = .9; } a.pose(full || pose ? S[pose] || S[PO[r]] : S.stand, 0, { br: 0 }); a.lookAt(kd.p[0] * .8, -kd.p[2], kd.p[1] + top + .02, .85); a.lkC = .85; a.t = .4; a.tick(.0001);
    const dy = top * (full ? .6 : 1); cam.fov = kd.f; cam.aspect = kd.w / kd.h; cam.position.set(kd.p[0], kd.p[1] + dy, kd.p[2]); cam.lookAt(kd.t[0], kd.t[1] + dy, kd.t[2]); cam.updateProjectionMatrix(); G4.sunDir.copy(KD); R.render(sc, cam);
    const c = document.createElement('canvas'); c.width = kd.w; c.height = kd.h; c.getContext('2d').drawImage(R.domElement, 0, 0); a.dispose(); return c;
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
  const put = (c, im) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); c.classList.toggle('pic', !!im._p); c.classList.add('ok'); };
  const step = async () => {
    let c; while ((c = Q.shift())) if (c.isConnected && !c.classList.contains('ok')) break; if (!c) { busy = false; return; } const k = keyOf(c), pump = () => { busy = false; next(); }; let im = C.get(k);
    if (!im) { const p = find(c.dataset.f); if (!p) { c.classList.add('no'); return pump(); } const g = [p, c.dataset.k, c.dataset.t || (p.t && FC.TEAMS[p.t] ? p.t : 'FA'), !c.dataset.w, c.dataset.p]; try { if (c.dataset.k !== 'f' && FC.Pic && FC.Pic.has(p)) { im = await FC.Pic.draw(p, KIND[c.dataset.k]).catch(() => null); if (im) im._p = 1; } if (!im) im = boot() && !bad ? await shot(...g) : flat(...g); } catch (e) { bad = bad || !G4.ok; try { im = flat(...g); } catch (x) { c.classList.add('no'); return pump(); } } C.set(k, im); if (C.size > 260) C.delete(C.keys().next().value); }
    put(c, im); pump();
  };
  const next = () => { if (!busy && Q.length) { busy = true; requestAnimationFrame(step); } }, pump = next;
  let io = null; const see = c => { const im = C.get(keyOf(c)); if (im) return put(c, im); io ? io.observe(c) : (Q.push(c), pump()); };
  /* find: 선수 번호로 선수를 찾는 함수 */
  F.init = f => {
    find = f; if (F.on) return; F.on = true; if (root.IntersectionObserver) io = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { io.unobserve(e.target); Q.push(e.target); } pump(); }, { rootMargin: '120px' });
    new MutationObserver(L => { for (const m of L) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches('canvas.fc')) see(n); else n.querySelectorAll('canvas.fc').forEach(see); } }).observe(document.body, { childList: true, subtree: true }); document.querySelectorAll('canvas.fc').forEach(see);
  };
  /* 사진을 넣거나 지웠을 때 그 선수의 그림칸을 다시 채운다 */
  F.redo = id => { for (const k of [...C.keys()]) if (id == null || k.startsWith(id + '|')) C.delete(k); if (F.on) document.querySelectorAll('canvas.fc').forEach(c => { if (id == null ? FC.Pic && FC.Pic.has(find(c.dataset.f)) || c.classList.contains('pic') : c.dataset.f === String(id)) { c.classList.remove('ok', 'no'); see(c); } }); };
  F.KIND = KIND; F.flat = flat; F.clear = () => C.clear(); F.get = k => C.get(k); F.shot = shot; F.boot = boot;
})(typeof window !== 'undefined' ? window : globalThis);

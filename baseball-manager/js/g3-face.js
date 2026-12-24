/* 선수 초상: 작은 3D 렌더러 하나로 상반신을 그려 화면 곳곳의 그림칸(canvas.fc)에 옮긴다.
   같은 선수는 한 번만 그리고, 화면에 보이는 칸부터 한 프레임에 하나씩 채운다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC.G3, esc = FC.esc;
  const F = FC.Face = { on: false };
  /* 그림 종류: 화면 비율과 카메라. p 카메라, t 바라보는 곳, f 화각 */
  const KIND = {
    h: { w: 176, h: 176, p: [.10, 1.66, 2.2], t: [0, 1.665, 0], f: 13.2 },
    b: { w: 288, h: 360, p: [.16, 1.60, 3.4], t: [0, 1.455, 0], f: 14.6 },
    f: { w: 480, h: 720, p: [.35, 1.30, 6.2], t: [0, .98, 0], f: 20 }
  };
  const blank = { h: [44, 44], b: [96, 120], f: [240, 360] };
  /* p: 선수, k: 종류, o: {w, h, home, pose, cls} */
  F.html = (p, k = 'h', o = {}) => { const [w, h] = [o.w || blank[k][0], o.h || blank[k][1]], t = FC.TEAMS[o.t || p.t] || FC.TEAMS.FA; return `<canvas class="fc fc-${k} ${o.cls || ''}" data-f="${esc(String(p.id))}" data-k="${k}" ${o.t ? `data-t="${o.t}"` : ''} ${o.pose ? `data-p="${o.pose}"` : ''} ${o.away ? 'data-w="1"' : ''} width="${KIND[k].w}" height="${KIND[k].h}" style="width:${w}px;height:${h}px;--c:${t.c}" role="img" aria-label="${esc(p.n)}"></canvas>`; };
  if (!T || !G3 || !root.document) { F.init = () => { }; return; }
  const C = new Map(), Q = []; let R = null, sc, cam, key, rim, hemi, busy = false, bad = false, find = () => null;
  const boot = () => {
    if (R || bad) return !!R; try { if (!G3.ok()) throw 0; const cv = document.createElement('canvas'); R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.setPixelRatio(1); R.setClearColor(0, 0); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R = null; bad = true; }); } catch (e) { bad = true; R = null; return false; }
    sc = new T.Scene(); hemi = new T.HemisphereLight('#EAF2FF', '#8C7C6C', 1.75); key = new T.DirectionalLight('#FFF2DE', 3.0); key.position.set(-2.6, 3.4, 4.2); rim = new T.DirectionalLight('#BFD8FF', 1.7); rim.position.set(3.2, 2.6, -2.4); sc.add(hemi, key, rim); cam = new T.PerspectiveCamera(20, 1, .1, 40); return true;
  };
  const role = p => p.k === 'P' ? 'pit' : 'bat';
  const PO = { pit: 'cardPit', bat: 'cardBat' };
  const shot = (p, k, team, home, pose) => {
    const kd = KIND[k], S = G3.POSES, full = k === 'f', r = full || pose ? role(p) : 'fld'; if (R.domElement.width !== kd.w || R.domElement.height !== kd.h) R.setSize(kd.w, kd.h, false);
    const a = new G3.Actor({ id: p.id, n: p.n, no: p.no, team, home, role: r === 'bat' && !full ? 'bat' : r, bt: p.bt === 'L' ? 'L' : 'R', th: p.th || 'R', mood: +(pose === 'joy'), look: G3.look(p) }, { tex: full ? 1024 : 512, aniso: 2 }); sc.add(a.root);
    const ry = k === 'h' ? -.16 : -.22; a.at(0, 0, a.mir ? -ry : ry); a.pose(full || pose ? S[pose] || S[PO[r]] : S.stand, 0, { br: 0 }); a.lookAt(kd.p[0] * .6, -kd.p[2], kd.p[1] + (full ? .2 : .02), full ? .7 : .82); a.lkC = full ? .7 : .82; a.tick(0); a.lkC = full ? .7 : .82; a.solve(a.cur);
    const s = a.sc, dy = (1.665 * s - 1.665); cam.fov = kd.f; cam.aspect = kd.w / kd.h; cam.position.set(kd.p[0], kd.p[1] + dy * (full ? .6 : 1), kd.p[2]); cam.lookAt(kd.t[0], kd.t[1] + dy * (full ? .6 : 1), kd.t[2]); cam.updateProjectionMatrix(); const e0 = G3.U.rim.value; G3.U.rim.value = .10; R.render(sc, cam); G3.U.rim.value = e0;
    const c = document.createElement('canvas'); c.width = kd.w; c.height = kd.h; c.getContext('2d').drawImage(R.domElement, 0, 0); a.dispose(); return c;
  };
  const keyOf = c => [c.dataset.f, c.dataset.k, c.dataset.t || '', c.dataset.w || '', c.dataset.p || ''].join('|');
  const put = (c, im) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); c.classList.add('ok'); };
  const step = () => {
    busy = false; let c; while ((c = Q.shift())) if (c.isConnected && !c.classList.contains('ok')) break; if (!c) return; const k = keyOf(c); let im = C.get(k);
    if (!im) { const p = find(c.dataset.f); if (!p || !boot()) { if (!bad) c.classList.add('no'); return pump(); } try { im = shot(p, c.dataset.k, c.dataset.t || (p.t && FC.TEAMS[p.t] ? p.t : 'FA'), !c.dataset.w, c.dataset.p); } catch (e) { c.classList.add('no'); return pump(); } C.set(k, im); if (C.size > 260) C.delete(C.keys().next().value); }
    put(c, im); pump();
  };
  const pump = () => { if (!busy && Q.length) { busy = true; requestAnimationFrame(step); } };
  let io = null; const see = c => { const im = C.get(keyOf(c)); if (im) return put(c, im); if (bad) return; io ? io.observe(c) : (Q.push(c), pump()); };
  /* find: 선수 번호로 선수를 찾는 함수 */
  F.init = f => {
    find = f; if (F.on) return; F.on = true; if (root.IntersectionObserver) io = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { io.unobserve(e.target); Q.push(e.target); } pump(); }, { rootMargin: '120px' });
    new MutationObserver(L => { for (const m of L) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches('canvas.fc')) see(n); else n.querySelectorAll('canvas.fc').forEach(see); } }).observe(document.body, { childList: true, subtree: true }); document.querySelectorAll('canvas.fc').forEach(see);
  };
  F.clear = () => C.clear(); F.get = k => C.get(k); F.shot = shot; F.boot = boot;
})(typeof window !== 'undefined' ? window : globalThis);

/* 선수 사진: 사용자가 가진 사진을 이 기기에만 넣어 두고 선수 카드와 중계 화면의 초상에 쓴다.
   서버로 보내지 않으며 3D 선수의 얼굴에는 쓰지 않는다 */
(function (root) {
  'use strict';
  const FC = root.FC, { L, Art, Face, esc } = FC, U = FC.UI, A = U.act, $ = U.$, P = FC.Pic = { ready: false, no: 0 };
  const DB = 'fullcount27pic', W = 640, H = 800, FY = 328, FS = 333 /* 얼굴의 가운데 높이와 크기 */, has = new Set(), mem = new Map(), cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  P.key = p => p && p.n ? `${p.n}|${p.by || 0}` : ''; P.has = p => has.has(P.key(p)); P.size = () => has.size;

  /* ---------- 보관 ---------- */
  let db = null; const open = () => db || (db = new Promise((ok, no) => { try { const q = root.indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('p'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); } catch (e) { no(e); } }));
  const tx = async (m, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('p', m), r = f(t.objectStore('p')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
  P.load = async () => { try { (await tx('readonly', s => s.getAllKeys())).forEach(k => has.add(k)); } catch (e) { P.no = 1; } P.ready = true; if (has.size) Face.redo(); };
  P.put = async (k, b, c) => { has.add(k); mem.set(k, c); try { await tx('readwrite', s => s.put(b, k)); } catch (e) { P.no = 1; } };
  P.del = async k => { has.delete(k); mem.delete(k); try { await tx('readwrite', s => k ? s.delete(k) : s.clear()); } catch (e) { /* 없음 */ } };
  P.wipe = async () => { has.clear(); mem.clear(); try { await tx('readwrite', s => s.clear()); } catch (e) { /* 없음 */ } Face.redo(); };

  /* ---------- 그림 다루기 ---------- */
  const bmp = async b => { if (root.createImageBitmap) { try { return await createImageBitmap(b, { imageOrientation: 'from-image' }); } catch (e) { /* 다음 방법 */ } } return new Promise((ok, no) => { const u = URL.createObjectURL(b), i = new Image(); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 1500); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('그림을 읽지 못했습니다.')); }; i.src = u; }); };
  const canvas = async k => { let c = mem.get(k); if (c) return c; const b = await tx('readonly', s => s.get(k)); if (!b) throw new Error('사진 없음'); const i = await bmp(b); c = cv(i.width, i.height); c.getContext('2d').drawImage(i, 0, 0); mem.set(k, c); if (mem.size > 24) mem.delete(mem.keys().next().value); return c; };
  /* 온몸 그림이 서는 칸(선발 소개, 선수 화면)에는 사진을 액자에 넣어 건다. 이 칸은 아래쪽이 잘리는 곳이 많아 얼굴이 놓이던 위쪽에 둔다 */
  const frame = (g, c, { w, h }, col = '#24302a') => { const fw = w * .54, fh = fw * 1.25, x = (w - fw) / 2, y = h * .045, b = w * .010, box = (d, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x - d, y - d, fw + d * 2, fh + d * 2, r); else g.rect(x - d, y - d, fw + d * 2, fh + d * 2); }; g.fillStyle = '#fff'; box(b, w * .03); g.fill(); g.save(); box(0, w * .02); g.clip(); const q = g.createLinearGradient(0, y, 0, y + fh); q.addColorStop(0, '#eef1f2'); q.addColorStop(1, col); g.fillStyle = q; g.fillRect(x, y, fw, fh); const k = Math.max(fw / c.width, fh / c.height), sw = fw / k, sh = fh / k; g.drawImage(c, (c.width - sw) / 2, (c.height - sh) * .3, sw, sh, x, y, fw, fh); g.restore(); };
  /* 초상 칸 크기에 맞춘다. 정사각형 칸에는 얼굴 둘레만 쓴다 */
  P.draw = async (p, kd, col) => { const c = await canvas(P.key(p)), o = cv(kd.w, kd.h), g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; if (kd.h > kd.w * 1.4) frame(g, c, kd, col); else if (kd.w === kd.h) { const s = c.width * .76; g.drawImage(c, (c.width - s) / 2, Math.max(0, c.height * .41 - s / 2), s, s, 0, 0, kd.w, kd.h); } else { const k = Math.max(kd.w / c.width, kd.h / c.height), w = kd.w / k, h = kd.h / k; g.drawImage(c, (c.width - w) / 2, (c.height - h) * .3, w, h, 0, 0, kd.w, kd.h); } return o; };
  /* 보는 자리 v: x·y 는 그림 안의 중심(0~1), z 는 확대. 그림 밖이 보이지 않게 가둔다 */
  const lim = (im, v) => { const k = Math.max(W / im.width, H / im.height) * v.z, a = W / 2 / k / im.width, b = H / 2 / k / im.height; v.x = Math.min(1 - a, Math.max(a, v.x)); v.y = Math.min(1 - b, Math.max(b, v.y)); return k; };
  const paint = (c, im, v) => { const k = lim(im, v), g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(im, W / 2 - v.x * im.width * k, H / 2 - v.y * im.height * k, im.width * k, im.height * k); };
  /* 사진 속 얼굴 자리 찾기: 얼굴이 어디에 얼마만 하게 있는지만 본다(누구인지는 가리지 않는다). 방법과 자료는 pico(Nenad Markus, MIT).
     작은 흑백 그림을 만들어 크기와 자리를 바꿔 가며 견준다. 얼굴이 가장자리에 붙은 사진도 있으므로 둘레를 넓혀서 본다 */
  let CK = null; const kit = () => CK || (CK = FC.Bin.load('s-find').then(() => {
    const u = FC.Bin.get('s-find').c, d = new DataView(u.buffer, u.byteOffset, u.byteLength), D = d.getInt32(8, true), N = d.getInt32(12, true), n = 1 << D, C = new Int8Array(N * n * 4), V = new Float32Array(N * n), E = new Float32Array(N); let q = 16;
    for (let t = 0; t < N; t++) { C.set(new Int8Array(u.buffer, u.byteOffset + q, n * 4 - 4), t * n * 4 + 4); q += n * 4 - 4; for (let i = 0; i < n; i++, q += 4) V[t * n + i] = d.getFloat32(q, true); E[t] = d.getFloat32(q, true); q += 4; }
    return (r, c, s, px, w) => { let o = 0; r *= 256; c *= 256; for (let t = 0, b = 0; t < N; t++, b += n * 4) { let i = 1; for (let j = 0; j < D; j++) { const k = b + i * 4; i = 2 * i + (px[(r + C[k] * s >> 8) * w + (c + C[k + 1] * s >> 8)] <= px[(r + C[k + 2] * s >> 8) * w + (c + C[k + 3] * s >> 8)] ? 1 : 0); } o += V[t * n + i - n]; if (o <= E[t]) return -1; } return o - E[N - 1]; };
  }).catch(e => { CK = null; throw e; }));
  P.seek = async im => { const f = await kit(); /* 먼저 작은 그림으로 큰 얼굴을, 없으면 큰 그림으로 멀리 있는 얼굴을 */ for (const [m, a, b] of [[240, 18, 9e9], [600, 18, 64]]) { const e = hunt(f, im, Math.min(m, Math.max(im.width, im.height)), a, b); if (e) return e; } return null; };
  const hunt = (f, im, mx, s1, s2) => {
    const k = mx / Math.max(im.width, im.height), w = Math.round(im.width * k), h = Math.round(im.height * k), m = Math.round(Math.min(w, h) * .22), A = w + m * 2, B = h + m * 2, c = cv(A, B), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#808080'; g.fillRect(0, 0, A, B); g.imageSmoothingQuality = 'high'; let s0 = im; for (let a = im.width, b = im.height; a > w * 2.2; ) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); const t = cv(a, b); t.getContext('2d').drawImage(s0, 0, 0, a, b); s0 = t; } g.drawImage(s0, m, m, w, h);
    const d = g.getImageData(0, 0, A, B).data, px = new Uint8Array(A * B); for (let i = 0, j = 0; i < px.length; i++, j += 4) px[i] = (d[j] * 2 + d[j + 1] * 7 + d[j + 2]) / 10; const L = [];
    for (let s = s1; s < Math.min(s2, Math.min(A, B) * .98); s *= 1.1) { const st = Math.max(1, s * .07 | 0), o = (s / 2 | 0) + 1; for (let r = o; r < B - o; r += st) for (let q = o; q < A - o; q += st) { const v = f(r, q, s, px, A); if (v > 0) L.push([r, q, s, v]); } }
    const G = []; for (const a of L.sort((x, y) => y[3] - x[3])) { const e = G.find(e => { const [r, q, s] = [e[0] / e[3], e[1] / e[3], e[2] / e[3]], ov = Math.max(0, Math.min(r + s / 2, a[0] + a[2] / 2) - Math.max(r - s / 2, a[0] - a[2] / 2)) * Math.max(0, Math.min(q + s / 2, a[1] + a[2] / 2) - Math.max(q - s / 2, a[1] - a[2] / 2)); return ov / (s * s + a[2] * a[2] - ov) > .25; }); if (e) { e[0] += a[0] * a[3]; e[1] += a[1] * a[3]; e[2] += a[2] * a[3]; e[3] += a[3]; } else G.push([a[0] * a[3], a[1] * a[3], a[2] * a[3], a[3]]); }
    const T = G.filter(e => e[3] > 25).map(e => ({ x: (e[1] / e[3] - m) / k, y: (e[0] / e[3] - m) / k, s: e[2] / e[3] / k, q: e[3] })).sort((a, b) => b.q * b.s - a.q * a.s); return T[0] || null;
  };
  const auto = () => ({ x: .5, y: 0, z: 1 });
  /* 얼굴을 찾으면 그림칸의 정해진 자리에 정해진 크기로, 못 찾으면 사진 위쪽 가운데로. 너무 작은 얼굴을 억지로 키워 뭉개지지 않게 확대는 묶어 둔다 */
  const spot = async im => { let e = null; try { e = await P.seek(im); } catch (x) { /* 자료를 못 받았다 */ } if (!e) return auto(); const b = Math.max(W / im.width, H / im.height), k = Math.min(Math.max(b, FS / e.s), b * 5, Math.max(b, 4)); return { x: e.x / im.width, y: (e.y + (H / 2 - FY) / k) / im.height, z: k / b }; };
  const clear = c => { const t = cv(12, 15), g = t.getContext('2d'); g.drawImage(c, 0, 0, 12, 15); const d = g.getImageData(0, 0, 12, 15).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 245) return true; return false; };
  const blob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('그림을 저장하지 못했습니다.')), clear(c) ? 'image/webp' : 'image/jpeg', .88));
  const keep = async (p, im, v) => { const c = cv(W, H); paint(c, im, v || await spot(im)); await P.put(P.key(p), await blob(c), c); Face.redo(p.id); };

  /* ---------- 파일 이름으로 선수 찾기 ---------- */
  const norm = s => String(s).normalize('NFC').toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/[\s_\-.,()[\]{}·'’]+/g, ' ').trim(), flat = s => norm(s).replace(/ /g, '');
  const ALT = { HT: ['기아', '타이거즈'], SS: ['라이온즈'], LG: ['엘지', '트윈스'], KT: ['케이티', '위즈'], OB: ['베어스'], SK: ['쓱', '랜더스'], LT: ['자이언츠'], NC: ['엔씨', '다이노스'], HH: ['이글스'], WO: ['히어로즈', '넥센'] };
  P.pool = () => { const o = new Map(); for (const S of [U.S, U._pv || U.prev(), U._pm]) if (S && S.pl) for (const p of Object.values(S.pl)) { const k = P.key(p); if (k && !o.has(k)) o.set(k, p); } return [...o.values()]; };
  P.match = (file, a, path = file) => {
    const s = norm(path), y = flat(path), z = flat(file), id = z.match(/^m?(\d{5,7})$/); if (id) { const p = a.find(x => String(x.id).replace(/\D/g, '') === id[1]); if (p) return [p]; }
    let r = [], n = 1; for (const p of a) for (const nm of [p.n, p.en]) { const q = nm ? flat(nm) : ''; if (q.length < 2 || !z.includes(q)) continue; if (q.length > n) { r = [p]; n = q.length; } else if (q.length === n && !r.includes(p)) r.push(p); }
    if (r.length > 1) { const w = s.split(/[ /\\]+/), sc = p => { const t = FC.TEAMS[p.t] || {}; return ([t.n, t.nick, t.full, p.t].concat(ALT[p.t] || []).some(x => x && y.includes(flat(x))) ? 4 : 0) + (p.no != null && w.includes(String(p.no)) ? 2 : 0) + (p.by && (y.includes(String(p.by))) ? 3 : 0); }, b = r.map(p => [sc(p), p]).sort((x, y) => y[0] - x[0]); if (b[0][0] > b[1][0]) r = [b[0][1]]; else r = r.sort((x, y) => (y.ov || 0) - (x.ov || 0)); }
    return r;
  };

  /* ---------- 압축 파일(zip) ----------
     뒤쪽의 목록만 먼저 읽고 그림은 하나씩 풀어 쓴다. 윈도에서 만든 압축 파일은 한글 이름이 옛 글자표로 적혀 있다 */
  const IMGX = /\.(jpe?g|png|webp|gif|avif|bmp)$/i, ZIP = /\.zip$/i, dec = u => { for (const e of ['utf-8', 'euc-kr']) try { return new TextDecoder(e, { fatal: true }).decode(u); } catch (x) { /* 다음 글자표로 */ } return new TextDecoder().decode(u); };
  P.unzip = async f => {
    const cut = async (a, b) => new DataView(await f.slice(a, b).arrayBuffer()), n = f.size, t0 = Math.max(0, n - 65557), t = await cut(t0, n); let e = t.byteLength - 22; while (e >= 0 && t.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('압축 파일을 읽지 못했습니다.');
    const a = t.getUint32(e + 16, true), d = await cut(a, a + t.getUint32(e + 12, true)), out = []; let p = 0;
    while (p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014b50) { const fl = d.getUint16(p + 8, true), m = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), us = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), o = d.getUint32(p + 42, true), nm = dec(new Uint8Array(d.buffer, p + 46, nl)); p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true); if (!IMGX.test(nm) || /(^|\/)(__MACOSX|\.)/.test(nm) || fl & 1 || m && m !== 8 || us > 4e7) continue;
      out.push({ name: nm.split('/').pop(), path: nm, blob: async () => { const h = await cut(o, o + 30), q = o + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = f.slice(q, q + cs); return m ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : b; } }); }
    return out;
  };

  /* ---------- 고르기와 자리 맞추기 ---------- */
  const pick = (multi, dir) => new Promise(ok => { const i = document.createElement('input'), d = $('#dlg'); i.type = 'file'; i.accept = multi && !dir ? 'image/*,.zip,application/zip' : 'image/*'; i.multiple = !!multi; if (dir) i.webkitdirectory = true; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true'); i.style.cssText = 'position:fixed;left:-999px;top:0;width:1px;height:1px;opacity:0'; (d && d.open ? d : document.body).append(i); const end = () => { ok([...(i.files || [])].filter(f => /^image\//.test(f.type) || IMGX.test(f.name) || multi && ZIP.test(f.name))); i.remove(); }; i.onchange = end; i.oncancel = () => setTimeout(() => { if (i.isConnected && !i.files.length) end(); }, 3000); i.click(); });
  const NOTE = '<p class="sm mut">사진은 이 기기에만 저장되고 어디에도 올라가지 않습니다. 써도 되는 사진만 넣어 주세요. 3D 경기 속 얼굴은 바뀌지 않습니다.</p>';
  let ed = null; const back = p => { if (ed && ed.from === 'l') A.pics(); else U.player(p); };
  const edit = async (p, f, from) => {
    let im; try { im = await bmp(f); } catch (e) { return U.toast('그림 파일을 읽지 못했습니다.'); } const v = await spot(im), x = ed = { p, im, v, from };
    U.modal(`<div class="stk pce"><h2>${esc(p.n)} 사진</h2><div class="pce-w"><canvas id="pcv" width="${W}" height="${H}" tabindex="0" role="img" aria-label="사진 자리 맞추기. 화살표 키로 옮깁니다"></canvas><svg viewBox="0 0 480 600" aria-hidden="true"><ellipse cx="240" cy="246" rx="112" ry="146"/></svg></div><p class="sm">얼굴이 선 안에 오게 끌어서 맞춰 주세요.</p><label class="f" for="pcz">크기<input type="range" id="pcz" min="1" max="${Math.max(5, v.z).toFixed(2)}" step="0.01" value="${v.z.toFixed(2)}"></label><div class="row wrap g8"><button class="bt p" data-a="pcsv">이 사진 쓰기</button><button class="bt" data-a="pcre">다른 사진 고르기</button></div>${NOTE}</div>`, { cls: 'sm1' });
    const c = $('#pcv'), z = $('#pcz'), dr = () => paint(c, im, v), zoom = k => { v.z = Math.min(+z.max, Math.max(1, k)); z.value = v.z; dr(); }, T = new Map(); let gap = 0; dr(); z.oninput = () => zoom(+z.value);
    const mv = (dx, dy) => { const k = lim(im, v); v.x -= dx / k / im.width; v.y -= dy / k / im.height; dr(); }, sc = () => W / c.getBoundingClientRect().width;
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); T.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; }; c.onpointerup = c.onpointercancel = e => { T.delete(e.pointerId); gap = 0; };
    c.onpointermove = e => { const q = T.get(e.pointerId); if (!q) return; const s = sc(), dx = (e.clientX - q[0]) * s, dy = (e.clientY - q[1]) * s; q[0] = e.clientX; q[1] = e.clientY; if (T.size > 1) { const [a, b] = [...T.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(v.z * g / gap); gap = g; mv(dx / 2, dy / 2); } else mv(dx, dy); };
    c.onwheel = e => { e.preventDefault(); zoom(v.z * Math.exp(-e.deltaY * .0015)); }; c.onkeydown = e => { const m = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }[e.key]; if (m) { e.preventDefault(); mv(...m); } }; void x;
  };
  A.pic = async id => { const p = P.pool().find(x => String(x.id) === String(id)) || (U.S && U.S.pl[id]) || (U.pt && U.pt.p); if (!p) return; const from = U.pt ? 'c' : 'l', f = await pick(false); if (f[0]) edit(p, f[0], from); };
  A.pcre = async () => { const x = ed, f = await pick(false); if (x && f[0]) edit(x.p, f[0], x.from); };
  A.pcsv = async () => { const x = ed; if (!x) return; try { await keep(x.p, x.im, x.v); U.toast(P.no ? '넣었습니다. 이 브라우저에서는 창을 닫으면 사라집니다.' : `${x.p.n} 사진을 넣었습니다.`); } catch (e) { U.toast(e.message || '사진을 넣지 못했습니다.'); } back(x.p); };
  A.picx = async id => { const p = P.pool().find(x => String(x.id) === String(id)) || (U.S && U.S.pl[id]); if (!p) return; await P.del(P.key(p)); Face.redo(p.id); U.toast('사진을 지웠습니다.'); if (U.pt) U.preload(); else { list(($('#pcq') || {}).value || ''); } };

  /* ---------- 여러 장 넣기 ---------- */
  const row = p => { const t = FC.TEAMS[p.t] || FC.TEAMS.FA; return `<li>${U.face(p, 48)}<span class="gr"><b>${esc(p.n)}</b><small class="mut" style="display:block">${esc(t.n)}${p.no != null ? ` ${p.no}번` : ''} · ${U.posn(p)}</small></span><button class="bt s" data-a="pic" data-v="${p.id}">${P.has(p) ? '바꾸기' : '사진 넣기'}</button>${P.has(p) ? `<button class="bt s" data-a="picx" data-v="${p.id}">지우기</button>` : ''}</li>`; };
  const list = q => { const e = $('#pcl'); if (!e) return; const z = flat(q || ''), a = P.pool(), r = z ? a.filter(p => flat(p.n).includes(z) || (p.en && flat(p.en).includes(z))) : a.filter(P.has); r.sort((x, y) => (y.ov || 0) - (x.ov || 0)); e.innerHTML = r.slice(0, 30).map(row).join('') || (z ? '<li class="mut">찾는 선수가 없습니다.</li>' : ''); const n = $('#pcn'); if (n) n.textContent = P.size() ? `넣은 사진 ${P.size()}장` : ''; };
  U.inp.pcq = v => list(v);
  A.pics = () => { ed = null; U.modal(`<div class="stk pcb"><h2>선수 사진 넣기</h2><p>가지고 있는 사진을 넣으면 선수 카드와 라인업, 중계 자막, 구장 전광판의 얼굴이 그 사진으로 바뀝니다. 파일 이름에 선수 이름이 있으면 알아서 찾아 넣고, 얼굴이 가운데에 오게 맞춥니다.</p><p class="sm mut">예: 김도영.jpg, KIA 김도영.png, 5_김도영.webp</p><div class="row wrap g8"><button class="bt p" data-a="pcm">사진이나 zip 고르기</button><button class="bt pc-d" data-a="pcm" data-v="d">폴더째 고르기</button></div><div id="pcr" role="status"></div><label class="f" for="pcq">한 명씩 넣기<input type="search" id="pcq" data-i="pcq" placeholder="선수 이름" autocomplete="off"></label><ul class="li" id="pcl"></ul>${P.size() ? '<div class="row sp"><b class="sm" id="pcn"></b><button class="bt s" data-a="pcw">모두 지우기</button></div>' : '<b class="sm" id="pcn"></b>'}${NOTE}</div>`, { cls: 'sm2' }); list(''); };
  A.pcw = async () => { if (await U.ask('넣은 사진을 모두 지울까요?', '지우면 되돌릴 수 없습니다. 원본 파일은 그대로 남습니다.', [['취소', 0], ['모두 지우기', 1, 'd']])) await P.wipe(); A.pics(); };
  const many = async f => {
    if (!f.length) return; const a = P.pool(), ok = [], miss = [], bad = []; await U.busy('사진을 넣는 중', async pr => {
      const L = []; for (const x of f) { if (ZIP.test(x.name)) try { L.push(...await P.unzip(x)); } catch (e) { bad.push(x.name); } else L.push({ name: x.name, path: x.webkitRelativePath || x.name, blob: () => x }); }
      for (let i = 0; i < L.length; i++) { const x = L[i], m = P.match(x.name, a, x.path); if (!m.length) { miss.push(x.name); continue; } try { await keep(m[0], await bmp(await x.blob())); ok.push([m[0], m.length > 1]); } catch (e) { bad.push(x.name); } if (i % 3 === 2) await pr((i + 1) / L.length); }
    }); A.pics();
    const e = $('#pcr'), sh = l => l.slice(0, 6).map(esc).join(', ') + (l.length > 6 ? ` 외 ${l.length - 6}개` : ''), tw = ok.filter(x => x[1]).map(x => `${x[0].n}(${(FC.TEAMS[x[0].t] || {}).n || ''})`); if (e) e.innerHTML = `<div class="stk g8 pcr"><p><b>${ok.length}장을 넣었습니다.</b>${P.no ? ' 이 브라우저에서는 창을 닫으면 사라집니다.' : ''}</p>${tw.length ? `<p class="sm">이름이 같은 선수가 있어 한 명에게만 넣었습니다: ${sh(tw)}. 파일 이름에 구단이나 등번호를 함께 적으면 구분합니다.</p>` : ''}${miss.length ? `<p class="sm">선수를 찾지 못한 파일: ${sh(miss)}</p>` : ''}${bad.length ? `<p class="sm">읽지 못한 파일: ${sh(bad)}</p>` : ''}</div>`;
  };
  A.pcm = async v => many(await pick(true, v === 'd'));
  /* 붙여넣기와 끌어다 놓기: 선수 카드가 열려 있으면 그 선수에게, 여러 장 넣기 창이면 이름으로 찾아 넣는다 */
  const drop = f => { f = [...f]; const im = f.filter(x => /^image\//.test(x.type)), all = f.filter(x => /^image\//.test(x.type) || ZIP.test(x.name)); if (U.pt && U.pt.p && im.length) { edit(U.pt.p, im[0], 'c'); return true; } if ($('.pcb') && all.length) { many(all); return true; } return false; };
  document.addEventListener('paste', e => { const f = e.clipboardData && e.clipboardData.files; if (f && f.length && drop(f)) e.preventDefault(); });
  document.addEventListener('dragover', e => { if ((U.pt || $('.pcb')) && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', e => { if ((U.pt || $('.pcb')) && e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); drop(e.dataTransfer.files); } });
  P.btn = p => { const S = U.S || U._pv; return S && S.pl[p.id] ? `<div class="row wrap g8 phb"><button class="bt s" data-a="pic" data-v="${p.id}">${Art.i('cam', 18)}${P.has(p) ? '사진 바꾸기' : '사진 넣기'}</button>${P.has(p) ? `<button class="bt s" data-a="picx" data-v="${p.id}">지우기</button>` : ''}</div>` : ''; };
  void L; P.load();
})(typeof window !== 'undefined' ? window : globalThis);

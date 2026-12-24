/* 저장: 브라우저(IndexedDB) + 로그인 사용자의 비공개 저장소(db). 어느 쪽도 없으면 저장 코드로 옮긴다 */
(function (root) {
  'use strict';
  const FC = root.FC, V = FC.Sv = { cloud: null, metas: [], ready: false, on: null, st: '' };
  const CH = 180000, KEY = 'fullcount27';
  const enc = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const dec = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  V.pack = async S => {
    S.rs = FC.R.s; const j = JSON.stringify(S, (k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v);
    if (typeof CompressionStream === 'undefined') return 'j' + enc(new TextEncoder().encode(j));
    return 'g' + enc(new Uint8Array(await new Response(new Blob([j]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()));
  };
  V.unpack = async s => {
    s = String(s).trim(); const u = dec(s.slice(1)); let t;
    if (s[0] === 'g') t = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); else if (s[0] === 'j') t = new TextDecoder().decode(u); else throw new Error('형식이 다른 저장 코드입니다.');
    const S = JSON.parse(t); if (!S || S.v !== 1 || !S.pl || !S.T || !Array.isArray(S.sch)) throw new Error('이 게임의 저장 코드가 아닙니다.'); return S;
  };
  V.meta = S => { const t = FC.L.team(S), st = t && S.st[t]; return { id: S.id, mode: S.mode, t, nm: S.mode === 'ply' && S.pl[S.hero] ? S.pl[S.hero].n : S.nm, y: S.y, day: S.day, w: st ? [st.w, st.l, st.t] : null, at: Date.now() }; };

  /* ---------- 브라우저 저장 ---------- */
  let idb = null;
  const open = () => idb || (idb = new Promise((ok, no) => { try { const q = indexedDB.open(KEY, 1); q.onupgradeneeded = () => q.result.createObjectStore('sv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); } catch (e) { no(e); } }));
  const tx = async (m, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('sv', m), r = f(t.objectStore('sv')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
  const loc = {
    async put(id, m, d) { try { await tx('readwrite', s => s.put({ m, d }, id)); return true; } catch (e) { try { localStorage.setItem(KEY + ':' + id, JSON.stringify({ m, d })); return true; } catch (_) { return false; } } },
    async get(id) { try { const r = await tx('readonly', s => s.get(id)); if (r) return r; } catch (e) { /* 다음 방법 */ } try { const r = localStorage.getItem(KEY + ':' + id); return r ? JSON.parse(r) : null; } catch (e) { return null; } },
    async all() { const o = []; try { const r = await tx('readonly', s => s.getAll()); for (const x of r || []) if (x && x.m) o.push(x.m); } catch (e) { /* 없음 */ } try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(KEY + ':g')) { const x = JSON.parse(localStorage.getItem(k)); if (x && x.m && !o.some(y => y.id === x.m.id)) o.push(x.m); } } } catch (e) { /* 없음 */ } return o; },
    async del(id) { try { await tx('readwrite', s => s.delete(id)); } catch (e) { /* 없음 */ } try { localStorage.removeItem(KEY + ':' + id); } catch (e) { /* 없음 */ } }
  };
  /* ---------- 계정 저장소 ---------- */
  const col = () => V.cloud.db.collection('data/users/' + V.cloud.uid), doc = k => V.cloud.db.doc('data/users/' + V.cloud.uid + '/' + k);
  const cl = {
    async put(id, m, d) { const g = ((V.gen[id] || 0) + 1) % 2, n = Math.ceil(d.length / CH); for (let i = 0; i < n; i++) await doc(`c-${id}-${g}-${i}`).set({ d: d.slice(i * CH, (i + 1) * CH) }); await doc('m-' + id).set({ k: 'm', m, g, n }); V.gen[id] = g; },
    async get(id) { const s = await doc('m-' + id).get(); if (!s.exists) return null; const { g, n, m } = s.data(); let d = ''; for (let i = 0; i < n; i++) { const c = await doc(`c-${id}-${g}-${i}`).get(); if (!c.exists) return null; d += c.data().d; } V.gen[id] = g; return { m, d }; },
    async all() { const q = await col().where('k', '==', 'm').get(); return q.docs.map(x => { const d = x.data(); V.gen[d.m.id] = d.g; return Object.assign({}, d.m, { cloud: 1 }); }); },
    async del(id) { let n = 4; try { const s = await doc('m-' + id).get(); if (s.exists) n = Math.max(4, s.data().n + 2); } catch (e) { /* 기본값으로 */ } for (const g of [0, 1]) for (let i = 0; i < n; i++) { try { await doc(`c-${id}-${g}-${i}`).delete(); } catch (e) { /* 없으면 넘어간다 */ } } try { await doc('m-' + id).delete(); } catch (e) { /* 없음 */ } }
  };
  V.gen = {};
  const merge = a => { const o = {}; for (const m of a) if (m && m.id && (!o[m.id] || o[m.id].at < m.at)) o[m.id] = m; V.metas = Object.values(o).sort((x, y) => y.at - x.at); if (V.on) V.on(); };
  V.init = async () => {
    const l = await loc.all(); V.ready = true; merge(l);
    try { const c = root.claude; if (!c || !c.use) return; const [db, us] = await Promise.all([c.use('db'), c.use('user')]); if (!db || !us) return; const uid = await us.id(); if (!uid) return; V.cloud = { db, uid }; merge(l.concat(await cl.all())); if (V.onrec) V.onrec(await V.recGet()); } catch (e) { V.err = 1; }
  };
  /* 놀이 기록과 업적(ui-rec.js). 저장 파일과 별개로 문서 하나에 담는다 */
  V.recPut = async j => { if (V.cloud) try { await doc('rec').set({ k: 'r', j }); } catch (e) { V.err = 1; } };
  V.recGet = async () => { const s = await doc('rec').get(); return s.exists ? s.data().j : null; };
  let run = null, nx = null, lastC = 0, timer = 0;
  /* 저장. cloud 를 요구하지 않으면 계정 저장은 75초에 한 번만 */
  V.save = async (S, force) => {
    if (run) { /* 저장 중이면 끝난 뒤 가장 새 상태로 한 번 더 */ if (!nx) { nx = { f: false }; nx.p = run.then(() => { const f = nx.f, X = FC.UI.S; nx = null; return V.save(X && X.mode !== 'fr' ? X : S, f); }); } nx.f = nx.f || force === true; return nx.p; }
    run = (async () => {
      try {
        const m = V.meta(S), d = await V.pack(S), ok = await loc.put(S.id, m, d); V.last = { id: S.id, code: d }; let c = false; const due = Date.now() - lastC > 75000;
        if (V.cloud && (force === true || due)) { try { await cl.put(S.id, m, d); c = true; lastC = Date.now(); m.cloud = 1; } catch (e) { V.err = 1; } } else if (V.cloud) { clearTimeout(timer); timer = setTimeout(() => { if (FC.UI.S && FC.UI.S.id === S.id) V.save(FC.UI.S, true); }, 76000); }
        merge([m].concat(V.metas.filter(x => x.id !== S.id))); V.st = ok || c ? 'ok' : 'no'; return { ok, c };
      } finally { run = null; }
    })(); return run;
  };
  V.load = async id => { let a = await loc.get(id), b = null; const m = V.metas.find(x => x.id === id); if (V.cloud && (!a || (m && m.cloud && m.at > a.m.at))) { try { b = await cl.get(id); } catch (e) { V.err = 1; } } const x = b && (!a || b.m.at > a.m.at) ? b : a; if (!x) throw new Error('저장 파일을 찾지 못했습니다.'); return V.unpack(x.d); };
  V.del = async id => { V.metas = V.metas.filter(m => m.id !== id); await loc.del(id); if (V.cloud) await cl.del(id); if (V.on) V.on(); };
  V.boot = S => { FC.R = new FC.Rng((S.rs || Date.now()) >>> 0); if (!FC.L.TN) FC.L.TN = {}; return S; };
})(typeof window !== 'undefined' ? window : globalThis);

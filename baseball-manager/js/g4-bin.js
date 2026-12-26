/* 3D 자료 꾸러미: base64 스크립트로 싣기 때문에 파일을 더블클릭해 열어도 그대로 돈다 */
(function () {
  const FC = window.FC = window.FC || {}, S = {}, W = {}, IMG = {};
  const T = { i16: Int16Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array, f32: Float32Array };
  function raw(b) { const s = atob(b), n = s.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i); return u; }
  const Bin = FC.Bin = {
    base: 'm3/', ver: '2', hv: '3', pv: '3', /* 자료를 고쳐 올릴 때 올리는 번호. hv 는 얼굴(h-…), pv 는 그 얼굴로 만든 초상판(p-…)만: 하나를 고쳤다고 나머지까지 다시 받지 않게 */
    put(name, meta, b64) { S[name] = { meta, b64 }; if (W[name]) { W[name].ok(); } },
    has: n => !!S[n],
    /* 스크립트 태그로 불러온다. 실패하면 1, 2, 4, 8, 16초를 쉬어 가며 다시 시도한다(지하철·승강기에서 통신이 잠깐 끊기는 때) */
    load(name) {
      if (S[name]) return Promise.resolve(); if (W[name]) return W[name].p;
      const w = W[name] = {}; w.p = new Promise((ok, no) => {
        w.ok = ok; let k = 0;
        const go = () => { const s = document.createElement('script'); s.async = true; s.src = Bin.base + name + '.js?v=' + (/^h-/.test(name) ? Bin.hv : /^p-/.test(name) ? Bin.pv : Bin.ver); s.onerror = () => { s.remove(); if (++k < 6) setTimeout(go, 500 * 2 ** k); else { delete W[name]; no(new Error(name)); } }; s.onload = () => { if (!S[name]) s.onerror(); }; document.head.appendChild(s); };
        go();
      }); return w.p;
    },
    /* 풀린 배열 묶음 */
    get(name) {
      const e = S[name]; if (!e) return null; if (e.o) return e.o;
      const u = raw(e.b64), o = { meta: e.meta }; e.u = u; e.b64 = null;
      for (const k in e.meta.m) { const [off, n, t] = e.meta.m[k]; o[k] = t === 'img' ? new Blob([u.subarray(off, off + n)], { type: u[off] === 0x89 ? 'image/png' : u[off] === 0x52 ? 'image/webp' : 'image/jpeg' }) : new T[t](u.buffer, off, n); }
      return e.o = o;
    },
    img(name, k, pa) {
      const id = name + '/' + k; if (IMG[id]) return IMG[id];
      return IMG[id] = Bin.load(name).then(() => {
        const b = Bin.get(name)[k];
        if (window.createImageBitmap) return createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: pa || 'none', colorSpaceConversion: 'none' }).catch(() => viaImg(b));
        return viaImg(b);
      }).catch(e => { delete IMG[id]; throw e; });
    }
  };
  function viaImg(b) {
    return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.translate(0, c.height); g.scale(1, -1); g.drawImage(im, 0, 0); ok(c); }; im.onerror = no; im.src = r.result; }; r.readAsDataURL(b); });
  }
})();

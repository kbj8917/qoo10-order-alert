/* 승부처 조작. 직접 경기에서 수비할 때는 몸을 날릴 순간을, 공격할 때는 주자를 홈으로 보낼지를 정한다.
   타구가 나간 뒤에 결과를 정하므로, 3D 연출(G3.Show.hit)이 먼저 움직이고 여기서 고른 값으로 엔진이 결과를 낸다 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { L, Snd, Cast, esc, clamp, lerp } = FC, A = U.act, $ = U.$, tn = L.tn;
  const WIN = [.092, .068, .048], SLOW = .36, FN = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수' }, GO = [.80, .66, .42];

  /* 이번 타구에 고를 것이 있으면 그 내용을 돌려준다 */
  U.late = (G, z) => {
    const g = G.g, q = U.dq(G), me = G.side && g[G.side]; if (!z || !me || G.hero || !(G.dir || G.dn) || !G.f || !G.f.is3 || q.cfg.fd || !G.f.diveTry) return null;
    const b = g.batter, on = g.bs.map(u => u && u.id), ev = { t: 'pa', prov: 1, inn: g.inn, top: g.top, b: b.id, p: g.pitcher.id, runs: [], out0: g.out, out1: g.out, bs0: on, sc0: [g.a.r, g.h.r], sc1: [g.a.r, g.h.r] }, run = (n, sp) => { const m = []; for (let i = 2; i >= 0; i--) if (on[i]) m.push({ id: on[i], from: i + 1, to: sp === i + 1 ? 4 : Math.min(4, i + 1 + n), out: false }); m.push({ id: b.id, from: 0, to: n, out: false }); return m; };
    if (g.bat === me) {
      const o = g.sendOdds(z); if (!o || o.p > .95 || o.p < .22) return null; const tag = z.k === 'O'; Object.assign(ev, { z, k: z.k, moves: tag ? [{ id: b.id, from: 0, to: 1, out: true }] : run(z.k === '2B' ? 2 : 1, o.from) });
      return make(G, { kind: tag ? 'tag' : 'send', id: o.id, o, ev, fp: g.fld.pl[g.fld.def[z.f]], fk: z.f, z: v => Object.assign({}, z, { snd: g.send(o, v === 'go' ? 1 : v === 'no' ? 0 : o.p > GO[g.out]) }) });
    }
    if (g.fld !== me) return null; const c = g.diveOf(z); if (!c) return null; const p = g.fld.pl[g.fld.def[c.f]]; Object.assign(ev, { z: c.z.no, k: '1B', moves: run(1, g.out === 2 ? 2 : 0) });
    return make(G, { kind: 'dive', f: c.f, p, two: g.out === 2, W: WIN[q.cfg.lv] * clamp(1 + (g.fr(g.fld, c.f) - 11) * .024, .8, 1.25), ev, z: r => c.z[r] || c.z.no });
  };
  function make(G, o) {
    const T = Object.assign(o, { G, hit: null, up: 0, open: x => open(T, x), shut: r => shut(T, r), done: ev => done(T, ev) }); return T;
  }

  /* ---------- 화면 ---------- */
  function open(T, x) {
    const { G } = T, st = G.f.st, s = $('#mst'), mx = $('#mx'), ov = $('#mov'); if (T.up || U.G !== G || G.skip || !s) return; T.up = 1; T.x = x; G.clu = T; s.classList.add('hand'); mx.classList.add('hand'); U.mLower(G); U.ctl(G); { const a = s.getBoundingClientRect(), b = $('#mct').getBoundingClientRect(); G.f.cov = b.height ? clamp((a.bottom - b.top) / a.height, 0, .5) : 0; } /* 조작부가 가리는 높이. 카메라가 그만큼 비켜 준다 */
    const p = T.kind === 'dive' ? T.p : G.g.bat.pl[T.id], first = !(U.dq(G).ms || {})['clu' + (T.kind === 'dive' ? 'd' : 's')]; if (T.kind === 'dive') { ov.innerHTML = first ? `<div class="dq on"><b>몸을 날려 잡으세요</b><span>노란 원이 흰 원과 겹칠 때 누르세요</span></div>` : ''; Snd.tick(1); } T.nm = p ? p.n : '';
    const mk = () => { const a = U.dq(G).ms || (U.dq(G).ms = {}); a['clu' + (T.kind === 'dive' ? 'd' : 's')] = 1; }, take = v => { if (T.hit) return; mk(); if (T.kind === 'dive') { T.hit = { e: x.now() - x.t1 - (T.tc ? .034 : .012) * SLOW }; Snd.tick(clamp(1 - Math.abs(T.hit.e) / T.W, 0, 1)); } else { T.hit = { v }; st.slow = 1; Snd.ok(); U.ctl(G); setTimeout(() => { if (T.off) T.off(); }, 520); } }; T.take = take;
    const dn = e => { if (e.button > 0) return; const b = e.target.closest && e.target.closest('button'); if (b && b.dataset.d !== 'dv') return; if (T.kind !== 'dive') return; e.preventDefault(); T.tc = e.pointerType === 'touch'; take(); };
    const kd = e => { const d = $('#dlg'); if (d && d.open) return; const k = e.key; if (T.kind === 'dive') { if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat) take(); } } else if (k === 'ArrowUp') { e.preventDefault(); take('go'); } else if (k === 'ArrowDown') { e.preventDefault(); take('no'); } };
    s.addEventListener('pointerdown', dn); const dk = $('#mct'); if (dk) dk.addEventListener('pointerdown', dn); document.addEventListener('keydown', kd);
    const post = st.post; if (T.kind === 'dive') st.post = (g, W, H) => { st.clearOv(); ring(T, g, W, H); }; const un = st.every(() => { if (T.kind === 'dive') return; const u = $('#clut'); if (u) u.style.width = `${clamp(1 - (x.now() - x.t0) / Math.max(.1, x.t1 - x.t0), 0, 1) * 100}%`; map(T); });
    T.off = () => { T.off = null; un(); G.f.cov = .1; s.removeEventListener('pointerdown', dn); if (dk) dk.removeEventListener('pointerdown', dn); document.removeEventListener('keydown', kd); if (T.kind === 'dive') { st.post = post; st.clearOv(); } if (G.clu === T) G.clu = null; if (U.G === G) { s.classList.remove('hand'); mx.classList.remove('hand'); if (mx.classList.contains('ply')) { $('#mct').innerHTML = ''; if (G.rest) G.rest(); } else U.ctl(G); } };
  }
  /* 홈 승부가 정해졌다. 고르지 않았으면 코치가 정한 쪽을 보여 주고 조작부를 닫는다 */
  function done(T, ev) {
    if (T.kind === 'dive' || !T.off || T.hit) return; T.hit = { v: ev.moves.some(m => m.id === T.id && m.to === 4) ? 'go' : 'no', auto: 1 }; U.ctl(T.G); setTimeout(() => { if (T.off) T.off(); }, 900);
  }
  /* 작은 지도: 주자, 공, 공을 쫓는 야수 */
  function map(T) {
    const c = $('#clum'), f = T.G.f; if (!c || !f || !f.R) return; const k = Math.min(2, root.devicePixelRatio || 1), W = 132, H = 104; if (c.width !== W * k) { c.width = W * k; c.height = H * k; } const g = c.getContext('2d'), R = f.R.concat(f.B ? [f.B] : []), X = x => W / 2 + x * .94, Y = y => H - 9 - y * .94;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#2F7A3C'; g.beginPath(); g.moveTo(X(0), Y(-3)); g.lineTo(X(-66), Y(63)); g.quadraticCurveTo(X(0), Y(136), X(66), Y(63)); g.closePath(); g.fill(); g.fillStyle = '#B5794A'; g.beginPath(); g.moveTo(X(0), Y(-4)); g.lineTo(X(-26), Y(22)); g.quadraticCurveTo(X(0), Y(62), X(26), Y(22)); g.closePath(); g.fill(); g.fillStyle = '#2F7A3C'; g.beginPath(); g.moveTo(X(0), Y(5)); g.lineTo(X(-15), Y(20)); g.lineTo(X(0), Y(35)); g.lineTo(X(15), Y(20)); g.closePath(); g.fill();
    g.fillStyle = '#fff'; for (const [x, y] of [[0, 0], [19.4, 19.4], [0, 38.8], [-19.4, 19.4]]) { g.save(); g.translate(X(x), Y(y)); g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6); g.restore(); }
    const dot = (x, y, r, a, b, w) => { g.beginPath(); g.arc(clamp(X(x), 5, W - 5), clamp(Y(y), 5, H - 5), r, 0, 7); g.fillStyle = a; g.fill(); g.lineWidth = w; g.strokeStyle = b; g.stroke(); }, me = FC.TEAMS[T.G.g.bat.id], op = FC.TEAMS[T.G.g.fld.id], q = f.F[T.fk]; if (q) dot(q.x, q.y, 4, op.c, '#fff', 1.2);
    for (const m of R) if (m && !m.off) dot(m.x, m.y, m.id === T.id ? 6 : 4, me.c, m.id === T.id ? '#FFD83D' : '#fff', m.id === T.id ? 2.6 : 1.4); const b = f.bp; dot(b[0], b[1], 3.2, '#fff', '#141A17', 1.6);
  }
  /* r: 몸 날리기의 결과. 타이밍을 잠깐 보여 준다 */
  function shut(T, r) {
    if (T.off) T.off(); const { G } = T, ov = $('#mov'); if (T.kind !== 'dive' || !ov || U.G !== G || !T.up) return; if (!T.hit) { ov.innerHTML = ''; return; }
    const v = T.hit.e / T.W, t = r === 'ok' ? '정확했습니다' : v < 0 ? '너무 빨랐습니다' : '너무 늦었습니다'; ov.innerHTML = `<div class="dq on" role="status"><b class="${r === 'ok' ? 'g' : 'y'}">${r === 'ok' ? '호수비' : '놓쳤습니다'}</b><span>${FN[T.f]} ${esc(T.nm)}</span><div class="tg" role="img" aria-label="${t}"><i></i><u style="left:${clamp(50 + v * 24, 3, 97)}%"></u></div><div class="tg-l"><small>빠름</small><strong>${t}</strong><small>늦음</small></div></div>`; setTimeout(() => { const e = $('#mov'); if (e && U.G === G && !G.du && !G.clu) e.innerHTML = ''; }, 1700);
  }
  /* 야수를 둘러싼 원 두 개. 치기와 같은 규칙이다 */
  function ring(T, g, W, H) {
    const x = T.x, t = x.now(), [cx, cy] = x.px(), R0 = clamp(Math.min(W, H) * .058, 27, 44), k = clamp((t - x.t0) / (x.t1 - x.t0), 0, 1.35), R1 = k <= 1 ? lerp(R0 * 3.6, R0, k) : R0 * (1 - (k - 1) * 1.6); if (T.hit) { g.lineWidth = 5; g.strokeStyle = Math.abs(T.hit.e) <= T.W ? '#7BDC96' : '#FFD257'; g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.stroke(); return; }
    const near = Math.abs(t - x.t1) < T.W; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.30)'; g.beginPath(); g.arc(cx, cy, R0 + 1, 0, 7); g.stroke(); g.lineWidth = 2.6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(cx, cy, R0, 0, 7); g.stroke(); if (near) { g.globalAlpha = .28; g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1; } g.lineWidth = near ? 6 : 4; g.strokeStyle = near ? '#fff' : '#FFD83D'; g.beginPath(); g.arc(cx, cy, Math.max(3, R1), 0, 7); g.stroke();
  }
  /* 몸을 날리는 장면은 단추가 야수의 발치를 가리지 않게 화면을 밀어 올리고, 공이 다가오면 조금 더 가까이 잡는다 */
  const SH = FC.G3 && FC.G3.Show && FC.G3.Show.prototype, vd0 = SH && SH.vDive; if (vd0) SH.vDive = function (m) { const v = vd0.call(this, m); v.oy = -clamp((this.cov || 0) * .55, .05, .20); v.h *= .90; v.w *= .90; return v; };
  A.clu = v => { const T = U.G && U.G.clu; if (T && T.take) T.take(v); };
  /* 조작부 */
  U.cluDock = G => {
    const T = G.clu, v = T.hit && T.hit.v; if (T.kind === 'dive') return '<div class="dk-h clu"><button class="sw" data-d="dv">몸 날리기</button></div>';
    const b = T.kind === 'tag' ? 3 : T.o.from, p = G.g.bat.pl[T.id], q = T.fp, a = T.hit && T.hit.auto, stay = T.kind === 'tag' ? '3루에 머물기' : '3루에서 멈추기', bt = (k, t, c, x) => `<button class="sw${c}" data-a="clu" data-v="${k}" aria-pressed="${v === k}" ${v ? 'disabled' : ''}>${t}${x}</button>`;
    return `<div class="dk-h clu"><div class="clu-h"><canvas id="clum" role="img" aria-label="주자와 공의 위치"></canvas><div class="clu-i"><h3 role="status">${a ? `코치가 ${v === 'go' ? '홈으로 보냈습니다' : '멈춰 세웠습니다'}` : T.kind === 'tag' ? '잡히면 홈으로 뛸까요?' : '홈까지 달릴까요?'}</h3><p><span>${b}루 주자 <b>${esc(p.n)}</b></span><em>주력 ${Math.round(p.a.spd)}</em></p>${q ? `<p><span>${FN[T.fk]} <b>${esc(q.n)}</b></span><em>어깨 ${Math.round(q.a.arm)}</em></p>` : ''}<div class="clu-t" aria-hidden="true"><i id="clut"></i></div></div></div><div class="clu-b">${bt('go', '홈으로 달리기', '', `<small>살 확률 ${Math.round(T.o.p * 100)}%</small>`)}${bt('no', stay, ' n', '')}</div></div>`;
  };
  void Cast; void tn;
})(typeof window !== 'undefined' ? window : globalThis);

/* 선수 모드의 직접 조작 화면. 3D 무대(G3.Show) 위에서 타석은 포수 뒤에서, 투구는 외야 중계 시점과 조준판으로 보여 준다.
   ui-duel.js 는 이 클래스와 2D 화면(FC.Duel2)을 같은 이름으로 부른다 */
(function (root) {
  'use strict';
  const FC = root.FC, G3 = FC.G3; if (!root.THREE || !G3 || !G3.Show) return;
  const { clamp, lerp } = FC, { CLIPS: C, POSES: S } = G3, now = () => performance.now(), CZ = .77, HW = .25, HH = .285;
  const COL = { B: '#37B45C', L: '#F2B200', S: '#F2B200', F: '#EE8234', X: '#4A8FF0', H: '#E5483C' };

  class Duel3 {
    /* f: Show, o: {bat 내가 타자인가, hot 약점·강점 9칸} */
    constructor(f, o) {
      this.f = f; this.st = f.st; this.bat = !!o.bat; this.hot = o.hot || null; this.is3 = true; this.marks = []; this.aim = this.ring = this.fb = null; this.id = 0; this.ab = false; this.tf = now(); this.ts = 0;
      f.busy = true; f.hid++; f.sync(); f.busy = true; f.ready(0); const st = this.st; st.sp = st.slow = st.hur = 1; st.calm = .35; this.show(false); st.cut(this.view(1.12)); st.go(this.view(), .7); st.post = (g, W, H) => this.paint(g, W, H); this.un = st.every(() => { this.tf = now(); this.ts = st.time; });
      { const e = root.document && root.document.getElementById('mst'); if (e) e.dataset.hb = this.bat ? this.L ? 'l' : 'r' : ''; } /* 가로 휴대전화에서 판정 글자가 타자 얼굴을 비켜 가게(play.css) */
    }
    show(v) { const f = this.f; for (const m of [f.F.C, f.U[0]]) if (m) m.off = this.bat && !v; for (const m of [f.U[2], f.R[1]]) if (m) m.off = !this.bat && !v; }
    stop() { if (this.dead) return; this.dead = true; this.ab = true; const X = this.con && this.hold; if (X) this.f.soft = { bat: this.bat, hs: this.hs, off: () => this.show(true) }; else this.show(true); if (this.un) this.un(); const st = this.st; st.post = this.f.pnt || null; st.clearOv(); st.calm = 0; st.slow = X && this.hs ? .4 : 1; if (this.f.st.ball) this.f.st.ball.sz = 1; }
    get L() { return this.f.L; }
    get narrow() { return this.st.W < 620 || this.st.W / this.st.H < 1.12; }
    /* 가로로 든 휴대전화: 아래쪽 스윙 단추가 존을 가리지 않게 화면을 위로 민다 */
    get low() { return this.st.H < 460 && !this.narrow; }
    view(k = 1) {
      const n = this.narrow, s = this.L ? 1 : -1; if (this.bat) return { p: [0, -6.8, 1.84], t: [0, .2, n ? 1.06 : 1.15], h: (n ? .96 : 1.10) * k, w: (n ? .74 : .80) * k, s: 16, ox: n ? -s * .13 : -s * .05, oy: this.low ? -.10 : 0, ap: .07, nb: .3 }; /* 조리개를 조여 18미터 앞 투수의 얼굴과 손도 또렷하게 */
      return { p: [-9.5, 126, 8.1], t: [.02, 8.2, 1.28], h: (n ? 2.7 : 2.35) * k, w: (n ? 1.75 : 2.5) * k, s: 15, nr: 63, ox: n ? -.17 : -.13, oy: n ? .02 : 0 };
    }
    /* 조준판(투구) */
    get pad() { const { W, H } = this.st, n = this.narrow, b = this.pb; if (b) { const s = Math.min(b.w / 3.7, b.h / 4.218), hh = s * 1.14; return { s, hh, x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h }; } const s = n ? clamp(Math.min(W * .098, H * .092), 34, 46) : clamp(Math.min(W * .062, H * .105), 44, 66), hh = s * 1.14, w = s * 3.7, h = hh * 3.7; return { s, hh, x: W - w / 2 - (n ? 8 : 18), y: H - h / 2 - (n ? 54 : 20), w, h }; }
    /* 존 좌표 ↔ 화면. 투구할 때는 투수가 보는 방향이라 좌우를 뒤집는다 */
    px(x, y) { if (!this.bat) { const p = this.pad; return [p.x - x * p.s, p.y - y * p.hh]; } const a = this.st.pr2(x * HW, .2, CZ + y * HH); return [a[0], a[1]]; }
    get zw() { return Math.abs(this.px(1, 0)[0] - this.px(0, 0)[0]); }
    at(cx, cy) { const b = this.st.ov.getBoundingClientRect(), x = cx - b.left, y = cy - b.top; if (!this.bat) { const p = this.pad; return { x: clamp((p.x - x) / p.s, -1.75, 1.75), y: clamp((p.y - y) / p.hh, -1.7, 1.7), in: Math.abs(x - p.x) < p.w * .62 && Math.abs(y - p.y) < p.h * .62 }; } const q = this.st.un(x, y, .2); return { x: clamp(q[0] / HW, -2.4, 2.4), y: clamp((q[1] - CZ) / HH, -2.2, 2.4), in: true }; }
    /* 매 화면마다 fn(ms). true 를 돌려주면 끝난다 */
    loop(fn) { const st = this.st; this.t0 = st.time; return new Promise(r => { let un = null; const f = () => { if (!st.on || this.ab || this.dead || fn((st.time - this.t0) * 1000)) { if (un) un(); r(); } }; un = st.every(f); if (!st.on) f(); }); }
    /* 입력이 들어온 시각을 지금 돌고 있는 loop 의 ms 로 */
    ms(t) { return (this.ts - this.t0) * 1000 + clamp(t - this.tf, -60, 60); }
    draw() { }
    set rg(q) { this.ring = q; }
    async out() { }

    /* ---------- 투구 동작 ---------- 공이 손을 떠날 때 끝난다. lead: 놓기 몇 초 전에 불러 줄지 */
    async windup(o = {}) {
      const f = this.f, st = this.st, P = f.F.P, B = f.B, on = f.R.some(Boolean), cl = P.a.pitchClip(on), id = ++this.id, ok = () => id === this.id && !this.ab && !this.dead; this.ok = ok; this.rel = cl.rel; this.mk = null;
      f.ready(.2); f.ball('none'); if (this.bat) st.ball.sz = 1.25; await st.wait(o.wait == null ? .35 : o.wait); if (!ok()) return false;
      P.a.play(cl, { fade: .12, end: () => { if (ok() || this.id === id + 0) { P.bake(); P.a.pose(S.ready, .42); const md = P.a.mode; st.wait(.62).then(() => { if (P.a.mode === md && P.on && !P.m && !this.dead) P.a.pose(S.stand, .6); }); } } }); f.hold(P, 't'); if (o.on) o.on(cl.rel);
      if (this.bunt) st.wait(Math.max(0, cl.rel - .25)).then(() => { if (ok()) { B.a.play(C.bunt, { fade: .12 }); B.tr = f.L ? -1.2 : 1.2; } }); else { const ld = B.a.loadD ? B.a.loadD() : .46; st.wait(Math.max(0, cl.rel + .26 - ld)).then(() => { if (ok()) B.a.play(C.load, { fade: .14, d: ld }); }); }
      await st.wait(cl.rel); return ok();
    }
    /* 공을 놓는다. p {c,v,x,y}, T ms. 이후 pos(u) 로 공을 옮긴다 */
    throw(p, T) { const f = this.f, P = f.F.P; this.r0 = P.hand(P.a.thr); this.path = f.path(p, this.r0); if (f.hb) { f.hb.ball = 0; f.hb = null; } this.p = p; this.T = T; this.sw = null; f.bl = { m: 'free' }; const b = this.st.ball; b.show(true); b.tail(this.bat ? '#ffffff' : (FC.PITCH[p.c] || {}).c || '#fff', this.bat ? .34 : .40, this.bat ? .8 : .9, this.bat ? .040 : .10); /* 타석에서는 카메라에 번지는 만큼만 */ this.pos(0); if (!this.bat && f.F.C) { f.mitt(f.F.C, p, T / 1000); f.mz = this.path(this.endU); } }
    pos(u) { this.st.ball.at(...this.path(u)); }
    get endU() { return 1 + 1.22 / (this.r0[1] - .2); }
    /* 휘두르기. 맞는 순간까지 d 초 */
    swing(p, md, d = .085) { const f = this.f, B = f.B, c = md === 'p' ? C.swingP : md === 'c' ? C.swingS : C.swing; B.a.play(c, { fade: .035, t: Math.max(0, c.hit - d), end: () => { if (this.ok && this.ok() && !this.con) B.a.pose(f.stance(), .45, { wag: 1 }); } }); f.aimBat(B, p); this.sw = 1; }
    pass(p) { const f = this.f, B = f.B; if (this.bunt) return; B.a.play(C.take, { fade: .08, end: () => { if (this.ok && this.ok()) B.a.pose(f.stance(), .3, { wag: 1 }); } }); }
    /* 방망이에 맞은 순간. g: 0~1 얼마나 잘 맞았나 */
    contact(p, x, g = .5) { const st = this.st, f = this.f, q = st.ball.p.slice(); this.con = x === 'X'; f.cp = [clamp(q[0], -.6, .6), clamp(q[1], -.5, 1), clamp(q[2], .25, 1.6)]; if (f.B && f.B.a.strike) f.B.a.strike(); if (!this.con) { this.hold = 0; st.fx.puff(q[0], q[1], q[2], .38); return; }
      /* 잘 맞을수록 잠깐 더 멈춘다. hs 2 정타, 1 좋은 타구, 0 빗맞음. 풀리는 것은 타구 연출(hit)이 맡는다 */
      const h = this.hs = g > .9 ? 2 : g >= .6 ? 1 : 0; this.hold = [30, 70, 130][h]; st.fx.puff(q[0], q[1], q[2], [.40, .52, .66][h]); st.fx.tick(.03); st.shake([.25, .7, 1.1][h]); st.slow = [.3, .05, .03][h]; if (h > 1) st.flashTo('#fff', .07, 20); /* 실제 화면에는 번쩍임이 없다. 정타만 아주 옅게 */ }
    async foul() { const f = this.f; this.con = false; this.show(true); this.show(false); await f.foul(f.cp, () => !this.ab && !this.dead); }
    grab(p) { const f = this.f, st = this.st, q = st.ball.p; if (!this.bat && f.F.C) f.hold(f.F.C, 'g'); else st.ball.show(false); st.fx.dust(q[0], q[1], q[2], 4, [.85, .8, .7], .4); this.mk = p; }
    ump(k3) { if (this.bat) return; const u = this.f.U[0]; if (u) u.a.play(k3 ? C.punch : C.strike, { fade: .1, end: () => !this.dead && u.a.pose(S.umpUp, .2) }); }
    hbp() { const B = this.f.B; B.a.play(G3.CLIPS.hbp || C.take, { fade: .06 }); }

    /* ---------- 무대 위에 겹쳐 그리는 것 ---------- */
    paint(g, W, H) {
      this.st.clearOv(); if (this.dead || this.con) return; if (this.bat) this.pzone(g); else this.ppad(g); void W; void H;
    }
    box(g, a, b, c, d) { g.beginPath(); g.moveTo(...this.px(a, b)); g.lineTo(...this.px(c, b)); g.lineTo(...this.px(c, d)); g.lineTo(...this.px(a, d)); g.closePath(); }
    pzone(g) {
      const zw = this.zw, r0 = Math.max(8, zw * .15); g.lineJoin = 'round'; this.box(g, -1, -1, 1, 1); g.fillStyle = 'rgba(255,255,255,.055)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.28)'; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = 'rgba(255,255,255,.95)'; g.stroke();
      g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.34)'; g.beginPath(); for (const k of [-1 / 3, 1 / 3]) { g.moveTo(...this.px(k, -1)); g.lineTo(...this.px(k, 1)); g.moveTo(...this.px(-1, k)); g.lineTo(...this.px(1, k)); } g.stroke(); this.dots(g, r0);
      const a = this.aim; if (a && !this.fb) { const [x, y] = this.px(a.x, a.y), r = a.r * zw; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.30)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = 2.6; g.strokeStyle = a.c || '#fff'; g.stroke(); g.globalAlpha = .16; g.fillStyle = a.c || '#fff'; g.fill(); g.globalAlpha = 1; g.lineWidth = 2; g.beginPath(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + i * r * .72, y + j * r * .72); g.lineTo(x + i * r * 1.1, y + j * r * 1.1); } g.stroke(); g.fillStyle = a.c || '#fff'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
      const q = this.ring; if (q) { const [x, y] = this.px(q.x, q.y), R1 = q.r * zw, R0 = q.r0 * zw; g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x, y, R0, 0, 7); g.stroke(); const near = Math.abs(R1 - R0) < zw * .10; g.lineWidth = near ? 5 : 3.4; g.strokeStyle = near ? '#fff' : '#FFD83D'; g.beginPath(); g.arc(x, y, Math.max(2, R1), 0, 7); g.stroke(); }
      const b = this.fb; if (b) { if (b.at) { const [x, y] = this.px(b.at.x, b.at.y); g.setLineDash([5, 4]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(x, y, b.r * zw, 0, 7); g.stroke(); g.setLineDash([]); const [u, v] = this.px(b.p.x, b.p.y); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); } }
    }
    dots(g, r0) { const n = this.marks.length; this.marks.forEach((m, i) => { const [x, y] = this.px(m.x, m.y), l = i === n - 1; g.globalAlpha = l ? 1 : .62; g.fillStyle = COL[m.r] || '#fff'; g.beginPath(); g.arc(x, y, l ? r0 * 1.12 : r0 * .92, 0, 7); g.fill(); g.lineWidth = l ? 2 : 1; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = l ? 1 : .9; g.fillStyle = '#fff'; g.font = `700 ${Math.max(11, r0 * 1.15)}px Pretendard,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, x, y + .5); g.globalAlpha = 1; }); }
    ppad(g) {
      const p = this.pad, x0 = p.x - p.w / 2, y0 = p.y - p.h / 2, a = this.aim, q = this.ring; g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 4; g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, p.w, p.h, 12); else g.rect(x0, y0, p.w, p.h); g.fill(); g.restore(); g.save(); g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, p.w, p.h, 12); else g.rect(x0, y0, p.w, p.h); g.clip();
      const cw = p.s * 2 / 3, ch = p.hh * 2 / 3; if (this.hot) this.hot.forEach((v, i) => { const x = p.x - p.s + (2 - i % 3) * cw, y = p.y - p.hh + Math.floor(i / 3) * ch, k = clamp(Math.abs(v), 0, 1); if (k < .12) return; g.fillStyle = v > 0 ? `rgba(226,62,52,${.12 + k * .46})` : `rgba(40,110,214,${.12 + k * .44})`; g.fillRect(x, y, cw, ch); });
      g.strokeStyle = 'rgba(20,26,23,.22)'; g.lineWidth = 1; g.beginPath(); for (const k of [-1 / 3, 1 / 3]) { g.moveTo(p.x + k * p.s, p.y - p.hh); g.lineTo(p.x + k * p.s, p.y + p.hh); g.moveTo(p.x - p.s, p.y + k * p.hh); g.lineTo(p.x + p.s, p.y + k * p.hh); } g.stroke(); g.lineWidth = 2; g.strokeStyle = '#141A17'; g.strokeRect(p.x - p.s, p.y - p.hh, p.s * 2, p.hh * 2);
      /* 타자가 서 있는 쪽 */ g.fillStyle = 'rgba(20,26,23,.62)'; g.font = `700 ${this.narrow ? 12 : 13}px Pretendard,sans-serif`; g.textBaseline = 'middle'; const L = this.L; g.textAlign = L ? 'left' : 'right'; g.fillText('타자', L ? x0 + 7 : x0 + p.w - 7, y0 + 13); this.dots(g, Math.max(6.5, p.s * .15));
      if (a) { const [x, y] = this.px(a.x, a.y), r = a.r * p.s; g.lineWidth = 2.6; g.strokeStyle = '#141A17'; g.setLineDash(a.dash ? [5, 4] : []); g.beginPath(); g.arc(x, y, Math.max(6, r), 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = .14; g.fillStyle = '#141A17'; g.fill(); g.globalAlpha = 1; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.lineWidth = 2; g.stroke(); }
      if (q) { const [x, y] = this.px(q.x, q.y), near = Math.abs(q.r - q.r0) < .16; g.lineWidth = near ? 6 : 4; g.strokeStyle = near ? '#1F9D4C' : '#E8452F'; g.beginPath(); g.arc(x, y, Math.max(2, q.r * p.s), 0, 7); g.stroke(); }
      g.restore();
    }
  }
  /* 직접 친 타구: 먼 곳에서 잡아야 하는 야수는 뛰기 전에 자리를 미리 당겨 놓는다. 타석 뒤 카메라에 그 순간이 보이므로, 화면이 넘어갈 때까지는 원래 자리에 그려 둔다 */
  const SP = G3.Show.prototype, hit0 = SP.hit; SP.hit = function (...a) {
    const s = this.soft, st = this.st; if (!s || !s.bat) return hit0.apply(this, a); const P = Object.values(this.F).map(m => [m, m.x, m.y]), r = hit0.apply(this, a), J = P.map(([m, x, y]) => [m, x - m.x, y - m.y]).filter(q => Math.hypot(q[1], q[2]) > .3);
    if (J.length) { const t0 = st.time, T = (s.hs > 1 ? .46 : .36) - .01, off = st.late(() => { const on = !this.dead && st.time - t0 < T; for (const [m, x, y] of J) if (m.on) { const p = m.a.root.position; p.x = m.x + (on ? x : 0); p.z = -m.y - (on ? y : 0); } if (!on) off(); }); } return r;
  };
  G3.Duel = Duel3;
})(typeof window !== 'undefined' ? window : globalThis);

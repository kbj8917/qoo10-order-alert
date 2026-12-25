/* 경기 시작 준비: 이번 경기에 나올 사람들의 얼굴만 부르고, 셰이더를 첫 화면 뒤에서 미리 만들어 둔다.
   셰이더는 브라우저가 따로 만들 수 있으면 화면을 멈추지 않고 기다린다. 오래 걸리면 준비가 덜 끝났어도 시작한다 */
(function (root) {
  'use strict';
  const FC = root.FC, T = root.THREE, G3 = FC && FC.G3, G4 = FC && FC.G4; if (!T || !G3 || !G3.Show || !G3.Stage || !G4) return;
  const SP = G3.Stage.prototype, Q = G3.Show.prototype;

  /* ---------- 얼굴 ---------- 전에는 모든 얼굴을 한꺼번에 불렀다. 나머지는 그 사람이 나올 때 부른다 */
  /* 구장(땅·관중)도 얼굴과 나란히 부르기 시작하고, 준비 막대는 둘을 합쳐 센다 */
  const boot0 = G4.boot; G4.boot = (heads, on) => { let a = 0, b = 0; const up = () => { if (on) on(a * .8 + b * .2); }; if (G3.loadPark) G3.loadPark().then(() => { b = 1; up(); }).catch(() => { }); return boot0(heads || [], on && (x => { a = x; up(); })); };
  /* 두 팀에서 먼저 나올 선수들의 얼굴 이름 */
  G4.headsOf = g => { /* 지난 경기에서 쓰던 얼굴을 내려놓는 일은 머리 쪽(g4-head.js)이 맡는다 */ const n = G4.headNeed && G4.headNeed(g); if (n && n.length) return n; const s = new Set(); for (const t of [g && g.h, g && g.a]) { if (!t || !t.pl) continue; for (const id of [...(t.order || []).map(x => x.id), t.P]) { const p = t.pl[id]; if (!p) continue; try { s.add(G4.look(Object.assign({}, p, { team: t.id })).head); } catch (e) { /* 그 사람이 나올 때 다시 부른다 */ } } } return [...s].filter(Boolean); };

  /* ---------- 그리기를 잠시 미룬다 ---------- */
  const render0 = SP.render; SP.render = function () { if (this.hold) return; return render0.call(this); };
  const now = () => (root.performance || Date).now(), frame = () => new Promise(f => root.requestAnimationFrame(f));
  /* 장면에 있는 것들의 셰이더를 만들어 달라고 한 뒤 다 될 때까지 기다린다. max: 기다리는 가장 긴 시간(초) */
  SP.warm = async function (max = 8) {
    const r = this.r, t0 = now(); if (this.lost) return; const rt = this.hdr() && this.po && this.po.rt || null; r.setRenderTarget(rt); try { r.compile(this.sc, this.cam); } finally { r.setRenderTarget(null); }
    const ready = () => { const P = r.info.programs || []; for (const p of P) if (p.isReady && !p.isReady()) return false; return true; }; while (!this.lost && !ready() && now() - t0 < max * 1000) await frame();
    /* 그림자와 심도 흐림의 셰이더는 실제로 그려야 만들어진다. 준비 화면 뒤에서 두 장을 그려 둔다(두 번째는 배경이 흐려지는 망원) */
    if (this.lost || !this.park || !ready()) return; render0.call(this); await frame(); if (this.lost) return; const v = this.v, z = this.v = Object.assign({}, v, { h: .5, ap: 3 }); try { render0.call(this); } finally { if (this.v === z) this.v = v; }
  };
  Q.warm = async function (max = 8) {
    const st = this.st, h = st.hold = {}, t0 = now(), late = s => new Promise(f => setTimeout(f, s * 1000)); try {
      /* 느린 전화기에서도 얼굴 없는 사람이나 빈 관중석이 먼저 보이지 않게, 준비 화면 뒤에서 다 모일 때까지 기다린다. 그래도 20초가 넘으면 시작한다 */
      await Promise.race([Promise.all([G3.loadPark ? G3.loadPark() : 0, ...[...this.men.values()].map(m => m.a.up)]), late(20)]); if (this.dead) return;
      if (st.warm) await st.warm(Math.max(4, max - (now() - t0) / 1000));
    } catch (e) { if (root.FCDEV && root.console) console.error(e); } finally { if (st.hold === h) st.hold = null; }
  };
  const stop0 = Q.stop; Q.stop = function () { if (!this.dead) this.st.hold = null; return stop0.call(this); };
})(typeof window !== 'undefined' ? window : globalThis);

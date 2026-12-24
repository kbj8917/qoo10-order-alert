/* 선수단 운용: 1군 선정, 선발 로테이션, 불펜 보직, 라인업 자동 편성 */
(function (root) {
  'use strict';
  const FC = root.FC, Rt = FC.Rt, { clamp, by } = FC;
  const Sq = FC.Sq = {};
  Sq.ACT = 29;      /* 1군 등록 인원 */
  Sq.USE = 27;      /* 경기 출장 가능 인원 */

  Sq.ok = (p, day) => !(p.inj && p.inj.to > day) && !p.srv && !(p.ban && p.ban > day);

  /* 특정 포지션에서의 기여도(600타석 기준 득점) */
  Sq.val = (p, pos, th, live) => {
    const a = live ? FC.effOf(p) : p.a, w = Rt.FW[pos];
    let v = Rt.bat(a) + (a.spd - 10) * .35;
    if (th && p.bt !== 'S') v += p.bt === th ? -5 : 4;
    if (pos === 'DH') return v - 1.5;
    const f = Rt.fldAt(p, pos), fm = Rt.fam(p, pos);
    v += w[0] * (f - w[3]) + w[1] * (a.arm - w[4]);
    if (fm < .7) v -= 28; else if (fm < .9) v -= 9;
    return v;
  };

  /* 9개 포지션 최적 배정(비트마스크 DP) */
  Sq.assign = (list, f) => {
    const P = FC.FPOS, N = 1 << 9;
    let cur = new Float64Array(N).fill(-1e9); cur[0] = 0;
    const back = [];
    for (let i = 0; i < list.length; i++) {
      const v = P.map(q => f(list[i], q)), nx = Float64Array.from(cur), bk = new Int8Array(N).fill(-1);
      for (let m = 0; m < N; m++) {
        if (cur[m] < -1e8) continue;
        for (let j = 0; j < 9; j++) if (!(m >> j & 1)) { const t = m | 1 << j, x = cur[m] + v[j]; if (x > nx[t]) { nx[t] = x; bk[t] = j; } }
      }
      back.push(bk); cur = nx;
    }
    let m = N - 1; const out = [];
    for (let i = list.length - 1; i >= 0; i--) { const j = back[i][m]; if (j >= 0) { out.push({ id: list[i].id, pos: P[j] }); m ^= 1 << j; } }
    return m === 0 ? out : null;
  };

  /* 타순 정하기 */
  Sq.order = (sl, pl) => {
    const x = sl.map(s => {
      const p = pl[s.id], l = Rt.batLine(p.a), obp = l.BB + l.HB + l.H1 + l.H2 + l.H3 + l.HR, slg = (l.H1 + 2 * l.H2 + 3 * l.H3 + 4 * l.HR) / (1 - l.BB - l.HB);
      return { s, obp, slg, spd: p.a.spd, ops: obp * 1.7 + slg, iso: l.H2 + 2 * l.H3 + 3 * l.HR };
    });
    const out = Array(9), take = (i, f) => { const b = x.filter(q => !q.u).sort(by(f, 1))[0]; if (b) { b.u = 1; out[i] = b.s; } };
    take(2, q => q.ops); take(3, q => q.slg + q.iso * .6);
    take(0, q => q.obp * 1.6 + q.spd * .010 - q.iso * .25);
    take(1, q => q.obp * 1.5 + q.slg * .35 + q.spd * .004);
    take(4, q => q.slg + q.iso * .4); take(5, q => q.ops); take(6, q => q.ops);
    take(8, q => q.obp + q.spd * .012); take(7, q => q.ops);
    return out;
  };

  Sq.lineup = (bats, o = {}) => {
    const day = o.day || 0, pl = {}; bats.forEach(p => pl[p.id] = p);
    let list = bats.filter(p => p.k === 'B' && Sq.ok(p, day));
    const f = (p, q) => {
      const tired = Math.max(0, (p.fat || 0) - 38) * (q === 'C' ? .85 : q === 'DH' ? .2 : .5);
      return Sq.val(p, q, o.th, true) - tired + (o.bonus && o.bonus[p.id] || 0) + (p.frm || 0) * 2.2 + (p.tr || 0) * 1.6;
    };
    if (list.length > 17) list = list.sort(by(p => p.ov, 1)).slice(0, 17).concat(list.slice(17).filter(p => p.ps[0] === 'C').slice(0, 1));
    const sl = Sq.assign(list, f);
    return sl ? Sq.order(sl, pl) : null;
  };

  /* 불펜 보직 자동 부여 */
  Sq.roles = (pens, keep) => {
    const role = {}, s = pens.slice().sort(by(p => p.ov + (p.ps[0] === 'CP' ? 5 : 0) + (p.a.men - 11) * .4, 1));
    s.forEach((p, i) => role[p.id] = i === 0 ? 'CP' : i <= 3 ? 'SU' : 'MR');
    const lr = s.slice(3).sort(by(p => p.a.sta + (p.ps[0] === 'SP' ? 5 : 0), 1)).slice(0, 2);
    lr.forEach(p => role[p.id] = 'LR');
    if (keep) for (const id in keep) if (role[id]) role[id] = keep[id];
    return role;
  };

  /* 1군 엔트리 자동 선정 */
  Sq.active = (all, day, o = {}) => {
    const ok = all.filter(p => Sq.ok(p, day) && !(p.down && p.down > day && !o.free));
    const bo = p => o.trust && o.trust[p.id] || 0;
    const sc = p => p.ov + (p.tr || 0) * .9 + (p.frm || 0) * 1.5 + bo(p) - (p.k === 'P' ? 0 : Math.max(0, (p.fat || 0) - 60) * .1);
    const P = ok.filter(p => p.k === 'P').sort(by(sc, 1)), B = ok.filter(p => p.k === 'B').sort(by(sc, 1));
    const pick = new Set();
    const sps = P.filter(p => p.ps.includes('SP') && p.a.sta >= 9.5).sort(by(p => Rt.ovRaw(p, 'SP') + (p.ps[0] === 'SP' ? 3 : 0) + (p.fr ? 4 : 0) + (p.tr || 0) * .8 + bo(p), 1));
    const rot = sps.slice(0, 5); rot.forEach(p => pick.add(p.id));
    /* 선수 모드의 내 선수: 1군에 앉혀 두기보다 2군에서 뛰게 한다 */
    const sit = p => o.trust && o.trust[p.id] !== undefined && o.trust[p.id] < (p.k === 'P' ? 5 : 2.6) && p.ov < 72 && p.ps[0] !== 'RP' && p.ps[0] !== 'CP';
    const rel = P.filter(p => !pick.has(p.id) && !sit(p) && !(p.fr === 1 && p.ps[0] === 'SP')).sort(by(p => Rt.ovRaw(p, 'RP') + (p.ps[0] === 'SP' ? -4 : 0) + (p.tr || 0) * .8 + bo(p), 1)).slice(0, 9);
    rel.forEach(p => pick.add(p.id));
    const nb = Sq.ACT - pick.size, bs = [];
    const need = [['C', 2], ['SS', 2], ['CF', 2], ['2B', 1], ['3B', 1], ['1B', 1], ['LF', 1], ['RF', 1]];
    const start = Sq.assign(B.slice(0, 20).concat(B.slice(20).filter(p => p.ps[0] === 'C' || p.ps[0] === 'SS' || p.ps[0] === 'CF').slice(0, 5)), (p, q) => Sq.val(p, q) + (p.tr || 0) * 1.6 + bo(p) * 1.4);
    if (start) start.forEach(x => { const p = B.find(b => b.id === x.id); if (!bs.includes(p)) bs.push(p); });
    for (const [q, n] of need) { let c = bs.filter(p => Rt.fam(p, q) >= .7).length; for (const p of B) { if (c >= n) break; if (!bs.includes(p) && !sit(p) && (q === 'C' ? p.ps[0] === 'C' : Rt.fam(p, q) >= .9)) { bs.push(p); c++; } } }
    for (const p of B) { if (bs.length >= nb) break; if (!bs.includes(p) && !sit(p) && !(p.ps[0] === 'C' && bs.filter(x => x.ps[0] === 'C').length >= 3)) bs.push(p); }
    bs.slice(0, nb).forEach(p => pick.add(p.id));
    return { act: [...pick], rot: rot.map(p => p.id), pen: rel.map(p => p.id) };
  };

  /* 다음 선발: 로테이션 순서에서 회복된 첫 투수 */
  Sq.nextSP = (T, pl, day) => {
    const c = T.rot.map(id => pl[id]).filter(p => p && Sq.ok(p, day) && T.act.includes(p.id));
    const n = c.length; if (!n) return null;
    for (let i = 0; i < n; i++) { const p = c[(T.ri + i) % n]; if ((p.fat || 0) <= 18) return p.id; }
    return c.slice().sort(by(p => p.fat || 0))[0].id;
  };

  /* 경기용 시트. T: {act, rot, role, lu(고정 라인업), auto} */
  Sq.sheet = (T, pl, day, o = {}) => {
    const A = T.act.map(id => pl[id]).filter(p => p && Sq.ok(p, day));
    let sp = o.sp || Sq.nextSP(T, pl, day);
    const pens = A.filter(p => p.k === 'P' && !T.rot.includes(p.id) && p.id !== sp);
    if (!sp) sp = (pens.sort(by(p => p.a.sta - (p.fat || 0) * .2, 1))[0] || {}).id;
    const bats = A.filter(p => p.k === 'B');
    let ord = o.order && o.order.every(x => bats.some(b => b.id === x.id)) && new Set(o.order.map(x => x.pos)).size === 9 ? o.order : Sq.lineup(bats, { day, th: o.th, bonus: o.bonus });
    if (!ord) { /* 비상: 모자라면 투수라도 세운다 */
      const f = bats.concat(pens.slice(0, 9)); ord = FC.FPOS.map((pos, i) => ({ id: (f[i] || A[i]).id, pos }));
    }
    const used = new Set(ord.map(x => x.id));
    return { order: ord, sp, bench: bats.filter(p => !used.has(p.id)).map(p => p.id), pen: pens.filter(p => p.id !== sp && !used.has(p.id)).map(p => p.id), role: Object.assign(Sq.roles(pens), T.role || {}) };
  };
})(typeof window !== 'undefined' ? window : globalThis);

/* 이적시장과 구단 경영: 계약, FA, 트레이드, 외국인, 드래프트, 비시즌 일정 */
(function (root) {
  'use strict';
  const FC = root.FC, { Rt, Sq, D, L, Nm, clamp, by, josa } = FC;
  const M = FC.Mk = {}, TID = FC.TID;
  M.LIMIT = 68;
  const tn = L.tn;
  M.free = S => Object.values(S.pl).filter(p => (!p.t || p.t === 'FA') && !p.srv);
  M.count = (S, t) => L.roster(S, t).filter(p => !p.srv).length;
  M.fcount = (S, t) => { const f = L.roster(S, t).filter(p => p.fr); return { f: f.filter(p => p.fr === 1).length, a: f.filter(p => p.fr === 2).length, fp: f.filter(p => p.fr === 1 && p.k === 'P').length, fb: f.filter(p => p.fr === 1 && p.k === 'B').length }; };
  M.space = (S, t) => FC.r1(S.T[t].bud - L.payroll(S, t));
  M.tx = (S, t, k, x, p) => { S.tx.unshift({ d: S.day, t, k, x, p }); if (S.tx.length > 220) S.tx.length = 220; };
  M.mine = (S, t) => S.me === t;

  M.leave = (S, p) => { const T = S.T[p.t]; if (!T) return; for (const k of ['act', 'rot']) T[k] = T[k].filter(x => x !== p.id); delete T.role[p.id]; delete T.ind[p.id]; T.block = (T.block || []).filter(x => x !== p.id); for (const h of ['R', 'L']) if (T.lu[h] && T.lu[h].some(x => x.id === p.id)) T.lu[h] = null; if (T.nsp === p.id) T.nsp = null; };
  M.number = (S, t, p) => { const u = new Set(L.roster(S, t).filter(x => x.id !== p.id).map(x => x.no)); if (p.no && !u.has(p.no)) return p.no; for (let i = 0; i < 80; i++) { const n = FC.R.i(p.k === 'P' ? 11 : 0, p.fr ? 60 : 69); if (!u.has(n)) return n; } for (let n = 1; n < 130; n++) if (!u.has(n)) return n; };
  M.move = (S, p, t, how) => { M.leave(S, p); p.t = t; p.down = 0; if (t && t !== 'FA') { p.no = M.number(S, t, p); p.mor = clamp(p.mor + 4, 0, 100); if (p.id !== S.hero) p.tr = clamp((p.tr || 0), 0, 6); } if (p.own && how !== 'loan') delete p.own; };
  M.release = (S, id) => { const p = S.pl[id], t = p.t, c = p.fr ? p.ct.s * .5 : p.ct.y > 1 ? p.ct.s * (p.ct.y - .5) : 0; if (S.T[t]) S.T[t].cash -= c; M.tx(S, t, '방출', `${p.n} 방출`, id); M.move(S, p, 'FA'); p.ct = { s: Math.max(.33, FC.r2(Rt.preSalary(p, S.y) * .7)), y: 1 }; p.rel = S.day; if (p.fr) delete S.pl[id]; };

  /* ---------- 구단 전력 진단 ---------- */
  M.depth = (S, t) => { /* 포지션별 최고 선수와 리그 순위 */
    const o = {}, val = (id, pos) => { const a = L.roster(S, id).filter(p => p.k === 'B' && !p.srv && Rt.fam(p, pos) >= .9).map(p => Rt.ovRaw(p, pos === 'DH' ? 'DH' : pos)).sort((x, y) => y - x); return (a[0] || 30) * .8 + (a[1] || 30) * .2; };
    for (const pos of FC.FPOS) { const v = TID.map(x => [x, val(x, pos)]).sort((a, b) => b[1] - a[1]); o[pos] = { v: v.find(x => x[0] === t)[1], rk: v.findIndex(x => x[0] === t) + 1 }; }
    const pv = (id, k) => { const a = L.roster(S, id).filter(p => p.k === 'P' && !p.srv && (k === 'SP' ? p.ps.includes('SP') : p.ps[0] !== 'SP')).map(p => Rt.ovRaw(p, k)).sort((x, y) => y - x); return FC.avg(a.slice(0, k === 'SP' ? 5 : 7)); };
    for (const k of ['SP', 'RP']) { const v = TID.map(x => [x, pv(x, k)]).sort((a, b) => b[1] - a[1]); o[k] = { v: v.find(x => x[0] === t)[1], rk: v.findIndex(x => x[0] === t) + 1 }; }
    return o;
  };
  /* 이 선수가 들어오면 전력이 얼마나 오르나 */
  M.gain = (S, t, p) => {
    const R = L.roster(S, t).filter(x => !x.srv && x.id !== p.id);
    if (p.k === 'P') { const sp = p.ps[0] === 'SP', a = R.filter(x => x.k === 'P' && (sp ? x.ps.includes('SP') : x.ps[0] !== 'SP')).map(x => x.ov).sort((a, b) => b - a); return p.ov - (a[sp ? 4 : 5] || 45); }
    const a = R.filter(x => x.k === 'B' && Rt.fam(x, p.ps[0]) >= .9).map(x => Rt.ovRaw(x, p.ps[0])).sort((a, b) => b - a), dh = R.filter(x => x.k === 'B').map(x => Rt.ovRaw(x, 'DH')).sort((a, b) => b - a);
    return Math.max(p.ov - (a[0] || 45), Rt.ovRaw(p, 'DH') - (dh[1] || 45));
  };

  /* ---------- 트레이드 ---------- */
  M.PICK = { 1: 3.2, 2: 1.9, 3: 1.2, 4: .7, 5: .5 };
  M.val = (S, p) => Rt.tradeValue(p, S.y) * (p.srv ? .72 : 1);
  M.canTrade = (S, p) => p.fr ? '외국인·아시아쿼터 선수는 트레이드할 수 없습니다.' : p.dy > S.y ? '입단 전 신인은 트레이드할 수 없습니다.' : p.fas && p.fas >= S.y ? 'FA 계약 첫해에는 트레이드할 수 없습니다.' : p.id === S.hero ? '' : '';
  M.window = S => S.ph === 'camp' || S.ph === 'off' || (S.ph === 'reg' && S.day <= S.dt.dl);
  /* t 구단이 out 을 내주고 inn 을 받는 거래에 대한 평가. 선수 id, 'pk:원소속:라운드', 'cash:억' */
  M.assetVal = (S, t, x, inn) => {
    if (x.startsWith('pk:')) { const [, o, r] = x.split(':'), rk = L.table(S).findIndex(z => z.id === o) + 1; return (M.PICK[r] || .3) * (.72 + rk * .055); }
    if (x.startsWith('cash:')) return +x.slice(5) * .3;
    const p = S.pl[x]; let v = M.val(S, p); if (t && inn) { const g = M.gain(S, t, p); v *= clamp(1 + g * .012, .78, 1.16); } else if (t && S.T[t].act.includes(x) && p.ov >= 78) v *= 1.12; return v;
  };
  M.evalTrade = (S, t, out, inn) => {
    const vo = FC.sum(out, x => M.assetVal(S, t, x, false)), vi = FC.sum(inn, x => M.assetVal(S, t, x, true)), top = a => Math.max(0, ...a.filter(x => S.pl[x]).map(x => M.val(S, S.pl[x])));
    const need = 1.05 + (top(out) > top(inn) * 1.5 && top(out) > 8 ? .16 : 0) + Math.max(0, inn.length - out.length - 1) * .05, r = vo ? vi / vo : inn.length ? 9 : 0;
    const e = []; if (M.count(S, t) + inn.filter(x => S.pl[x] && !S.pl[x].srv).length - out.filter(x => S.pl[x] && !S.pl[x].srv).length > M.LIMIT) e.push(`${tn(t)} 선수단이 정원(${M.LIMIT}명)을 넘습니다.`);
    const dp = FC.sum(inn, x => S.pl[x] && !S.pl[x].srv ? S.pl[x].ct.s : 0) - FC.sum(out, x => S.pl[x] && !S.pl[x].srv ? S.pl[x].ct.s : 0); if (dp > 0 && L.payroll(S, t) + dp > Math.max(S.T[t].bud, L.payroll(S, t)) + 3) e.push(`${tn(t)}의 연봉 예산을 넘습니다.`);
    return { r: r / need, ok: r >= need && !e.length, e, vi, vo };
  };
  M.doTrade = (S, a, b, ax, bx) => {
    const nm = x => x.startsWith('pk:') ? `${S.y + (S.draft && S.draft.y === S.y && S.draft.done ? 1 : 0)} ${x.split(':')[2]}R 지명권` : x.startsWith('cash:') ? `현금 ${x.slice(5)}억` : S.pl[x].n, na = ax.map(nm).join(', '), nb = bx.map(nm).join(', ');
    const give = (x, f, t) => { if (x.startsWith('pk:')) { const [, o, r] = x.split(':'); S.dp = S.dp || {}; S.dp[o + r] = t; } else if (x.startsWith('cash:')) { S.T[f].cash -= +x.slice(5); S.T[t].cash += +x.slice(5); } else M.move(S, S.pl[x], t); };
    ax.forEach(x => give(x, a, b)); bx.forEach(x => give(x, b, a));
    const x = `트레이드: ${tn(a)} ${na} ↔ ${tn(b)} ${nb}`; L.news(S, 'tx', x, { t: a, t2: b, p: (ax.concat(bx).find(q => S.pl[q])) }); M.tx(S, a, '트레이드', x); M.tx(S, b, '트레이드', x);
    for (const t of [a, b]) if (t !== S.me || S.T[t].auto.act) L.aiRoster(S, t); else L.fixRoster(S, t);
  };
  M.picksOf = (S, t) => { const o = []; for (const x of TID) for (let r = 1; r <= 5; r++) { const h = (S.dp || {})[x + r] || x; if (h === t) o.push(`pk:${x}:${r}`); } return o; };
  M.pkName = x => { const [, o, r] = x.split(':'); return `${tn(o)} ${r}라운드 지명권`; };
  M.aiTrade = S => {
    const R = FC.R, a = R.pick(TID), b = R.pick(TID); if (a === b || [a, b].includes(S.me)) return; if (S.hero && [a, b].includes(S.pl[S.hero].t) && R.p(.5)) return;
    const c = (t, o) => L.roster(S, t).filter(p => !M.canTrade(S, p) && !p.srv && !p.inj && p.id !== S.hero && p.ov >= 54 && p.ov <= 76 && p.ct.y <= 2 && M.gain(S, o, p) > -4), A = c(a, b), B = c(b, a); if (!A.length || !B.length) return;
    for (let i = 0; i < 40; i++) { const x = R.pick(A), y = R.pick(B), vx = M.val(S, x), vy = M.val(S, y); if (x.ps[0] === y.ps[0]) continue; const gx = M.gain(S, b, x) - M.gain(S, a, x), gy = M.gain(S, a, y) - M.gain(S, b, y); if (gx + gy > 6 && vx > 1.2 && Math.abs(vx - vy) / Math.max(vx, vy) < .16) { M.doTrade(S, a, b, [x.id], [y.id]); return true; } }
  };
  /* 내 구단에 들어오는 제안 */
  M.offerMe = S => {
    const R = FC.R, me = S.me, t = R.pick(TID.filter(x => x !== me)), T = S.T[me], mine = L.roster(S, me).filter(p => !M.canTrade(S, p) && !p.srv && p.ov >= 52 && p.ov <= 84);
    const want = mine.filter(p => M.gain(S, t, p) > (T.block.includes(p.id) ? -6 : 1)).sort(by(p => M.gain(S, t, p) + (T.block.includes(p.id) ? 12 : 0) + R.f(0, 8), 1))[0]; if (!want) return;
    const v = M.assetVal(S, t, want.id, true), theirs = L.roster(S, t).filter(p => !M.canTrade(S, p) && !p.srv && !p.inj && p.ov >= 50), out = []; let sum = 0;
    const c = theirs.filter(p => { const x = M.assetVal(S, t, p.id, false); return x < v * .98 && x > v * .45; }).sort(by(p => M.gain(S, me, p) + R.f(0, 8), 1));
    if (!c.length) return; out.push(c[0].id); sum += M.assetVal(S, t, c[0].id, false);
    const d = theirs.filter(p => p.id !== c[0].id && M.assetVal(S, t, p.id, false) < v * .97 - sum).sort(by(p => M.assetVal(S, t, p.id, false), 1))[0]; if (d && sum < v * .8) { out.push(d.id); sum += M.assetVal(S, t, d.id, false); }
    if (sum < v * .8) { for (const r of [2, 3, 1]) { const k = `pk:${t}:${r}`; if (!(S.dp || {})[t + r] && M.assetVal(S, t, k) + sum <= v) { out.push(k); break; } } }
    if (!M.evalTrade(S, t, out, [want.id]).ok) return;
    const nm = x => x.startsWith('pk:') ? M.pkName(x) : `${S.pl[x].n}(${FC.POS[S.pl[x].ps[0]]}, ${S.pl[x].ov})`;
    L.mail(S, `${tn(t)} 단장`, `트레이드 제안: ${want.n}`, `${tn(t)}에서 ${want.n}(${FC.POS[want.ps[0]]}, ${want.ov}) 선수를 원합니다. 대가로 ${out.map(nm).join(', ')} 제안이 왔습니다. 답변 기한은 ${D.md(S.day + 6)}입니다.`, { imp: 1, p: want.id, tr: { t, give: [want.id], get: out }, exp: S.day + 6, a: [['수락', 'trOk'], ['거절', 'trNo'], ['다시 협상', 'trNe']] });
    return true;
  };

  /* ---------- 다년 계약 ---------- */
  M.askExt = (S, p, y) => { const v = Rt.value(p, S.y + 1), b = Rt.preSalary(p, S.y), k = clamp(((p.svc || 0) + y - 2) / 8, .1, 1); let s = FC.lerp(b, v, k) * (p.mor < 45 ? 1.18 : p.mor > 75 ? .94 : 1); if (y >= 4 && S.y - p.by >= 32) s *= .95; if (S.y - p.by <= 26 && y >= 4) s *= 1.06; if (p.t === S.me && FC.Dp) s *= 1 - .05 * FC.Dp.pk(S, 'neg'); return FC.r2(Math.max(.33, s)); };
  M.maxYears = (S, p) => clamp(40 - (S.y - p.by), 1, 6);
  M.extend = (S, id, s, y) => { const p = S.pl[id], ask = M.askExt(S, p, y), T = S.T[p.t]; if (s < ask * .97) { p.nego = S.day + 14; p.mor = clamp(p.mor - (s < ask * .7 ? 6 : 1.5), 0, 100); return { ok: false, ask }; } p.ct = { s: FC.r2(s), y: y + (S.ph === 'off' ? 0 : 1), m: 1 }; if (S.ph !== 'off') p.ct.y = y; p.mor = clamp(p.mor + 9, 0, 100); L.news(S, 'tx', `${tn(p.t)} ${p.n}, ${y}년 총액 ${FC.wonS(s * y)} 다년 계약`, { t: p.t, p: id }); M.tx(S, p.t, '계약', `${p.n} ${y}년 ${FC.wonS(s * y)}`, id); return { ok: true }; };

  /* ---------- FA ---------- */
  M.faGrade = (S, p) => { if (S.y - p.by >= 35 || p.fan) return 'C'; const all = Object.values(S.pl).filter(x => x.t && x.t !== 'FA' && !x.fr).sort(by(x => x.ct.s, 1)), tm = all.filter(x => x.t === p.t); const a = all.indexOf(p) + 1, b = tm.indexOf(p) + 1; return b <= 3 && a <= 30 ? 'A' : b <= 10 && a <= 60 ? 'B' : 'C'; };
  M.openFA = S => {
    const R = FC.R; S.fa = [];
    for (const p of Object.values(S.pl)) if (p.t && p.t !== 'FA' && !p.fr && !p.srv && p.ct.y <= 0 && p.svc >= 7.6 && !(p.dy > S.y)) {
      const v = Rt.value(p, S.y + 1), go = p.id === S.hero ? false : p.ov >= 60 && v > .9 && R.p(p.ov >= 70 ? .93 : .6);
      if (!go) { p.ct = { s: FC.r2(Math.max(.33, Math.min(p.ct.s, v * 1.1))), y: 1 }; continue; }
      S.fa.push(M.faRow(S, p, p.t));
    }
    S.fa.sort(by(f => S.pl[f.id].ov, 1)); S.faN = {};
    S.fa.forEach(f => { L.news(S, 'tx', `FA 시장: ${tn(f.from)} ${S.pl[f.id].n} (${f.g}등급)`, { t: f.from, p: f.id }); });
  };
  M.faRow = (S, p, from) => { const R = FC.R, age = S.y + 1 - p.by, v = Rt.value(p, S.y + 1); const y = clamp(age <= 30 ? 4 : age <= 32 ? 4 : age <= 34 ? 3 : age <= 36 ? 2 : 1, 1, 4); return { id: p.id, from, g: M.faGrade(S, p), s: FC.r1(Math.max(.5, v * R.f(.94, 1.12))), y, off: [], dd: S.day + (p.ov >= 78 ? R.i(5, 14) : R.i(8, 26)), st: 0 }; };
  M.faU = (S, f, o) => { const rk = (S.rk || S.fin || []).indexOf(o.t) + 1 || 5; return o.s * (1 + .10 * (Math.min(o.y, f.y + 1) - 1)) * (1 + (o.t === f.from ? .06 : 0) + (5.5 - rk) * .010 + (S.T[o.t] ? S.T[o.t].fan - 70 : 0) * .0007); };
  M.compCost = (S, f) => { const p = S.pl[f.id], s = p.ct.s; return f.g === 'A' ? { pr: 20, m: s * 2, only: s * 3 } : f.g === 'B' ? { pr: 25, m: s, only: s * 2 } : { pr: 0, m: s * 1.5, only: s * 1.5 }; };
  M.faDay = S => {
    const R = FC.R;
    for (const f of S.fa) {
      if (f.st) continue; const p = S.pl[f.id];
      for (const t of TID) {
        if (t === S.me || f.off.some(o => o.t === t)) continue; const own = t === f.from, sp = M.space(S, t); if (!own && (S.faN[t] || 0) >= 3) continue; if (M.count(S, t) >= M.LIMIT && !own) continue;
        const g = M.gain(S, t, p), v = Rt.value(p, S.y + 1); if (sp < f.s * .85 && !(own && sp > f.s * .4)) continue;
        if (R.p((own ? .34 : clamp(.05 + g * .012 + (sp > 50 ? .03 : 0), 0, .24)) * (own && g < -8 ? .3 : 1))) f.off.push({ t, s: FC.r1(Math.min(f.s * R.f(.88, 1.12) * (own ? 1.02 : 1) * clamp(.96 + sp / 260, .96, 1.2), v * 1.45)), y: clamp(f.y + (R.p(.2) ? 1 : 0) - (R.p(.2) ? 1 : 0), 1, 4) });
      }
      if (S.day >= f.dd) {
        const best = f.off.slice().sort(by(o => M.faU(S, f, o), 1))[0]; if (best && best.s >= f.s * .86) { M.faSign(S, f, best); continue; }
        f.s = FC.r1(Math.max(.5, f.s * .9)); f.cut = (f.cut || 0) + 1; f.dd = S.day + R.i(3, 6);
        if (f.cut >= 6) { if (best) M.faSign(S, f, best); else { const p2 = S.pl[f.id]; f.st = 2; p2.ct = { s: FC.r2(Math.max(.33, f.s * .8)), y: 1 }; if (M.count(S, f.from) < M.LIMIT && R.p(.7)) { M.tx(S, f.from, '계약', `${p2.n} 1년 재계약`, p2.id); f.to = f.from; } else { M.move(S, p2, 'FA'); L.news(S, 'tx', `${p2.n}, 계약 없이 시장에 남음`, { p: p2.id }); } } }
      }
    }
  };
  M.faSign = (S, f, o) => {
    const p = S.pl[f.id], T = S.T[o.t], ex = o.t !== f.from, cc = M.compCost(S, f); f.st = 1; f.to = o.t; f.deal = [o.s, o.y];
    p.ct = { s: FC.r2(o.s), y: o.y, m: 1 }; p.fas = S.y + 1; p.fan = (p.fan || 0) + 1; p.svc = 4;
    L.news(S, 'tx', `FA ${p.n}, ${ex ? `${tn(f.from)} 떠나 ${tn(o.t)}${FC.batchim(tn(o.t)) && FC.batchim(tn(o.t)) !== 8 ? '으로' : '로'}` : `${tn(o.t)} 잔류`}. ${o.y}년 총액 ${FC.wonS(o.s * o.y)}`, { t: o.t, p: p.id }); M.tx(S, o.t, 'FA', `${p.n} ${o.y}년 ${FC.wonS(o.s * o.y)}`, p.id);
    if (!ex) return;
    S.faN[o.t] = (S.faN[o.t] || 0) + 1; M.move(S, p, o.t);
    if (cc.pr) {
      if (f.from === S.me) { S.comp = S.comp || []; S.comp.push({ f: f.id, t: o.t, pr: cc.pr, m: cc.m, only: cc.only, list: M.unprot(S, o.t, cc.pr, p.id), exp: S.day + 4 }); L.mail(S, '운영팀', `FA 보상 선택: ${p.n}`, `${josa(p.n, '이/가')} ${josa(tn(o.t), '과/와')} 계약했습니다. 보상선수 1명과 보상금, 또는 보상금만 받는 방법 중 하나를 고를 수 있습니다. ${D.md(S.day + 4)}까지 정하지 않으면 자동으로 처리합니다.`, { imp: 1, a: [['보상 선택하기', 'comp']], cid: f.id }); }
      else M.takeComp(S, { f: f.id, t: o.t, pr: cc.pr, m: cc.m, only: cc.only, list: M.unprot(S, o.t, cc.pr, p.id) }, f.from, null);
    } else { T.cash -= cc.m; S.T[f.from].cash += cc.m; }
  };
  /* 보호선수 밖의 명단 */
  M.protAuto = (S, t, n) => L.roster(S, t).filter(p => !p.fr && !p.srv && !(p.fas > S.y)).sort(by(p => M.val(S, p) + (p.ov >= 76 ? 4 : 0) + (p.tr || 0) * .15, 1)).slice(0, n).map(p => p.id);
  M.unprot = (S, t, n, skip) => { const pr = t === S.me && S.T[t].prot && S.T[t].prot.length ? S.T[t].prot.slice(0, n) : M.protAuto(S, t, n), s = new Set(pr); return L.roster(S, t).filter(p => !p.fr && !p.srv && !(p.fas > S.y) && !s.has(p.id) && p.id !== skip && !(p.dy > S.y) && p.id !== S.hero).sort(by(p => M.val(S, p), 1)).slice(0, 14).map(p => p.id); };
  M.takeComp = (S, c, to, id) => {
    const top = c.list.map(x => S.pl[x]).filter(Boolean).sort(by(p => M.val(S, p) + M.gain(S, to, p) * .05, 1))[0], best = id || (id === null && top ? top.id : null); let pay = c.only;
    if (best && best !== 'cash' && S.pl[best] && (id || M.val(S, S.pl[best]) > 1.1) && S.pl[best].t === c.t) { pay = c.m; const p = S.pl[best]; M.move(S, p, to); L.news(S, 'tx', `FA 보상선수: ${tn(c.t)} ${p.n}, ${tn(to)}${FC.batchim(tn(to)) && FC.batchim(tn(to)) !== 8 ? '으로' : '로'} 이적`, { t: to, p: p.id }); M.tx(S, to, '보상선수', `${p.n} (${tn(c.t)})`, p.id); if (c.t === S.me) L.mail(S, '운영팀', `보상선수로 ${p.n} 이적`, `${tn(to)}에서 FA 보상선수로 ${josa(p.n, '을/를')} 지명했습니다.`, { p: p.id }); }
    S.T[c.t].cash -= pay; S.T[to].cash += pay;
  };
  /* 시즌 중 무소속 선수 계약(1년) */
  M.askFree = (S, p) => FC.r2(Math.max(.33, Rt.value(p, S.y) * (S.ph === 'reg' ? .55 : .8)));
  M.signFree = (S, t, id, s, y = 1) => { const p = S.pl[id]; M.move(S, p, t); p.ct = { s, y, m: y > 1 ? 1 : 0 }; p.fas = S.y; L.news(S, 'tx', `${tn(t)}, ${p.n} 영입. ${y}년 ${FC.wonS(s * y)}`, { t, p: id }); M.tx(S, t, '영입', `${p.n} ${y}년 ${FC.wonS(s * y)}`, id); };

  /* ---------- 외국인 ---------- */
  M.canForeign = (S, t, p) => { const c = M.fcount(S, t); if (p.fr === 2) return c.a >= 1 ? '아시아쿼터 자리가 찼습니다.' : ''; if (c.f >= 3) return '외국인 선수 자리(3명)가 찼습니다.'; if (p.k === 'P' && c.fp >= 2) return '외국인 투수는 2명까지입니다.'; if (p.k === 'B' && c.fb >= 2) return '외국인 야수는 2명까지입니다.'; return ''; };
  M.signForeign = (S, t, id) => { const i = S.fm.findIndex(x => x.id === id), p = S.fm[i]; if (!p) return; const e = M.canForeign(S, t, p); if (e) return e; const T = S.T[t]; if (S.ph === 'reg' && T.frr <= 0) return '이번 시즌 외국인 교체 한도(2회)를 모두 썼습니다.'; if (S.ph === 'reg') { T.frr--; T.cash -= p.ask.s * .5; } S.fm.splice(i, 1); p.t = t; p.no = M.number(S, t, p); p.ct = { s: p.ask.s, y: 1 }; p.s = p.k === 'P' ? FC.zp() : FC.zb(); p.gl = []; p.o0 = p.ov; delete p.ask; S.pl[p.id] = p; L.news(S, 'tx', `${tn(t)}, ${p.fr === 2 ? '아시아쿼터' : '외국인'} ${FC.POS[p.ps[0]]} ${p.n} 영입`, { t, p: p.id }); M.tx(S, t, p.fr === 2 ? '아시아쿼터' : '외국인', `${p.n} (${p.nat}, ${FC.POS[p.ps[0]]}) ${FC.wonS(p.ct.s)}`, p.id); return ''; };
  M.aiForeign = (S, t, kind, k) => { const R = FC.R, c = S.fm.filter(p => p.fr === kind && (!k || p.k === k) && !M.canForeign(S, t, p)).sort(by(p => p.sc.o + M.gain(S, t, p) * .25 + R.f(0, 6), 1))[0]; let p = c; if (!p) { p = Nm.foreign(S, kind, k === 'P' ? { pos: 'SP' } : k === 'B' ? { pos: R.pick(['1B', 'LF', 'RF', 'CF']) } : {}); S.fm.push(p); } const e = M.canForeign(S, t, p); if (e) return e; return M.signForeign(S, t, p.id); };
  M.checkForeign = S => {
    for (const t of TID) { const T = S.T[t]; if (T.frr <= 0) continue;
      for (const p of L.roster(S, t).filter(p => p.fr)) { const long = p.inj && p.inj.to - S.day > 50, g = S.st[t].w + S.st[t].l, bad = g > 45 && (p.k === 'P' ? p.s.O > 120 && L.rate.ERA(p.s) > 6.1 : p.s.PA > 170 && L.rate.OPS(p.s) < .640); if (!long && !bad) continue;
        if (t === S.me) { if (!(p.wn > S.day - 40)) { p.wn = S.day; L.mail(S, '스카우트팀', `외국인 교체 검토: ${p.n}`, `${josa(p.n, '이/가')} ${long ? '장기간 뛰기 어렵습니다' : '기대에 미치지 못하고 있습니다'}. 영입 화면에서 대체 선수를 찾아볼 수 있습니다. 교체는 시즌에 2번까지 가능합니다.`, { p: p.id, go: 'market' }); } continue; }
        if (FC.R.p(.5) && p.id !== S.hero) { const k = p.k, kd = p.fr; M.tx(S, t, '방출', `${p.n} 웨이버 공시`); L.news(S, 'tx', `${tn(t)}, ${p.n} 웨이버 공시`, { t }); M.leave(S, p); delete S.pl[p.id]; M.aiForeign(S, t, kd, kd === 1 ? k : null); L.aiRoster(S, t); } } }
  };

  /* ---------- 드래프트 ---------- */
  M.ROUNDS = 11;
  M.startDraft = S => { const base = (S.hist[0].tb && S.hist[0].fr) || (S.y === 2027 ? ['WO', 'HH', 'NC', 'LT', 'SK', 'OB', 'LG', 'HT', 'KT', 'SS'] : S.hist[0].rk.slice().reverse()); S.draft = { y: S.y, cls: Nm.draftClass(S, S.y), ord: base, n: 0, pk: [], done: false }; };
  M.draftTurn = S => { const n = S.draft.n, r = Math.floor(n / 10) + 1, o = S.draft.ord[n % 10]; return { r, o, n: n + 1, t: r <= 5 ? (S.dp || {})[o + r] || o : o }; };
  M.draftPick = (S, id) => { const D0 = S.draft, u = M.draftTurn(S), i = D0.cls.findIndex(p => p.id === id), p = D0.cls[i]; D0.cls.splice(i, 1); p.t = u.t; p.dr = [S.y, u.r, u.n]; p.no = 0; S.pl[p.id] = p; p.s = p.k === 'P' ? FC.zp() : FC.zb(); p.gl = []; p.o0 = p.ov; p.ct = { s: .33, y: 1 }; const b = u.r === 1 ? FC.r1(clamp(5.2 - u.n * .3 + FC.R.g(0, .4), 1.8, 7)) : FC.r1(clamp(1.7 - u.r * .18, .3, 1.5)); p.bon = b; S.T[u.t].cash -= b * .4; D0.pk.push([u.t, p.id, u.r, p.n, p.ps[0], p.sch]); D0.n++; if (D0.n >= 10 * M.ROUNDS || !D0.cls.length) M.endDraft(S); return p; };
  M.draftAI = S => { const R = FC.R, u = M.draftTurn(S), need = {}; for (const p of L.roster(S, u.t)) if (S.y - p.by <= 24) need[p.ps[0]] = (need[p.ps[0]] || 0) + 1; const c = S.draft.cls.slice(0, 26).map(p => [p, p.sc.p * .72 + p.sc.o * .5 - (need[p.ps[0]] || 0) * (p.k === 'P' ? .35 : 1.4) + R.g(0, 2.6)]).sort((a, b) => b[1] - a[1])[0][0]; return M.draftPick(S, c.id); };
  M.autoDraft = (S, stopMe) => { while (!S.draft.done) { if (stopMe && M.draftTurn(S).t === S.me) return; M.draftAI(S); } };
  M.endDraft = S => { S.draft.done = true; S.draft.cls = []; S.dp = {}; const f = S.draft.pk[0]; L.news(S, 'tx', `신인 드래프트 전체 1순위, ${tn(f[0])} ${f[3]} (${f[5]})`, { t: f[0], p: f[1] }); if (S.me) { const m = S.draft.pk.filter(x => x[0] === S.me); L.mail(S, '스카우트팀', `신인 드래프트 결과: ${m.length}명 지명`, m.map(x => `${x[2]}R ${x[3]} (${FC.POS[x[4]]}, ${x[5]})`).join(', ') + '. 지명 선수는 다음 시즌부터 뛸 수 있습니다.', { lo: 0 }); } };

  /* ---------- 군 복무 ---------- */
  M.toArmy = (S, p, how) => { p.srv = D.of(S.y + 2, 6, 10); if (S.ph !== 'off') p.srv = S.day + 548; M.leaveAct(S, p); p.mil = 0; M.tx(S, p.t, '입대', `${p.n} ${how}`, p.id); };
  M.leaveAct = (S, p) => { const T = S.T[p.t]; if (T) { T.act = T.act.filter(x => x !== p.id); T.rot = T.rot.filter(x => x !== p.id); } };

  /* ---------- 비시즌 ---------- */
  M.offDates = S => ({ win: D.of(S.y, 11, 3), fa: D.of(S.y, 11, 9), fr: D.of(S.y, 11, 25), hold: D.of(S.y, 11, 30), mil: D.of(S.y, 12, 14), nego: D.of(S.y + 1, 1, 10), next: D.of(S.y + 1, 1, 25) });
  M.trim = (S, t, max) => { let n = M.count(S, t) - max; if (n <= 0) return []; const g = L.roster(S, t).filter(p => !p.srv && !p.fr && p.id !== S.hero && !(p.fas > S.y) && p.ct.y <= 1 && !(p.dr && p.dr[0] >= S.y)).sort(by(p => M.val(S, p) + Math.max(0, p.ov - 60) * .3 + (S.y - p.by <= 21 ? 1.2 : 0))).slice(0, n); g.forEach(p => { M.tx(S, t, '방출', `${p.n} 보류선수 제외`); M.move(S, p, 'FA'); p.ct = { s: .33, y: 1 }; p.rel = S.day; }); return g; };
  M.retire = S => {
    const R = FC.R, out = [];
    for (const p of Object.values(S.pl)) { const age = S.y + 1 - p.by; if (p.fr || p.id === S.hero) continue; const un = !p.t || p.t === 'FA'; if ((age >= 41 && R.p(.6)) || (age >= 38 && p.ov < 66 && R.p(.55)) || (age >= 35 && p.ov < 58 && R.p(.55)) || (un && age >= 33 && R.p(.7)) || (un && p.rel && p.rel < S.day - 250)) { if (p.ov >= 60 || p.h.length > 3) { out.push(p); L.news(S, 'tx', `${p.t && p.t !== 'FA' ? tn(p.t) + ' ' : ''}${p.n}, 현역 은퇴`, { t: p.t }); } if (p.t && S.T[p.t]) { M.tx(S, p.t, '은퇴', `${p.n} 은퇴`); M.leave(S, p); } delete S.pl[p.id]; } }
    return out;
  };
  M.offseason = (S, out) => {
    const d = S.day, o = M.offDates(S), R = FC.R, all = Object.values(S.pl);
    if (d === S.off.d0 + 1) { for (const p of all) { if (p.fr) continue; p.ct.y -= 1; } out.push({ k: 'review' }); }
    if (d === o.win) { const dr = L.drift(S); for (const p of Object.values(S.pl)) if (p.id !== S.hero) { L.winter(S, p, dr[p.k]); const g = FC.Tr.winter(S, p, R); if (g && S.me && p.t === S.me) L.mail(S, '코치진', `${p.n}: 특수능력 변화`, g[1] > 0 ? `${josa(p.n, '이/가')} 겨울 훈련에서 '${FC.Tr.name(g[0], 1)}' 능력을 얻었습니다.` : g[1] < 0 ? `${josa(p.n, '은/는')} 나이가 들면서 '${FC.Tr.name(g[0], 1)}' 능력이 무뎌졌습니다.` : `${josa(p.n, '이/가')} 약점이던 '${FC.Tr.name(g[0], -1)}'을 고쳤습니다.`, { p: p.id }); } const r = M.retire(S).filter(p => p.t === S.me); if (r.length && S.me) L.mail(S, '운영팀', '은퇴 선수 안내', r.map(p => p.n).join(', ') + ' 선수가 유니폼을 벗습니다.', {}); for (const t of TID) S.T[t].bud = Math.round(Math.max(L.budget(S, t), clamp(L.CAP(S.y + 1) * (.44 + FC.TEAMS[t].sup / 400) + (6 - (S.rk.indexOf(t) + 1)) * 1.5, 78, L.CAP(S.y + 1)))); for (const t of TID) S.T[t].cash = FC.r1(S.T[t].cash * .65 + 12 + (FC.TEAMS[t].sup - 110) * .12 + (S.rk[0] === t ? 20 : S.rk.indexOf(t) < 5 ? 7 : 0)); }
    if (d === o.fa) { M.openFA(S); if (S.me) L.mail(S, '운영팀', 'FA 시장이 열렸습니다', `이번 시장에는 ${S.fa.length}명이 나왔습니다. 우리 구단에서는 ${S.fa.filter(f => f.from === S.me).map(f => S.pl[f.id].n).join(', ') || '나온 선수가 없습니다'}${S.fa.some(f => f.from === S.me) ? ' 선수가 권리를 행사했습니다' : ''}. 연봉 예산 여유는 ${FC.won(M.space(S, S.me))}입니다.`, { imp: 1, go: 'market' }); out.push({ k: 'fa' }); }
    if (d > o.fa && d <= o.nego && S.fa) M.faDay(S);
    if (S.comp) S.comp = S.comp.filter(c => { if (c.exp > d) return true; M.takeComp(S, c, S.me, null); return false; });
    if (d === o.fr) {
      S.fm = []; for (let i = 0; i < 34; i++) S.fm.push(Nm.foreign(S, i % 4 === 3 ? 2 : 1));
      for (const t of TID) { const F = L.roster(S, t).filter(p => p.fr);
        for (const p of F) { const w = L.war(S, p), keep = p.id === S.hero ? 1 : p.fr === 1 ? (w >= 2.6 || p.ov >= 80) && S.y - p.by < 38 && R.p(.86) : (w >= .8 || p.ov >= 70) && R.p(.75); p.ren = FC.r1(clamp(Math.max(p.ct.s * (w > 4 ? 1.25 : w > 2.6 ? 1.08 : .9), 4), 3, 30)); if (t === S.me) continue; if (keep) { p.ct = { s: p.ren, y: 1 }; L.news(S, 'tx', `${tn(t)}, ${p.n} 재계약 (${FC.wonS(p.ren)})`, { t, p: p.id }); } else { L.news(S, 'tx', `${tn(t)}, ${p.n} 재계약 포기`, { t }); M.leave(S, p); delete S.pl[p.id]; } } }
      if (S.me) { S.frw = L.roster(S, S.me).filter(p => p.fr).map(p => p.id); L.mail(S, '스카우트팀', '외국인 선수 재계약을 정해 주세요', '보류선수 명단 제출 전까지 외국인·아시아쿼터 선수의 재계약 여부를 정해야 합니다. 정하지 않은 선수는 보류선수 마감일에 자동으로 재계약합니다.', { imp: 1, go: 'market' }); out.push({ k: 'foreign' }); }
    }
    if (d > o.fr && d < o.next) for (const t of TID) if (t !== S.me && R.p(.12)) { const c = M.fcount(S, t); if (c.f < 3) M.aiForeign(S, t, 1, c.fp < 2 ? 'P' : 'B'); else if (c.a < 1) M.aiForeign(S, t, 2); }
    if (d === o.hold) {
      if (S.me && S.frw) { for (const id of S.frw) if (S.pl[id] && S.pl[id].ren) { S.pl[id].ct = { s: S.pl[id].ren, y: 1 }; delete S.pl[id].ren; M.tx(S, S.me, '재계약', `${S.pl[id].n} ${FC.wonS(S.pl[id].ct.s)}`, id); } S.frw = null; }
      for (const t of TID) { const g = M.trim(S, t, M.LIMIT - 1); if (t === S.me && g.length) L.mail(S, '운영팀', '보류선수 명단 제출', `정원에 맞추기 위해 ${g.map(p => p.n).join(', ')} 선수와의 계약을 정리했습니다.`, {}); }
      /* 신인 등번호 */
      for (const p of Object.values(S.pl)) if (p.dy === S.y + 1 && !p.no && S.T[p.t]) p.no = M.number(S, p.t, p);
    }
    if (d === o.mil) { for (const t of TID) { const c = L.roster(S, t).filter(p => p.mil === 1 && !p.srv && !p.fr && p.id !== S.hero && !(p.dy > S.y)); const f = c.filter(p => S.y + 1 - p.by >= 28), s = c.filter(p => S.y + 1 - p.by >= 21 && S.y + 1 - p.by < 28 && (t === S.me ? p.wa : p.ov < 62 && R.p(.22))).slice(0, 4); f.concat(s).forEach(p => { M.toArmy(S, p, S.y + 1 - p.by >= 28 ? '입대' : '상무 입대'); delete p.wa; }); if (t === S.me && f.concat(s).length) L.mail(S, '운영팀', '입대 선수 안내', f.concat(s).map(p => p.n).join(', ') + ' 선수가 군 복무를 시작합니다. 1년 6개월 뒤 돌아옵니다.', {}); } }
    if (d === o.nego) { const pol = S.pol || 1; let tot = 0, up = []; for (const p of Object.values(S.pl)) if (p.t && p.t !== 'FA' && !p.fr && p.ct.y <= 0) { const b = Rt.preSalary(p, S.y + 1) * (.9 + clamp(L.war(S, p), -1, 7) * .11), k = p.t === S.me ? [.92, 1, 1.08][pol] : 1, s = FC.r2(clamp(b * k, Math.max(.33, p.ct.s * .72), Math.max(p.ct.s * 3.2, 3))); if (p.t === S.me) { tot += s - p.ct.s; up.push([p.n, p.ct.s, s]); p.mor = clamp(p.mor + (pol - 1) * 5 + (s > p.ct.s ? 2 : -2), 0, 100); } p.ct = { s, y: 1 }; } if (S.me) { up.sort((a, b) => (b[2] - b[1]) - (a[2] - a[1])); L.mail(S, '운영팀', '연봉 협상 마무리', `재계약 대상 ${up.length}명과 계약했습니다. 연봉 총액은 ${tot >= 0 ? FC.won(tot) + ' 늘었습니다' : FC.won(-tot) + ' 줄었습니다'}. 인상 폭이 큰 선수: ${up.slice(0, 4).map(x => `${x[0]} ${FC.wonS(x[1])}→${FC.wonS(x[2])}`).join(', ')}.`, {}); } }
    if (d === o.next) {
      for (const t of TID) { if (t === S.me) { const c = M.fcount(S, t); if (c.f < 3 || c.a < 1) L.mail(S, '스카우트팀', '외국인 자리가 비어 있습니다', '영입 화면의 외국인 시장에서 계약할 수 있습니다.', { imp: 1, go: 'market' }); continue; } for (let i = 0; i < 4; i++) { const c = M.fcount(S, t); if (c.f < 3) M.aiForeign(S, t, 1, c.fp < 2 ? 'P' : 'B'); else if (c.a < 1) M.aiForeign(S, t, 2); } }
      if (S.fa) for (const f of S.fa) if (!f.st) { f.s *= .8; const best = f.off.sort(by(x => x.s, 1))[0]; if (best) M.faSign(S, f, best); else if (M.count(S, f.from) < M.LIMIT) { S.pl[f.id].ct = { s: FC.r2(f.s), y: 1 }; f.st = 2; } else M.move(S, S.pl[f.id], 'FA'); }
      for (const p of Object.values(S.pl)) if (p.ct.y <= 0) p.ct.y = 1;
      const r = S.rk; S.hist[0].rk = r; S.y++; S.fa = null; S.comp = null; S.draft = null; S.fired = 0;
      const free = M.free(S).sort(by(p => p.ov, 1)); free.slice(14).forEach(p => { if (p.id !== S.hero) delete S.pl[p.id]; });
      L.newSeason(S); for (const t of TID) if (t !== S.me || S.T[t].auto.act) L.aiRoster(S, t, true); else L.fixRoster(S, t);
      if (S.me) L.mail(S, '구단주', `${S.y} 시즌 목표`, `이사회는 올해 ${L.goalText(S.T[S.me].goal)}을 기대합니다. 연봉 예산은 ${FC.won(S.T[S.me].bud)}, 구단 운영 자금은 ${FC.won(S.T[S.me].cash)}입니다.`, { imp: 1 });
      out.push({ k: 'newyear' });
    }
  };

  /* ---------- 매일 처리 ---------- */
  M.daily = (S, out) => {
    const R = FC.R, d = S.day;
    if (S.ph === 'off') { M.offseason(S, out); if (S.me && d > M.offDates(S).fa + 3 && R.p(.035)) M.offerMe(S); return; }
    for (const m of S.mail) if (m.tr && !m.dn && m.exp <= d) { m.dn = 1; m.res = '기한이 지났습니다.'; }
    if (S.ph === 'camp' || S.ph === 'reg') {
      if (M.window(S)) { if (R.p(S.ph === 'reg' ? .075 : .05)) M.aiTrade(S); if (S.me && R.p(.05)) M.offerMe(S); }
      if (S.ph === 'reg' && d === S.dt.dl) { L.news(S, 'tx', '트레이드 마감', {}); }
      if (d % 9 === 0) for (const p of M.free(S)) if (p.ov >= 58 && R.p(.3) && p.id !== S.hero) { const t = TID.filter(t => t !== S.me && M.count(S, t) < M.LIMIT && M.gain(S, t, p) > -6).sort(by(t => M.gain(S, t, p) + R.f(0, 6), 1))[0]; if (t) M.signFree(S, t, p.id, M.askFree(S, p)); }
      if (S.ph === 'reg' && d % 14 === 3 && d < S.dt.frd) M.checkForeign(S);
      if (d % 28 === 5) { S.fm = S.fm.filter(() => R.p(.6)); while (S.fm.length < 16) S.fm.push(Nm.foreign(S, S.fm.length % 4 === 3 ? 2 : 1)); }
      if (S.ph === 'reg' && d === S.dt.draft - 1 && !S.draft) { M.startDraft(S); if (S.me) out.push({ k: 'draft' }); else M.autoDraft(S); }
      else if (S.draft && !S.draft.done && d > S.dt.draft) M.autoDraft(S);
    }
  };

  /* ---------- 구단 투자 ---------- */
  M.LV = { bat: ['타격 코치진', '야수 성장 속도'], pit: ['투수 코치진', '투수 성장 속도'], dev: ['2군 육성', '2군 선수 성장 속도'], med: ['의무·트레이닝', '부상 확률과 회복 기간'], sct: ['스카우트·전력분석', '잠재력과 신인 평가의 정확도'] };
  M.upCost = lv => [0, 5, 9, 15, 24][lv] || 0;
  M.upgrade = (S, t, k) => { const T = S.T[t], c = M.upCost(T.lv[k]); if (T.lv[k] >= 5 || T.cash < c) return false; T.cash -= c; T.lv[k]++; M.tx(S, t, '투자', `${M.LV[k][0]} ${T.lv[k]}단계`); return true; };
  /* 스카우트 오차를 반영한 잠재력(별점) */
  M.seenPot = (S, p) => { const T = S.me ? S.T[S.me] : null; if (!T || S.y - p.by >= 30) return p.pot; const e = (p.t === S.me ? 1.6 : 4.4) * (5.6 - T.lv.sct) / 2.6 * (p.t !== S.me && FC.Dp ? FC.Dp.err(S, p) : 1), r = new FC.Rng(FC.hash(p.id + S.id)); return Math.round(clamp(p.pot + r.g(0, 1) * e, p.ov, 99)); };
  /* 감독 새 직장 */
  M.jobs = S => { const v = TID.filter(t => t !== S.me).map(t => [t, L.rank(S, t) - S.T[t].goal + FC.R.f(0, 3)]).sort((a, b) => b[1] - a[1]); return v.slice(0, 3).map(x => x[0]); };
  M.takeJob = (S, t) => { const o = S.me; if (o) { const T = S.T[o]; T.auto = { act: 1, lu: 1, rot: 1, pen: 1 }; T.lu = { R: null, L: null }; } S.me = t; S.fired = 0; const T = S.T[t]; T.conf = 62; T.prot = null; L.mail(S, '구단주', `${FC.TEAMS[t].full} 감독으로 취임했습니다`, `구단 목표는 ${L.goalText(T.goal)}입니다. 새 팀에서 좋은 야구를 보여 주시기 바랍니다.`, { imp: 1 }); };
})(typeof window !== 'undefined' ? window : globalThis);

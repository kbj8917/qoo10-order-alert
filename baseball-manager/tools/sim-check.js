/* 엔진 검증: 실제 구단 로스터로 여러 시즌을 돌려 2026 KBO 리그 평균과 비교한다.
   실행: node tools/sim-check.js [시즌 수] */
globalThis.window = globalThis;
const J = __dirname + '/../js/';
for (const f of ['util', 'data-teams', 'data-players', 'data-splits', 'ratings', 'atbat', 'traits', 'engine', 'squad']) require(J + f + '.js');
const N = +process.argv[2] || 3;
FC.R = new FC.Rng(20270320);
const pl = {}; FC_PLAYERS.map(FC.Rt.hydrate).forEach(p => pl[p.id] = p);
const T = {};
for (const id of FC.TID) {
  const all = Object.values(pl).filter(p => p.t === id), a = FC.Sq.active(all, 78, { free: 1 });
  T[id] = { act: a.act, rot: a.rot, ri: 0, role: FC.Sq.roles(a.pen.map(x => pl[x])) };
}
const tot = FC.zb(), ptot = FC.zp(), B = {}, P = {}, W = {}; let games = 0, ties = 0, hw = 0, runs = 0, sho = 0;
const t0 = Date.now();
let day = 78;
for (let s = 0; s < N; s++) for (let rd = 0; rd < 144; rd++) {
  day++; const ids = FC.R.shuffle(FC.TID.slice());
  for (const p of Object.values(pl)) p.fat = Math.max(0, p.fat - (p.k === 'P' ? (p.ps[0] === 'SP' ? 21 : 24) : 4));
  for (let i = 0; i < 10; i += 2) {
    const h = ids[i], a = ids[i + 1], sh = FC.Sq.sheet(T[h], pl, 0), sa = FC.Sq.sheet(T[a], pl, 0);
    const g = new FC.Game({ home: FC.mkSide(h, pl, sh), away: FC.mkSide(a, pl, sa), park: FC.TEAMS[h].park }).run();
    games++; runs += g.h.r + g.a.r; if (g.res.tie) ties++; else if (g.h.r > g.a.r) hw++;
    for (const sd of [g.h, g.a]) {
      const w = W[sd.id] = W[sd.id] || [0, 0, 0, 0, 0]; w[sd.r > sd.opp.r ? 0 : sd.r < sd.opp.r ? 1 : 2]++; w[3] += sd.r; w[4] += sd.opp.r;
      T[sd.id].ri = (T[sd.id].rot.indexOf(sd.sp) + 1) % 5;
      for (const id in sd.bat) { const q = B[id] = B[id] || FC.zb(); for (const k of FC.BS) { q[k] += sd.bat[id][k]; tot[k] += sd.bat[id][k]; } pl[id].fat = Math.min(100, pl[id].fat + (sd.def.C === id ? 7.5 : 4.4)); }
      for (const id in sd.pit) { const q = P[id] = P[id] || FC.zp(); for (const k of FC.PS) { q[k] += sd.pit[id][k]; ptot[k] += sd.pit[id][k]; } const n = sd.pit[id].NP; pl[id].fat = Math.min(100, pl[id].fat + (sd.pinfo[id].start ? n * 1.02 : 16 + n * 1.15)); }
    }
  }
}
const r = (x, n = 4) => +x.toFixed(n), con = tot.PA - tot.SO - tot.BB - tot.HB - tot.SH;
const row = (n, v, t) => console.log(n.padEnd(10), String(v).padStart(8), '  목표', t);
console.log(`${games}경기 ${(Date.now() - t0)}ms`);
row('K/PA', r(tot.SO / tot.PA), .1944); row('BB/PA', r(tot.BB / tot.PA), .0935); row('HBP', r(tot.HB / tot.PA), .0147); row('HR/con', r(tot.HR / con), .0350);
row('BIP', r((tot.H - tot.HR) / (con - tot.HR)), .3159); row('AVG', r(tot.H / tot.AB), .268); row('2B/안타', r(tot.D / (tot.H - tot.HR)), .1897); row('3B/안타', r(tot.T / (tot.H - tot.HR)), .0170);
row('득점/팀', r(runs / games / 2, 2), 5.07); row('PA/팀', r(tot.PA / games / 2, 1), 39.5); row('GDP/팀', r(tot.GD / games / 2, 2), .72); row('SH/팀', r(tot.SH / games / 2, 2), .41); row('SF/팀', r(tot.SF / games / 2, 2), .30);
row('SB/팀', r(tot.SB / games / 2, 2), '.65~.80'); row('CS/팀', r(tot.CS / games / 2, 2), '.25'); row('E/팀', r(tot.E / games / 2, 2), '.45~.70'); row('투구/팀', r(ptot.NP / games / 2, 1), 152); row('ERA/RA', r(ptot.ER * 27 / ptot.O, 2) + '/' + r(ptot.R * 27 / ptot.O, 2), '4.83/5.15'); row('무승부', r(ties / games, 3), '.026'); row('홈승률', r(hw / (games - ties), 3), '.52');
const swn = Object.values(P).reduce((x, q) => x + (q.GS > q.G * .6 ? q.W : 0), 0); row('선발승비율', r(swn / ptot.W, 3), '.60');
const gs = ptot.GS, spO = Object.entries(P).filter(([id]) => T[pl[id].t] && T[pl[id].t].rot.includes(id)).reduce((s, [, q]) => s + q.O, 0); row('선발이닝', r(spO / 3 / gs, 2), '5.0~5.3'); row('투수/경기', r(ptot.G / games / 2, 2), '4.9'); row('SV/경기', r(ptot.SV / games, 3), '.49'); row('HD/경기', r(ptot.HD / games, 3), '.95');
console.log('\n순위'); Object.entries(W).sort((a, b) => b[1][0] / (b[1][0] + b[1][1]) - a[1][0] / (a[1][0] + a[1][1])).forEach(([t, w]) => console.log(FC.TEAMS[t].n.padEnd(4), (w[0] / N).toFixed(1), (w[1] / N).toFixed(1), (w[2] / N).toFixed(1), FC.pct(w[0], w[1]), '득', (w[3] / N).toFixed(0), '실', (w[4] / N).toFixed(0)));
const bl = (k, n = 10) => Object.entries(B).sort((a, b) => b[1][k] - a[1][k]).slice(0, n).map(([id, q]) => `${pl[id].n} ${(q[k] / N).toFixed(1)}`).join(', ');
console.log('\nHR', bl('HR')); console.log('SB', bl('SB')); console.log('RBI', bl('RBI')); console.log('R', bl('R')); console.log('H', bl('H')); console.log('E', bl('E'));
console.log('AVG', Object.entries(B).filter(([, q]) => q.PA > 400 * N).sort((a, b) => b[1].H / b[1].AB - a[1].H / a[1].AB).slice(0, 12).map(([id, q]) => `${pl[id].n} ${FC.avg3(q.H, q.AB)}`).join(', '));
const pq = (k, n = 10) => Object.entries(P).sort((a, b) => b[1][k] - a[1][k]).slice(0, n).map(([id, q]) => `${pl[id].n} ${(q[k] / N).toFixed(1)}`).join(', ');
console.log('W', pq('W')); console.log('SV', pq('SV')); console.log('HD', pq('HD')); console.log('K', pq('SO')); console.log('G', pq('G'));
console.log('IP', Object.entries(P).sort((a, b) => b[1].O - a[1].O).slice(0, 8).map(([id, q]) => `${pl[id].n} ${(q.O / 3 / N).toFixed(0)}(${(q.O / 3 / q.G).toFixed(1)})`).join(', '));
console.log('ERA', Object.entries(P).filter(([, q]) => q.O > 380 * N).sort((a, b) => a[1].ER / a[1].O - b[1].ER / b[1].O).slice(0, 12).map(([id, q]) => `${pl[id].n} ${FC.era(q.ER, q.O)}`).join(', '));
for (const n of ['김도영', '안현민', '오스틴', '구자욱', '홍창기']) { const e = Object.entries(B).find(([id]) => pl[id].n === n); if (e) { const q = e[1]; console.log(n, 'PA', (q.PA / N).toFixed(0), FC.avg3(q.H, q.AB), 'HR', (q.HR / N).toFixed(1), 'SB', (q.SB / N).toFixed(1), 'OPS', ((q.H + q.BB + q.HB) / q.PA + (q.H + q.D + 2 * q.T + 3 * q.HR) / q.AB).toFixed(3)); } }

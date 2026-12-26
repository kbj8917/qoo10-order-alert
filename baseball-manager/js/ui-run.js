/* 도장깨기: 세 명씩 나오는 후보에서 열한 명을 뽑아 여덟 구단의 홈구장을 차례로 찾아간다. 이길 때마다 보상 하나를 고르고, 두 번 지면 끝난다.
   뽑은 선수는 실제 성적에서 나온 능력치를 그대로 쓰며, 같은 구단 선수를 모으거나 훈련 보상을 고르면 조금 오른다 */
(function (root) {
  'use strict';
  const FC = root.FC, U = FC.UI, { L, Rt, Sq, D, Snd, Face, Art, esc, clamp, by, josa } = FC, V = U.views, A = U.act, $ = U.$, tn = L.tn, T_ = id => FC.TEAMS[id] || FC.TEAMS.FA, ME = 'MY';
  const SLOT = [['SP', '선발 투수'], ['C', '포수'], ['SS', '유격수'], ['CF', '중견수'], ['2B', '2루수'], ['3B', '3루수'], ['1B', '1루수'], ['LF', '좌익수'], ['RF', '우익수'], ['DH', '지명타자'], ['CP', '마무리']], NS = Object.fromEntries(SLOT);
  const LIFE = 2, REDO = 2, LEN = 3, NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟'], LV = [['0', '쉬움'], ['1', '보통'], ['2', '어려움']], LG = [['K', 'KBO'], ['X', '섞어서'], ['M', '메이저리그']];
  /* 훈련: [이름, 설명, 오르는 능력치] */
  const TR = {
    pow: ['장타 훈련', '타자 모두 파워가 오릅니다.', { pow: 1.2, gap: .6 }], con: ['교타 훈련', '타자 모두 컨택이 오릅니다.', { con: 1.1, hit: 1 }], eye: ['선구 훈련', '타자 모두 선구안이 오릅니다.', { eye: 1.7 }],
    def: ['수비 훈련', '야수 모두 수비와 송구, 주력이 오릅니다.', { fld: 1.3, arm: 1.2, spd: 1.2 }], stf: ['구위 훈련', '투수 두 명의 구위와 변화구가 오릅니다.', { stf: 1.3, brk: 1.3 }], ctl: ['제구 훈련', '투수 두 명의 제구가 오릅니다.', { ctl: 1.6, mov: .8 }]
  };
  const AN = { pow: '파워', gap: '갭', con: '컨택', hit: '안타', eye: '선구', fld: '수비', arm: '송구', spd: '주력', stf: '구위', brk: '변화구', ctl: '제구', mov: '무브먼트' };
  const R = () => U.rec.run, C = () => R().cur, S0 = () => U.prev(), P = id => S0().pl[id], ovOf = (p, k) => Rt.ov(p, k === 'CP' ? 'RP' : k);

  /* ---------- 후보 ---------- */
  const fits = (p, k) => k === 'SP' ? p.k === 'P' && p.ps[0] === 'SP' && p.a.sta >= 11 : k === 'CP' ? p.k === 'P' && p.ps[0] !== 'SP' : p.k === 'B' && (k === 'DH' || p.ps.includes(k)), PL = {};
  const pool = lg => PL[lg] || (PL[lg] = (() => { const S = S0(), all = Object.values(S.pl).filter(p => (lg === 'M' ? L.isM(p.t) : FC.TID.includes(p.t)) && !(p.dy && p.dy > S.y) && Sq.ok(p, S.day)), o = {}; for (const [k] of SLOT) o[k] = all.filter(p => fits(p, k)).sort(by(p => ovOf(p, k), 1)); return o; })());
  const cnt = c => { const o = {}; for (const id of Object.values(c.tm)) { const t = P(id).t; o[t] = (o[t] || 0) + 1; } return o; }, CHEM = n => n >= 5 ? 1.5 : n === 4 ? 1 : n === 3 ? .6 : 0;
  const deal = c => {
    const k = SLOT[c.r][0], r = new FC.Rng(FC.hash([c.seed, c.r, c.rr].join('/'))), has = new Set(Object.values(c.tm)), n0 = cnt(c), out = [];
    for (let i = 0; out.length < 3 && i < 90; i++) {
      const g = c.lg === 'X' ? (r.next() < .5 ? 'K' : 'M') : c.lg, a = pool(g)[k].filter(p => !has.has(p.id) && !out.includes(p.id)), near = out.length === 2 && c.r > 2 && r.next() < .6 ? a.slice(0, Math.ceil(a.length * .55)).filter(p => n0[p.t]) : [], u = r.next(), q = u < .24 ? r.next() * .05 : u < .62 ? .05 + r.next() * .13 : .18 + r.next() * .30;
      const p = near.length ? near[Math.floor(r.next() * Math.min(near.length, 5))] : a[Math.floor(q * a.length)]; if (p) out.push(p.id);
    }
    c.opt = out.sort(() => r.next() - .5);
  };
  /* 상대 여덟 구단: 전력이 약한 쪽부터 */
  const rank = M => (M ? FC.MID : FC.TID).map(t => [t, L.strength(S0(), t).all]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const bins = (a, n, r) => Array.from({ length: n }, (_, i) => { const x = Math.floor(i * a.length / n), y = Math.floor((i + 1) * a.length / n); return a[x + Math.floor(r.next() * (y - x))]; });
  const foes = c => { const r = new FC.Rng(FC.hash(c.seed + '/foe')), k = { K: 5, X: 3, M: 0 }[c.lg]; return bins(rank(0), k, r).concat(bins(rank(1), 8 - k, r)); };

  /* ---------- 경기 ---------- */
  const make = c => {
    const op = c.foes[c.i], S = L.create({ mode: 'fr', mlb: [op].filter(L.isM) }), n0 = cnt(c); S.cfg = { spd: 2, stop: 0, snd: 1 }; S.day = D.of(2027, 7, 16);
    L.addDream(S, ME, c.tm, p => { const o = CHEM(n0[P(p.id).t]), up = (k, v) => { if (p.a[k] != null && v) p.a[k] = Math.min(20, FC.r1(p.a[k] + v)); }; for (const k of p.k === 'P' ? ['stf', 'brk', 'ctl', 'mov'] : ['con', 'hit', 'pow', 'gap', 'eye', 'spd', 'fld', 'arm']) up(k, o); for (const b in c.buf) for (const k in TR[b][2]) up(k, TR[b][2][k] * c.buf[b]); Rt.recalc(p); });
    const T = S.T[op], a = T.rot.map(x => S.pl[x]).filter(Boolean).sort(by(p => p.ov, 1)); if (a.length) T.nsp = a[c.nx === 'x' ? Math.min(3, a.length - 1) : c.i > 5 ? 0 : Math.min(a.length - 1, c.i > 2 ? 1 : 2)].id;
    const m = { d: S.day, h: op, a: ME, k: 9, s: 0, i: 0, tm: 25, wd: 0, len: LEN, nm: `도장깨기 ${c.i + 1}번째` }, g = L.mkGame(S, m, true); if (c.nx === 'r') { g.a.r = 1; g.a.line[0] = 1; } return { S, m, g };
  };
  U.runMake = make;
  A.rngo = async () => { const c = C(); if (!c || c.rw || c.fin || c.r < SLOT.length) return; U.close(); Snd.wake(); let q; await U.busy('원정 갈 채비를 하는 중', async () => { q = make(c); }); U.S = q.S; U.fr = null; U.play(q.S, q.m, q.g, 'a', { dir: 1, run: 1, nx: '계속', qt: '지금 나가면 이 경기는 진 것으로 남습니다.', quit: () => done(c, null), end: G => done(c, G) }); };
  /* 경기가 끝나면 전적과 보상을 정한다 */
  const done = (c, G) => {
    const g = G && G.g, my = g && g.a.r, op = g && g.h.r, w = g && my > op, tie = g && my === op, id = c.foes[c.i]; U.G = null; U.S = null; Snd.stop();
    if (g) { for (const x in g.a.bat) { const q = g.a.bat[x], z = c.st[x] || (c.st[x] = {}); for (const k of ['PA', 'AB', 'H', 'HR', 'RBI', 'R']) z[k] = (z[k] || 0) + (q[k] || 0); } for (const x in g.a.pit) { const q = g.a.pit[x], z = c.st[x] || (c.st[x] = {}); for (const k of ['O', 'SO', 'ER']) z[k] = (z[k] || 0) + (q[k] || 0); } }
    c.log.push([id, g ? my : -1, g ? op : -1, w ? 1 : tie ? 2 : 0]); c.nx = 0; c.msg = tie ? 't' : w ? 'w' : 'l'; const q = R();
    if (w) { c.i++; q.w = (q.w || 0) + 1; q.best = Math.max(q.best || 0, c.i); if (c.i >= c.foes.length) { c.fin = 1; q.cl = (q.cl || 0) + 1; } else c.rw = prize(c, id); } else if (!tie && --c.life <= 0) c.fin = 2;
    if (c.fin) q.n = (q.n || 0) + 1; U.saveRec(); if (U.achv) U.achv('run', c, G); U.go('run'); if (c.fin === 1) Snd.cheer(1.5);
  };
  /* 보상 세 장: 이긴 구단에서 한 명 데려오기, 훈련, 다음 경기 도움 */
  const prize = (c, op) => {
    const r = new FC.Rng(FC.hash(c.seed + '/rw' + c.i)), has = new Set(Object.values(c.tm)), a = []; for (const p of L.roster(S0(), op)) if (!has.has(p.id) && Sq.ok(p, S0().day)) for (const [k] of SLOT) if (fits(p, k)) a.push({ k: 'p', id: p.id, s: k, g: ovOf(p, k) - ovOf(P(c.tm[k]), k) });
    a.sort((x, y) => y.g - x.g); const seen = new Set(), b = a.filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, 4), k = Object.keys(TR), u = r.next();
    return [b[Math.floor(r.next() * Math.min(b.length, b[0] && b[0].g > 0 ? b.filter(x => x.g > 0).length : 1))], { k: 't', b: k[Math.floor(r.next() * k.length)] }, { k: c.life < LIFE && u < .6 || c.life < 3 && u < .3 ? 'l' : u < .65 ? 'r' : 'x' }].filter(Boolean);
  };
  /* 저장해 둔 팀에 이제 명단에 없는 선수가 있으면(실제 이적으로 명단을 고친 때) 같은 자리의 비슷한 선수로 바꾼다 */
  const mend = c => {
    const no = id => !P(id), had = Object.values(c.tm).some(no); if (!had && !(c.opt || []).some(no) && !(c.rw || []).some(x => x.k === 'p' && no(x.id))) return;
    for (const [k] of SLOT) if (c.tm[k] && no(c.tm[k])) { const r = new FC.Rng(FC.hash(c.seed + '/' + c.tm[k])), has = new Set(Object.values(c.tm)), a = pool(/^m/.test(c.tm[k]) ? 'M' : 'K')[k].filter(p => !has.has(p.id)); delete c.st[c.tm[k]]; c.tm[k] = a[Math.floor((.05 + r.next() * .13) * a.length)].id; }
    if (c.opt) deal(c); if (c.rw && c.log.length) c.rw = prize(c, c.log[c.log.length - 1][0]); U.saveRec();
  };
  A.rnrw = v => {
    const c = C(), x = c && c.rw && c.rw[+v]; if (!x) return; if (x.k === 'p') { const old = c.tm[x.s]; c.tm[x.s] = x.id; U.toast(`${josa(P(x.id).n, '이/가')} 들어오고 ${josa(P(old).n, '이/가')} 떠났습니다.`); } else if (x.k === 't') c.buf[x.b] = (c.buf[x.b] || 0) + 1; else if (x.k === 'l') c.life++; else c.nx = x.k; c.rw = null; U.saveRec(); Snd.ok(); U.render(); root.scrollTo(0, 0);
  };

  /* ---------- 누르기 ---------- */
  A.rnlg = v => { R().lg = v; U.saveRec(); U.render(); };
  A.rnnew = () => { const q = R(); q.cur = { lg: q.lg || 'X', seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0, r: 0, rr: 0, redo: REDO, tm: {}, buf: {}, i: 0, life: LIFE, log: [], st: {} }; deal(q.cur); U.saveRec(); Snd.wake(); U.render(); root.scrollTo(0, 0); };
  A.rnpk = v => { const c = C(); if (!c || !c.opt || !c.opt.includes(v)) return; c.tm[SLOT[c.r][0]] = v; c.r++; c.rr = 0; Snd.ok(); if (c.r < SLOT.length) deal(c); else { c.opt = null; c.foes = foes(c); } U.saveRec(); U.render(); root.scrollTo(0, 0); };
  A.rnre = () => { const c = C(); if (!c || !c.opt || !c.redo) return; c.redo--; c.rr++; deal(c); U.saveRec(); Snd.tick(.6); U.render(); };
  A.rnend = () => U.ask('도장깨기를 그만둘까요?', '지금까지 이긴 기록은 남고, 뽑은 선수들은 흩어집니다.', [['계속하기', 0], ['그만두기', 1, 'p']]).then(v => { if (v) { R().cur = null; U.saveRec(); U.render(); } });
  A.rnclr = () => { R().cur = null; U.saveRec(); U.render(); root.scrollTo(0, 0); };

  /* ---------- 화면 조각 ---------- */
  /* 지난 시즌 실제 성적 한 줄 */
  const past = p => { const h = p.h && p.h[p.h.length - 1]; if (!h) return '1군 기록 없음'; if (p.k === 'P') { const era = h[8] ? (h[15] * 27 / h[8]).toFixed(2) : '-'; return `${h[0]}년 ${era} ${h[6] > 4 ? h[6] + '세이브' : h[4] + '승 ' + h[5] + '패'} ${h[13]}삼진`; } return `${h[0]}년 ${h[4] ? (h[6] / h[4]).toFixed(3).replace(/^0/, '') : '-'} ${h[9]}홈런 ${h[10]}타점`; };
  const bars = p => (p.k === 'P' ? [['구위', p.a.stf], ['변화구', p.a.brk], ['제구', p.a.ctl], ['구속', clamp((p.a.vel - 130) / 1.4, 1, 20), Math.round(p.a.vel)]] : [['컨택', p.a.con], ['파워', p.a.pow], ['선구', p.a.eye], ['주력', p.a.spd], ['수비', p.a.fld]]).map(([n, v, x]) => `<div><dt>${n}</dt><dd><i style="width:${clamp(v * 5, 4, 100)}%"></i></dd><dd>${x || Math.round(v)}</dd></div>`).join('');
  const chem = (c, p) => { const n = (cnt(c)[p.t] || 0) + 1, v = CHEM(n); return n > 1 ? `<span class="rnp-c">${tn(p.t)} ${n}명째${v ? `, 능력 +${v}` : n === 2 ? ', 한 명 더 모이면 능력 상승' : ''}</span>` : ''; };
  const card = (c, id, k, act, v, note) => { const p = P(id), t = T_(p.t); return `<li><button class="rnp" data-a="${act}" data-v="${v}" style="--c:${t.c};--i:${t.ink}"><span class="rnp-f">${Face.html(p, 'b', { w: 264, h: 320, t: p.t })}</span><span class="rnp-o"><b>${ovOf(p, k)}</b><small>${NS[k]}</small></span><span class="rnp-n"><b>${esc(p.n)}</b><small>${tn(p.t)} · ${U.hand(p)}</small></span><span class="rnp-b"><span class="rnp-h">${past(p)}</span><dl>${bars(p)}</dl>${note || chem(c, p)}</span></button></li>`; };
  const lives = n => `<span class="rnl-h" role="img" aria-label="남은 기회 ${n}번">${Array.from({ length: Math.max(n, LIFE) }, (_, i) => `<svg width="22" height="22" viewBox="0 0 24 24" class="${i < n ? 'on' : ''}" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M5.6 5.400c3.300 3.800 3.300 9.400 0 13.200M18.400 5.400c-3.300 3.800-3.300 9.400 0 13.200"/></svg>`).join('')}</span>`;
  /* 뽑은 선수 줄 */
  const strip = c => `<ol class="rns">${SLOT.map(([k, n], i) => { const id = c.tm[k], p = id && P(id); return `<li class="${p ? 'on' : i === c.r ? 'now' : ''}" ${p ? `style="--c:${T_(p.t).c}"` : ''}>${p ? Face.html(p, 'h', { w: 52, h: 56, t: p.t }) : '<i></i>'}<b>${p ? esc(p.n) : n.replace(' 투수', '')}</b></li>`; }).join('')}</ol>`;
  const stat = (c, id, P0) => { const z = c.st[id]; if (!z) return ''; if (P0) return `${Math.floor((z.O || 0) / 3)}${z.O % 3 ? '⅓⅔'[z.O % 3 - 1] : ''}이닝 ${z.ER || 0}자책 ${z.SO || 0}삼진`; return `${z.AB || 0}타수 ${z.H || 0}안타${z.HR ? ` ${z.HR}홈런` : ''}${z.RBI ? ` ${z.RBI}타점` : ''}`; };
  const team = c => {
    const n0 = cnt(c), B = SLOT.map(x => x[0]).filter(k => k !== 'SP' && k !== 'CP').map(k => P(c.tm[k])), O = Sq.lineup(B, { day: S0().day, th: 'R' }) || B.map((p, i) => ({ id: p.id, pos: SLOT[i + 1][0] })), row = (id, a, k) => { const p = P(id), v = CHEM(n0[p.t]); return `<li><span class="rnt-n">${a}</span>${Face.html(p, 'h', { w: 44, h: 48, t: ME, away: 1 })}<button class="rnt-p" data-a="p" data-v="${p.id}"><b>${esc(p.n)}</b><small>${NS[k] || FC.POS[k]} · ${tn(p.t)}${v ? ` <em>+${v}</em>` : ''}</small></button><span class="rnt-s">${stat(c, id, p.k === 'P')}</span>${U.ov(ovOf(p, k))}</li>`; };
    return `<ol class="rnt">${row(c.tm.SP, '선발', 'SP')}${O.map((x, i) => row(x.id, i + 1, x.pos)).join('')}${row(c.tm.CP, '마무리', 'CP')}</ol>`;
  };
  const map = c => `<ol class="rnl">${c.foes.map((id, i) => { const t = T_(id), l = c.log.filter(x => x[0] === id), z = l[l.length - 1], w = i < c.i, now = i === c.i && !c.fin; return `<li class="${w ? 'w' : now ? 'now' : ''}" style="--c:${t.c};--i:${t.ink}"><span class="rnl-i">${i + 1}</span>${Art.cap(id, 46)}<span class="rnl-t"><b>${t.n}</b><small>${FC.PARKS[t.park].n}</small></span><span class="rnl-r">${w && z ? `<b>${z[1]} : ${z[2]}</b><small>승리</small>` : now ? (l.length ? `<small>${z[3] === 2 ? '비겨서 다시' : '다시 도전'}</small>` : '<small>다음 상대</small>') : l.length && z[3] !== 1 ? `<b>${z[1] < 0 ? '기권' : `${z[1]} : ${z[2]}`}</b><small>패배</small>` : `<small>전력 ${Math.round(L.strength(S0(), id).all)}</small>`}</span></li>`; }).join('')}</ol>`;
  const bufs = c => { const a = Object.entries(c.buf).map(([b, n]) => `${TR[b][0]}${n > 1 ? ` ${n}번` : ''}`); if (c.nx) a.push(c.nx === 'r' ? '다음 경기 1점 앞서 시작' : '다음 상대 에이스 결장'); for (const [t, n] of Object.entries(cnt(c))) if (CHEM(n)) a.push(`${tn(t)} ${n}명 +${CHEM(n)}`); return a.length ? `<p class="rnb">${a.map(x => `<span>${x}</span>`).join('')}</p>` : ''; };
  const star3 = lg => { const S = S0(), f = (n, t) => Object.values(S.pl).find(p => p.n === n && p.t === t && p.k === 'B'); return (lg === 'K' ? [f('안현민', 'KT'), f('김도영', 'HT'), f('구자욱', 'SK')] : lg === 'M' ? [f('저지', 'NYY'), f('오타니', 'LAD'), f('이정후', 'SFG')] : [f('저지', 'NYY'), f('김도영', 'HT'), f('오타니', 'LAD')]).filter(Boolean); };

  /* ---------- 화면 ---------- */
  V.run = () => {
    const q = R(), c = C(), t = T_(ME); U.theme(ME); if (!c) return lobby(q, t); mend(c); if (c.r < SLOT.length) return draft(c); if (c.fin) return final(c, q, t); if (c.rw) return award(c);
    const op = T_(c.foes[c.i]); return `${U.top('도장깨기', `${c.i}승, 남은 구단 ${c.foes.length - c.i}곳`)}<main class="nwx rnm">${c.msg && c.msg !== 'w' ? `<p class="rnq">${c.msg === 't' ? '비겼습니다. 기회는 줄지 않고 같은 상대와 다시 붙습니다.' : `졌습니다. 기회가 ${NUM[c.life] || c.life} 번 남았고, 같은 상대와 다시 붙습니다.`}</p>` : ''}<div class="cols"><section class="c5 pn"><div class="row sp"><h2>찾아갈 구단</h2><span class="row g8"><small class="mut">기회</small>${lives(c.life)}</span></div>${map(c)}</section><section class="c7 pn"><div class="row sp"><h2>내 드림팀</h2><button class="bt s" data-a="rnend">그만두기</button></div>${bufs(c)}${team(c)}</section></div></main>${U.gob(`${c.i + 1}번째 상대 ${op.n}, ${LEN}이닝 원정`, 'rngo', '경기 시작')}`;
  };
  const lobby = (q, t) => {
    const lg = q.lg || 'X', a = star3(lg), dq = U.dq(null).cfg; return `${U.top('도장깨기', '드림팀을 뽑아 여덟 구단 찾아가기')}<main class="nwx"><section class="rnh" style="--c:${t.c};--i:${t.ink}"><div class="rnh-p" aria-hidden="true">${a.map((p, i) => Face.html(p, 'f', { w: i === 1 ? 330 : 280, h: i === 1 ? 495 : 420, t: ME, away: 1, cls: i === 1 ? 'mid' : '' })).join('')}</div><div class="rnh-t"><h2>드림팀으로 <br>도장깨기</h2><ul><li>세 명씩 나오는 후보에서 열한 명을 뽑습니다.</li><li>여덟 구단의 홈구장을 약한 팀부터 찾아가 ${LEN}이닝씩 직접 뜁니다.</li><li>이길 때마다 보상을 하나 고릅니다. 두 번 지면 끝입니다.</li></ul><div class="rnh-o"><div><b>뽑을 선수</b>${U.seg('rl', lg, LG, 'rnlg')}</div><div><b>난이도</b>${U.seg('chlv', String(dq.lv), LV, 'dblv')}</div></div><button class="bt big" data-a="rnnew">선수 뽑기</button>${q.n ? `<p class="rnh-r">최고 ${q.best || 0}승${q.cl ? `, 완주 ${q.cl}번` : ''}</p>` : ''}</div></section></main>`;
  };
  const draft = c => { const [k, n] = SLOT[c.r]; return `${U.top('선수 뽑기', `${SLOT.length}명 가운데 ${c.r + 1}번째`)}<main class="nwx rnd"><div class="row sp wrap g8"><h2 class="rnd-h">${n}</h2><button class="bt" data-a="rnre" ${c.redo ? '' : 'disabled'}>다른 후보 보기 (${c.redo}번)</button></div><ul class="rnc">${c.opt.map(id => card(c, id, k, 'rnpk', id)).join('')}</ul>${strip(c)}<p class="mut rnd-x">같은 구단 선수가 세 명 이상 모이면 그 선수들의 능력치가 오릅니다.</p></main>`; };
  const award = c => {
    const l = c.log[c.log.length - 1], op = T_(l[0]); const one = (x, i) => { if (x.k === 'p') { const p = P(x.id), o = P(c.tm[x.s]), d = x.g; return card(c, x.id, x.s, 'rnrw', i, `<span class="rnp-c">${esc(o.n)}(${ovOf(o, x.s)}) 자리로 데려옵니다${d > 0 ? `, 능력 +${d}` : ''}</span>`); } const y = x.k === 't' ? [TR[x.b][0], TR[x.b][1], 'train', TR[x.b][2]] : x.k === 'l' ? ['기회 하나 더', '질 수 있는 횟수가 한 번 늘어납니다.', 'heal'] : x.k === 'r' ? ['1점 앞서 시작', `다음 상대인 ${tn(c.foes[c.i])}전을 1 대 0에서 시작합니다.`, 'plus'] : ['상대 에이스 결장', `다음 상대인 ${josa(tn(c.foes[c.i]), '이/가')} 네 번째 선발을 내보냅니다.`, 'swap']; return `<li><button class="rnp tx" data-a="rnrw" data-v="${i}" style="--c:${T_(ME).c};--i:#fff"><span class="rnp-i">${Art.i(y[2], 84)}</span><span class="rnp-n"><b>${y[0]}</b></span><span class="rnp-b"><span class="rnp-h">${y[1]}</span>${y[3] ? `<dl class="up">${Object.entries(y[3]).map(([k, v]) => `<div><dt>${AN[k]}</dt><dd>+${v}</dd></div>`).join('')}</dl>` : ''}</span></button></li>`; };
    return `${U.top('승리 보상', `${op.n} 상대 ${l[1]} 대 ${l[2]} 승리`)}<main class="nwx rnd"><h2 class="rnd-h">하나를 고르세요</h2><ul class="rnc">${c.rw.map(one).join('')}</ul><h2 class="rnd-h2">다음 상대는 ${tn(c.foes[c.i])}</h2>${map(c)}</main>`;
  };
  const final = (c, q, t) => {
    const f = id => { const z = c.st[id]; return P(id).k === 'P' ? (z.O || 0) * .12 + (z.SO || 0) * .22 - (z.ER || 0) * .6 : (z.H || 0) * .55 + (z.HR || 0) * 1.6 + (z.RBI || 0) * .5 - ((z.AB || 0) - (z.H || 0)) * .15; }, a = SLOT.map(x => c.tm[x[0]]).filter(id => c.st[id]).sort((x, y) => f(y) - f(x)).slice(0, 3), m3 = [a[1], a[0], a[2]];
    return `${U.top('도장깨기', c.fin === 1 ? '여덟 구단을 모두 꺾었습니다' : `${c.i}승으로 마쳤습니다`)}<main class="nwx"><section class="rnh rnf" style="--c:${t.c};--i:${t.ink}"><div class="rnh-p" aria-hidden="true">${m3.map((id, i) => id ? Face.html(P(id), 'f', { w: i === 1 ? 330 : 280, h: i === 1 ? 495 : 420, t: ME, away: 1, cls: i === 1 ? 'mid' : '' }) : '').join('')}</div><div class="rnh-t"><h2>${c.fin === 1 ? '완주' : `${c.i}승`}</h2><p class="rnh-s">${c.fin === 1 ? '여덟 구단이 모두 무릎을 꿇었습니다.' : c.i ? `${tn(c.foes[c.i])}에 막혔습니다. 지금까지 최고 기록은 ${Math.max(q.best || 0, c.i)}승입니다.` : '첫 상대를 넘지 못했습니다. 후보를 다시 뽑아 보세요.'}</p>${a.length ? `<ol class="rnh-m">${a.map(id => `<li><b>${esc(P(id).n)}</b><span>${stat(c, id, P(id).k === 'P')}</span></li>`).join('')}</ol>` : ''}<button class="bt big" data-a="rnclr">새로 도전하기</button></div></section><div class="cols"><section class="c5 pn"><h2>지나온 길</h2>${map(c)}</section><section class="c7 pn"><h2>내 드림팀</h2>${bufs(c)}${team(c)}</section></div></main>`;
  };
  void $;
})(typeof window !== 'undefined' ? window : globalThis);

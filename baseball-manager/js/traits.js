/* 특수능력: 능력치 하나로는 드러나지 않는 상황별 강점과 약점.
   실제 투구 자료(data-splits.js)가 있는 선수는 2023~2026 시즌 성적 차이에서, 나머지는 능력치에서 뽑는다.
   p.q = { 능력: 단계 }   단계 2 특급, 1 보통, -1 약점 */
(function (root) {
  'use strict';
  const FC = root.FC, { Rt, clamp } = FC, Tr = FC.Tr = {};
  const SP = root.FC_SPLITS || {}, SM = root.FC_SPLITS_M || {};

  /* 이름, 약점일 때 이름, 설명, 약점일 때 설명, 종류, 배우는 데 드는 정도 */
  const D = Tr.D = {
    clu: ['찬스에 강함', '찬스에 약함', '득점권에 주자가 있으면 정타와 장타가 늘어납니다.', '득점권에 주자가 있으면 삼진이 늘고 정타가 줄어듭니다.', 'B', 1.3],
    lat: ['승부처 해결사', '접전에 약함', '7회 이후 두 점 차 안에서 타격이 좋아집니다.', '7회 이후 두 점 차 안에서 타격이 떨어집니다.', 'B', 1.3],
    lhp: ['좌투수에 강함', '좌투수에 약함', '왼손 투수를 만나면 정타와 장타가 늘어납니다.', '왼손 투수를 만나면 정타가 줄어듭니다.', 'B', 1],
    fst: ['초구 공략', '', '초구부터 노려 쳐서 좋은 타구를 만듭니다. 볼넷은 조금 줄어듭니다.', '', 'B', .8],
    bad: ['나쁜 공도 안타로', '', '존을 벗어난 공도 안타로 만듭니다.', '', 'B', 1],
    grd: ['끈질긴 승부', '', '투수가 공을 더 던지게 만들고 볼넷을 고릅니다.', '', 'B', .9],
    pin: ['대타 전문', '', '교체로 들어선 첫 타석에서 타격이 좋아집니다.', '', 'B', .7],
    fbh: ['직구에 강함', '직구에 약함', '직구 계열을 많이 던지는 투수에게 강합니다.', '직구 계열을 많이 던지는 투수에게 약합니다.', 'B', 1],
    brh: ['변화구에 강함', '변화구에 약함', '변화구를 많이 던지는 투수에게 강합니다.', '변화구를 많이 던지는 투수에게 약합니다.', 'B', 1],
    inr: ['몸쪽 공에 강함', '몸쪽 공에 약함', '몸쪽으로 들어온 공을 잘 칩니다.', '몸쪽 공을 잘 치지 못합니다.', 'B', .9],
    otr: ['바깥쪽 공에 강함', '바깥쪽 공에 약함', '바깥쪽 공을 잘 칩니다.', '바깥쪽 공을 잘 치지 못합니다.', 'B', .9],
    hig: ['높은 공에 강함', '높은 공에 약함', '높은 코스를 장타로 만듭니다.', '높은 공을 잘 치지 못합니다.', 'B', .9],
    low: ['낮은 공에 강함', '낮은 공에 약함', '낮은 코스를 걷어 올립니다.', '낮은 공을 잘 치지 못합니다.', 'B', .9],
    pow: ['파워 히터', '', '제구가 흔들리는 투수의 실투를 담장 밖으로 넘깁니다.', '', 'B', 1.4],
    cnt: ['컨택 장인', '헛스윙이 많음', '삼진을 많이 잡는 투수를 만나도 공을 맞힙니다.', '변화구가 좋은 투수에게 헛스윙이 늘어납니다.', 'B', 1.2],
    inf: ['발로 만드는 안타', '', '느린 땅볼을 내야안타로 만드는 일이 늘어납니다.', '', 'B', .9],
    stl: ['대도', '', '도루 시도와 성공률이 올라갑니다.', '', 'B', 1.1],
    bnt: ['번트 장인', '', '희생번트와 기습번트 성공률이 올라갑니다.', '', 'B', .6],
    gld: ['호수비', '', '자기 자리에서 안타성 타구를 더 많이 잡습니다.', '', 'B', 1.1],
    arm: ['레이저 송구', '', '주자가 한 베이스를 더 가기 어렵습니다. 포수는 도루를 더 잘 잡습니다.', '', 'B', 1],
    cri: ['위기관리', '위기에 흔들림', '득점권에 주자가 있으면 구위가 올라갑니다.', '득점권에 주자가 있으면 정타를 더 맞습니다.', 'P', 1.4],
    lhb: ['좌타자 봉쇄', '좌타자에 약함', '왼손 타자를 잘 막습니다.', '왼손 타자에게 약합니다.', 'P', 1],
    trd: ['긴 이닝에 강함', '세 바퀴째에 약함', '같은 타자를 세 번째 만나도 쉽게 맞지 않습니다.', '같은 타자를 세 번째 만나면 크게 맞습니다.', 'P', 1.1],
    one: ['1회부터 전력', '1회에 흔들림', '경기 첫 이닝을 깔끔하게 막습니다.', '몸이 늦게 풀려 1회에 자주 맞습니다.', 'P', .8],
    fir: ['첫 타자 승부', '첫 타자에 약함', '구원 등판해서 만나는 첫 두 타자를 잘 막습니다.', '구원 등판 직후에 자주 맞습니다.', 'P', .8],
    put: ['결정구', '', '주자가 있을 때 삼진으로 끊어 냅니다.', '', 'P', 1.3],
    atk: ['공격적인 투구', '', '초구부터 스트라이크를 잡아 투구 수를 아낍니다.', '', 'P', .9],
    wil: ['', '제구 기복', '', '주자가 나가면 볼넷이 늘어납니다.', 'P', 1],
    gbr: ['땅볼 유도', '', '1루에 주자가 있을 때 병살타를 더 많이 이끌어 냅니다.', '', 'P', 1],
    lng: ['', '장타 허용', '', '힘 있는 타자에게 홈런을 더 맞습니다.', 'P', 1],
    vel: ['강속구', '', '공을 맞히는 힘이 약한 타자를 힘으로 누릅니다.', '', 'P', 1.5],
    sta: ['이닝 이터', '', '한 경기에서 더 많은 공을 던집니다.', '', 'P', 1],
    rec: ['연투에 강함', '', '등판한 뒤 피로가 더 빨리 풀립니다.', '', 'P', .8],
    hld: ['주자 견제', '', '도루를 잘 내주지 않습니다.', '', 'P', .7],
    hrt: ['강심장', '', '승부처에서 구위가 올라갑니다.', '', 'P', 1.3]
  };
  Tr.ids = k => Object.keys(D).filter(x => D[x][4] === k);
  Tr.name = (id, l) => l < 0 ? D[id][1] : D[id][0];
  Tr.desc = (id, l) => (l < 0 ? D[id][3] : D[id][2]) + (l === 2 ? ' 특급 단계라 효과가 1.6배입니다.' : '');

  /* ---------- 실제 자료 읽기 ---------- */
  const mem = new Map();
  /* {hot:{R,L}, z:[상황 차이], d:[스윙·투구 습관], s:[상황별 성적]} */
  Tr.raw = id => {
    if (mem.has(id)) return mem.get(id); let o = null; const t = SP[id] || SM[id];
    if (t) {
      const f = t.split('|'), nu = x => x ? x.split(',').map(v => v === '' ? null : +v) : [], hz = s => s ? s.split('').map(c => (c.charCodeAt(0) - 107) / 10) : null;
      o = { hot: { R: hz(f[0]), L: hz(f[1]) }, z: nu(f[2]).map(v => v == null ? null : v / 10), d: nu(f[3]).map(v => v == null ? null : v / 1000), s: f[4] ? f[4].split(';').map(x => x ? x.split(',').map(Number) : null) : [] };
    }
    mem.set(id, o); return o;
  };
  Tr.SPL = { B: ['왼손 투수', '오른손 투수', '득점권', '7회 이후 접전', '대타'], P: ['왼손 타자', '오른손 타자', '득점권', '세 번째 대결부터', '7회 이후 접전'] };
  Tr.HAB = { B: ['존 안 스윙', '존 밖 스윙', '헛스윙', '초구 스윙', '두 스트라이크 뒤 삼진'], P: ['존 안에 넣은 공', '존 밖 공에 스윙 유도', '헛스윙 유도', '초구 스트라이크', '두 스트라이크 뒤 삼진'] };
  Tr.SPLM = { B: ['왼손 투수', '오른손 투수', '득점권', '승부처'], P: ['왼손 타자', '오른손 타자', '득점권', '승부처'] };
  Tr.spl = p => (p.mlb ? Tr.SPLM : Tr.SPL)[p.k]; Tr.yrs = p => p.mlb ? ['2026', '2024~2025'] : ['2023~2026', '2023~2026'];
  /* 리그 안 백분위: 같은 리그, 같은 종류 선수들 사이에서 */
  const PCS = {};
  Tr.pct = (k, i, v, m) => {
    let PC = PCS[m ? 1 : 0]; if (!PC) { PC = PCS[m ? 1 : 0] = { B: [[], [], [], [], []], P: [[], [], [], [], []] }; for (const p of (m ? root.FC_MLB : root.FC_PLAYERS) || []) { const r = Tr.raw(p.id); if (!r) continue; const kd = /^(SP|RP|CP)/.test(p.ps) ? 'P' : 'B'; r.d.forEach((x, j) => { if (x != null) PC[kd][j].push(x); }); } for (const kd in PC) PC[kd].forEach(a => a.sort((a, b) => a - b)); }
    const a = PC[k][i]; if (!a.length || v == null) return null; let n = 0; while (n < a.length && a[n] < v) n++; return n / a.length;
  };

  /* ---------- 특수능력 정하기 ---------- */
  Tr.make = p => {
    const c = [], a = p.a, r = Tr.raw(p.id), R = new FC.Rng(FC.hash('tr' + p.id)), add = (id, l, w) => c.push([id, l, w]);
    /* v: 표준편차 단위. hi 를 넘으면 강점, 더 크게 넘으면 특급, lo 아래면 약점 */
    const by = (id, v, hi, lo) => { if (v == null) return; if (v >= hi) add(id, v >= hi + 1 ? 2 : 1, v); else if (lo != null && v <= lo) add(id, -1, -v); };
    const guess = (id, hi, lo) => by(id, R.g(0, .82), hi, lo); /* 자료가 없는 선수 */
    if (p.k === 'B') {
      if (r) {
        const [risp, late, vl, f1, bad, np, pin, fb] = r.z; by('clu', risp, 1.1, -1.3); by('lat', late, 1.2, -1.6); by('lhp', vl, 1.15, -1.3);
        if (f1 >= 1.1 && r.d[3] > .24) add('fst', f1 >= 2.1 ? 2 : 1, f1); by('bad', bad, 1.4); by('grd', np, 1.35); if (r.s[4] && r.s[4][0] >= 25) by('pin', pin, 1.1);
        by('fbh', fb, 1.5, null); by('brh', fb == null ? null : -fb, 1.5, null);
        const w = r.d[2]; if (w != null) { const q = Tr.pct('B', 2, w, p.mlb); if (q <= .085) add('cnt', q <= .025 ? 2 : 1, 1.5 + (.085 - q) * 12); else if (q >= .92) add('cnt', -1, 1.35); }
      } else { guess('clu', 1.25, -1.4); guess('lat', 1.4, -1.6); guess('lhp', 1.35, -1.45); guess('fst', 1.45); guess('grd', 1.5 - (a.eye - 10) * .12); if (a.con >= 15) add('cnt', 1, 1.4); else if (a.con <= 6.5) add('cnt', -1, 1.2); }
      const s = p.bt === 'S' ? 'L' : p.bt, h = FC.AB && FC.AB.hot ? FC.AB.hot(p, s) : null;
      if (h) { /* 강한 코스를 줄과 칸으로 묶어 본다 */
        const av = i => (h[i[0]] + h[i[1]] + h[i[2]]) / 3, L = av([0, 3, 6]), T = av([0, 1, 2]), Rr = av([2, 5, 8]), B = av([6, 7, 8]), inn = s === 'R' ? L : Rr, out = s === 'R' ? Rr : L, m = r && r.hot[s] ? 1 : .8;
        const t = [['inr', inn], ['otr', out], ['hig', T], ['low', B]].sort((x, y) => y[1] - x[1]); if (t[0][1] > .30) add(t[0][0], t[0][1] > .6 ? 2 : 1, (t[0][1] * 3.2) * m); if (t[3][1] < -.42) add(t[3][0], -1, -t[3][1] * 2.6 * m);
      }
      if (a.pow >= 15.5) add('pow', a.pow >= 18 ? 2 : 1, 1.2 + (a.pow - 15.5) * .5); if (a.stl >= 15) add('stl', a.stl >= 17.5 ? 2 : 1, 1.2 + (a.stl - 15) * .5); if (a.spd >= 15.5 && a.pow < 12) add('inf', 1, 1 + (a.spd - 15.5) * .3); if (a.bnt >= 15) add('bnt', 1, .9);
      const f = p.ps[0], w = Rt.FW[f]; if (w && f !== 'DH') { if (a.fld >= w[3] + 3.6) add('gld', a.fld >= w[3] + 5.2 ? 2 : 1, 1.1 + (a.fld - w[3] - 3.6) * .35); if (a.arm >= w[4] + 3.4 && f !== '1B' && f !== '2B') add('arm', a.arm >= w[4] + 5 ? 2 : 1, 1 + (a.arm - w[4] - 3.4) * .3); }
    } else {
      const sp = p.ps[0] === 'SP';
      if (r) {
        const n = r.z.map(v => v == null ? null : -v); by('cri', n[0], 1.1, -1.3); by('lhb', n[1], 1.1, -1.3); if (sp) { by('trd', n[2], .9, -1.1); by('one', n[3], 1.2, -1.2); } else by('fir', n[4], 1.15, -1.3);
        const [zn, , wh, fs, pt] = r.d; if (pt != null) { const q = Tr.pct('P', 4, pt, p.mlb); if (q >= .89) add('put', q >= .965 ? 2 : 1, 1.3 + (q - .89) * 9); } if (fs != null) { const q = Tr.pct('P', 3, fs, p.mlb); if (q >= .88) add('atk', q >= .97 ? 2 : 1, 1.1 + (q - .88) * 6); } if (zn != null && Tr.pct('P', 0, zn, p.mlb) <= .09) add('wil', -1, 1.25);
      } else { guess('cri', 1.3, -1.4); guess('lhb', 1.3, -1.4); if (sp) { guess('trd', 1.4, -1.5); guess('one', 1.5, -1.5); } else guess('fir', 1.35, -1.5); if (Rt.kidx(a) >= 14.5) add('put', 1, 1.3); if (a.ctl >= 15) add('atk', 1, 1.1); if (a.ctl <= 6.2) add('wil', -1, 1.2); }
      const gb = p.a.gb != null ? p.a.gb : p.gb; if (gb >= .5) add('gbr', gb >= .57 ? 2 : 1, 1.1 + (gb - .5) * 8); if (a.mov <= 7) add('lng', -1, 1.1 + (7 - a.mov) * .2); const vf = p.mlb ? 5 : 0; if (a.vel >= (sp ? 149.5 : 150.5) + vf) add('vel', a.vel >= (sp ? 153 : 154) + vf ? 2 : 1, 1.2 + (a.vel - 149.5 - vf) * .22);
      if (sp && a.sta >= 15.5) add('sta', a.sta >= 18 ? 2 : 1, 1 + (a.sta - 15.5) * .4); if (!sp && a.rec >= 15.2) add('rec', 1, 1); if (a.hld >= 14) add('hld', 1, .9); if (a.men >= 15 && (!sp || a.men >= 16.5)) add('hrt', a.men >= 18 ? 2 : 1, 1 + (a.men - 15) * .25);
    }
    const o = {}, g = c.filter(x => x[1] > 0).sort((x, y) => y[1] - x[1] || y[2] - x[2]).slice(0, 5), b = c.filter(x => x[1] < 0).sort((x, y) => y[2] - x[2]).slice(0, 2);
    for (const x of g.concat(b).slice(0, 6)) o[x[0]] = x[1]; return o;
  };
  Tr.of = p => p.q || (p.q = Tr.make(p));
  Tr.lv = (p, id) => (p.q || Tr.of(p))[id] || 0;
  Tr.list = p => Object.entries(Tr.of(p)).map(([id, l]) => ({ id, l, n: Tr.name(id, l), d: Tr.desc(id, l) })).sort((x, y) => y.l - x.l);

  /* ---------- 경기 안에서의 효과(로그 확률) ---------- */
  const E = l => l === 2 ? 1.6 : l;
  const X = { k: 0, bb: 0, hr: 0, hit: 0 };
  Tr.ctx = (g, b, p, side, t) => {
    X.k = X.bb = X.hr = X.hit = 0; const q = b.q || Tr.of(b), w = p.q || Tr.of(p), risp = g.bs[1] || g.bs[2], st = g.fld.pst, d = Math.abs(g.h.r - g.a.r); let v;
    const go = (l, k, bb, hr, hit) => { const e = E(l); X.k += k * e; X.bb += bb * e; X.hr += hr * e; X.hit += hit * e; };
    if (risp) { if (v = q.clu) go(v, -.06, .03, .10, .07); if (v = w.cri) go(v, .06, -.03, -.09, -.065); }
    if (g.inn >= 7 && d <= 2) { if (v = q.lat) go(v, -.06, .03, .10, .06); }
    if (p.th === 'L') { if (v = q.lhp) go(v, -.05, .03, .09, .06); }
    if (side === 'L') { if (v = w.lhb) go(v, .05, -.03, -.09, -.06); }
    if (v = q.fst) go(v, -.02, -.08, .05, .02); if (v = q.bad) go(v, -.05, -.08, 0, .025); if (v = q.grd) go(v, .02, .07, 0, 0);
    if ((v = q.pin) && !t && !g.slot.st) go(v, -.09, .04, .12, .09);
    if ((q.fbh || q.brh) && p.rep) { let s = p.fbs; if (s == null) { let a = 0, n = 0; for (const c in p.rep) { n += p.rep[c][0]; if (c === 'FF' || c === 'SI' || c === 'FC') a += p.rep[c][0]; } s = n ? a / n : .55; Object.defineProperty(p, 'fbs', { value: s, configurable: true, enumerable: false }); } const z = (s - .55) * (q.fbh ? E(q.fbh) : -E(q.brh)); X.hit += z * .45; X.k -= z * .5; X.hr += z * .5; }
    if ((v = q.pow) && p.a.ctl < 10.5) go(v, 0, 0, .07, 0); if (v = q.cnt) { if (v > 0) { if (p.a.brk > 11 || p.a.stf > 12) go(v, -.06, 0, 0, .01); } else if (p.a.brk > 11) go(v, -.05, 0, 0, 0); }
    if (st.start) { if (t >= 2 && (v = w.trd)) go(v, .06, -.04, -.10, -.045); if (g.inn === 1 && (v = w.one)) go(v, .06, -.08, -.09, -.05); } else if (st.bf < 2 && (v = w.fir)) go(v, .08, -.09, -.08, -.06);
    if ((v = w.put) && (g.bs[0] || risp)) go(v, .06, 0, 0, 0); if (v = w.atk) go(v, 0, -.03, .02, 0); if (w.wil && (g.bs[0] || risp)) X.bb += .07; if (w.lng && b.a.pow > 12) X.hr += .07; if ((v = w.vel) && b.a.con < 10) go(v, .05, 0, -.02, 0);
    if (w.hrt && g.lev() > 2) go(w.hrt, .06, -.04, -.08, -.03);
    return X;
  };
  /* 지금 상황에서 켜진 특수능력(중계 화면과 조언에 쓴다) */
  Tr.on = (g, b, p) => {
    const o = { b: [], p: [] }, q = Tr.of(b), w = Tr.of(p), risp = g.bs[1] || g.bs[2], st = g.fld.pst, t = st.tto[b.id] || 0, side = b.bt === 'S' ? (p.th === 'L' ? 'R' : 'L') : b.bt, late = g.inn >= 7 && Math.abs(g.h.r - g.a.r) <= 2;
    const ck = (a, m, id, c) => { if (m[id] && c) a.push([id, m[id]]); };
    ck(o.b, q, 'clu', risp); ck(o.b, q, 'lat', late); ck(o.b, q, 'lhp', p.th === 'L'); ck(o.b, q, 'pin', !t && !g.slot.st); ck(o.b, q, 'pow', p.a.ctl < 10.5);
    ck(o.p, w, 'cri', risp); ck(o.p, w, 'lhb', side === 'L'); ck(o.p, w, 'trd', st.start && t >= 2); ck(o.p, w, 'one', st.start && g.inn === 1); ck(o.p, w, 'fir', !st.start && st.bf < 2); ck(o.p, w, 'hrt', g.lev() > 2); ck(o.p, w, 'put', g.bs[0] || risp); return o;
  };

  /* ---------- 배우기 ---------- */
  /* 지금 배우거나 고칠 수 있는 특수능력 */
  Tr.can = p => { const q = Tr.of(p); return Tr.ids(p.k).filter(id => { const l = q[id] || 0; if (id === 'wil' || id === 'lng') return l < 0; if (p.k === 'P' && (p.ps[0] === 'SP' ? id === 'fir' || id === 'rec' : id === 'trd' || id === 'one' || id === 'sta')) return false; return l < 2 && (l !== 0 || D[id][0]); }); };
  /* 특훈으로 걸리는 주(능력치와 나이에 따라) */
  Tr.weeks = (p, id, lv = 3, y) => { const l = Tr.lv(p, id), age = (y || 2027) - p.by; return Math.max(3, Math.round((l < 0 ? 6 : l ? 14 : 9) * D[id][5] * (1.24 - lv * .08) * clamp(.8 + (age - 20) * .035, .8, 1.5))); };
  Tr.up = (p, id) => { const q = Tr.of(p), l = q[id] || 0; if (l < 0) delete q[id]; else q[id] = Math.min(2, l + 1); return q[id] || 0; };
  /* 해가 바뀔 때: 드물게 새로 얻거나 잃는다 */
  Tr.winter = (S, p, R) => {
    const q = Tr.of(p), age = S.y + 1 - p.by, ids = Object.keys(q); let g = null;
    if (age <= 28 && R.p(.10 + (p.ov >= 75 ? .06 : 0))) { const c = Tr.can(p).filter(id => !q[id] && D[id][0]); if (c.length && Object.values(q).filter(v => v > 0).length < 5) { const id = R.pick ? R.pick(c) : c[Math.floor(R.next() * c.length)]; q[id] = 1; g = [id, 1]; } }
    else if (age <= 27 && ids.some(i => q[i] < 0) && R.p(.16)) { const id = ids.find(i => q[i] < 0); delete q[id]; g = [id, 0]; }
    else if (age >= 34 && R.p(.18)) { const c = ids.filter(i => q[i] > 0); if (c.length) { const id = c[Math.floor(R.next() * c.length)]; q[id]--; if (!q[id]) delete q[id]; g = [id, -1]; } }
    return g;
  };
})(typeof window !== 'undefined' ? window : globalThis);

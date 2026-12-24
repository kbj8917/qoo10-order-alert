/* 감독이 하는 일: 감독 경험치와 지도력, 특훈, 스카우트 파견, 선수 면담, 선수단 미팅, 기자회견. 선수 모드의 특훈 점수와 라이벌.
   저장 위치는 S.dx 이고, 예전 저장 파일에는 없으므로 Dp.of 로 꺼내 쓴다 */
(function (root) {
  'use strict';
  const FC = root.FC, { Rt, Tr, Sq, D, L, Nm, clamp, by, josa, r1 } = FC, M = FC.Mk, Dp = FC.Dp = {}, tn = L.tn;
  Dp.of = S => S.dx || (S.dx = { xp: 0, lv: 1, pt: 1, pk: {}, sc: [], kn: {}, an: {}, dr: 0, pr: {}, q: null, qd: S.day + 4, mt: -99 });

  /* ---------- 감독 경험치와 지도력 ---------- */
  Dp.PK = {
    pen: ['경기', '불펜 운용', '구원 투수의 피로가 12% 덜 쌓입니다.'], big: ['경기', '단기전의 승부사', '포스트시즌에 우리 선수의 능력치가 0.4 오릅니다.'], clt: ['경기', '승부처 집중', '우리 선수의 멘탈이 1.2 오릅니다.'], run: ['경기', '발야구', '도루 성공률이 3% 포인트 오릅니다.'],
    drl: ['육성', '특훈 전문가', '특훈이 25% 빨리 끝납니다.'], yng: ['육성', '유망주 육성', '24세 이하 선수의 성장이 12% 빨라집니다.'], vet: ['육성', '베테랑 관리', '32세 이상 선수의 기량 하락이 20% 줄어듭니다.'], rhb: ['육성', '부상 관리', '부상 확률이 15% 줄어듭니다.'],
    neg: ['구단', '협상가', '다년 계약 요구액이 5% 내려갑니다.'], dat: ['구단', '데이터 야구', '다른 구단 선수와 신인을 보는 오차가 30% 줄어듭니다.'], fan: ['구단', '팬 서비스', '입장 수입과 상품 판매가 10% 늘어납니다.'], cha: ['구단', '선수단 장악', '선수의 사기가 떨어지는 폭이 25% 줄어듭니다.']
  };
  Dp.PKMAX = 2;
  Dp.need = lv => 110 + lv * 45;
  Dp.pk = (S, id) => S && S.me && S.dx ? S.dx.pk[id] || 0 : 0;
  Dp.xp = (S, n) => { const x = Dp.of(S); x.xp += n; let up = 0; while (x.xp >= Dp.need(x.lv)) { x.xp -= Dp.need(x.lv); x.lv++; x.pt++; up++; } if (up) L.mail(S, '코치진', `감독 레벨 ${x.lv}`, `경험이 쌓여 감독 레벨이 ${josa(String(x.lv), '이/가')} 됐습니다. 구단 화면의 지도력에서 새 능력을 하나 고를 수 있습니다.`, { go: 'club', imp: 1 }); return up; };
  Dp.learn = (S, id) => { const x = Dp.of(S); if (x.pt < 1 || (x.pk[id] || 0) >= Dp.PKMAX) return false; x.pt--; x.pk[id] = (x.pk[id] || 0) + 1; return true; };

  /* ---------- 특훈: 특수능력을 배우거나 약점을 고친다 ---------- */
  Dp.slots = S => { const v = S.T[S.me].lv; return 2 + (v.bat + v.pit >= 7 ? 1 : 0) + (v.bat + v.pit >= 9 ? 1 : 0); };
  Dp.drills = S => (S.T[S.me].sp = (S.T[S.me].sp || []).filter(x => S.pl[x.p] && S.pl[x.p].t === S.me));
  Dp.weeks = (S, p, id) => Tr.weeks(p, id, p.k === 'P' ? S.T[S.me].lv.pit : S.T[S.me].lv.bat, S.y);
  Dp.drill = (S, pid, id) => { const a = Dp.drills(S), p = S.pl[pid]; if (!p || a.some(x => x.p === pid) || a.length >= Dp.slots(S) || !Tr.can(p).includes(id)) return false; a.push({ p: pid, id, v: 0, n: Dp.weeks(S, p, id) }); return true; };
  Dp.undrill = (S, pid) => { const T = S.T[S.me]; T.sp = Dp.drills(S).filter(x => x.p !== pid); };

  /* ---------- 스카우트 ---------- */
  Dp.scouts = S => [1, 1, 2, 2, 3, 3][S.T[S.me].lv.sct] + (Dp.pk(S, 'dat') > 1 ? 1 : 0);
  Dp.SC = { opp: ['상대 구단 분석', 6], fr: ['외국인 시장 조사', 12], dr: ['신인 관찰', 14], p: ['선수 집중 관찰', 5] };
  Dp.send = (S, k, x) => { const d = Dp.of(S); if (d.sc.length >= Dp.scouts(S) || d.sc.some(q => q.k === k && (k !== 'p' && k !== 'opp' || q.x === x))) return false; d.sc.push({ k, x: x || null, to: S.day + Dp.SC[k][1] }); return true; };
  Dp.recall = (S, i) => { Dp.of(S).sc.splice(i, 1); };
  /* 이 선수를 얼마나 정확히 아는가(0~1): 우리 선수 1, 관찰을 마치면 1 */
  Dp.know = (S, p) => { if (!S.me || p.t === S.me) return 1; const k = Dp.of(S).kn[p.id]; return k && k > S.day - 320 ? 1 : S.st && p.s && (p.k === 'P' ? p.s.O > 180 : p.s.PA > 250) ? .75 : p.h && p.h.length >= 2 ? .6 : 0; };
  /* 관찰 결과에 따라 줄어드는 오차 배율 */
  Dp.err = (S, p) => (1 - .85 * Dp.know(S, p)) * (1 - .3 * Dp.pk(S, 'dat'));
  Dp.seesTr = (S, p) => !S.me || p.t === S.me || Dp.know(S, p) >= .6;
  const best = (S, t, k, n, f) => L.roster(S, t).filter(p => p.k === k && !p.srv && S.T[t].act.includes(p.id)).sort(by(f, 1)).slice(0, n);
  const trT = p => Tr.list(p).slice(0, 3).map(x => x.n).join(', ');
  const done = (S, q) => {
    const d = Dp.of(S);
    if (q.k === 'opp') {
      const h = best(S, q.x, 'B', 3, p => p.ov), s = best(S, q.x, 'P', 2, p => (p.ps[0] === 'SP' ? 4 : 0) + p.ov); d.an[q.x] = S.day + 30; for (const p of L.roster(S, q.x)) if (S.T[q.x].act.includes(p.id)) d.kn[p.id] = S.day;
      L.mail(S, '전력분석팀', `${tn(q.x)} 분석 보고`, `주의할 타자는 ${h.map(p => `${p.n}${trT(p) ? `(${trT(p)})` : ''}`).join(', ')}입니다. 투수 중에서는 ${s.map(p => `${p.n}${trT(p) ? `(${trT(p)})` : ''}`).join(', ')} 공략이 먼저입니다. 한 달 동안 맞대결에서 작은 이점을 얻습니다.`, { imp: 1, t: q.x });
    } else if (q.k === 'fr') {
      const a = []; for (let i = 0; i < 3; i++) { const p = Nm.foreign(S, i === 2 ? 2 : 1); S.fm.unshift(p); d.kn[p.id] = S.day; a.push(p); } if (S.fm.length > 40) S.fm.length = 40;
      L.mail(S, '스카우트팀', '외국인 시장 조사 결과', `새 후보를 찾았습니다. ${a.map(p => `${p.n}(${FC.POS[p.ps[0]]})`).join(', ')}. 이 선수들은 능력치를 정확히 파악했습니다.`, { imp: 1, go: 'market' });
    } else if (q.k === 'dr') {
      d.dr = Math.min(3, d.dr + 1); d.dy = S.y; L.mail(S, '스카우트팀', '신인 관찰 보고', `고교와 대학 경기를 돌아봤습니다. 이번 드래프트에서 신인을 평가하는 오차가 ${d.dr * 25}% 줄어듭니다.`, { go: 'market' });
    } else if (q.k === 'p') {
      const p = S.pl[q.x] || S.fm.find(x => x.id === q.x); if (!p) return; d.kn[p.id] = S.day; const l = Tr.list(p);
      L.mail(S, '스카우트팀', `${p.n} 관찰 보고`, `종합 ${p.ov}, 잠재력은 ${M.seenPot(S, p)} 안팎입니다. ${l.length ? `특수능력: ${l.map(x => x.n).join(', ')}.` : '눈에 띄는 특수능력은 없습니다.'} ${p.k === 'B' ? `${{ L: '왼손', R: '오른손', S: '양손' }[p.bt]} 타자입니다.` : `평균 구속은 ${Math.round(p.a.vel)}km/h입니다.`}`, { imp: 1, p: p.id });
    }
  };
  Dp.drErr = S => { const d = Dp.of(S); return (d.dy === S.y ? 1 - d.dr * .25 : 1) * (1 - .3 * Dp.pk(S, 'dat')); };

  /* ---------- 면담 ---------- */
  Dp.TYPE = ['칭찬에 힘을 얻는 편', '강한 말에 자극을 받는 편', '이야기를 들어 주길 바라는 편', '스스로 해결하는 편'];
  Dp.type = p => FC.hash('ty' + p.id) % 4;
  Dp.TALK = { praise: '최근 활약을 칭찬한다', push: '더 분발하라고 말한다', hear: '고민을 들어 준다', play: '출전 기회를 약속한다' };
  Dp.talkWait = (S, p) => Math.max(0, (p.tk || -99) + 10 - S.day);
  const mor = (S, p, v) => { if (v < 0 && p.t === S.me) v *= 1 - .25 * Dp.pk(S, 'cha'); p.mor = clamp(p.mor + v, 0, 100); };
  Dp.mor = mor;
  Dp.talk = (S, id, k) => {
    const p = S.pl[id], R = FC.R, ty = Dp.type(p), f = p.frm || 0, act = S.T[S.me].act.includes(id); if (Dp.talkWait(S, p)) return null; p.tk = S.day; let v = 0, c = 0, x;
    if (k === 'praise') { v = f > .25 ? 5 : f > -.25 ? 1.5 : -2.5; if (ty === 0) v += 3; if (ty === 1) v -= 1.5; x = v >= 5 ? '표정이 밝아졌습니다. 자신감이 한층 붙었습니다.' : v > 0 ? '고개를 끄덕이며 고맙다고 했습니다.' : '부진한데 칭찬을 들으니 오히려 부담스러워합니다.'; }
    else if (k === 'push') { v = f < -.25 ? 1 : -3; if (ty === 1) v += 5; if (ty === 0) v -= 3; if (ty === 2) v -= 1.5; c = v > 0 ? .9 : .2; x = v > 3 ? '눈빛이 달라졌습니다. 훈련에 더 힘을 쏟습니다.' : v > 0 ? '문제를 알고 있다며 받아들였습니다.' : '납득하지 못한 표정입니다.'; }
    else if (k === 'hear') { v = p.mor < 50 ? 6 : 2.5; if (ty === 2) v += 3; if (ty === 3) v -= 2; x = v >= 6 ? '마음에 담아 둔 이야기를 꺼냈습니다. 한결 편해 보입니다.' : '짧게 이야기를 나눴습니다.'; }
    else { v = p.ov >= 60 ? 7 : 5; Dp.of(S).pr[id] = { d: S.day, to: S.day + 21, g: p.s ? p.s.G : 0 }; x = act ? '약속을 믿고 준비하겠다고 했습니다. 3주 안에 충분히 뛰게 해야 합니다.' : '1군에서 뛸 기회를 기다리겠다고 했습니다. 3주 안에 올려서 뛰게 해야 합니다.'; }
    v = r1(v + R.f(-.8, .8)); mor(S, p, v); if (c) p.cond = clamp((p.cond || 0) + c, -2.5, 2.5); Dp.xp(S, 2); return { v, x, c };
  };
  const promises = S => { const d = Dp.of(S); for (const id in d.pr) { const q = d.pr[id], p = S.pl[id]; if (!p || p.t !== S.me) { delete d.pr[id]; continue; } if (S.day < q.to) continue; delete d.pr[id]; const n = p.s ? p.s.G - q.g : 0, ok = p.inj || S.ph !== 'reg' || n >= (p.k === 'B' ? 8 : p.ps[0] === 'SP' ? 2 : 4); if (ok) { if (S.ph === 'reg' && !p.inj) { mor(S, p, 3); L.mail(S, p.n, '약속을 지켜 주셔서 고맙습니다', `3주 동안 ${n}경기에 나섰습니다. ${josa(p.n, '은/는')} 감독의 말을 믿게 됐습니다.`, { p: id, lo: 1 }); } } else { mor(S, p, -14); L.mail(S, p.n, '약속한 기회가 오지 않았습니다', `3주 동안 ${n}경기에 나서는 데 그쳤습니다. ${josa(p.n, '이/가')} 크게 실망했습니다.`, { p: id, imp: 1 }); for (const o of S.T[S.me].act) if (o !== id) mor(S, S.pl[o], -.7); } } };
  /* 선수단 미팅: 14일에 한 번 */
  Dp.MEET = { cheer: ['격려한다', '지금까지 해 온 것을 믿자고 말합니다.'], hard: ['질책한다', '집중력이 떨어졌다고 지적합니다.'], goal: ['목표를 다시 세운다', '남은 경기의 목표를 함께 정합니다.'] };
  Dp.meetWait = S => Math.max(0, Dp.of(S).mt + 14 - S.day);
  Dp.meet = (S, k) => {
    const d = Dp.of(S), st = S.st[S.me], f = FC.sum(st.f.slice(-7)); if (Dp.meetWait(S)) return null; d.mt = S.day; let v, c = 0, x;
    if (k === 'cheer') { v = f <= -2 ? 5 : f <= 2 ? 3 : 1; x = v >= 5 ? '가라앉은 분위기가 풀렸습니다.' : v >= 3 ? '선수들이 고개를 끄덕였습니다.' : '이미 분위기가 좋아 큰 변화는 없습니다.'; }
    else if (k === 'hard') { v = f <= -3 ? 1 : f >= 1 ? -5 : -1.5; c = f <= -3 ? .7 : .2; x = f <= -3 ? '더그아웃에 긴장감이 돌았습니다. 몸놀림이 달라졌습니다.' : '선수들이 의아해합니다. 지금은 필요 없는 말이었습니다.'; }
    else { v = 2.5; c = .2; x = '각자 맡은 몫을 다시 확인했습니다.'; }
    for (const id of S.T[S.me].act) { const p = S.pl[id]; mor(S, p, v + FC.R.f(-1, 1)); if (c) p.cond = clamp((p.cond || 0) + c, -2.5, 2.5); } Dp.xp(S, 3); return { v, x, c };
  };

  /* ---------- 기자회견 ---------- */
  /* [조건, 가중치, 제목, 질문, [[답, 효과, 결과], …]]. 효과: m 선수단 사기, f 팬 호감, b 이사회 신임, h 주인공 사기 */
  const st = S => S.st[S.me], star = S => L.roster(S, S.me).filter(p => S.T[S.me].act.includes(p.id) && !p.inj).sort(by(p => p.frm || 0, 1))[0], cold = S => L.roster(S, S.me).filter(p => S.T[S.me].act.includes(p.id) && p.ov >= 70 && p.k === 'B').sort(by(p => p.frm || 0))[0];
  Dp.PRESS = [
    [S => st(S).sk >= 4, 9, S => `${st(S).sk}연승 중입니다`, () => '연승을 이끈 힘은 어디에 있다고 보십니까?', [['선수들이 잘해 준 덕분입니다.', { m: 3, f: 1 }, '선수단이 반깁니다.'], ['준비한 전략이 맞아떨어졌습니다.', { b: 2, m: -1 }, '이사회가 고개를 끄덕입니다.'], ['아직 이룬 것이 없습니다.', { m: 1, b: 1 }, '차분한 태도가 좋은 평가를 받았습니다.']]],
    [S => st(S).sk <= -4, 9, S => `${-st(S).sk}연패에 빠졌습니다`, () => '연패가 길어지고 있습니다. 어떻게 풀어 가실 생각입니까?', [['책임은 감독인 저에게 있습니다.', { m: 4, b: -1.5 }, '선수들이 고마워합니다.'], ['선수들의 집중력이 아쉽습니다.', { m: -4, b: 1 }, '더그아웃 분위기가 무거워졌습니다.'], ['라인업에 변화를 주겠습니다.', { f: 1.5, m: -.5 }, '팬들이 변화를 기대합니다.']]],
    [S => S.ph === 'reg' && star(S) && star(S).frm > .7, 5, S => `${star(S).n}의 활약이 화제입니다`, S => `요즘 ${josa(star(S).n, '이/가')} 팀을 이끌고 있습니다. 어떻게 보고 계십니까?`, [['팀의 중심이 될 선수입니다.', { h: 8, f: 1 }, '기사를 읽은 선수가 힘을 얻었습니다.'], ['꾸준함이 더 중요합니다.', { h: 1, b: 1 }, '신중한 답이었습니다.'], ['모두가 함께 만든 결과입니다.', { m: 1.5 }, '동료들이 흐뭇해합니다.']], star],
    [S => S.ph === 'reg' && cold(S) && cold(S).frm < -.5, 5, S => `${cold(S).n}의 부진이 길어집니다`, S => `${josa(cold(S).n, '을/를')} 계속 기용하실 계획입니까?`, [['믿고 기다리겠습니다.', { h: 8, f: -.5 }, '선수가 감독의 믿음에 보답하겠다고 했습니다.'], ['경쟁은 누구에게나 열려 있습니다.', { h: -4, m: 1 }, '벤치 선수들이 의욕을 보입니다.'], ['몸 상태를 보고 결정하겠습니다.', { h: 1 }, '무난한 답이었습니다.']], cold],
    [S => S.ph === 'reg' && L.rank(S, S.me) <= 3 && st(S).w + st(S).l > 40, 4, S => `${L.rank(S, S.me)}위를 달리고 있습니다`, () => '우승을 노린다고 말씀하셔도 되겠습니까?', [['목표는 우승입니다.', { f: 3, m: 1, b: -.5 }, '팬들이 열광합니다. 기대도 커졌습니다.'], ['한 경기씩 하겠습니다.', { m: 1, b: .5 }, '늘 듣던 답이지만 틀린 말은 아닙니다.'], ['순위표는 보지 않습니다.', { m: .5 }, '웃음이 번졌습니다.']]],
    [S => S.ph === 'reg' && L.rank(S, S.me) > S.T[S.me].goal + 2 && st(S).w + st(S).l > 40, 5, () => '성적이 기대에 못 미칩니다', () => '구단의 목표와 차이가 있습니다. 반등할 자신이 있습니까?', [['전력이 갖춰지면 달라집니다.', { b: -1, m: 1.5 }, '선수들이 감독의 말에 공감합니다.'], ['젊은 선수들에게 기회를 주겠습니다.', { f: 2, m: 0 }, '팬들이 세대교체를 반깁니다.'], ['반드시 목표를 이루겠습니다.', { b: 2.5, m: -.5 }, '이사회가 지켜보기로 했습니다.']]],
    [S => S.ph === 'reg' && D.wd(S.day) === 2, 2, () => '한 주를 시작합니다', () => '이번 주에 가장 신경 쓰는 부분은 무엇입니까?', [['불펜 관리입니다.', { m: 1 }, '투수들이 안도합니다.'], ['타선의 집중력입니다.', { m: .5, f: .5 }, '타자들이 특타를 자청했습니다.'], ['상대보다 우리 야구입니다.', { b: .5, m: .5 }, '짧지만 단단한 답이었습니다.']]],
    [S => S.ph === 'camp', 5, () => '새 시즌을 준비합니다', S => `${S.y} 시즌의 색깔을 한마디로 말씀해 주십시오.`, [['공격적인 야구입니다.', { f: 2 }, '팬들이 화끈한 경기를 기대합니다.'], ['기본에 충실한 야구입니다.', { m: 1, b: 1 }, '선수들이 수비 훈련에 힘을 쏟습니다.'], ['젊고 빠른 야구입니다.', { m: 1.5 }, '유망주들이 눈을 빛냅니다.']]],
    [S => S.ph === 'post', 8, () => '가을야구가 시작됐습니다', () => '단기전에 임하는 각오를 들려주십시오.', [['총력전으로 가겠습니다.', { m: 2, f: 1 }, '더그아웃의 열기가 뜨겁습니다.'], ['평소대로 하겠습니다.', { m: 1.5, b: .5 }, '선수들의 어깨가 가벼워졌습니다.'], ['상대를 존중하지만 자신 있습니다.', { f: 2, m: 1 }, '기자들이 바쁘게 받아 적습니다.']]]
  ];
  const press = S => { const d = Dp.of(S), R = FC.R; if (d.q || S.day < d.qd || S.ph === 'off' || S.fired) return; d.qd = S.day + R.i(6, 12); const c = Dp.PRESS.map((e, i) => [i, e]).filter(([i, e]) => i !== d.lq && e[0](S)); if (!c.length) return; const i = R.w(c.map(([i, e]) => [i, e[1]])), e = Dp.PRESS[i], h = e[5] ? e[5](S) : null; d.lq = i; d.q = { i, d: S.day, t: e[2](S), x: e[3](S), h: h ? h.id : null }; };
  Dp.answer = (S, j) => { const d = Dp.of(S), q = d.q; if (!q) return null; const o = Dp.PRESS[q.i][4][j], e = o[1], T = S.T[S.me], out = []; d.q = null; if (e.m) { for (const id of T.act) mor(S, S.pl[id], e.m); out.push(`선수단 사기 ${FC.sign(e.m)}`); } if (e.h && S.pl[q.h]) { mor(S, S.pl[q.h], e.h); out.push(`${S.pl[q.h].n} 사기 ${FC.sign(e.h)}`); } if (e.f) { T.fan = clamp(T.fan + e.f, 20, 100); out.push(`팬 호감 ${FC.sign(e.f)}`); } if (e.b) { T.conf = clamp(T.conf + e.b, 0, 100); out.push(`이사회 신임 ${FC.sign(e.b)}`); } Dp.xp(S, 4); return { x: o[2], e: out.join(', ') }; };

  /* ---------- 매일·매주 ---------- */
  Dp.daily = S => {
    if (!S.me) return; const d = Dp.of(S); if (d.dy !== S.y && d.dr) d.dr = 0;
    d.sc = d.sc.filter(q => { if (q.to > S.day) return true; done(S, q); return false; });
    promises(S); if (d.q && d.q.d < S.day - 5) d.q = null; press(S);
    if (D.wd(S.day) === 1) { const T = S.T[S.me], k = 1 + .25 * Dp.pk(S, 'drl'); T.sp = Dp.drills(S).filter(x => { const p = S.pl[x.p]; if (p.inj || p.srv) return true; x.v += k * (S.ph === 'camp' ? 1.6 : 1); p.fat = clamp((p.fat || 0) + 3, 0, 100); if (x.v < x.n) return true; const l0 = Tr.lv(p, x.id), l = Tr.up(p, x.id); mor(S, p, 6); Dp.xp(S, 25); L.mail(S, '코치진', `특훈 완료: ${p.n}`, l0 < 0 ? `${josa(p.n, '이/가')} 약점이던 '${Tr.name(x.id, -1)}'을 고쳤습니다.` : `${josa(p.n, '이/가')} '${Tr.name(x.id, 1)}' 능력을 ${l === 2 ? '특급으로 끌어올렸습니다' : '익혔습니다'}.`, { p: p.id, imp: 1 }); L.news(S, 'tm', `${tn(p.t)} ${p.n}, ${l0 < 0 ? '약점을 고쳤다' : '새 무기를 장착했다'}`, { t: p.t, p: p.id }); return false; }); }
  };
  Dp.game = (S, m, g) => { if (!S.me || m.k === 2 || (m.h !== S.me && m.a !== S.me)) return; const me = m.h === S.me ? g.h : g.a, d = me.r - me.opp.r; Dp.xp(S, (d > 0 ? 10 : d < 0 ? 3 : 5) * (m.k === 1 ? 2.5 : 1)); };
  /* 경기에 들어가기 전 우리 팀에 더해지는 값 */
  Dp.side = (S, s, m) => { if (!S.me || s.id !== S.me || !S.dx) return; const o = m && (m.h === s.id ? m.a : m.h); s.adj = (m && m.k === 1 ? .4 * Dp.pk(S, 'big') : 0) + (o && S.dx.an[o] > S.day ? .15 : 0); s.men = 1.2 * Dp.pk(S, 'clt'); s.run = .03 * Dp.pk(S, 'run'); };

  /* ---------- 선수 모드: 특훈 점수와 라이벌 ---------- */
  const C = FC.Cr;
  Dp.pcost = (p, id) => { const l = Tr.lv(p, id); return Math.round((l < 0 ? 6 : l ? 14 : 8) * Tr.D[id][5]); };
  Dp.buy = (S, id) => { const q = S.ply, p = S.pl[S.hero], c = Dp.pcost(p, id); if (!Tr.can(p).includes(id) || Math.floor(q.sp || 0) < c) return false; const l0 = Tr.lv(p, id); q.sp = r1(q.sp - c); const l = Tr.up(p, id); C.logT(S, l0 < 0 ? `약점 극복: ${Tr.name(id, -1)}` : `특수능력 ${l === 2 ? '특급 달성' : '습득'}: ${Tr.name(id, 1)}`); return true; };
  Dp.earn = (S, n) => { S.ply.sp = r1((S.ply.sp || 0) + n); };
  /* 라이벌: 나이와 자리가 가깝고 실력이 비슷한 다른 구단 선수 */
  Dp.rival = S => {
    const q = S.ply, p = S.pl[S.hero]; let r = q.rvl && S.pl[q.rvl]; if (r && r.t && r.t !== 'FA' && !r.srv && q.rvy === S.y) return r;
    const o = p.k === 'B' ? Rt.FW[p.ps[0]] : 0, c = Object.values(S.pl).filter(x => x.id !== p.id && x.k === p.k && x.t && x.t !== 'FA' && x.t !== p.t && !x.srv && !x.fr && (p.k === 'P' ? (x.ps[0] === 'SP') === (p.ps[0] === 'SP') : true)).map(x => [x, Math.abs(x.by - p.by) * 2.2 + Math.abs(x.ov - p.ov - 3) * .9 + (o && x.ps[0] === p.ps[0] ? -4 : 0) + (S.T[x.t].act.includes(x.id) ? 0 : 6)]).sort((a, b) => a[1] - b[1])[0];
    if (!c) return null; q.rvl = c[0].id; q.rvy = S.y; return c[0];
  };
  /* 라이벌과 견주는 기록 [이름, 나, 라이벌, 낮을수록 좋은가] */
  Dp.versus = (S, r) => { const p = S.pl[S.hero], f = x => x.s || {}, a = f(p), b = f(r); return p.k === 'B' ? [['타율', L.rate.AVG(a), L.rate.AVG(b), 0, 3], ['홈런', a.HR || 0, b.HR || 0], ['타점', a.RBI || 0, b.RBI || 0], ['도루', a.SB || 0, b.SB || 0], ['WAR', L.war(S, p), L.war(S, r), 0, 1]] : [['평균자책', a.O ? L.rate.ERA(a) : 99, b.O ? L.rate.ERA(b) : 99, 1, 2], p.ps[0] === 'SP' ? ['승리', a.W || 0, b.W || 0] : ['세이브+홀드', (a.SV || 0) + (a.HD || 0), (b.SV || 0) + (b.HD || 0)], ['탈삼진', a.SO || 0, b.SO || 0], ['WAR', L.war(S, p), L.war(S, r), 0, 1]]; };
})(typeof window !== 'undefined' ? window : globalThis);
